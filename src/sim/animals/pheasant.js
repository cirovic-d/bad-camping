import { DT } from '../../config.js';
import { spotPlayer } from './senses.js';
import { walkToward, slowDown, distanceTo, wanderPoint, flyToward, awayFrom } from './steer.js';

function flush(sim, a, x, z) {
  if (a.state === 'fly') return;
  const to = awayFrom(sim, a, x, z, sim.rng.range(42, 66), 0.5);
  a.state = 'fly';
  a.t = 12;
  a.goalX = to.x;
  a.goalZ = to.z;
  a.speed = 4;
  sim.event('flush', { id: a.id, x: a.x, y: a.y, z: a.z });
}

function peck(sim, a) {
  a.state = sim.rng.chance(0.5) ? 'walk' : 'eat';
  a.t = sim.rng.range(1, 4);
  const p = wanderPoint(sim, a, 8);
  a.goalX = p.x;
  a.goalZ = p.z;
}

export const pheasant = {
  think(sim, a) {
    if (a.state === 'fly') return;
    const p = spotPlayer(sim, a);
    if (p) flush(sim, a, p.body.x, p.body.z);
  },

  heard(sim, a, x, z, d, kind) {
    if (kind === 'shot' || d < 6) flush(sim, a, x, z);
  },

  hurt(sim, a, x, z) {
    flush(sim, a, x, z);
  },

  move(sim, a) {
    a.t -= DT;
    if (a.state === 'fly') return glide(sim, a);
    if (a.t <= 0) peck(sim, a);
    if (a.state === 'walk' && distanceTo(a, a.goalX, a.goalZ) > 0.5) walkToward(sim, a, a.goalX, a.goalZ, sim.animalDef(a).walk, 4);
    else slowDown(sim, a);
  },
};

function glide(sim, a) {
  const d = distanceTo(a, a.goalX, a.goalZ);
  const ground = sim.world.height(a.x, a.z);
  const cruise = d > 14 ? ground + 6.5 : ground + Math.max(0.1, d * 0.42);
  flyToward(sim, a, a.goalX, cruise, a.goalZ, d > 10 ? sim.animalDef(a).run : 5, 2.6, a.t > 10.4 ? 6 : 3);
  if ((d < 2 && a.y < ground + 0.6) || a.t <= 0) {
    a.y = ground;
    a.homeX = a.x;
    a.homeZ = a.z;
    peck(sim, a);
  }
}
