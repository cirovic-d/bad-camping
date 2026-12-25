import { DT } from '../../config.js';
import { spotPlayer } from './senses.js';
import { walkToward, slowDown, distanceTo, awayFrom } from './steer.js';

// Deer live in herds. One of them stands guard while the others eat, and they run as one.

const herdOf = (sim, a) => [...sim.animals.values()].filter((o) => o.type === 'deer' && o.herd === a.herd);

function scatter(sim, a, x, z) {
  if (a.state === 'flee' && a.t > 2.5) return;
  const to = awayFrom(sim, a, x, z, 62, 0.4);
  for (const o of herdOf(sim, a)) {
    o.state = 'flee';
    o.t = sim.rng.range(4.5, 7);
    o.delay = o === a ? 0 : sim.rng.range(0.05, 0.4);
    o.goalX = to.x + sim.rng.range(-6, 6);
    o.goalZ = to.z + sim.rng.range(-6, 6);
    o.fromX = x;
    o.fromZ = z;
  }
  sim.event('snort', { id: a.id, x: a.x, y: a.y, z: a.z });
}

function browse(sim, a) {
  a.t = sim.rng.range(3, 8);
  a.state = a.guard ? 'alert' : sim.rng.chance(0.35) ? 'walk' : 'eat';
  if (a.guard && sim.rng.chance(0.3)) passGuard(sim, a);
  const t = sim.rng.next() * 6.28;
  const r = sim.rng.range(2, 9);
  a.goalX = a.homeX + Math.cos(t) * r;
  a.goalZ = a.homeZ + Math.sin(t) * r;
}

function passGuard(sim, a) {
  const others = herdOf(sim, a).filter((o) => o !== a);
  if (!others.length) return;
  a.guard = false;
  sim.rng.pick(others).guard = true;
}

export const deer = {
  spawn(sim, a, index) {
    a.guard = index === 0;
  },

  think(sim, a) {
    if (a.state === 'flee') return;
    const p = spotPlayer(sim, a);
    if (!p) return;
    // The ones that eat see less than the one that stands guard.
    if (!a.guard && distanceTo(a, p.body.x, p.body.z) > sim.animalDef(a).see * 0.7) return;
    scatter(sim, a, p.body.x, p.body.z);
  },

  heard(sim, a, x, z, d, kind) {
    if (kind === 'animal' && d > 8) return;
    scatter(sim, a, x, z);
  },

  hurt(sim, a, x, z) {
    a.t = 0;
    scatter(sim, a, x, z);
  },

  died(sim, a) {
    if (a.guard) passGuard(sim, a);
  },

  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.state === 'flee') {
      if (a.delay > 0) {
        a.delay -= DT;
        return;
      }
      const limp = a.hp < a.maxHp * 0.45 ? 0.72 : 1;
      walkToward(sim, a, a.goalX, a.goalZ, def.run * limp, 4, 22);
      if (a.t > 0 && distanceTo(a, a.goalX, a.goalZ) > 3) return;
      a.homeX = a.x;
      a.homeZ = a.z;
      return browse(sim, a);
    }
    if (a.t <= 0) browse(sim, a);
    if (a.state === 'walk' && distanceTo(a, a.goalX, a.goalZ) > 1) walkToward(sim, a, a.goalX, a.goalZ, def.walk, 2.2, 6);
    else slowDown(sim, a, 8);
  },
};
