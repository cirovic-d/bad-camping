import { BOSSES } from '../../src/data/bosses.js';
import { dirX, dirZ } from '../../src/sim/math.js';

// What a camper believes about the creature's next move, from the picture they have of it.
// Each threat answers one question: would I be hit if I moved like this, give or take `slack`?

export const LAG = 0.35; // seconds a mediocre player needs to react
export const LAG_TICKS = 11;

const THROWS = new Set(['lift', 'rummage', 'heave']);

const copy = (list, keys) => list.map((o) => Object.fromEntries(keys.map((k) => [k, o[k]])));

export function snap(boss) {
  if (!boss) return null;
  const { id, type, x, y, z, yaw, act, t, dur, acts, hidden, weak, phase, stance } = boss;
  return {
    id, type, x, y, z, yaw, act, t, dur, acts, hidden, weak, phase, stance,
    to: boss.to ? { ...boss.to } : null, aim: boss.aim ? { x: boss.aim.x, z: boss.aim.z } : null, marks: THROWS.has(boss.act) && boss.marks ? copy(boss.marks, ['x', 'z']) : null, tree: boss.tree ? { x: boss.tree.x, z: boss.tree.z } : null,
    shots: copy(boss.shots, ['x', 'y', 'z', 'vx', 'vy', 'vz', 'g', 'r', 'damage']), zones: copy(boss.zones, ['x', 'z', 'r', 'dps']),
    minions: copy(boss.minions, ['x', 'z', 'yaw', 'wait', 't']), target: boss.target?.index ?? -1, guest: boss.guest?.index ?? -1,
  };
}

// where: (seconds from now) => point the camper would be at.
const circle = (x, z, r, t, damage, low = false) => ({
  t, damage, low, at: { x, z },
  hits: (where, slack = 0) => {
    const p = where(Math.max(0, t));
    return Math.hypot(p.x - x, p.z - z) < r + slack;
  },
});

// Something that comes along a line and hits whoever is near it when it passes.
function lane(x, z, yaw, half, reach, speed, wait, damage) {
  const fx = dirX(yaw);
  const fz = dirZ(yaw);
  return {
    t: wait, damage, low: false, at: { x, z },
    hits: (where, slack = 0) => {
      for (let t = Math.max(0, wait); t < wait + 1.5; t += 0.1) {
        const p = where(t);
        const along = (p.x - x) * fx + (p.z - z) * fz;
        const run = speed === Infinity ? reach : (t - wait) * speed;
        if (along < -1 || along > reach || Math.abs((p.x - x) * fz - (p.z - z) * fx) > half + slack) continue;
        if (speed === Infinity ? t - wait < 0.1 : Math.abs(along - run) < 1.8) return true;
      }
      return false;
    },
  };
}

// Something thrown at a spot that has been chosen already. It is low enough to hit on the last
// metres before the spot too.
function landing(b, m, half, speed, wait, damage) {
  const d = Math.hypot(m.x - b.x, m.z - b.z) || 1;
  const fx = (m.x - b.x) / d;
  const fz = (m.z - b.z) / d;
  const t = wait + d / speed;
  return {
    t, damage, low: false, at: m,
    hits: (where, slack = 0) => [-0.3, -0.15, 0, 0.15].some((k) => {
      const p = where(Math.max(0, t + k));
      const along = (p.x - b.x) * fx + (p.z - b.z) * fz;
      return Math.abs((p.x - b.x) * fz - (p.z - b.z) * fx) < half + slack && along > d - 4.5 && along < d + 1.5;
    }),
  };
}

// The aim follows until `lock` seconds from now. After that only sidesteps help.
const tracked = (x, z, half, reach, lock, t, damage) => ({
  t, damage, low: false, at: { x, z },
  hits: (where, slack = 0) => {
    const a = where(Math.max(0, lock));
    const b = where(Math.max(0, t));
    const d = Math.hypot(a.x - x, a.z - z) || 1;
    if (d > reach + 1) return false;
    return Math.abs(((b.x - a.x) * (a.z - z) - (b.z - a.z) * (a.x - x)) / d) < half + slack;
  },
});

function flying(s) {
  return {
    t: 0, damage: s.damage, low: false, at: s,
    hits: (where, slack = 0) => {
      for (let t = 0.05; t < 1.1; t += 0.07) {
        const p = where(t);
        const y = s.y + s.vy * t - 0.5 * s.g * t * t;
        if (Math.hypot(p.x - s.x - s.vx * t, p.z - s.z - s.vz * t) < s.r + 0.42 + slack && y > p.y - s.r && y < p.y + 1.9 + s.r) return true;
      }
      return false;
    },
  };
}

const TELLS = {
  leap: (b, def, left) => [circle(b.to.x, b.to.z, def.leap.r + 0.4, left, def.leap.damage, true)],
  tremble: (b, def, left) => [circle(b.x, b.z, def.burst.r + 0.4, left, def.burst.damage)],
  kickup: (b, def, left) => [circle(b.x, b.z, def.kick.r + 0.4, left, def.kick.damage)],
  gape: (b, def, left) => aimed(b, def.tongue, left, 0.32, 26),
  reach: (b, def, left) => aimed(b, def.grab, left, 0.32, def.grab.damage),
  swell: (b, def, left) => (left < 1.4 ? [circle(b.x, b.z, def.croak.r + 0.3, left, def.croak.damage)] : []),
  paw: (b, def, left) => run(b, def.charge, left, 0.18),
  snort: (b, def, left) => run(b, def.rush, left, 0),
  charge: (b, def) => {
    const c = def.charge ?? def.rush;
    return [lane(b.x, b.z, b.yaw, def.radius + 1.1, 24, c.speed, 0, c.damage)];
  },
  lower: (b, def, left) => [circle(b.x + dirX(b.yaw) * 1.2, b.z + dirZ(b.yaw) * 1.2, def.sweep.r - 0.3, left, def.sweep.damage)],
  rear: (b, def, left) => [circle(b.x, b.z, def.stomp.r + 0.4, left, def.stomp.damage, true)],
  swipeup: (b, def, left) => [circle(b.x + dirX(b.yaw) * 1.1, b.z + dirZ(b.yaw) * 1.1, def.swipe.r - 0.3, left, def.swipe.damage)],
  lift: (b, def, left) => (b.marks ?? []).map((m) => landing(b, m, def.log.r + 0.7, def.log.speed, left, def.log.damage)),
  rummage: (b, def, left) => (b.marks ?? []).map((m) => landing(b, m, 1.1, def.junk.speed, left, def.junk.damage)),
  heave: (b, def, left) => (b.marks ?? []).map((m) => circle(m.x, m.z, def.vomit.r + 0.4, left, 9)),
  push: (b, def, left) => [tracked(b.tree?.x ?? b.x, b.tree?.z ?? b.z, def.topple.width + 0.4, def.topple.reach, left, left + 0.75, def.topple.damage)],
  eyes: (b, def, left) => (b.aim ? [circle(b.aim.x, b.aim.z, def.dive.r + 0.8, left + 0.7, def.dive.damage)] : []),
  dive: (b, def, left) => [circle(b.aim.x, b.aim.z, def.dive.r + 0.5, left, def.dive.damage)],
  inhale: (b, def, left) => [circle(b.x, b.z, def.screech.r + 0.4, left, def.screech.damage)],
};

function aimed(b, attack, left, share, damage) {
  const lock = left - b.dur * share;
  if (lock > 0) return [tracked(b.x, b.z, attack.width + 0.45, attack.range, lock, left, damage)];
  return [lane(b.x, b.z, b.yaw, attack.width + 0.45, attack.range, Infinity, left, damage)];
}

function run(b, attack, left, share) {
  const lock = left - b.dur * share;
  if (lock > 0.05) return [tracked(b.x, b.z, BOSSES[b.type].radius + 1.0, 26, lock, left + 0.5, attack.damage)];
  return [lane(b.x, b.z, b.yaw, BOSSES[b.type].radius + 1.0, 26, attack.speed, Math.max(0, left), attack.damage)];
}

// b: what the camper saw LAG seconds ago. Everything is carried forward to the present.
// judge: how well the camper guesses how far an attack reaches, 1 is exact.
export function threatsFrom(b, blind, judge = 1) {
  const def = judged(BOSSES[b.type], judge);
  const list = [];
  if (!blind) {
    const now = b.act === 'charge' ? moved(b, (def.charge ?? def.rush).speed * LAG) : b;
    list.push(...(TELLS[b.act]?.(now, def, b.t - LAG) ?? []));
  }
  if (b.act === 'ridge') {
    const { x, z } = moved(b, def.ridge.speed * LAG);
    list.push({ t: 0, damage: 14, low: false, at: { x, z }, hits: (where) => [0.3, 0.6, 0.9].some((t) => Math.hypot(where(t).x - x - dirX(b.yaw) * def.ridge.speed * t, where(t).z - z - dirZ(b.yaw) * def.ridge.speed * t) < 2.4) });
  }
  for (const s of b.shots) {
    const x = s.x + s.vx * LAG;
    const z = s.z + s.vz * LAG;
    const vy = s.vy - s.g * LAG;
    list.push(flying({ ...s, x, z, y: s.y + s.vy * LAG - 0.5 * s.g * LAG * LAG, vy }));
  }
  for (const z of b.zones) list.push({ t: 0, damage: 9, low: false, at: z, hits: (where) => [0.2, 0.5, 0.9].some((t) => Math.hypot(where(t).x - z.x, where(t).z - z.z) < z.r + 0.2) });
  for (const g of b.minions) {
    if (g.wait && g.t > 0.6) continue;
    list.push(lane(g.x, g.z, g.yaw, 1.4, 24, def.call.speed, 0, def.call.damage));
  }
  return list;
}

const cache = new Map();
function judged(def, share) {
  const step = Math.round(share * 20) / 20;
  const key = `${def.hp}${def.speed}${def.radius}${step}`;
  if (!cache.has(key)) {
    const out = { ...def };
    for (const k in def) {
      if (!def[k] || typeof def[k] !== 'object' || Array.isArray(def[k])) continue;
      out[k] = { ...def[k] };
      for (const size of ['r', 'width', 'range']) if (out[k][size]) out[k][size] *= step;
    }
    cache.set(key, out);
  }
  return cache.get(key);
}

const moved = (b, d) => ({ ...b, x: b.x + dirX(b.yaw) * d, z: b.z + dirZ(b.yaw) * d });

// Seconds until something that a jump would clear, or null.
export function jumpable(threats) {
  const low = threats.find((t) => t.low && t.t < 0.9);
  return low ? low.t : null;
}
