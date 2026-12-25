import { DT } from '../../config.js';
import { PLACES } from '../../data/map.js';
import { spotPlayer } from './senses.js';
import { awayFrom, flyToward, distanceTo } from './steer.js';
import { randomPerch } from './population.js';

function leavePerch(sim, a) {
  if (a.state === 'fly') return;
  const perch = randomPerch(sim, a.x, a.z, 20, 60);
  if (!perch) return;
  a.state = 'fly';
  a.t = 20;
  a.goalX = perch.x;
  a.goalY = perch.y;
  a.goalZ = perch.z;
}

export const owl = {
  think(sim, a) {
    if (a.state !== 'fly' && spotPlayer(sim, a)) leavePerch(sim, a);
  },

  heard(sim, a, x, z, d, kind) {
    if (kind === 'shot' || d < 7) leavePerch(sim, a);
  },

  hurt(sim, a) {
    leavePerch(sim, a);
  },

  move(sim, a) {
    a.t -= DT;
    if (a.state === 'fly') {
      const d = distanceTo(a, a.goalX, a.goalZ);
      const over = sim.world.height(a.x, a.z) + 9;
      flyToward(sim, a, a.goalX, d > 7 ? Math.max(over, a.goalY) : a.goalY, a.goalZ, d > 6 ? sim.animalDef(a).run : 3.2, 2.2, 3);
      if ((d < 0.7 && Math.abs(a.y - a.goalY) < 0.6) || a.t <= 0) {
        a.x = a.goalX;
        a.y = a.goalY;
        a.z = a.goalZ;
        a.speed = 0;
        a.state = 'perch';
        a.t = sim.rng.range(6, 14);
      }
      return;
    }
    if (a.t > 0) return;
    a.t = sim.rng.range(6, 16);
    // The head turns first. The body follows when it feels like it.
    a.yaw += sim.rng.range(-0.9, 0.9);
    if (sim.rng.chance(0.12)) leavePerch(sim, a);
    else if (sim.rng.chance(0.4)) sim.event('hoot', { id: a.id, x: a.x, y: a.y, z: a.z });
  },
};

// Bats flutter around whatever shines: the campfire or somebody's lantern.
function nearestLight(sim, a) {
  let best = sim.fire.lit ? { x: PLACES.camp.x, z: PLACES.camp.z } : null;
  let bestD = best ? distanceTo(a, best.x, best.z) : Infinity;
  for (const p of sim.playerList) {
    if (!p.online || !p.lantern) continue;
    const d = distanceTo(a, p.body.x, p.body.z);
    if (d < bestD && d < 60) {
      best = { x: p.body.x, z: p.body.z };
      bestD = d;
    }
  }
  return best && bestD < 70 ? best : null;
}

export const bat = {
  think(sim, a) {
    if (sim.rng.chance(0.3)) a.light = nearestLight(sim, a);
  },

  heard(sim, a, x, z, d, kind) {
    if (kind === 'shot') a.scare = 3;
  },

  move(sim, a) {
    a.t -= DT;
    a.scare = Math.max(0, (a.scare ?? 0) - DT);
    if (a.t <= 0 && a.leaving) {
      // Up and off to wherever bats spend the day.
      const to = awayFrom(sim, a, PLACES.camp.x, PLACES.camp.z, 40, 0.6);
      Object.assign(a, { t: 2, goalX: to.x, goalZ: to.z, goalY: sim.world.height(a.x, a.z) + 14 });
    } else if (a.t <= 0) {
      a.t = sim.rng.range(0.35, 0.9);
      const cx = a.light?.x ?? a.homeX;
      const cz = a.light?.z ?? a.homeZ;
      const r = a.light ? sim.rng.range(1.8, 6) : sim.rng.range(3, 12);
      const t = sim.rng.next() * 6.28;
      a.goalX = cx + Math.cos(t) * r;
      a.goalZ = cz + Math.sin(t) * r;
      a.goalY = sim.world.height(a.goalX, a.goalZ) + sim.rng.range(1.6, 3.6);
    }
    const def = sim.animalDef(a);
    flyToward(sim, a, a.goalX, a.goalY, a.goalZ, a.scare || a.leaving ? def.run : def.walk, 8, 4);
  },
};
