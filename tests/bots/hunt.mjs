import { ANIMALS } from '../../src/data/animals.js';
import { ITEMS, itemPrice } from '../../src/data/items.js';
import { LAKE, PLACES, SWAMP } from '../../src/data/map.js';
import { WEAPONS } from '../../src/data/weapons.js';
import { dirX, dirZ } from '../../src/sim/math.js';
import { eyeHeight } from '../../src/sim/players.js';
import { isBig, roomFor } from '../../src/sim/inventory.js';
import { raycastWorld } from '../../src/sim/world/raycast.js';
import { onCounter } from '../../src/sim/vendor.js';
import * as chores from './chores.mjs';

// Finding, sneaking up on, shooting and cutting up animals, and picking up what lies about.

// see: metres at which a person notices the animal. sneak: from here on they crouch.
// shoot: how close they want to be with a pistol.
const KNOW = {
  rabbit: { see: 27, sneak: 17, shoot: 10 }, frog: { see: 15, sneak: 9, shoot: 6 }, pheasant: { see: 27, sneak: 16, shoot: 10 },
  fox: { see: 32, sneak: 24, shoot: 17 }, deer: { see: 50, sneak: 36, shoot: 23 }, boar: { see: 40, sneak: 26, shoot: 17 },
  wolf: { see: 34, sneak: 0, shoot: 16 }, owl: { see: 30, sneak: 20, shoot: 14 }, bat: { see: 12, sneak: 0, shoot: 6 },
  unicorn: { see: 70, sneak: 52, shoot: 25 },
};
const PULL = 0.28; // seconds between two aimed shots
export const ARM = 2.8; // metres from which a thing can be picked up, also from between two trees

const round = (c, n, k) => Array.from({ length: n }, (_, i) => ({ x: c.x + Math.cos((i / n) * 6.283) * c.rx * k, z: c.z + Math.sin((i / n) * 6.283) * c.rz * k }));
const spots = (...ids) => ids.map((id) => PLACES[id]);
const HABITAT = {
  rabbit: spots('stump', 'oak', 'oldcamp', 'circle', 'ruin', 'tower', 'road', 'giant'),
  frog: [...round(LAKE, 9, 1.12), ...round(SWAMP, 7, 1.0)],
  deer: spots('stump', 'oak', 'oldcamp', 'circle', 'tower', 'ruin', 'giant', 'wreck', 'lightning', 'cave'),
  any: [...spots('stump', 'oak', 'oldcamp', 'circle', 'tower', 'ruin', 'giant', 'wreck', 'lightning', 'cave', 'ridge'), { x: -20, z: 70 }, { x: 60, z: 60 }, { x: -90, z: -20 }, { x: 80, z: -70 }, { x: -20, z: -90 }],
};

export const know = (type) => KNOW[type] ?? KNOW.fox;

export function nearest(me, types, reach = 1) {
  let best = null;
  let bestD = Infinity;
  for (const a of me.sim.animals.values()) {
    if (!types.includes(a.type) || a.gone || me.skip.has(a.id)) continue;
    const d = me.dist(a);
    if (d < know(a.type).see * reach && d < bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}

// The gun to use on something `d` metres away, or -1 for the knife.
export function gunFor(me, d) {
  let best = -1;
  let bestV = 0;
  for (const { s, i } of me.guns()) {
    if (me.ammoFor(s) <= 0) continue;
    const w = WEAPONS[s.type];
    const v = w.damage * w.pellets * (d > w.falloff[0] ? 0.4 : 1) * (s.type === 'shotgun' && d > 12 ? 0.2 : 1);
    if (v > bestV) {
      best = i;
      bestV = v;
    }
  }
  return best;
}

// Nobody shoots at a rabbit with a cannon: for small prey the quietest gun that needs two hits
// at most, because every shot frightens whatever else is near.
function huntingGun(me, d, a) {
  if (a.hp > 40) return gunFor(me, d);
  let best = null;
  for (const { s, i } of me.guns()) {
    const w = WEAPONS[s.type];
    if (me.ammoFor(s) <= 0 || w.damage * 2 < a.hp || (best && w.noise >= best.noise)) continue;
    best = { i, noise: w.noise };
  }
  return best?.i ?? gunFor(me, d);
}

export function inSight(me, x, y, z) {
  const eye = me.p.body.y + eyeHeight(me.p);
  const dx = x - me.x;
  const dy = y - eye;
  const dz = z - me.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  const hit = raycastWorld(me.sim.world, me.x, eye, me.z, dx / d, dy / d, dz / d, d);
  return !hit.hit || hit.t > d - 0.4;
}

const alive = (me, a) => me.sim.animals.has(a.id) && !a.gone;

// Sneaks up on an animal and does what it can. True when the animal is dead.
export function* stalk(me, a, seconds = 45) {
  const { sim } = me;
  const k = know(a.type);
  const limit = sim.tick + seconds * 30;
  let path = null;
  let goal = null;
  let step = 0;
  let ends = 0;
  while (sim.tick < limit) {
    if (!sim.animals.has(a.id)) return true;
    const d = me.dist(a);
    if (a.gone || d > k.see * (me.human ? 1.7 : 3.5)) return false;
    const gun = huntingGun(me, d, a);
    const long = gun >= 0 && WEAPONS[me.p.slots[gun].type].falloff[0] > 60;
    const reach = gun < 0 ? 1.7 : k.shoot * (long ? 2 : me.p.slots[gun].type === 'shotgun' ? 0.6 : 1);
    const running = Math.hypot(a.vx, a.vz) > 3;
    if (d < reach || (gun >= 0 && running && d < reach * 1.9)) {
      if (gun < 0) yield* stab(me, a);
      else if (inSight(me, a.x, a.y + ANIMALS[a.type].body[0], a.z)) yield* fire(me, a, gun);
      else yield* me.straight(a.x, a.z, 0.5, 0.5);
      continue;
    }
    if (gun < 0 && running && d > 6) return false;
    if (!path || step >= path.length || Math.hypot(goal.x - a.x, goal.z - a.z) > 2 + d * 0.12) {
      path = me.nav.path(me.x, me.z, a.x, a.z);
      goal = { x: a.x, z: a.z };
      step = 0;
      if (!path) return false;
    }
    const at = path[step];
    if (Math.hypot(at[0] - me.x, at[1] - me.z) < 0.6) {
      // The way may end short of an animal in a corner nobody can reach.
      if (++step >= path.length && ++ends > 4) return false;
      yield;
      continue;
    }
    me.head(at[0], at[1], d < k.sneak ? 'crouch' : me.pace('sprint'));
    yield;
  }
  return false;
}

function* stab(me, a) {
  me.knife();
  me.lookAt(a.x, a.y + ANIMALS[a.type].body[0], a.z);
  me.go = { x: (a.x - me.x) / (me.dist(a) || 1), z: (a.z - me.z) / (me.dist(a) || 1) };
  me.press('SPRINT');
  if (me.p.sel === 6 && me.sim.tick % 14 === 0) me.press('FIRE');
  yield;
}

// One aimed shot at something that may be moving. Four in ten go wide, or fewer up close.
function* fire(me, a, slot) {
  const { p, sim } = me;
  const def = ANIMALS[a.type];
  for (let i = 0; i < 40 && alive(me, a); i++) {
    const ready = me.hand(slot);
    const d = Math.max(1, me.dist(a));
    const at = { x: a.x + a.vx * 0.06, y: a.y + def.body[0] * a.size, z: a.z + a.vz * 0.06 };
    me.lookAt(at.x, at.y, at.z);
    if (d > 5) me.press('ALT');
    const stack = p.slots[slot];
    if (!stack) return;
    const steady = me.aimError(at) < Math.max(0.012, (def.body[2] / d) * 0.6);
    if (ready && steady && p.gun.reload <= 0 && sim.tick >= (me.nextPull ?? 0)) {
      if (me.rng.chance(d > 6 ? 0.38 : 0.2)) me.flick = { yaw: (me.rng.chance(0.5) ? 1 : -1) * (0.05 + 1.1 / d), pitch: 0.4 / d };
      me.press('FIRE');
      me.nextPull = sim.tick + Math.ceil(Math.max(PULL, WEAPONS[stack.type].rate) * 30) + me.rng.int(0, 3);
      yield;
      return;
    }
    yield;
  }
}

// Cuts up a carcass and pockets what falls out of it.
export function* dress(me, carcass) {
  const { sim } = me;
  if (!sim.things.has(carcass.id) || carcass.holder) return false;
  if (!(yield* me.walk(carcass.x, carcass.z, { near: 1.7, how: 'sprint', patience: 25, until: () => !sim.things.has(carcass.id) }))) return false;
  for (let i = 0; i < 12 && !me.knife(); i++) yield;
  yield* me.turnTo(carcass.x, carcass.y, carcass.z, 0.2);
  yield* me.wait(me.took(0.05, 0.5));
  if (!(yield* me.hold('harvest', carcass.id, 1.3))) return false;
  yield* me.wait(0.6);
  yield* gather(me, 4);
  return true;
}

export function carcassNear(me, reach, type = null) {
  let best = null;
  for (const t of me.sim.things.values()) {
    if (t.kind !== 'carcass' || t.holder || me.skip.has(t.id) || (type && t.animal !== type)) continue;
    const d = me.dist(t);
    if (d < reach && (!best || d < best.d)) best = { t, d };
  }
  return best?.t ?? null;
}

// Worth the trouble: anything wanted for a story, and whatever brings a few coins.
export function tempting(me, t) {
  if (t.kind !== 'item' || t.holder || t.body || me.skip.has(t.id) || onCounter(me.sim, t) || me.team.liesRight(t)) return false;
  const def = ITEMS[t.stack.type];
  if (def.keep || me.team.wants(t.stack)) return true;
  if (isBig(t.stack.type)) return false;
  return itemPrice(t.stack) * t.stack.n >= 4;
}

export function somethingLies(me, reach) {
  for (const t of me.sim.things.values()) if (me.dist(t) < reach && tempting(me, t) && roomFor(me.p.slots, t.stack)) return true;
  return false;
}

// Picks up everything tempting within `reach` metres. False when the pockets are full.
export function* gather(me, reach) {
  const { sim, p } = me;
  for (let guard = 0; guard < 24; guard++) {
    let best = null;
    for (const t of sim.things.values()) {
      const d = me.dist(t);
      if (d < reach && (!best || d < best.d) && tempting(me, t)) best = { t, d };
    }
    if (!best) return true;
    const { t } = best;
    if (roomFor(p.slots, t.stack) === 0 && ITEMS[t.stack.type].kind !== 'page' && !makeRoom(me, t.stack)) {
      if (me.team.wants(t.stack) || (chores.isOpen(sim) && me.team.roomy(me))) return false;
      me.shun(t.id, 90); // nowhere to put it
      continue;
    }
    if (!(yield* me.walk(t.x, t.z, { near: 1.9, patience: 20, until: () => !sim.things.has(t.id) })) && me.dist(t) > ARM) {
      me.skip.add(t.id);
      continue;
    }
    if (!sim.things.has(t.id)) continue;
    yield* me.turnTo(t.x, t.y, t.z, 0.2);
    yield* me.wait(me.took(0.05, 0.4));
    if (sim.things.has(t.id) && !me.say({ c: 'pick', id: t.id })) me.skip.add(t.id);
    yield* me.wait(0.15);
  }
  return true;
}

// Drops the cheapest thing for something better.
function makeRoom(me, stack) {
  const { p } = me;
  const worth = (s) => (ITEMS[s.type].keep || me.team.wants(s) || s.st === 'cooked' ? Infinity : itemPrice(s) * s.n);
  let worst = -1;
  for (let i = 0; i < p.slots.length; i++) if (p.slots[i] && (worst < 0 || worth(p.slots[i]) < worth(p.slots[worst]))) worst = i;
  const value = ITEMS[stack.type].keep || me.team.wants(stack) ? 500 : itemPrice(stack) * stack.n;
  if (worst < 0 || worth(p.slots[worst]) >= value) return false;
  me.hand(worst);
  p.sel = me.sel; // it takes no time worth simulating
  return me.say({ c: 'drop', all: true });
}

// Walks about until one of the animals turns up, then goes after it. done: says when it is enough.
export function* hunt(me, types, seconds = 150, done = () => false) {
  const { sim, team } = me;
  const limit = sim.tick + seconds * 30;
  const list = HABITAT[types[0]] ?? HABITAT.any;
  const sight = me.human ? 1 : 2.2;
  let got = 0;
  while (sim.tick < limit) {
    const body = carcassNear(me, 26);
    if (body) {
      if (!(yield* dress(me, body))) me.skip.add(body.id);
      got++;
      continue;
    }
    if (!(yield* gather(me, 15))) return got > 0;
    const prey = nearest(me, types, sight);
    if (prey) {
      if (!(yield* stalk(me, prey))) me.shun(prey.id, 20);
      continue;
    }
    if (done()) return true;
    const at = team.lookout(me, list, types);
    const near = Math.min(9, at.r ?? 9);
    const seen = () => sim.tick > limit || (sim.tick % 5 === 0 && (nearest(me, types, sight) || carcassNear(me, 20) || somethingLies(me, 14)));
    if (!(yield* me.walk(at.x, at.z, { near, patience: 60, until: seen })) && at.id) me.shun(at.id, 40);
    yield;
  }
  return got > 0;
}

// Looks round one place for things people left behind.
export function* sweep(me, id) {
  const { sim } = me;
  const at = PLACES[id];
  const see = me.human ? 16 : 24;
  const found = () => sim.tick % 5 === 0 && somethingLies(me, see);
  yield* me.walk(at.x, at.z, { near: Math.min(8, at.r * 0.6), patience: 90, until: found });
  if (!(yield* gather(me, see))) return false;
  if (!(yield* me.walk(at.x, at.z, { near: Math.min(8, at.r * 0.6), patience: 90 }))) return false;
  for (let i = 0; i < 4; i++) {
    if (!(yield* gather(me, see))) return false;
    const a = me.rng.next() * 6.28;
    yield* me.walk(at.x + Math.cos(a) * at.r * 0.7, at.z + Math.sin(a) * at.r * 0.7, { near: 2, patience: 12, until: found });
  }
  return yield* gather(me, see);
}

// ---- animals that fight back. One tick at a time.

const HOSTILE = new Set(['wolf', 'boar', 'centaur', 'cerberus']);
const DANGEROUS = new Set(['windup', 'charge', 'lunge', 'thrust']);

function angryAt(me, a) {
  if (a.type === 'cerberus') return a.angry;
  if (a.type === 'centaur') return !a.calm;
  return a.foe === me.p || a.anger > 0 || (a.foe && a.type === 'wolf');
}

export function attacker(me) {
  let best = null;
  for (const a of me.sim.animals.values()) {
    if (!HOSTILE.has(a.type) || a.gone || a.state === 'flee' || a.state === 'content') continue;
    const angry = angryAt(me, a);
    const d = me.dist(a);
    if (me.skip.has(a.id) && !(DANGEROUS.has(a.state) && d < 9)) continue;
    if (angry && d < (a.type === 'wolf' ? 13 : 24) && (!best || d < best.d)) best = { a, d };
  }
  return best?.a ?? null;
}

export function skirmish(me, a) {
  const { p, sim } = me;
  const def = ANIMALS[a.type];
  const d = Math.max(0.1, me.dist(a));
  const ux = (me.x - a.x) / d;
  const uz = (me.z - a.z) / d;
  const gun = gunFor(me, d);
  if (sim.tick % 15 === 0) {
    // Nobody waits forever for something behind a wall.
    me.blind = inSight(me, a.x, a.y + def.body[0], a.z) ? 0 : (me.blind ?? 0) + 1;
    if (me.blind > 7) {
      me.blind = 0;
      me.shun(a.id, 20);
    }
  }
  if (sim.tick % 40 === 0 && me.rng.chance(0.4)) me.side = -(me.side ?? 1);
  const side = me.side ?? 1;
  const comes = DANGEROUS.has(a.state) && (a.foe === p || dirX(a.yaw) * ux + dirZ(a.yaw) * uz > 0.8);
  me.warned = comes ? (me.warned ?? 0) + 1 : 0;
  const want = gun < 0 ? 1.6 : def.legend ? 11 : 7;
  let gx = -uz * side + ux * (d < want ? 0.9 : -0.5);
  let gz = ux * side + uz * (d < want ? 0.9 : -0.5);
  if (gun < 0 && !comes) [gx, gz] = d > want ? [-ux, -uz] : [-uz * side, ux * side];
  if (me.warned > 9 && d < 9) {
    // Out of its way, sideways and back.
    [gx, gz] = [-uz * side + ux * 0.4, ux * side + uz * 0.4];
    me.press('SPRINT');
  }
  const l = Math.hypot(gx, gz) || 1;
  if (!me.nav.clear(me.x, me.z, me.x + (gx / l) * 1.4, me.z + (gz / l) * 1.4)) me.side = -side;
  me.go = { x: gx / l, z: gz / l };
  const at = { x: a.x + a.vx * 0.05, y: a.y + def.body[0] * a.size, z: a.z + a.vz * 0.05 };
  me.lookAt(at.x, at.y, at.z);
  if (gun < 0) {
    if (me.knife() && d < 2.2 && sim.tick % 14 === 0) me.press('FIRE');
    return;
  }
  if (!me.hand(gun) || me.warned > 9 || p.gun.reload > 0 || sim.tick < (me.nextPull ?? 0)) return;
  if (me.aimError(at) > Math.max(0.03, (def.body[2] / d) * 0.8) || !inSight(me, at.x, at.y, at.z)) return;
  if (me.rng.chance(0.38)) me.flick = { yaw: (me.rng.chance(0.5) ? 1 : -1) * (0.06 + 1.6 / d), pitch: 0.5 / d };
  me.press('FIRE');
  const w = WEAPONS[p.slots[gun].type];
  me.nextPull = sim.tick + (w.auto ? 1 : Math.ceil(Math.max(PULL, w.rate) * 30) + me.rng.int(0, 2));
}
