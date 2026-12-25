import { DT } from '../../config.js';
import { LAKE, SWAMP } from '../../data/map.js';
import { spotPlayer } from './senses.js';
import { walkToward, slowDown, distanceTo, wanderPoint } from './steer.js';

const nearestWater = (a) => (distanceTo(a, LAKE.x, LAKE.z) < distanceTo(a, SWAMP.x, SWAMP.z) ? LAKE : SWAMP);

function plunge(sim, a) {
  if (a.state === 'flee' || a.state === 'under') return;
  const w = nearestWater(a);
  a.state = 'flee';
  a.t = 4;
  a.goalX = w.x + sim.rng.range(-6, 6);
  a.goalZ = w.z + sim.rng.range(-6, 6);
}

export const frog = {
  think(sim, a) {
    if (a.state !== 'under' && spotPlayer(sim, a)) plunge(sim, a);
  },

  heard(sim, a, x, z, d, kind) {
    if (kind !== 'animal' && d < 7) plunge(sim, a);
  },

  hurt(sim, a) {
    plunge(sim, a);
  },

  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.state === 'under') return surface(sim, a);
    if (a.state === 'flee') {
      hop(sim, a, def.run);
      const depth = sim.world.waterDepth(a.x, a.z);
      if (depth > 0.35 || (a.t <= 0 && depth > 0.1)) {
        a.state = 'under';
        a.gone = true;
        a.t = sim.rng.range(7, 16);
        sim.event('splash', { x: a.x, y: a.y, z: a.z, v: 0.25 });
      } else if (a.t <= 0) settle(sim, a);
      return;
    }
    if (a.t <= 0) settle(sim, a);
    if (a.state === 'hop' && distanceTo(a, a.goalX, a.goalZ) > 0.4) hop(sim, a, def.walk);
    else slowDown(sim, a, 30);
  },
};

// Frogs move in single leaps with a rest between them.
function hop(sim, a, speed) {
  a.hopT = (a.hopT ?? 0) - DT;
  if (a.hopT <= 0) a.hopT = speed > 2 ? 0.62 : 0.95;
  if (a.hopT > (speed > 2 ? 0.16 : 0.45)) walkToward(sim, a, a.goalX, a.goalZ, speed, 9, 40);
  else slowDown(sim, a, 40);
}

function settle(sim, a) {
  a.state = sim.rng.chance(0.4) ? 'hop' : 'idle';
  a.t = sim.rng.range(1.2, 5);
  const p = wanderPoint(sim, a, 4);
  a.goalX = p.x;
  a.goalZ = p.z;
}

function surface(sim, a) {
  a.speed = 0;
  if (a.t > 0) return;
  if (sim.playerList.some((p) => p.online && distanceTo(a, p.body.x, p.body.z) < 7)) {
    a.t = 3;
    return;
  }
  a.x = a.homeX;
  a.z = a.homeZ;
  a.y = sim.world.height(a.x, a.z);
  a.gone = false;
  settle(sim, a);
}
