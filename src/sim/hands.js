import { ITEMS } from '../data/items.js';
import { WEAPONS } from '../data/weapons.js';
import { dirX, dirZ, clamp } from './math.js';
import { raycastWorld } from './world/raycast.js';
import { addToSlots, roomFor, isBig, takeFrom, KNIFE, SLOTS } from './inventory.js';
import { canAct, eyeHeight, heldStack } from './players.js';
import { spawnItem, removeThing, holdThing, launch, wakeThing, thingMass } from './things.js';
import { viewRay } from './combat.js';
import { findPage } from './legends.js';
import { RANGE, SLACK } from './range.js';

// Picking up, carrying, dropping and throwing. The host runs these one at a time, so two
// players reaching for the same thing can never both get it.

export function pickUp(sim, p, id) {
  if (!canAct(p)) return false;
  const friend = sim.playerById(id);
  if (friend) return liftBody(sim, p, friend);
  const thing = sim.things.get(id);
  if (!thing || thing.holder || !inReach(sim, p, thing)) return false;
  if (thing.kind === 'item' && ITEMS[thing.stack.type].kind === 'page') return findPage(sim, p, thing);
  if (thing.kind === 'carcass' || isBig(thing.stack.type)) return liftThing(sim, p, thing);
  return pocket(sim, p, thing);
}

function inReach(sim, p, thing) {
  const limit = SLACK + (sim.trophies.frog ? RANGE.withFrog : RANGE.thing);
  return Math.hypot(thing.x - p.body.x, thing.y - (p.body.y + 0.9), thing.z - p.body.z) < limit;
}

function pocket(sim, p, thing) {
  const { type } = thing.stack;
  if (roomFor(p.slots, thing.stack) === 0) {
    sim.event('noRoom', {}, p);
    return false;
  }
  takeThing(sim, p, thing);
  if (ITEMS[type].size === 'small') sweepSame(sim, p, thing, type);
  sim.touchInv(p);
  return true;
}

function takeThing(sim, p, thing) {
  const stack = thing.stack;
  const got = addToSlots(p.slots, stack);
  if (got === 0) return;
  sim.event('picked', { p: p.index, type: stack.type, n: got, id: thing.id, x: thing.x, y: thing.y, z: thing.z });
  if (stack.n === 0) removeThing(sim, thing);
  else thing.changed = sim.tick;
  const slot = p.slots.findIndex((s) => s && s.type === stack.type);
  if (WEAPONS[stack.type] && p.sel === KNIFE && slot >= 0) p.sel = slot;
}

// Small identical things that lie together come up in one handful.
function sweepSame(sim, p, first, type) {
  for (const t of [...sim.things.values()]) {
    if (t.kind !== 'item' || t.holder || t.stack.type !== type || t === first) continue;
    if (Math.hypot(t.x - first.x, t.y - first.y, t.z - first.z) > 1.3) continue;
    takeThing(sim, p, t);
  }
}

function liftThing(sim, p, thing) {
  if (p.carry) return false;
  holdThing(sim, thing, p);
  p.carry = thing.id;
  sim.event('lift', { p: p.index, id: thing.id });
  return true;
}

function liftBody(sim, p, friend) {
  if (p.carry || friend === p || friend.state !== 'dead' || friend.carriedBy) return false;
  if (Math.hypot(friend.body.x - p.body.x, friend.body.z - p.body.z) > RANGE.dead + SLACK) return false;
  sim.holdBody(friend, p);
  p.carry = sim.playerId(friend);
  sim.event('lift', { p: p.index, id: p.carry });
  return true;
}

// Where a dropped thing lands: on whatever the player looks at, if it is near enough.
function dropPoint(sim, p, reach) {
  const v = viewRay(p);
  const hit = raycastWorld(sim.world, v.x, v.y, v.z, v.dx, v.dy, v.dz, reach);
  const t = Math.max(0.35, hit.t - 0.16);
  return { x: v.x + v.dx * t, y: v.y + v.dy * t + (hit.hit ? 0.06 : -0.1), z: v.z + v.dz * t };
}

// all: the whole stack instead of one piece.
export function dropHeld(sim, p, all = false) {
  if (!canAct(p)) return false;
  if (p.carry) return releaseCarried(sim, p);
  const stack = heldStack(p);
  if (!stack) return false;
  const at = dropPoint(sim, p, 2.1);
  const out = takeFrom(p.slots, p.sel, all ? stack.n : 1);
  spawnItem(sim, out, at.x, at.y, at.z, { vx: p.body.vx * 0.5, vy: 0.2, vz: p.body.vz * 0.5 });
  sim.touchInv(p);
  sim.event('dropped', { p: p.index });
  return true;
}

export function throwHeld(sim, p, power) {
  if (!canAct(p)) return false;
  const force = clamp(power, 0, 1);
  if (p.carry) return throwCarried(sim, p, force);
  const stack = heldStack(p);
  if (!stack) return false;
  const out = takeFrom(p.slots, p.sel, 1);
  const at = handPoint(sim, p, 0.5);
  const thing = spawnItem(sim, out, at.x, at.y, at.z);
  launch(sim, thing, p, force);
  onThrown(sim, p, out.type);
  sim.touchInv(p);
  return true;
}

function onThrown(sim, p, type) {
  sim.stat(p, 'thrown', 1);
  if (type === 'television') sim.stat(p, 'tvs', 1);
  sim.event('threw', { p: p.index, type });
}

function handPoint(sim, p, ahead) {
  const x = p.body.x + dirX(p.yaw) * ahead;
  const z = p.body.z + dirZ(p.yaw) * ahead;
  const y = Math.max(p.body.y + eyeHeight(p) - 0.15 + Math.sin(p.pitch) * ahead, sim.world.height(x, z) + 0.3);
  return { x, y, z };
}

function throwCarried(sim, p, force) {
  const friend = sim.playerById(p.carry);
  if (friend) return throwBody(sim, p, friend, force);
  const thing = sim.things.get(p.carry);
  p.carry = 0;
  if (!thing) return false;
  thing.holder = null;
  const at = handPoint(sim, p, 0.8);
  thing.x = at.x;
  thing.y = at.y;
  thing.z = at.z;
  launch(sim, thing, p, force);
  onThrown(sim, p, thing.stack?.type ?? thing.animal);
  return true;
}

function throwBody(sim, p, friend, force) {
  sim.releaseBody(friend);
  const speed = 2 + 5 * force;
  friend.limp?.setLinvel({ x: dirX(p.yaw) * speed, y: 2 + speed * 0.4, z: dirZ(p.yaw) * speed }, true);
  onThrown(sim, p, 'friend');
  return true;
}

export function releaseCarried(sim, p) {
  if (!p.carry) return false;
  const friend = sim.playerById(p.carry);
  if (friend) {
    sim.releaseBody(friend);
    return true;
  }
  const thing = sim.things.get(p.carry);
  p.carry = 0;
  if (!thing) return false;
  const at = dropPoint(sim, p, 1.7);
  thing.holder = null;
  thing.x = at.x;
  thing.y = Math.max(at.y, sim.world.height(at.x, at.z) + 0.25);
  thing.z = at.z;
  wakeThing(sim, thing, { vx: p.body.vx * 0.5, vy: 0, vz: p.body.vz * 0.5 });
  return true;
}

// Carried things hang in front of their carrier.
export function stepCarried(sim) {
  for (const p of sim.playerList) {
    if (!p.carry) continue;
    const friend = sim.playerById(p.carry);
    const x = p.body.x + dirX(p.yaw) * 0.75;
    const z = p.body.z + dirZ(p.yaw) * 0.75;
    if (friend) {
      friend.body.x = x;
      friend.body.y = p.body.y + 0.75;
      friend.body.z = z;
      friend.yaw = p.yaw + Math.PI / 2;
      continue;
    }
    const thing = sim.things.get(p.carry);
    if (!thing) {
      p.carry = 0;
      continue;
    }
    thing.x = x;
    thing.y = p.body.y + 0.95;
    thing.z = z;
    thing.q.x = 0;
    thing.q.z = 0;
    thing.q.y = Math.sin(p.yaw / 2);
    thing.q.w = Math.cos(p.yaw / 2);
    thing.changed = sim.tick;
  }
}

// Everything in the pockets falls out, for a team that did not make it.
export function spillPockets(sim, p) {
  for (let i = 0; i < SLOTS; i++) {
    const stack = p.slots[i];
    if (!stack) continue;
    p.slots[i] = null;
    const a = sim.rng.next() * 6.28;
    spawnItem(sim, stack, p.body.x + Math.cos(a) * 0.4, p.body.y + 0.5, p.body.z + Math.sin(a) * 0.4, {
      vx: Math.cos(a), vy: 1.5, vz: Math.sin(a), spin: 3,
    });
  }
  sim.touchInv(p);
}

export const carryMassOf = (sim, id) => (sim.playerById(id) ? 75 : sim.things.has(id) ? thingMass(sim.things.get(id)) : 0);
