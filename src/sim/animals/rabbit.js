import { DT } from '../../config.js';
import { BURROWS } from '../../data/map.js';
import { dirX, dirZ, yawTo } from '../math.js';
import { spotPlayer } from './senses.js';
import { walkToward, slowDown, distanceTo, awayFrom, wanderPoint } from './steer.js';

function nearestBurrow(a, x, z) {
  let best = null;
  let bestD = 32;
  for (const [bx, bz] of BURROWS) {
    const d = distanceTo(a, bx, bz);
    // Never run past the danger to get home.
    if (d < bestD && Math.hypot(bx - x, bz - z) > d * 0.8) {
      best = { x: bx, z: bz };
      bestD = d;
    }
  }
  return best;
}

export function startle(sim, a, x, z, delay) {
  if (a.state === 'flee' || a.state === 'burrow') {
    a.fromX = x;
    a.fromZ = z;
    a.t = Math.max(a.t, 2);
    return;
  }
  a.state = 'alert';
  a.t = delay;
  a.fromX = x;
  a.fromZ = z;
}

function bolt(sim, a) {
  a.state = 'flee';
  a.t = sim.rng.range(3.5, 5.5);
  a.zig = sim.rng.chance(0.5) ? 1 : -1;
  a.zigT = sim.rng.range(0.3, 0.6);
  a.burrow = nearestBurrow(a, a.fromX, a.fromZ);
  const away = awayFrom(sim, a, a.fromX, a.fromZ, 14);
  a.goalX = away.x;
  a.goalZ = away.z;
}

function graze(sim, a) {
  a.state = sim.rng.chance(0.55) ? 'hop' : 'idle';
  a.t = sim.rng.range(0.8, 3);
  const p = wanderPoint(sim, a, 9);
  a.goalX = p.x;
  a.goalZ = p.z;
}

export const rabbit = {
  think(sim, a) {
    if (a.state === 'burrow') return;
    const p = spotPlayer(sim, a);
    if (p) startle(sim, a, p.body.x, p.body.z, 0.35);
  },

  heard(sim, a, x, z, d, kind) {
    if (kind === 'animal') return;
    startle(sim, a, x, z, d < 6 ? 0.12 : 0.45);
  },

  hurt(sim, a, x, z) {
    a.fromX = x;
    a.fromZ = z;
    bolt(sim, a);
  },

  move(sim, a) {
    a.t -= DT;
    if (a.state === 'flee') return flee(sim, a);
    if (a.state === 'burrow') return hideBelow(sim, a);
    if (a.state === 'alert') {
      slowDown(sim, a, 30);
      if (a.t <= 0) bolt(sim, a);
      return;
    }
    if (a.t <= 0) graze(sim, a);
    if (a.state === 'hop' && distanceTo(a, a.goalX, a.goalZ) > 0.6) walkToward(sim, a, a.goalX, a.goalZ, sim.animalDef(a).walk, 6);
    else slowDown(sim, a);
  },
};

function flee(sim, a) {
  const run = sim.animalDef(a).run;
  a.zigT -= DT;
  if (a.zigT <= 0) {
    a.zig = -a.zig;
    a.zigT = sim.rng.range(0.28, 0.62);
  }
  if (a.burrow) {
    const d = distanceTo(a, a.burrow.x, a.burrow.z);
    if (d < 0.9) {
      a.state = 'burrow';
      a.gone = true;
      a.t = sim.rng.range(14, 30);
      return;
    }
    a.goalX = a.burrow.x;
    a.goalZ = a.burrow.z;
  } else if (distanceTo(a, a.goalX, a.goalZ) < 2) {
    const away = awayFrom(sim, a, a.fromX, a.fromZ, 14);
    a.goalX = away.x;
    a.goalZ = away.z;
  }
  const yaw = yawTo(a.x, a.z, a.goalX, a.goalZ) + a.zig * 0.75;
  walkToward(sim, a, a.x + dirX(yaw) * 4, a.z + dirZ(yaw) * 4, run, 11, 30);
  if (a.t > 0) return;
  if (distanceTo(a, a.fromX, a.fromZ) < 18) {
    a.t = 1.5;
    return;
  }
  a.homeX = a.x;
  a.homeZ = a.z;
  graze(sim, a);
}

function hideBelow(sim, a) {
  a.speed = 0;
  if (a.t > 0) return;
  if (sim.playerList.some((p) => p.online && distanceTo(a, p.body.x, p.body.z) < 13)) {
    a.t = 4;
    return;
  }
  a.gone = false;
  a.homeX = a.x;
  a.homeZ = a.z;
  graze(sim, a);
}
