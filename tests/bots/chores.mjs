import { ITEMS } from '../../src/data/items.js';
import { PLACES } from '../../src/data/map.js';
import { OFFERS } from '../../src/data/shop.js';
import { WEAPONS } from '../../src/data/weapons.js';
import { bedSide } from '../../src/sim/players.js';
import { hutToWorld, onCounter, shopOpen, worldToHut } from '../../src/sim/vendor.js';
import { offerPosition } from '../../src/sim/shop.js';
import { POST } from '../../src/sim/trophies.js';
import { VAN } from '../../src/sim/endings.js';
import { isNightAt } from '../../src/sim/clock.js';
import { climbTo } from '../lib/nav.mjs';
import { canStack } from '../../src/sim/inventory.js';
import { isMeat } from './body.mjs';

// Everything a camper does at camp and at the hut. Each is a generator, one yield per tick,
// and returns whether it worked out.

const COUNTER_TOP = 1.22;
const YARD = { x: -1.65, z: 5.2 };

export const isOpen = (sim) => shopOpen(sim);

export function inHut(sim, o) {
  const at = worldToHut(sim.world, o.x, o.z);
  return Math.abs(at.x) < 3.9 && Math.abs(at.z) < 3.1;
}

// Through the door and up to the counter.
export function* enterHut(me) {
  const { sim } = me;
  const at = hutToWorld(sim, -1.3, 1.05);
  if (me.dist(at) < 0.8) return true;
  const yard = hutToWorld(sim, YARD.x, YARD.z);
  if (!inHut(sim, me) && me.dist(yard) > 2 && !(yield* me.walk(yard.x, yard.z))) return false;
  if (!isOpen(sim)) return false;
  const door = hutToWorld(sim, -1.65, 2.3);
  if (me.dist(at) > 2.2) yield* me.straight(door.x, door.z);
  return yield* me.straight(at.x, at.z);
}

export function* leaveHut(me) {
  const door = hutToWorld(me.sim, -1.65, 2.3);
  const yard = hutToWorld(me.sim, YARD.x, YARD.z);
  yield* me.straight(door.x, door.z);
  yield* me.straight(yard.x, yard.z);
}

// Lays everything that fits `spare` on the counter and waits for the coins.
export function* sell(me, spare) {
  const { sim, p } = me;
  if (!isOpen(sim) || !(yield* enterHut(me))) return false;
  const top = hutToWorld(sim, -1.3, -0.4);
  const y = sim.world.hut.y + COUNTER_TOP;
  if (p.carry) {
    yield* me.turnTo(top.x, y, top.z);
    me.say({ c: 'drop' });
    yield* me.wait(0.3);
  }
  for (let i = 0; i < p.slots.length; i++) {
    for (let spareN = spare(p.slots[i]); spareN > 0; spareN = spare(p.slots[i])) {
      if (!(yield* me.take(i))) break;
      yield* me.turnTo(top.x, y, top.z, 0.3);
      if (!me.say({ c: 'use', on: 'counter', a: spareN >= p.slots[i].n })) break;
      yield* me.wait(me.took(0.35, 0.8));
      if (!p.slots[i]) break;
    }
  }
  for (let i = 0; i < 40 && [...sim.things.values()].some((t) => onCounter(sim, t) && !t.refused); i++) yield* me.wait(0.25);
  return true;
}

// Goes to a thing on the wall and asks for it.
export function* buy(me, id) {
  const { sim, p } = me;
  if (!isOpen(sim) || !(yield* enterHut(me))) return false;
  const at = offerPosition(sim, id);
  const offer = OFFERS[id];
  if (offer.kind === 'upgrade' && !(yield* me.take(me.slotOf((s) => s.type === offer.weapon && !s.up)))) return false;
  if (Math.hypot(at.x - me.x, at.z - me.z) > 3) {
    const near = hutToWorld(sim, Math.min(2.4, offer.x), Math.min(1.9, Math.max(1.0, offer.z)));
    yield* me.straight(near.x, near.z, 0.5);
  }
  yield* me.turnTo(at.x, at.y, at.z, 0.2);
  yield* me.wait(me.took(0.2, 1.2));
  return me.say({ c: 'use', on: 'buy', a: id }) && p.online;
}

// Has a word with Uncle Rade, or opens his book when he is gone. A story takes as long as it
// takes to listen to.
export function* talk(me) {
  const { sim } = me;
  if (!isOpen(sim) || !(yield* enterHut(me))) return false;
  const told = () => Object.values(sim.riddles).filter((r) => r.told).length;
  const before = told();
  me.say({ c: 'use', on: sim.final.gone ? 'story' : 'vendor' });
  for (let i = 0; i < 6 * 30 && told() === before; i++) yield;
  if (told() > before) yield* me.wait(me.human ? sim.vendor.talkT + 3 : 1);
  return told() > before;
}

// ---- at camp

export const homeOf = (me) => bedSide(me.sim, me.p.index);

export function* goHome(me) {
  const at = homeOf(me);
  return yield* me.walk(at.x, at.z, { near: 1 });
}

export function* sleep(me) {
  const { sim, p } = me;
  if (!(yield* goHome(me)) || !isNightAt(sim.minutes)) return false;
  if (!me.say({ c: 'use', on: 'tent', a: p.index })) return false;
  // Somebody else may still be out there, so do not wait forever.
  for (let i = 0; i < 30 * 420 && p.state === 'bed'; i++) yield;
  if (p.state === 'bed') me.say({ c: 'wake' });
  return true;
}

const tentSide = (me, i) => bedSide(me.sim, i);

// Puts everything that fits `test` into the chest at the tent.
export function* stash(me, test) {
  const { sim, p } = me;
  if (!(yield* goHome(me))) return false;
  const name = `chest${p.index}`;
  for (let i = 0; i < p.slots.length; i++) {
    if (!p.slots[i] || !test(p.slots[i])) continue;
    const box = sim.containers[name];
    const like = box.findIndex((s) => s && canStack(s, p.slots[i]) && s.n < (ITEMS[s.type].stack ?? 1));
    const j = like >= 0 ? like : box.indexOf(null);
    if (j < 0) return false;
    me.say({ c: 'move', from: 'me', i, to: name, j });
    yield* me.wait(me.took(0.15, 0.6));
  }
  return true;
}

// Takes what fits `test` out of the chests again, wherever it was put.
export function* unstash(me, test, enough = () => false) {
  const { sim, p } = me;
  for (let k = 0; k < 4; k++) {
    const box = sim.containers[`chest${k}`];
    if (!sim.tentUp(k) || !box?.some((s) => s && test(s))) continue;
    const at = tentSide(me, k);
    if (!(yield* me.walk(at.x, at.z, { near: 1 }))) continue;
    for (let i = 0; i < box.length; i++) {
      if (enough()) return true;
      if (!box[i] || !test(box[i])) continue;
      const like = p.slots.findIndex((s) => s && canStack(s, box[i]) && s.n < (ITEMS[s.type].stack ?? 1));
      const j = like >= 0 ? like : p.slots.indexOf(null);
      if (j < 0) return false;
      me.say({ c: 'move', from: `chest${k}`, i, to: 'me', j });
      yield* me.wait(me.took(0.15, 0.6));
    }
  }
  return true;
}

// Four pieces at a time, and nobody walks away from the grill.
export function* cook(me, n = 4) {
  const { sim, p } = me;
  const spot = { x: PLACES.camp.x + 1.75, z: PLACES.camp.z + 1.75 };
  if (!(yield* me.walk(spot.x, spot.z, { near: 0.8 }))) return false;
  if (!sim.fire.lit) me.say({ c: 'use', on: 'fire' });
  yield* clearGrill(me);
  const raw = () => me.slotOf((s) => isMeat(s) && s.st === 'raw');
  const mine = [];
  for (let k = 0; k < Math.min(n, 4) && raw() >= 0; k++) {
    if (!(yield* me.take(raw()))) break;
    const free = sim.fire.grill.indexOf(null);
    if (free < 0 || !me.say({ c: 'use', on: 'grill' })) break;
    mine.push(free);
    yield* me.wait(me.took(0.2, 0.7));
  }
  const ready = () => mine.every((i) => !sim.fire.grill[i] || sim.fire.grill[i].stack.st !== 'raw');
  for (let i = 0; i < 30 * 20 && !ready(); i++) {
    me.lookAt(PLACES.camp.x, p.body.y + 0.6, PLACES.camp.z);
    yield;
  }
  for (const i of mine) {
    me.say({ c: 'use', on: 'ungrill', a: i });
    yield* me.wait(0.15);
  }
  return mine.length > 0;
}

// Takes off whatever somebody forgot there.
function* clearGrill(me) {
  for (const [i, piece] of me.sim.fire.grill.entries()) {
    if (!piece || piece.stack.st === 'raw') continue;
    me.say({ c: 'use', on: 'ungrill', a: i });
    yield* me.wait(0.15);
  }
}

export function* hang(me) {
  const slot = () => me.slotOf((s) => ITEMS[s.type].kind === 'trophy');
  if (slot() < 0) return false;
  if (!(yield* me.walk(POST.x + 1.1, POST.z + 0.8, { near: 1.6 }))) return false;
  if (!(yield* me.take(slot()))) return false;
  yield* me.wait(me.took(0.2, 1));
  return me.say({ c: 'use', on: 'trophy' });
}

// ---- out in the forest

// To the place where something may lie, however odd the way up is.
export function* goToSpot(me, id) {
  const spot = me.sim.world.baitSpot(id);
  const steps = climbTo(id);
  if (steps) {
    const [first, ...rest] = steps;
    if (!(yield* me.walk(first[0], first[1], { near: 0.7, patience: 150 }))) return false;
    for (const [x, z] of rest) yield* me.straight(x, z, 0.35);
    return me.dist(spot) < 3.4;
  }
  const near = id === 'boat' ? 2.6 : Math.max(1.3, spot.r * 0.85);
  yield* me.walk(spot.x, spot.z, { near, patience: 150 });
  for (let i = 0; i < 40 && me.dist(spot) > near + 0.6; i++) {
    me.head(spot.x, spot.z);
    yield;
  }
  return me.dist(spot) < 3.6;
}

export function* leaveSpot(me, id) {
  const steps = climbTo(id);
  if (!steps || Math.abs(me.p.body.y - me.sim.world.height(me.x, me.z)) < 0.3) return;
  for (const [x, z] of steps.toReversed()) yield* me.straight(x, z, 0.45);
}

// Puts everything that fits `test` down on a spot.
export function* layDown(me, id, test) {
  const { p } = me;
  if (me.slotOf(test) < 0) return true;
  if (!(yield* goToSpot(me, id))) return false;
  const spot = me.sim.world.baitSpot(id);
  for (let guard = 0; guard < 8; guard++) {
    const i = me.slotOf(test);
    if (i < 0) break;
    if (!(yield* me.take(i))) break;
    yield* me.turnTo(spot.x, spot.y + 0.15, spot.z, 0.08);
    if (!me.say({ c: 'drop', all: true })) break;
    yield* me.wait(me.took(0.3, 0.8));
  }
  yield* me.wait(1);
  yield* leaveSpot(me, id);
  return !p.slots.some((s) => s && test(s));
}

export function* driveHome(me) {
  if (!(yield* me.walk(VAN.x - 2.6, VAN.z - 1.2, { near: 2.6 }))) return false;
  return me.say({ c: 'use', on: 'van' });
}

export const gunsOf = (me) => me.p.slots.filter((s) => s && WEAPONS[s.type]);
