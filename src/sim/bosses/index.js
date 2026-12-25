import { DT } from '../../config.js';
import { BOSSES, WEAK_FACTOR, HIDE, TEMPO } from '../../data/bosses.js';
import { DIFFICULTY, PLAYER_SCALE } from '../../data/difficulty.js';
import { yawTo } from '../math.js';
import { onlinePlayers, isUp } from '../players.js';
import { returnBait } from '../bait.js';
import { dropTrophy } from '../trophies.js';
import { finaleWon, finaleLost } from '../finale.js';
import { setAct, stepShots, stepZones, standBoss, fighters, distTo } from './moves.js';
import { lucky } from './lucky.js';
import { croak, freeSwallowed } from './croak.js';
import { crown } from './crown.js';
import { rotgut } from './rotgut.js';
import { quiet } from './quiet.js';
import { rade } from './rade.js';
import { takeRoom } from './shape.js';

// Only one creature is about at a time. Each has step, and optionally start, hurt, hears,
// thing (something thrown at it) and phase.
const KINDS = { rabbit: lucky, frog: croak, deer: crown, bear: rotgut, owl: quiet, rade };

const INTRO = 2.6;
const DYING = 3.4;
const GIVE_UP = 25; // seconds with nobody within its reach before it leaves
const BORED = 80; // seconds in which neither it nor any camper got hurt
const TOO_HIGH = 3.2; // metres above the ground: on a tower or a roof

export function startBoss(sim, type, spot) {
  const def = BOSSES[type];
  const players = Math.max(1, onlinePlayers(sim).length);
  const hp = def.hp * PLAYER_SCALE[players] * DIFFICULTY[sim.difficulty].health;
  const boss = {
    id: sim.newId(), type, x: spot.x, y: sim.world.height(spot.x, spot.z), z: spot.z, vx: 0, vz: 0, yaw: sim.rng.range(-3, 3),
    hp, maxHp: hp, radius: def.radius, phase: 1, act: 'intro', t: INTRO, dur: INTRO, acts: 0, weak: false, hidden: false, stance: 1,
    target: null, home: { x: spot.x, z: spot.z }, alone: 0, idle: 0, strength: 0, shots: [], zones: [], minions: [], plan: 0, clock: 0, crew: new Map(), keepsDark: false, tempo: TEMPO[players - 1], opening: def.openings[players - 1], crowd: players, exit: spot.exit ?? null,
  };
  sim.boss = boss;
  sim.touch('boss');
  KINDS[type].start?.(sim, boss, def);
  standBoss(sim, boss);
  sim.event('bossUp', { type, x: boss.x, y: boss.y, z: boss.z });
  return boss;
}

export function stepBosses(sim) {
  const { boss } = sim;
  if (boss) stepBoss(sim, boss);
  takeRoom(sim.world.beast, sim.boss);
}

function stepBoss(sim, boss) {
  boss.t -= DT;
  boss.clock += DT;
  stepShots(sim, boss);
  stepZones(sim, boss);
  if (boss.act === 'dying') {
    if (boss.t <= 0) finish(sim, boss);
    return;
  }
  if (boss.act === 'intro' && boss.exit) comeOut(boss);
  if (!leaveIfAlone(sim, boss)) KINDS[boss.type].step(sim, boss, BOSSES[boss.type]);
}

// Walks from the back of a narrow place into the open while it is being looked at.
function comeOut(boss) {
  const { home, exit } = boss;
  const k = Math.min(1, 1 - boss.t / boss.dur);
  boss.x = home.x + (exit.x - home.x) * k;
  boss.z = home.z + (exit.z - home.z) * k;
  boss.yaw = yawTo(home.x, home.z, exit.x, exit.z);
}

const inReach = (sim, boss, p) => distTo(boss, p) < 80 && (BOSSES[boss.type].flies || p.body.y - sim.world.height(p.body.x, p.body.z) < TOO_HIGH);

// It does not wait below a tower, nor for somebody who has nothing left to fight with.
function leaveIfAlone(sim, boss) {
  const near = fighters(sim).some((p) => inReach(sim, boss, p)) || sim.playerList.some((p) => p.state === 'inside');
  boss.alone = near ? 0 : boss.alone + DT;
  const strength = sim.playerList.reduce((n, p) => n + p.hp, boss.hp);
  boss.idle = strength < boss.strength ? 0 : boss.idle + DT;
  boss.strength = strength;
  // While everybody lies on the ground it waits, and the wipe rule takes over.
  if ((boss.alone < GIVE_UP && boss.idle < BORED) || sim.playerList.some((p) => p.online && p.state === 'down')) return false;
  bossLeaves(sim);
  return true;
}

// The fight is lost. It goes, and the bait goes with it.
export function bossLeaves(sim) {
  const { boss } = sim;
  if (!boss) return;
  freeSwallowed(sim, boss);
  sim.boss = null;
  sim.touch('boss');
  sim.event('bossGone', { type: boss.type, x: boss.x, y: boss.y, z: boss.z });
  if (boss.type === 'rade') finaleLost(sim);
  else returnBait(sim);
}

export function hurtBoss(sim, amount, info) {
  const { boss } = sim;
  if (!boss || boss.act === 'dying' || boss.act === 'intro' || boss.hidden) return;
  const weak = info.part === 'weak' && boss.weak;
  const soft = info.part === 'inside' || info.how === 'thing';
  let dealt = amount * (weak ? WEAK_FACTOR : soft ? 1 : HIDE);
  if (weak && teamHit(sim, boss, info.by)) dealt *= 1.25;
  dealt *= KINDS[boss.type].armour?.(boss, info) ?? 1;
  boss.hp -= dealt;
  sim.event('hit', { id: boss.id, x: info.x, y: info.y, z: info.z, n: Math.round(dealt), crit: weak, by: info.by?.index ?? -1 });
  KINDS[boss.type].hurt?.(sim, boss, dealt, info, BOSSES[boss.type]);
  if (boss.hp <= 0) return fall(sim, boss);
  const { phases } = BOSSES[boss.type];
  const phase = Math.min(phases, 1 + Math.floor((1 - boss.hp / boss.maxHp) * phases));
  if (phase > boss.phase) {
    boss.phase = phase;
    sim.event('phase', { type: boss.type, n: phase, x: boss.x, y: boss.y, z: boss.z });
    KINDS[boss.type].phase?.(sim, boss, BOSSES[boss.type]);
  }
}

// Two friends on the open weak spot within a second and a half do more than twice the work.
function teamHit(sim, boss, by) {
  if (!by) return false;
  boss.crew.set(by.index, sim.tick);
  for (const [index, tick] of boss.crew) if (index !== by.index && sim.tick - tick < 45) return true;
  return false;
}

export function hurtMinion(sim, minion, amount, info) {
  minion.hp -= amount;
  sim.event('hit', { id: minion.id, x: info.x, y: info.y, z: info.z, n: Math.round(amount), crit: false, by: info.by?.index ?? -1 });
}

function fall(sim, boss) {
  boss.hp = 0;
  freeSwallowed(sim, boss);
  boss.shots.length = 0;
  boss.zones.length = 0;
  boss.minions.length = 0;
  boss.weak = false;
  boss.hidden = false;
  boss.keepsDark = false;
  standBoss(sim, boss);
  setAct(boss, 'dying', DYING);
  sim.event('bossDown', { type: boss.type, x: boss.x, y: boss.y, z: boss.z });
}

function finish(sim, boss) {
  sim.boss = null;
  sim.touch('boss');
  sim.baitTaken = null;
  if (boss.type === 'rade') return finaleWon(sim, boss);
  dropTrophy(sim, boss.type, boss.x, boss.y, boss.z);
  sim.wantSave = true;
}

export function bossHears(sim, x, z, radius, kind, by) {
  const { boss } = sim;
  if (boss && boss.act !== 'dying') KINDS[boss.type].hears?.(sim, boss, x, z, radius, kind, by);
}

// True when the creature dealt with a thrown thing itself, by eating it or spitting it back.
export function bossMeetsThing(sim, thing) {
  return KINDS[sim.boss.type].thing?.(sim, sim.boss, thing, BOSSES[sim.boss.type]) ?? false;
}

// Lets out whoever is inside, for a player who leaves the game from there.
export function freeGuest(sim) {
  if (sim.boss) freeSwallowed(sim, sim.boss);
}

export const bossNear = (sim, x, z, r) => !!sim.boss && Math.hypot(sim.boss.x - x, sim.boss.z - z) < r;
export const anyoneUp = (sim) => sim.playerList.some(isUp);
