import { DT, TICK_RATE } from '../config.js';
import { DIFFICULTY } from '../data/difficulty.js';
import { TENT_SPOTS } from '../data/layout.js';
import { ITEMS } from '../data/items.js';
import { gravityOf } from '../data/mods.js';
import { AMMO } from '../data/weapons.js';
import { PLACES, SOUTH_END } from '../data/map.js';
import { clamp, dirX, dirZ } from './math.js';
import { newBody, stepBody, moveMods, BTN, MOVE } from './movement.js';
import { SLOTS, KNIFE } from './inventory.js';
import { makeNoise, NOISE } from './noise.js';
import { newGunState } from './gunstate.js';
import { likeASack } from './physics.js';

export const MAX_HP = 100;
export const HELP_TIME = 4;
export const REVIVE_TIME = 6;
export const DRAW_TIME = 0.25; // seconds before a newly drawn weapon can be used
const MAX_QUEUE = 6;

// view: the tick the player was looking at. sel/selN: chosen slot and how often they chose.
export const emptyInput = () => ({ seq: 0, mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, view: 0, sel: KNIFE, selN: 0 });
const emptyAmmo = () => Object.fromEntries(Object.keys(AMMO).map((k) => [k, 0]));

// Names come from other people and from files, so nothing that could be read as HTML gets in.
export const cleanName = (name) => String(name ?? '').replace(/[<>&"]/g, '').trim().slice(0, 14) || 'Camper';

export function createPlayer(sim, id, name, look, index) {
  const spot = bedSide(sim, index);
  return {
    id, name, look, index, online: true,
    body: newBody(spot.x, spot.y, spot.z), yaw: spot.yaw, pitch: 0, mods: moveMods(),
    input: emptyInput(), queue: [], idle: 0, lastSeq: 0, spare: 0, spareT: 0,
    hp: MAX_HP, state: 'up', // up, down, dead, bed, tumble, inside
    timer: 0, soloRevives: 0,
    slots: new Array(SLOTS).fill(null), sel: KNIFE, selN: 0, ammo: emptyAmmo(), sharp: 0,
    carry: 0, lantern: false, gun: newGunState(), hold: null, eat: 0, charge: 0,
    limp: null, still: 0, // Rapier body while tumbling or dead, and for how long it has not moved
    carriedBy: null, loud: 0, stepT: 0, hurtT: 99, snared: 0, lastHurtBy: '', trail: new Float32Array(48),
    q: { x: 0, y: 0, z: 0, w: 1 },
  };
}

// Where a camper stands after getting out of their tent.
export function bedSide(sim, index) {
  const tent = sim.world.tents[index];
  const fx = Math.sin(tent.yaw);
  const fz = Math.cos(tent.yaw);
  const x = tent.x + fx * 2.7;
  const z = tent.z + fz * 2.7;
  return { x, z, y: sim.world.height(x, z), yaw: tent.yaw + Math.PI };
}

export const maxHp = (sim) => MAX_HP + (sim.trophies.bear ? 40 : 0);
export const isAlive = (p) => p.online && p.state !== 'dead';
export const isUp = (p) => p.online && (p.state === 'up' || p.state === 'tumble');
export const canAct = (p) => p.online && p.state === 'up';
// Lying in bed or in a stomach is no reason to give a friend up.
const mayComeHelp = (p) => isUp(p) || (p.online && (p.state === 'bed' || p.state === 'inside'));
export const onlinePlayers = (sim) => sim.playerList.filter((p) => p.online);
export const isSolo = (sim) => onlinePlayers(sim).length === 1;

export function queueInput(player, input) {
  if (input.seq <= player.lastSeq) return;
  if (player.queue.length && input.seq <= player.queue[player.queue.length - 1].seq) return;
  player.queue.push(input);
  if (player.queue.length > MAX_QUEUE * 2) player.queue.splice(0, player.queue.length - MAX_QUEUE);
}

export function stepPlayers(sim) {
  for (const p of sim.playerList) {
    if (p.limp) followLimp(p);
    if (!p.online) continue;
    updateMods(sim, p);
    const n = p.queue.length > MAX_QUEUE || catchesUp(p) ? 2 : 1;
    for (let i = 0; i < n; i++) takeInput(sim, p);
    p.hurtT += DT;
    p.snared = Math.max(0, p.snared - DT);
    if (p.state === 'tumble') stepTumble(sim, p);
    else if (p.state === 'down') stepDowned(sim, p);
    recordTrail(sim, p);
  }
  separatePlayers(sim);
}

// When the host's page stumbles, steps of the guests pile up, and from then on everything they do
// would come late. While some are always left over, now and then two are taken instead of one,
// but never two with different buttons, or a short click would get lost.
function catchesUp(p) {
  p.spare = Math.min(p.spare, p.queue.length);
  if (++p.spareT < TICK_RATE / 2) return false;
  const yes = p.spare > 2 && p.queue[0].b === p.queue[1].b;
  if (yes || p.spare <= 2) Object.assign(p, { spare: Infinity, spareT: 0 });
  return yes;
}

function takeInput(sim, p) {
  if (p.queue.length) {
    p.input = p.queue.shift();
    p.lastSeq = p.input.seq;
    p.idle = 0;
  } else if (++p.idle > 10) {
    p.input = { ...p.input, mx: 0, mz: 0, b: 0 };
  }
  if (p.input.selN !== p.selN) selectSlot(sim, p, p.input.sel, p.input.selN);
  p.yaw = p.input.yaw;
  p.pitch = clamp(p.input.pitch, -1.55, 1.55);
  if (p.mods.mode === 'none') return;
  const wasAir = !p.body.ground;
  stepBody(p.body, p.input, p.mods, sim.world);
  if (!wasAir && !p.body.ground && p.body.vy > 2) sim.stat(p, 'jumps', 1);
  if (p.body.landed) onLanded(sim, p, p.body.landed);
  if (wasAir || p.body.ground) stepNoise(sim, p);
}

function selectSlot(sim, p, slot, times) {
  p.selN = times;
  if (slot === p.sel || slot < 0 || slot > KNIFE) return;
  p.sel = slot;
  p.eat = 0;
  p.gun.reload = 0;
  p.gun.cool = Math.max(p.gun.cool, DRAW_TIME);
  sim.event('select', { p: p.index, i: slot });
}

export function updateMods(sim, p) {
  const m = p.mods;
  const strong = !!sim.trophies.bear;
  m.mode = p.state === 'up' ? 'walk' : p.state === 'down' ? 'crawl' : 'none';
  m.speed = 1;
  m.noSprint = false;
  if (p.carry && !strong) {
    const load = sim.carryMass(p.carry);
    m.speed = load > 30 ? 0.52 : load > 10 ? 0.66 : 0.8;
    m.noSprint = load > 30;
  }
  if (p.eat > 0) m.speed *= 0.6;
  if (p.snared > 0) m.speed *= 0.45;
  m.jump = (sim.trophies.rabbit ? 1.38 : 1) * (p.carry && !strong ? 0.8 : 1);
  m.sprintBonus = sim.trophies.deer ? 1.15 : 1;
  m.sprintDrain = sim.trophies.deer ? 0.15 : 1;
  m.gravity = gravityOf(sim.mods, 'camper');
}

function stepNoise(sim, p) {
  const speed = Math.hypot(p.body.vx, p.body.vz);
  p.stepT -= DT;
  if (speed < 0.6 || !p.body.ground || p.stepT > 0) return;
  p.stepT = 0.33;
  const radius = p.body.crouch || p.state === 'down' ? NOISE.crouch : p.body.sprinting ? NOISE.sprint : NOISE.walk;
  makeNoise(sim, p.body.x, p.body.z, radius, 'step', p);
  sim.stat(p, 'steps', speed * 0.33);
}

function onLanded(sim, p, speed) {
  makeNoise(sim, p.body.x, p.body.z, NOISE.land + speed * 0.6, 'step', p);
  if (sim.trophies.rabbit || p.body.swimming) return;
  if (speed > 11.5) hurtPlayer(sim, p, (speed - 11.5) * 7 + 6, { by: 'fall' });
  if (speed > 13.5 && p.state === 'up') tumble(sim, p, 1.5);
}

// Voice arrives as a loudness number from each client. Only loud voices carry.
export function setLoudness(sim, p, level) {
  p.loud = clamp(level, 0, 1);
  if (p.loud > 0.1) sim.stat(p, 'loud', p.loud);
  if (p.loud > 0.25 && isAlive(p) && sim.tick % 8 === 0) {
    makeNoise(sim, p.body.x, p.body.z, NOISE.voice * p.loud, 'voice', p);
  }
}

export function hurtPlayer(sim, p, amount, { by = '', x = null, z = null, knock = 0, lift = 0, limp = 0 } = {}) {
  if (!p.online || p.state === 'dead' || p.state === 'bed' || sim.paused) return;
  if (knock) shove(sim, p, x, z, knock, lift);
  if (p.state === 'down') {
    p.timer -= amount * 0.12;
    return;
  }
  p.hp -= amount;
  p.hurtT = 0;
  p.eat = 0;
  p.lastHurtBy = by;
  sim.event('hurt', { p: p.index, n: Math.round(amount), by, x, z });
  if (p.hp <= 0) goDown(sim, p);
  else if (limp && p.state === 'up') tumble(sim, p, limp, x, z, knock);
}

export function shove(sim, p, x, z, power, lift = 0) {
  const dx = x === null ? -dirX(p.yaw) : p.body.x - x;
  const dz = z === null ? -dirZ(p.yaw) : p.body.z - z;
  const d = Math.hypot(dx, dz) || 1;
  p.body.vx += (dx / d) * power;
  p.body.vz += (dz / d) * power;
  if (lift) {
    p.body.vy = Math.max(p.body.vy, lift);
    p.body.ground = false;
  }
}

export function healPlayer(sim, p, amount) {
  p.hp = Math.min(maxHp(sim), p.hp + amount);
}

// Falls over for a moment, limbs everywhere, then gets up alone.
export function tumble(sim, p, seconds, x = null, z = null, power = 0) {
  if (p.state !== 'up') return;
  sim.dropCarried(p);
  p.state = 'tumble';
  sim.stat(p, 'falls', 1);
  p.timer = seconds;
  p.eat = 0;
  makeLimp(sim, p, x, z, power);
  sim.event('tumble', { p: p.index });
}

export function makeLimp(sim, p, x = null, z = null, power = 0) {
  if (p.limp) return;
  const b = p.body;
  p.limp = sim.physics.addBody({ capsule: [0.45, 0.24] }, 60, b.x, b.y + 0.95, b.z, { spinDrag: 1.6, friction: 0.9, bounce: 0.15 });
  let vx = b.vx;
  let vz = b.vz;
  if (x !== null && power) {
    const d = Math.hypot(b.x - x, b.z - z) || 1;
    vx = ((b.x - x) / d) * power;
    vz = ((b.z - z) / d) * power;
  }
  p.limp.setLinvel({ x: vx, y: Math.max(b.vy, 2.4), z: vz }, true);
  const spin = 3 + Math.min(5, power * 0.5);
  p.limp.setAngvel({ x: vz * 0.4 + sim.rng.range(-1, 1), y: sim.rng.range(-spin, spin) * 0.5, z: -vx * 0.4 + sim.rng.range(-1, 1) }, true);
}

export function dropLimp(sim, p) {
  if (!p.limp) return;
  sim.physics.removeBody(p.limp);
  p.limp = null;
}

function followLimp(p) {
  const at = p.limp.translation();
  const v = p.limp.linvel();
  const q = p.limp.rotation();
  p.body.x = clamp(at.x, -194, 194);
  p.body.y = at.y - 0.24;
  p.body.z = clamp(at.z, -194, SOUTH_END);
  p.body.vx = v.x;
  p.body.vy = v.y;
  p.body.vz = v.z;
  p.q.x = q.x;
  p.q.y = q.y;
  p.q.z = q.z;
  p.q.w = q.w;
  if (p.state !== 'dead') return;
  p.still = likeASack(p.limp, Math.hypot(v.x, v.y, v.z)) ? p.still + 1 : 0;
  if (p.still > 14 && !p.limp.isSleeping()) p.limp.sleep();
}

function stepTumble(sim, p) {
  p.timer -= DT;
  if (p.timer > 0) return;
  standUp(sim, p);
}

function standUp(sim, p) {
  dropLimp(sim, p);
  p.state = 'up';
  p.body.y = Math.max(p.body.y, sim.world.height(p.body.x, p.body.z)) + 0.05;
  p.body.vx = p.body.vy = p.body.vz = 0;
  p.body.ground = false;
  sim.event('stand', { p: p.index });
}

export function goDown(sim, p) {
  if (p.state === 'tumble') dropLimp(sim, p);
  sim.dropCarried(p);
  p.hp = 0;
  p.state = 'down';
  p.hold = null;
  p.gun.reload = 0;
  p.timer = DIFFICULTY[sim.difficulty].rescue;
  sim.stat(p, 'downs', 1);
  sim.event('down', { p: p.index });
  if (isSolo(sim) && p.soloRevives <= 0) p.timer = Math.min(p.timer, 3);
}

function stepDowned(sim, p) {
  const someoneUp = sim.playerList.some((o) => o !== p && mayComeHelp(o));
  const alone = isSolo(sim) && p.soloRevives > 0;
  // Nobody left to help: no need to lie there for a minute.
  if (!someoneUp && !alone) p.timer = Math.min(p.timer, 3);
  if (!p.helped) p.timer -= DT;
  p.helped = false;
  if (p.timer <= 0) die(sim, p);
}

export function die(sim, p) {
  dropLimp(sim, p);
  p.state = 'dead';
  p.hp = 0;
  p.timer = 0;
  p.body.vy = 0;
  makeLimp(sim, p);
  sim.event('died', { p: p.index });
}

// Back on their feet, by a friend's hands, the campfire, or the morning.
export function getUp(sim, p, hp) {
  if (p.carriedBy) sim.releaseBody(p); // which lets the body fall, so this comes first
  dropLimp(sim, p);
  p.state = 'up';
  p.hp = Math.min(maxHp(sim), hp);
  p.timer = 0;
  p.hold = null;
  p.body.y = Math.max(p.body.y, sim.world.height(p.body.x, p.body.z)) + 0.05;
  p.body.vx = p.body.vy = p.body.vz = 0;
  sim.event('stand', { p: p.index });
}

export function moveToTent(sim, p) {
  const spot = bedSide(sim, p.index);
  Object.assign(p.body, newBody(spot.x, spot.y, spot.z));
  p.yaw = spot.yaw;
  p.warp = (p.warp ?? 0) + 1; // tells the client to turn the camera as well
}

function recordTrail(sim, p) {
  const k = (sim.tick & 15) * 3;
  p.trail[k] = p.body.x;
  p.trail[k + 1] = p.body.y;
  p.trail[k + 2] = p.body.z;
}

// Campers bump into each other softly instead of standing inside one another.
function separatePlayers(sim) {
  const list = sim.playerList;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (!canAct(a) || !canAct(b)) continue;
      const dx = b.body.x - a.body.x;
      const dz = b.body.z - a.body.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.62 || Math.abs(a.body.y - b.body.y) > 1.2) continue;
      const push = (0.62 - d) * 3;
      const ux = d > 0.01 ? dx / d : 1;
      const uz = d > 0.01 ? dz / d : 0;
      a.body.vx -= ux * push;
      a.body.vz -= uz * push;
      b.body.vx += ux * push;
      b.body.vz += uz * push;
    }
  }
}

export function nearestPlayer(sim, x, z, test = isUp) {
  let best = null;
  let bestD = Infinity;
  for (const p of sim.playerList) {
    if (!test(p)) continue;
    const d = Math.hypot(p.body.x - x, p.body.z - z);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

export const heldStack = (p) => (p.sel < SLOTS ? p.slots[p.sel] : null);
export const holdsKnife = (p) => p.sel === KNIFE && !p.carry;
export const nearFire = (x, z, r) => Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z) < r;
export const tentCount = TENT_SPOTS.length;
export const eyeHeight = (p) => (p.state === 'down' ? 0.45 : p.body.crouch ? 1.05 : 1.58);
export const isSprintPressed = (p) => !!(p.input.b & BTN.SPRINT);
export const carriesBig = (p) => p.carry !== 0;
export const playerRadius = MOVE.radius;
export const ticks = (seconds) => Math.round(seconds * TICK_RATE);
export const slotDef = (stack) => ITEMS[stack.type];
