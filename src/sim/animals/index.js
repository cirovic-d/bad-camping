import { ANIMALS } from '../../data/animals.js';
import { DIFFICULTY } from '../../data/difficulty.js';
import { BRAINS } from './brains.js';
import { spawnCarcass } from '../things.js';
import { makeNoise } from '../noise.js';
import { stepPopulation } from './population.js';
import { legendFalls } from '../legends.js';
import { walkToward, awayFrom, distanceTo } from './steer.js';

const THINK_EVERY = 6; // ticks
const FAR = 105; // metres from every player at which an animal only idles
const DREAD = 85; // metres that every animal, even a wolf, wants between itself and a creature

// Those that fight back are enemies too, so the difficulty counts for them.
const startHp = (sim, { hp, attack }) => hp * (attack ? DIFFICULTY[sim.difficulty].health : 1);

export function createAnimal(sim, type, x, z, { herd = 0, index = 0, y = null, size = null } = {}) {
  const def = ANIMALS[type];
  const a = {
    id: sim.newId(), type, x, z, y: y ?? sim.world.height(x, z), vx: 0, vy: 0, vz: 0, yaw: sim.rng.range(-3.14, 3.14), speed: 0,
    hp: startHp(sim, def), maxHp: startHp(sim, def), size: size ?? sim.rng.range(0.9, 1.12), look: sim.rng.int(0, 255), state: 'idle', t: sim.rng.range(0.2, 2),
    homeX: x, homeZ: z, goalX: x, goalY: y ?? 0, goalZ: z, herd, gone: false, near: true, trail: new Float32Array(48), changed: sim.tick, foe: null, prey: null,
  };
  if (def.where === 'perch') a.state = 'perch';
  for (let k = 0; k < 48; k += 3) {
    a.trail[k] = a.x;
    a.trail[k + 1] = a.y;
    a.trail[k + 2] = a.z;
  }
  sim.animals.set(a.id, a);
  BRAINS[def.brain].spawn?.(sim, a, index);
  sim.event('animal', { id: a.id });
  return a;
}

export function stepAnimals(sim) {
  const slot = (sim.tick & 15) * 3;
  for (const a of sim.animals.values()) {
    const thinks = (sim.tick + a.id) % THINK_EVERY === 0;
    if (thinks) a.near = playerWithin(sim, a, FAR);
    if (!a.near) {
      // Far from everyone nothing happens, except that owls and rabbits keep their timers.
      if ((sim.tick + a.id) % 30 === 0) a.t -= 1;
      if (a.gone && a.t < 0) BRAINS[ANIMALS[a.type].brain].move(sim, a);
      continue;
    }
    const brain = BRAINS[ANIMALS[a.type].brain];
    const { x, z } = a;
    if (!runFromCreature(sim, a)) {
      if (thinks && !a.gone) brain.think(sim, a);
      brain.move(sim, a);
    }
    if (a.x !== x || a.z !== z || a.lastState !== a.state) a.changed = sim.tick;
    a.lastState = a.state;
    a.trail[slot] = a.x;
    a.trail[slot + 1] = a.y;
    a.trail[slot + 2] = a.z;
  }
  if (sim.tick % 60 === 0) stepPopulation(sim);
}

// When something big is about, nobody hunts and nobody grazes.
function runFromCreature(sim, a) {
  const { boss } = sim;
  if (!boss || a.gone || ANIMALS[a.type].active === 'legend' || a.type === 'owl' || a.type === 'bat' || distanceTo(a, boss.x, boss.z) > DREAD) {
    if (a.dread) calmDown(a);
    return false;
  }
  a.state = 'flee';
  a.foe = null;
  a.prey = null;
  if (!(a.dread > sim.tick)) {
    const to = awayFrom(sim, a, boss.x, boss.z, 30, 0.5);
    Object.assign(a, { dread: sim.tick + 75, goalX: to.x, goalZ: to.z, t: 3 });
  }
  walkToward(sim, a, a.goalX, a.goalZ, sim.animalDef(a).run, 5, 22);
  return true;
}

// Back to its own habits, wherever it ended up.
function calmDown(a) {
  Object.assign(a, { dread: 0, state: 'idle', t: 0.5, homeX: a.x, homeZ: a.z });
}

function playerWithin(sim, a, d) {
  for (const p of sim.playerList) {
    if (p.online && Math.abs(p.body.x - a.x) < d && Math.abs(p.body.z - a.z) < d) return true;
  }
  return false;
}

export function hurtAnimal(sim, a, amount, info) {
  if (a.hp <= 0 || !sim.animals.has(a.id)) return;
  a.hp -= amount;
  a.near = true;
  a.changed = sim.tick;
  sim.event('hit', { id: a.id, x: info.x, y: info.y, z: info.z, n: Math.round(amount), crit: info.part === 'head', by: info.by?.index ?? -1, last: a.hp <= 0 });
  if (a.hp <= 0) return killAnimal(sim, a, info);
  const from = info.by?.body ?? info;
  BRAINS[ANIMALS[a.type].brain].hurt?.(sim, a, from.x, from.z, info.by);
  makeNoise(sim, a.x, a.z, 14, 'animal', null);
}

function killAnimal(sim, a, info) {
  BRAINS[ANIMALS[a.type].brain].died?.(sim, a);
  sim.animals.delete(a.id);
  if (ANIMALS[a.type].legend) return legendFalls(sim, a, info);
  const push = info.how === 'shot' ? 2.4 : 1.2;
  const from = info.by?.body ?? info;
  const d = Math.hypot(a.x - from.x, a.z - from.z) || 1;
  const body = {
    ...a, vx: a.vx * 0.7 + ((a.x - from.x) / d) * push, vy: 1.6, vz: a.vz * 0.7 + ((a.z - from.z) / d) * push, spin: 2.5,
  };
  const carcass = spawnCarcass(sim, body);
  carcass.torn = info.how === 'animal';
  sim.event('killed', { id: a.id, to: carcass.id, type: a.type, x: a.x, y: a.y, z: a.z, by: info.by?.index ?? -1 });
  if (info.by) sim.stat(info.by, 'killed', 1);
}
