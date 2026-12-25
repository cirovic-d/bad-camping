import { DT } from '../config.js';
import { DIFFICULTY } from '../data/difficulty.js';
import { ITEMS, JUNK } from '../data/items.js';
import { PLACES } from '../data/map.js';
import { JUNK_SPOTS, JUNK_AT_ONCE } from '../data/junkspots.js';
import { dayNumber, nextMorning } from './clock.js';
import { makeStack } from './inventory.js';
import { spawnItem, removeThing } from './things.js';
import { spillPockets, releaseCarried } from './hands.js';
import { getUp, moveToTent, maxHp, nearFire, isAlive } from './players.js';
import { returnLostTrophies } from './trophies.js';
import { returnLostPages, returnLostLegends } from './legends.js';
import { bossLeaves } from './bosses/index.js';
import { leaveRemains } from './remains.js';
import { liesAsBait } from './bait.js';

const WIPE_WAIT = 5; // seconds of silence after the last one falls
const CARCASS_DAYS = 1440 * 1.6;

// Runs once at every 06:00, however the night went.
export function newDay(sim) {
  sim.day = dayNumber(sim.minutes);
  for (const p of sim.playerList) wakeUp(sim, p);
  tidyForest(sim);
  leaveRemains(sim);
  scatterJunk(sim);
  takeFromAbsent(sim);
  returnLostTrophies(sim);
  returnLostPages(sim);
  returnLostLegends(sim);
  rollWeather(sim);
  sim.touch('time');
  sim.event('morning', { day: sim.day });
  sim.wantSave = true;
}

function wakeUp(sim, p) {
  p.soloRevives = DIFFICULTY[sim.difficulty].soloRevives;
  if (!p.online) {
    if (p.state === 'dead') getUp(sim, p, maxHp(sim));
    p.hp = maxHp(sim);
    return;
  }
  if (p.state === 'dead') {
    // What they carried stays where they fell, unless a friend had them home by then.
    if (!nearFire(p.body.x, p.body.z, 22)) spillPockets(sim, p);
    getUp(sim, p, maxHp(sim));
    moveToTent(sim, p);
  } else if (p.state !== 'inside' && p.state !== 'down') p.hp = Math.max(p.hp, maxHp(sim));
}

// The rest of the team cannot go on without these, so nobody sleeps on them for longer than a
// night. They turn up again where they were earned.
const TEAM_THINGS = ['trophy', 'legend'];

function takeFromAbsent(sim) {
  for (const p of sim.playerList) {
    if (p.online) continue;
    p.slots = p.slots.map((s) => (s && TEAM_THINGS.includes(ITEMS[s.type].kind) ? null : s));
  }
}

function tidyForest(sim) {
  for (const t of [...sim.things.values()]) {
    if (t.holder) continue;
    if (t.kind === 'carcass' && t.age > CARCASS_DAYS) removeThing(sim, t);
    // Spoiled meat rots away in the end, but not before a day has passed.
    if (t.kind === 'item' && t.stack.st === 'spoiled' && !liesAsBait(sim, t) && (t.rot = (t.rot ?? 0) + 1) > 4) removeThing(sim, t);
  }
  if (!sim.boss) {
    for (const id of [...sim.felled]) sim.raiseTree(id);
  }
}

export function scatterJunk(sim) {
  const lying = [...sim.things.values()].filter((t) => t.kind === 'item' && ITEMS[t.stack.type].kind === 'junk').length;
  const spots = sim.rng.shuffle(JUNK_SPOTS);
  let missing = Math.max(0, JUNK_AT_ONCE - lying);
  for (const [place, dx, dz, usual] of spots) {
    if (missing <= 0) return;
    const x = PLACES[place].x + dx + sim.rng.range(-1, 1);
    const z = PLACES[place].z + dz + sim.rng.range(-1, 1);
    if ([...sim.things.values()].some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue;
    const type = sim.rng.chance(0.6) ? sim.rng.pick(usual) : sim.rng.pick(JUNK);
    spawnItem(sim, makeStack(type), x, Math.max(sim.world.height(x, z), 0.9) + 0.35, z);
    missing--;
  }
}

// The first day is always fine. After that the forest does as it likes.
export function rollWeather(sim) {
  const roll = sim.rng.next();
  const start = (sim.day - 1) * 1440;
  const at = (hour) => start + hour * 60;
  if (sim.day <= 1 || roll < 0.45) sim.forecast = [[at(6), 'clear']];
  else if (roll < 0.62) sim.forecast = [[at(6), 'cloudy'], [at(17), 'clear']];
  else if (roll < 0.86) {
    const from = sim.rng.int(8, 15);
    sim.forecast = [[at(6), 'cloudy'], [at(from), 'rain'], [at(from + sim.rng.int(3, 6)), 'cloudy'], [at(22), 'clear']];
  } else sim.forecast = [[at(6), 'fog'], [at(11), 'clear']];
}

export function stepWeather(sim) {
  if (sim.tick % 30 !== 0) return;
  let now = 'clear';
  for (const [at, kind] of sim.forecast) if (sim.minutes >= at) now = kind;
  if (now === sim.weather) return;
  sim.weather = now;
  sim.touch('time');
}

// When nobody is left alive, the night takes over and the next morning is a poorer one.
export function stepWipe(sim) {
  const here = sim.playerList.filter((p) => p.online);
  if (!here.length || here.some(isAlive)) {
    sim.wipeT = 0;
    return;
  }
  if (sim.wipeT === 0) sim.event('wiped', {});
  sim.wipeT += DT;
  if (sim.wipeT < WIPE_WAIT) return;
  sim.wipeT = 0;
  wipe(sim, here);
}

function wipe(sim, here) {
  if (sim.boss) bossLeaves(sim);
  const lost = Math.floor(sim.money * DIFFICULTY[sim.difficulty].wipeLoss);
  if (lost) sim.spend(lost);
  sim.addStat('wipes', 1);
  for (const p of here) {
    releaseCarried(sim, p);
    spillPockets(sim, p);
    getUp(sim, p, maxHp(sim));
    moveToTent(sim, p);
  }
  sim.minutes = nextMorning(sim.minutes);
  sim.event('wipeWake', { lost });
}
