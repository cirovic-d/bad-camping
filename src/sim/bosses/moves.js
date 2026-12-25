import { DT } from '../../config.js';
import { DIFFICULTY } from '../../data/difficulty.js';
import { SOUTH_END } from '../../data/map.js';
import { clamp, turnToward, yawTo, dirX, dirZ } from '../math.js';
import { pushOut } from '../world/colliders.js';
import { borderRise } from '../world/height.js';
import { waterLevel } from '../world/world.js';
import { hurtPlayer, isUp } from '../players.js';

// The building blocks that creatures make their attacks from.

export function setAct(boss, act, seconds) {
  boss.act = act;
  boss.t = seconds;
  boss.dur = Math.max(0.01, seconds);
  boss.acts++;
}

// A breather between two attacks. The more people there are, the shorter it gets.
export function pause(boss, act, seconds) {
  setAct(boss, act, seconds * boss.tempo);
}

// The moments when the weak spot can be reached.
export function open(boss, act, seconds) {
  boss.weak = true;
  setAct(boss, act, seconds * boss.opening);
}

// Most of a group gets something thrown at them, so nobody can count on being overlooked.
export function pickTargets(sim, boss) {
  const first = boss.target;
  if (!first) return [];
  const others = sim.rng.shuffle(fighters(sim).filter((p) => p !== first && distTo(boss, p) < 40));
  return [first, ...others.slice(0, Math.floor(boss.crowd / 2))];
}

// A warning before an attack. Its length depends on the difficulty.
export function warn(sim, boss, act, seconds) {
  setAct(boss, act, sim.windup(seconds));
  sim.event('warn', { act, type: boss.type, x: boss.x, y: boss.y, z: boss.z });
}

export const fighters = (sim) => sim.playerList.filter(isUp);

export const distTo = (boss, p) => Math.hypot(p.body.x - boss.x, p.body.z - boss.z);

// Mostly the nearest player, sometimes another one, so that nobody can relax.
export function pickTarget(sim, boss) {
  const list = fighters(sim).filter((p) => distTo(boss, p) < 70);
  if (!list.length) return null;
  list.sort((a, b) => distTo(boss, a) - distTo(boss, b));
  return sim.rng.chance(0.62) ? list[0] : sim.rng.pick(list);
}

export function faceTarget(boss, x, z, rate) {
  boss.yaw = turnToward(boss.yaw, yawTo(boss.x, boss.z, x, z), rate * DT);
}

let bx = 0;
let bz = 0;
let by = 0;
let br = 0;
let struck = null;

function meetSolid(col) {
  if (col.y1 <= by + 0.7 || col.y0 >= by + 2) return;
  const p = pushOut(col, bx, bz, br);
  if (!p.hit) return;
  bx += p.x;
  bz += p.z;
  if (!struck || col.y1 - col.y0 > struck.y1 - struck.y0) struck = col;
}

// Moves over the ground and reports the solid thing it ran into, if any.
export function moveBoss(sim, boss, vx, vz) {
  bx = boss.x + vx * DT;
  bz = boss.z + vz * DT;
  by = boss.y;
  br = boss.radius * 0.7;
  struck = null;
  sim.world.colliders.forNear(bx, bz, br + 0.2, meetSolid);
  if (borderRise(bx, bz) > 3) {
    struck = struck ?? { rock: true, y0: 0, y1: 9 };
    bx = boss.x;
    bz = boss.z;
  }
  boss.x = clamp(bx, -184, 184);
  boss.z = clamp(bz, -184, SOUTH_END);
  boss.vx = vx;
  boss.vz = vz;
  return struck;
}

const FEELERS = [1.4, 2.8, 4.2]; // metres ahead that it looks at
const BENDS = [0.45, 0.9, 1.35, 1.9];

function clearAhead(sim, boss, yaw, far) {
  by = boss.y;
  br = boss.radius * 0.75;
  for (const d of FEELERS) {
    if (d > far) return true;
    bx = boss.x + dirX(yaw) * d;
    bz = boss.z + dirZ(yaw) * d;
    struck = null;
    sim.world.colliders.forNear(bx, bz, br + 0.2, meetSolid);
    if (struck || borderRise(bx, bz) > 3) return false;
  }
  return true;
}

// Bends round trunks and walls instead of leaning on them, and keeps to the side it chose.
function wayRound(sim, boss, x, z) {
  const yaw = yawTo(boss.x, boss.z, x, z);
  const far = Math.hypot(x - boss.x, z - boss.z);
  if (clearAhead(sim, boss, yaw, far)) return yaw;
  const side = boss.bend || 1;
  for (const bend of BENDS) {
    for (const s of [side, -side]) {
      if (!clearAhead(sim, boss, yaw + bend * s, far)) continue;
      boss.bend = s;
      return yaw + bend * s;
    }
  }
  return yaw;
}

export function walkTo(sim, boss, x, z, speed, turn = 2.6) {
  boss.yaw = turnToward(boss.yaw, wayRound(sim, boss, x, z), turn * DT);
  return moveBoss(sim, boss, dirX(boss.yaw) * speed, dirZ(boss.yaw) * speed);
}

export function standBoss(sim, boss) {
  const water = waterLevel(boss.x, boss.z);
  boss.y = Math.max(sim.world.height(boss.x, boss.z), water - 0.9);
}

const hurtFactor = (sim) => DIFFICULTY[sim.difficulty].damage;

// Hits everyone standing in a circle. low: a jump clears it.
export function areaHit(sim, boss, x, z, r, damage, { knock = 6, lift = 3, limp = 0, low = false } = {}) {
  let hits = 0;
  for (const p of sim.playerList) {
    if (!p.online || (p.state !== 'up' && p.state !== 'down')) continue;
    if (Math.hypot(p.body.x - x, p.body.z - z) > r + 0.25) continue;
    if (low && p.body.y > sim.world.height(p.body.x, p.body.z) + 0.55 && !p.body.ground) continue;
    if (Math.abs(p.body.y - boss.y) > 5) continue;
    hurtPlayer(sim, p, damage * hurtFactor(sim), { by: boss.type, x, z, knock, lift, limp });
    hits++;
  }
  return hits;
}

// Hits the first player within `width` of a line from the boss, up to `range` away.
export function firstOnLine(sim, boss, yaw, range, width) {
  let best = null;
  let bestT = range;
  for (const p of fighters(sim)) {
    const dx = p.body.x - boss.x;
    const dz = p.body.z - boss.z;
    const t = dx * dirX(yaw) + dz * dirZ(yaw);
    if (t < 0 || t > bestT) continue;
    if (Math.abs(dx * dirZ(yaw) - dz * dirX(yaw)) > width + 0.3) continue;
    best = p;
    bestT = t;
  }
  return best;
}

// Swings at everything in front of it.
export function arcHit(sim, boss, r, damage, { knock = 7, limp = 0, half = 1.15 } = {}) {
  let hits = 0;
  for (const p of sim.playerList) {
    if (!p.online || (p.state !== 'up' && p.state !== 'down')) continue;
    const d = distTo(boss, p);
    if (d > r + 0.3 || Math.abs(p.body.y - boss.y) > 2.6) continue;
    const off = Math.abs(yawDiff(boss.yaw, yawTo(boss.x, boss.z, p.body.x, p.body.z)));
    if (off > half && d > 1.2) continue;
    hurtPlayer(sim, p, damage * hurtFactor(sim), { by: boss.type, x: boss.x, z: boss.z, knock, lift: 3, limp });
    hits++;
  }
  return hits;
}

const yawDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Things the creature throws. Clients fly them by the same arithmetic. Shots that share a
// `volley` set hurt each camper only once.
export function shoot(sim, boss, shot) {
  const s = { id: sim.newId(), life: 5, g: 9, r: 0.6, knock: 5, ...shot };
  boss.shots.push(s);
  sim.event('bossShot', { id: s.id, k: s.k, x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, g: s.g });
  return s;
}

// Velocity that lands a thrown thing on a point.
export function aimShot(from, x, y, z, speed, g) {
  const dx = x - from.x;
  const dz = z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  const t = d / speed;
  return { vx: (dx / d) * speed, vy: (y - from.y) / t + 0.5 * g * t, vz: (dz / d) * speed };
}

export function stepShots(sim, boss) {
  for (let i = boss.shots.length - 1; i >= 0; i--) {
    const s = boss.shots[i];
    s.vy -= s.g * DT;
    s.x += s.vx * DT;
    s.y += s.vy * DT;
    s.z += s.vz * DT;
    s.life -= DT;
    const p = fighters(sim).find((o) => Math.hypot(o.body.x - s.x, o.body.z - s.z) < s.r + 0.3 && s.y > o.body.y - s.r && s.y < o.body.y + 1.8 + s.r && !s.volley?.has(o));
    s.volley?.add(p);
    if (p) hurtPlayer(sim, p, s.damage * hurtFactor(sim), { by: boss.type, x: s.x - s.vx, z: s.z - s.vz, knock: s.knock, lift: 2, limp: s.limp ?? 0 });
    if (!p && s.y > sim.world.height(s.x, s.z) && s.life > 0) continue;
    boss.shots.splice(i, 1);
    sim.event('bossShotEnd', { id: s.id, k: s.k, x: s.x, y: s.y, z: s.z, hit: !!p });
    s.onEnd?.(s);
  }
}

export function stepZones(sim, boss) {
  for (let i = boss.zones.length - 1; i >= 0; i--) {
    const z = boss.zones[i];
    z.t -= DT;
    if (z.t <= 0) {
      boss.zones.splice(i, 1);
      continue;
    }
    if (sim.tick % 15 !== 0) continue;
    for (const p of fighters(sim)) {
      if (Math.hypot(p.body.x - z.x, p.body.z - z.z) > z.r) continue;
      hurtPlayer(sim, p, z.dps * 0.5 * hurtFactor(sim), { by: boss.type });
      p.snared = 0.6;
    }
  }
}

// Where a player will be, so that running in a straight line is not a free dodge.
export function lead(p, seconds, share = 0.5) {
  return { x: p.body.x + p.body.vx * seconds * share, z: p.body.z + p.body.vz * seconds * share };
}

// A leap through the air to a point, then a slam. Returns true on the tick it lands.
export function startLeap(boss, x, z, air) {
  boss.from = { x: boss.x, y: boss.y, z: boss.z };
  boss.to = { x: clamp(x, -178, 178), z: clamp(z, -178, SOUTH_END) };
  boss.air = air;
}

export function stepLeap(sim, boss, height = 5) {
  const k = clamp(1 - boss.t / boss.dur, 0, 1);
  boss.x = boss.from.x + (boss.to.x - boss.from.x) * k;
  boss.z = boss.from.z + (boss.to.z - boss.from.z) * k;
  const ground = sim.world.height(boss.x, boss.z);
  boss.y = Math.max(ground, boss.from.y + (sim.world.height(boss.to.x, boss.to.z) - boss.from.y) * k + Math.sin(k * Math.PI) * height);
  if (boss.t > 0) return false;
  standBoss(sim, boss);
  sim.event('slam', { x: boss.x, y: boss.y, z: boss.z, type: boss.type });
  return true;
}
