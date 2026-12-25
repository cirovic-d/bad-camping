import { ANIMALS } from '../../src/data/animals.js';
import { ITEMS } from '../../src/data/items.js';
import { CRATER, LAKE, PLACES } from '../../src/data/map.js';
import { RIDDLES, LEGENDS } from '../../src/data/riddles.js';
import { inWindow, isNightAt } from '../../src/sim/clock.js';
import { hutToWorld } from '../../src/sim/vendor.js';
import { isFood } from './body.mjs';
import { enterHut, leaveHut, goToSpot, leaveSpot, stash, unstash } from './chores.mjs';
import { ARM, nearest, stalk } from './hunt.mjs';

// The special errands: waiting for a creature, bringing a friend home, the torn pages, the
// three legends and the last evening.

// Stands a few steps from the bait, fed and loaded, until something comes or the hour is over.
export function* waitFor(me, riddle) {
  const { sim, team } = me;
  const spot = sim.world.baitSpot(riddle.spot);
  const at = me.besides(spot.exit ?? spot, riddle.spot === 'jetty' || riddle.spot === 'boat' ? 13 : 10);
  if (isNightAt(sim.minutes) && !me.p.lantern) me.say({ c: 'lantern' });
  if (me.dist(at) > 3) yield* me.walk(at.x, at.z, { near: 2.5, patience: 120, until: () => sim.boss });
  if (me.p.lantern) me.say({ c: 'lantern' });
  for (let i = 0; i < 30 * 90 && !sim.boss && !riddle.done; i++) {
    const gun = me.guns().find(({ s }) => s.mag < 6 && me.ammoFor(s) > s.mag);
    if (gun && me.hand(gun.i) && me.p.gun.reload <= 0) me.press('RELOAD');
    if (me.p.hp < 85 && me.slotOf(isFood) >= 0 && i % 60 === 30) yield* me.eat(me.slotOf(isFood));
    me.lookAt(spot.x, spot.y + 1, spot.z);
    yield;
    if (!team.dueSoon(me, { riddle, wait: 0 }) && i % 30 === 0) return;
  }
}

// Carries a dead friend to the fire and wakes them up.
export function* carryHome(me, friend) {
  const { sim, p } = me;
  const fire = PLACES.camp;
  const atFire = () => Math.hypot(friend.body.x - fire.x, friend.body.z - fire.z) < 4.6;
  if (!atFire()) {
    if (!(yield* me.walk(friend.body.x, friend.body.z, { near: 1.8, patience: 100, until: () => friend.state !== 'dead' }))) return void (yield* me.wait(3));
    if (friend.state !== 'dead' || !me.say({ c: 'pick', id: friend.index + 1 })) return void (yield* me.wait(1));
    yield* me.walk(fire.x + 1.9, fire.z + 1.9, { near: 0.8, how: 'walk', patience: 200, until: () => !p.carry });
    if (p.carry) me.say({ c: 'drop' });
    yield* me.wait(0.8);
  }
  if (!sim.fire.lit) me.say({ c: 'use', on: 'fire' });
  if (friend.state !== 'dead' || !atFire()) return;
  yield* me.walk(friend.body.x, friend.body.z, { near: 1.9, patience: 10 });
  yield* me.hold('revive', friend.index + 1, 6, () => friend.state === 'dead');
}

// Goes to something precious and picks it up, also from towers and jetties.
export function* fetch(me, thing) {
  const { sim } = me;
  const spotId = Object.values(sim.pages.spots).map((s) => s.spot).concat(Object.values(sim.riddles).map((r) => r.spot))
    .find((id) => ['tower', 'jetty', 'boat'].includes(id) && Math.hypot(sim.world.baitSpot(id).x - thing.x, sim.world.baitSpot(id).z - thing.z) < 2.6);
  const { type } = thing.stack;
  if (spotId) yield* goToSpot(me, spotId);
  else if (!(yield* me.walk(thing.x, thing.z, { near: 1.8, patience: 150, until: () => !sim.things.has(thing.id) })) && me.dist(thing) > ARM) return me.shun(thing.id, 60);
  if (!sim.things.has(thing.id)) return;
  yield* me.turnTo(thing.x, thing.y, thing.z, 0.2);
  yield* me.wait(me.took(0.1, 1));
  const got = me.say({ c: 'pick', id: thing.id });
  if (spotId) yield* leaveSpot(me, spotId);
  if (!got) return me.shun(thing.id, 60);
  if (ITEMS[type].kind !== 'weapon') me.team.note(`picks up ${type}`);
}

const lakeside = (n) => ({ x: LAKE.x + Math.cos(n) * LAKE.rx * 1.5, z: LAKE.z + Math.sin(n) * LAKE.rz * 1.5 });

export function* seekLegend(me, id) {
  const { sim } = me;
  const about = () => inWindow(sim.minutes, LEGENDS[id].from, LEGENDS[id].to);
  if (id === 'cerberus') return yield* feedHound(me);
  if (id === 'centaur') {
    const at = { x: PLACES.circle.x - 14, z: PLACES.circle.z - 9 };
    if (me.dist(at) > 34) yield* me.walk(at.x, at.z, { near: 30, patience: 120 });
    for (let i = 0; i < 30 * 40 && !nearest(me, [id], 9); i++) yield;
    const a = [...sim.animals.values()].find((o) => o.type === id);
    if (!a) return void (yield* me.wait(3));
    // Close enough to be noticed. The rest is a fight like with any wild animal.
    yield* me.walk(a.x, a.z, { near: 10, patience: 30, until: () => !a.calm });
    yield* me.wait(1);
    return;
  }
  // The unicorn walks along the shore, and it hears everything.
  let angle = me.rng.next() * 6.28;
  for (let k = 0; k < 14 && (about() || k < 2); k++) {
    const a = nearest(me, [id], me.human ? 1 : 3);
    if (a) {
      yield* stalk(me, a, 60);
      return;
    }
    const to = lakeside(angle);
    angle += 0.5;
    yield* me.walk(to.x, to.z, { near: 5, how: 'walk', patience: 60, until: () => nearest(me, [id]) });
    if (!about()) yield* me.wait(3);
  }
}

// Three pieces of cooked meat for three heads, thrown from a polite distance.
export function* feedHound(me) {
  const { sim } = me;
  const at = { x: CRATER.x - 4, z: CRATER.z + 9 };
  if (me.slotOf(isFood) < 0) return void (yield* me.wait(2));
  yield* me.walk(at.x, at.z, { near: 26, patience: 150 });
  for (let i = 0; i < 30 * 30 && ![...sim.animals.values()].some((a) => a.type === 'cerberus'); i++) yield;
  const a = [...sim.animals.values()].find((o) => o.type === 'cerberus');
  if (!a) return void (yield* me.wait(2));
  if (!(yield* me.walk(a.x, a.z, { near: 9, how: 'walk', patience: 40 }))) return;
  for (let k = 0; k < 4 && a.state !== 'content' && me.slotOf(isFood) >= 0; k++) {
    if (!(yield* me.take(me.slotOf(isFood)))) break;
    const d = me.dist(a);
    for (let i = 0; i < 12; i++) {
      me.lookAt(a.x, a.y + 1 + d * 0.12, a.z);
      yield;
    }
    me.say({ c: 'throw', yaw: me.yaw, pitch: me.pitch, power: Math.min(0.8, d * 0.035) });
    yield* me.wait(1.2);
  }
  for (let i = 0; i < 30 * 9 && sim.animals.has(a.id); i++) yield;
}

// Three things on a counter at night.
export function* lastEvening(me) {
  const { sim, team } = me;
  const treasure = (s) => ITEMS[s.type].kind === 'legend';
  const mine = () => me.slotOf(treasure);
  if (team.inChests(treasure)) {
    if (me.free < 2) yield* stash(me, (s) => !ITEMS[s.type].keep && !isFood(s));
    yield* unstash(me, treasure);
  }
  const yard = hutToWorld(sim, -1.65 + me.p.index * 0.9, 13);
  const evening = inWindow(sim.minutes, 1201, 300);
  if (mine() < 0 || !evening || !team.ready('rade')) {
    yield* me.walk(yard.x, yard.z, { near: 2.5, patience: 90 });
    return void (yield* me.wait(1.5));
  }
  if (!(yield* enterHut(me))) return void (yield* me.wait(1));
  const top = hutToWorld(sim, -1.3, -0.4);
  while (mine() >= 0) {
    if (!(yield* me.take(mine()))) break;
    yield* me.turnTo(top.x, sim.world.hut.y + 1.22, top.z, 0.3);
    if (!me.say({ c: 'use', on: 'counter' })) break;
    yield* me.wait(1);
  }
  yield* leaveHut(me);
  yield* me.walk(yard.x, yard.z, { near: 2, patience: 10 });
}

export const speciesOf = (id) => RIDDLES[id].species;
export const hpOf = (type) => ANIMALS[type].hp;
