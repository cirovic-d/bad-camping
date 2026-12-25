import { DT } from '../../config.js';
import { ITEMS } from '../../data/items.js';
import { PLACES } from '../../data/map.js';
import { spotPlayer } from './senses.js';
import { nearestPlayer } from '../players.js';
import { walkToward, slowDown, distanceTo, wanderPoint, awayFrom } from './steer.js';
import { hurtAnimal } from './index.js';
import { removeThing, spawnItem } from '../things.js';

function run(sim, a, x, z, seconds = 5) {
  const to = awayFrom(sim, a, x, z, 34);
  a.state = 'flee';
  a.t = seconds;
  a.goalX = to.x;
  a.goalZ = to.z;
  a.prey = null;
  a.lure = null;
}

function roam(sim, a) {
  a.state = sim.rng.chance(0.7) ? 'walk' : 'idle';
  a.t = sim.rng.range(2, 6);
  const p = wanderPoint(sim, a, 26);
  a.goalX = p.x;
  a.goalZ = p.z;
}

// Fresh meat lying about, with nobody standing over it.
function findMeat(sim, a) {
  let best = null;
  let bestD = 42;
  for (const t of sim.things.values()) {
    if (t.kind !== 'item' || t.holder || t.body || ITEMS[t.stack.type].kind !== 'meat' || t.stack.st === 'spoiled') continue;
    const d = distanceTo(a, t.x, t.z);
    if (d > bestD || Math.hypot(t.x - PLACES.vendor.x, t.z - PLACES.vendor.z) < 9) continue;
    const guard = nearestPlayer(sim, t.x, t.z);
    if (guard && Math.hypot(guard.body.x - t.x, guard.body.z - t.z) < 9) continue;
    best = t;
    bestD = d;
  }
  return best;
}

function findRabbit(sim, a) {
  for (const o of sim.animals.values()) {
    if (o.type === 'rabbit' && !o.gone && distanceTo(a, o.x, o.z) < 16) return o;
  }
  return null;
}

export const fox = {
  think(sim, a) {
    if (a.state === 'flee') return;
    const p = spotPlayer(sim, a);
    if (p) return run(sim, a, p.body.x, p.body.z);
    if (a.loot || a.state === 'steal' || a.state === 'hunt') return;
    a.lure = findMeat(sim, a);
    if (a.lure) {
      a.state = 'steal';
      a.t = 20;
    } else if (!a.fed && sim.rng.chance(0.12)) {
      a.prey = findRabbit(sim, a);
      if (a.prey) {
        a.state = 'hunt';
        a.t = 7;
      }
    }
  },

  heard(sim, a, x, z, d, kind) {
    if (kind === 'animal') return;
    if (kind === 'shot' || d < 10) run(sim, a, x, z);
  },

  hurt(sim, a, x, z) {
    run(sim, a, x, z, 7);
  },

  died(sim, a) {
    if (!a.loot) return;
    spawnItem(sim, a.loot, a.x, a.y + 0.5, a.z, { vy: 2, spin: 3 });
    a.loot = null;
  },

  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.state === 'steal') return steal(sim, a, def);
    if (a.state === 'hunt') return hunt(sim, a, def);
    if (a.state === 'flee') {
      walkToward(sim, a, a.goalX, a.goalZ, def.run, 6, 24);
      if (a.t > 0 && distanceTo(a, a.goalX, a.goalZ) > 2) return;
      a.homeX = a.x;
      a.homeZ = a.z;
      if (a.loot) eatLoot(a);
      return roam(sim, a);
    }
    if (a.t <= 0) roam(sim, a);
    if (a.state === 'walk' && distanceTo(a, a.goalX, a.goalZ) > 1) walkToward(sim, a, a.goalX, a.goalZ, def.walk, 3);
    else slowDown(sim, a);
  },
};

function eatLoot(a) {
  a.loot = null;
  a.fed = true;
}

function steal(sim, a, def) {
  const t = a.lure;
  if (!t || !sim.things.has(t.id) || t.holder || a.t <= 0) {
    a.lure = null;
    return roam(sim, a);
  }
  const d = distanceTo(a, t.x, t.z);
  walkToward(sim, a, t.x, t.z, d > 8 ? def.run * 0.7 : def.walk * 1.2, 5);
  if (d > 0.8) return;
  const { stack } = t;
  a.loot = { ...stack, n: 1 };
  stack.n--;
  t.changed = sim.tick;
  if (stack.n <= 0) removeThing(sim, t);
  sim.event('stolen', { id: a.id, x: a.x, y: a.y, z: a.z });
  const p = nearestPlayer(sim, a.x, a.z);
  run(sim, a, p ? p.body.x : 0, p ? p.body.z : 0, 9);
}

function hunt(sim, a, def) {
  const o = a.prey;
  if (!o || o.hp <= 0 || o.gone || a.t <= 0) return roam(sim, a);
  walkToward(sim, a, o.x, o.z, def.run * 1.12, 7, 26);
  if (distanceTo(a, o.x, o.z) > 0.8) return;
  hurtAnimal(sim, o, 99, { by: null, x: a.x, y: a.y, z: a.z, part: 'body', how: 'animal' });
  a.fed = true;
  roam(sim, a);
}
