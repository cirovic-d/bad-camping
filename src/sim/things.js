import { DT } from '../config.js';
import { ITEMS } from '../data/items.js';
import { ANIMALS } from '../data/animals.js';
import { headScale } from '../data/mods.js';
import { clamp, dirX, dirZ } from './math.js';
import { likeASack } from './physics.js';
import { waterLevel } from './world/world.js';
import { hurtAnimal } from './animals/index.js';
import { hurtBoss, bossMeetsThing } from './bosses/index.js';
import { bossSpheres } from './bosses/shape.js';
import { shove, tumble } from './players.js';
import { makeNoise } from './noise.js';
import { hitVendor } from './vendor.js';

const round2 = (v) => Math.round(v * 100) / 100;

// Loose things on the ground or in the air: items and carcasses. A thing has a Rapier body
// only while it moves. Once it settles, the body is thrown away and the thing just lies there.

export function carcassShape(type, size) {
  const def = ANIMALS[type];
  const r = Math.max(0.05, def.body[2] * 0.62 * size);
  const half = Math.max(0.02, def.body[2] * 1.05 * size);
  return { capsule: [half, r] };
}

const thingShape = (t) => (t.kind === 'item' ? ITEMS[t.stack.type].shape : carcassShape(t.animal, t.size));
const isRound = (t) => t.kind === 'item' && !!ITEMS[t.stack.type].shape.r;
export const thingMass = (t) => (t.kind === 'item' ? ITEMS[t.stack.type].mass : ANIMALS[t.animal].mass);

const baseThing = (sim, x, y, z) => ({
  id: sim.newId(), x, y, z, q: { x: 0, y: 0, z: 0, w: 1 }, body: null, holder: null, thrower: null,
  flight: 0, vx: 0, vy: 0, vz: 0, changed: sim.tick, still: 0, spot: null,
});

export function spawnItem(sim, stack, x, y, z, motion) {
  const thing = Object.assign(baseThing(sim, x, y, z), { kind: 'item', stack });
  const a = sim.rng.next() * Math.PI;
  thing.q = { x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) };
  return addThing(sim, thing, motion);
}

export function spawnCarcass(sim, animal) {
  const thing = Object.assign(baseThing(sim, animal.x, animal.y + Math.max(0.12, ANIMALS[animal.type].body[0] * animal.size), animal.z), {
    kind: 'carcass', animal: animal.type, size: animal.size, look: animal.look, born: sim.minutes, age: 0,
  });
  const h = (animal.yaw + Math.PI) / 2;
  // Capsules lie along y, animals along z, so tip the body over first.
  const s = Math.SQRT1_2;
  thing.q = { x: Math.cos(h) * s, y: Math.sin(h) * s, z: -Math.sin(h) * s, w: Math.cos(h) * s };
  return addThing(sim, thing, animal);
}

function addThing(sim, thing, motion) {
  sim.things.set(thing.id, thing);
  wakeThing(sim, thing, motion);
  sim.event('thing', { id: thing.id });
  return thing;
}

export function wakeThing(sim, thing, motion = null) {
  if (thing.holder) return;
  if (!thing.body) {
    const opt = thing.kind === 'item' ? { q: thing.q, spinDrag: isRound(thing) ? 3 : 0.9 } : { q: thing.q, spinDrag: 1.4, friction: 0.95, bounce: 0.1 };
    thing.body = sim.physics.addBody(thingShape(thing), thingMass(thing), thing.x, thing.y, thing.z, opt);
    sim.moving.add(thing);
  }
  thing.still = 0;
  thing.mark = null;
  if (!motion) return;
  thing.body.setLinvel({ x: motion.vx ?? 0, y: motion.vy ?? 0, z: motion.vz ?? 0 }, true);
  if (motion.spin) {
    const r = () => sim.rng.range(-motion.spin, motion.spin);
    thing.body.setAngvel({ x: r(), y: r(), z: r() }, true);
  }
}

export function wakeAround(sim, x, y, z, r) {
  for (const t of sim.things.values()) {
    if (t.body || t.holder) continue;
    if (Math.abs(t.x - x) < r && Math.abs(t.z - z) < r && Math.abs(t.y - y) < r + 0.6) wakeThing(sim, t);
  }
}

export function removeThing(sim, thing) {
  dropBody(sim, thing);
  if (thing.holder) {
    thing.holder.carry = 0;
    thing.holder = null;
  }
  sim.things.delete(thing.id);
  wakeAround(sim, thing.x, thing.y, thing.z, 0.7);
}

function dropBody(sim, thing) {
  if (!thing.body) return;
  sim.physics.removeBody(thing.body);
  thing.body = null;
  sim.moving.delete(thing);
}

export function holdThing(sim, thing, player) {
  dropBody(sim, thing);
  thing.holder = player;
  thing.spot = null;
  thing.changed = sim.tick;
  wakeAround(sim, thing.x, thing.y, thing.z, 0.7);
}

export function stepThings(sim) {
  for (const t of sim.moving) stepMoving(sim, t);
}

function stepMoving(sim, t) {
  const p = t.body.translation();
  const q = t.body.rotation();
  const v = t.body.linvel();
  t.x = p.x;
  t.y = p.y;
  t.z = p.z;
  t.q.x = q.x;
  t.q.y = q.y;
  t.q.z = q.z;
  t.q.w = q.w;
  t.changed = sim.tick;
  const jolt = Math.hypot(v.x - t.vx, v.y - t.vy, v.z - t.vz);
  t.vx = v.x;
  t.vy = v.y;
  t.vz = v.z;
  if (jolt > 2.2) onImpact(sim, t, jolt);
  const wet = floatInWater(sim, t);
  keepOnMap(sim, t);
  if (t.flight > 0) {
    t.flight -= DT;
    hitLiving(sim, t);
  }
  const speed = Math.hypot(v.x, v.y, v.z);
  nudgeNeighbours(sim, t, speed);
  // Leaves stop a ball that only creeps, or it would find its way down to the lake.
  const calm = (t.kind === 'carcass' && !wet && likeASack(t.body, speed)) || speed < (isRound(t) ? 0.6 : 0.12);
  t.still = calm ? t.still + 1 : 0;
  if (t.body && (t.still > 14 || t.body.isSleeping() || goesNowhere(sim, t))) settle(sim, t);
}

// A cork on the water or a bone jammed between two stones would tremble forever.
function goesNowhere(sim, t) {
  if ((sim.tick + t.id) % 45) return false;
  const stays = t.mark && Math.hypot(t.x - t.mark.x, t.y - t.mark.y, t.z - t.mark.z) < 0.14;
  t.mark = { x: t.x, y: t.y, z: t.z };
  return stays;
}

function settle(sim, t) {
  dropBody(sim, t);
  t.vx = t.vy = t.vz = 0;
  t.flight = 0;
  t.thrower = null;
}

function onImpact(sim, t, jolt) {
  if (sim.tick - (t.lastJolt ?? -99) < 5) return;
  t.lastJolt = sim.tick;
  const def = t.kind === 'item' ? ITEMS[t.stack.type] : null;
  const loud = clamp(jolt / 9, 0.15, 1);
  sim.event('bump', { id: t.id, v: Math.round(loud * 100) / 100, s: def?.sound ?? '', x: t.x, y: t.y, z: t.z });
  const noise = def?.noise ?? (t.kind === 'carcass' ? 5 : 2);
  if (t.thrower) makeNoise(sim, t.x, t.z, noise * loud, 'thing', t.thrower);
}

// Everything floats. It is sillier, and nothing important is lost at the bottom of a lake.
// Returns whether it is in the water.
function floatInWater(sim, t) {
  const depth = waterLevel(t.x, t.z) - t.y;
  if (depth < 0) return false;
  if (t.vy < -2.5) sim.event('splash', { x: t.x, y: t.y + depth, z: t.z, v: 0.6 });
  const lift = clamp(depth * 6, 0, 1.6);
  t.body.setLinvel({ x: t.vx * 0.95, y: t.vy * 0.86 + lift * 0.42, z: t.vz * 0.95 }, true);
  if (depth < 0.12 && Math.abs(t.vy) < 0.3) t.still++;
  return true;
}

function keepOnMap(sim, t) {
  const ground = sim.world.height(t.x, t.z);
  const lost = Math.abs(t.x) > 192 || t.z < -192 || t.z > 190;
  if (t.y > ground - 0.25 && !lost) return;
  const x = clamp(t.x, -178, 178);
  const z = clamp(t.z, -178, 178);
  t.body.setTranslation({ x, y: sim.world.height(x, z) + 0.4, z }, true);
  t.body.setLinvel({ x: 0, y: 0.5, z: 0 }, true);
}

function nudgeNeighbours(sim, t, speed) {
  if (speed < 0.7) return;
  for (const o of sim.things.values()) {
    if (o.body || o.holder || o === t) continue;
    if (Math.abs(o.x - t.x) < 0.75 && Math.abs(o.z - t.z) < 0.75 && Math.abs(o.y - t.y) < 0.8) wakeThing(sim, o);
  }
}

function hitLiving(sim, t) {
  const speed = Math.hypot(t.vx, t.vy, t.vz);
  if (speed < 3.2) return;
  const mass = thingMass(t) * (t.stack?.n ?? 1);
  hitPlayers(sim, t, speed, mass);
  for (const a of sim.animals.values()) {
    if (a.gone || a === t.struck) continue;
    const def = sim.animalDef(a);
    const r = (def.body[2] + 0.22) * a.size;
    if (Math.hypot(a.x - t.x, a.y + def.body[0] * a.size - t.y, a.z - t.z) > r) continue;
    t.struck = a;
    const amount = clamp(mass ** 0.6 * speed * 0.85, 1, 70);
    hurtAnimal(sim, a, amount, { by: t.thrower, x: t.x, y: t.y, z: t.z, part: 'body', how: 'thing' });
    bounceBack(t, 0.3);
    return;
  }
  if (sim.boss && !sim.boss.hidden) hitBossWith(sim, t, speed, mass);
  hitVendor(sim, t.thrower, t.x, t.y, t.z, t.vx, t.vy, t.vz, mass * speed > 26 ? 'heavy' : 'thing', t);
}

function hitBossWith(sim, t, speed, mass) {
  if (bossMeetsThing(sim, t)) return;
  if (t.struck === sim.boss) return;
  for (const s of bossSpheres(sim.boss, headScale(sim.mods, 'creature'))) {
    if (Math.hypot(s.x - t.x, s.y - t.y, s.z - t.z) > s.r + 0.2) continue;
    t.struck = sim.boss;
    const amount = clamp(mass ** 0.6 * speed * 0.7, 1, 60);
    hurtBoss(sim, amount, { by: t.thrower, x: t.x, y: t.y, z: t.z, part: s.part, how: 'thing' });
    bounceBack(t, 0.35);
    return;
  }
}

function bounceBack(t, keep) {
  t.body?.setLinvel({ x: -t.vx * keep, y: Math.abs(t.vy) * keep + 1, z: -t.vz * keep }, true);
}

// Thrown things never hurt friends. They only knock them over.
function hitPlayers(sim, t, speed, mass) {
  for (const p of sim.playerList) {
    if (!p.online || p.state !== 'up' || t.struck === p) continue;
    if (p === t.thrower && t.age0 !== undefined && sim.tick - t.age0 < 12) continue;
    if (Math.hypot(p.body.x - t.x, p.body.z - t.z) > 0.52) continue;
    if (t.y < p.body.y - 0.1 || t.y > p.body.y + 1.9) continue;
    t.struck = p;
    const force = mass * speed;
    const from = [t.x - t.vx, t.z - t.vz];
    shove(sim, p, from[0], from[1], clamp(force * 0.35, 1.2, 6), force > 16 ? 2.5 : 0);
    if (force > 16) tumble(sim, p, 1.5, from[0], from[1], clamp(force * 0.2, 3, 8));
    const flat = Math.hypot(t.vx, t.vz) || 1;
    sim.event('bonk', { p: p.index, by: t.thrower?.index ?? -1, v: clamp(force / 40, 0.2, 1), type: t.stack?.type ?? t.animal, dx: round2(t.vx / flat), dz: round2(t.vz / flat) });
    if (t.thrower && t.thrower !== p) sim.stat(t.thrower, 'friendsHitThrown', 1);
    bounceBack(t, 0.3);
    return;
  }
}

// How fast a throw leaves the hands. Heavy things fly shorter.
export function throwSpeed(mass, power) {
  const weight = clamp(1.2 - Math.log10(1 + mass) * 0.46, 0.34, 1.2);
  return (3.5 + 12.5 * power) * weight;
}

export function launch(sim, thing, player, power) {
  const c = Math.cos(player.pitch + 0.1);
  const speed = throwSpeed(thingMass(thing), power);
  thing.thrower = player;
  thing.struck = null;
  thing.age0 = sim.tick;
  thing.flight = 5;
  wakeThing(sim, thing, {
    vx: dirX(player.yaw) * c * speed + player.body.vx * 0.6,
    vy: Math.sin(player.pitch + 0.1) * speed + Math.max(0, player.body.vy) * 0.4,
    vz: dirZ(player.yaw) * c * speed + player.body.vz * 0.6,
    spin: 7 / (1 + thingMass(thing) * 0.2),
  });
}
