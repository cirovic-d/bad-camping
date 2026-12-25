import { DT } from '../../config.js';
import { nearestPlayer, isUp } from '../players.js';
import { walkToward, slowDown, distanceTo, wanderPoint, awayFrom, drive } from './steer.js';
import { yawTo, turnToward } from '../math.js';
import { strike } from './attack.js';

function root(sim, a) {
  a.foe = null;
  a.state = sim.rng.chance(0.45) ? 'walk' : 'eat';
  a.t = sim.rng.range(2, 6);
  const p = wanderPoint(sim, a, 14);
  a.goalX = p.x;
  a.goalZ = p.z;
}

function challenge(sim, a, p) {
  a.state = 'windup';
  a.foe = p;
  a.t = sim.windup(sim.animalDef(a).attack.windup);
  sim.event('growl', { id: a.id, x: a.x, y: a.y, z: a.z });
}

export const boar = {
  spawn(sim, a) {
    a.anger = 0;
  },

  think(sim, a) {
    if (a.state === 'windup' || a.state === 'charge' || a.state === 'flee') return;
    const p = nearestPlayer(sim, a.x, a.z);
    if (!p) return;
    const d = distanceTo(a, p.body.x, p.body.z);
    const cornered = d < 4.2 && !p.body.crouch;
    if (cornered || (a.anger > 0 && d < 24)) challenge(sim, a, p);
  },

  heard(sim, a, x, z, d, kind) {
    if (kind !== 'shot' || a.anger > 0 || a.state === 'charge') return;
    const to = awayFrom(sim, a, x, z, 40);
    a.state = 'flee';
    a.t = 5;
    a.goalX = to.x;
    a.goalZ = to.z;
  },

  hurt(sim, a, x, z, by) {
    a.anger = 4;
    const foe = by && isUp(by) ? by : nearestPlayer(sim, a.x, a.z);
    if (foe && a.state !== 'charge' && a.state !== 'windup') challenge(sim, a, foe);
  },

  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.state === 'windup') {
      slowDown(sim, a, 20);
      if (a.foe) a.yaw = turnToward(a.yaw, yawTo(a.x, a.z, a.foe.body.x, a.foe.body.z), 6 * DT);
      if (a.t <= 0) {
        a.state = 'charge';
        a.t = 1.7;
        a.hitDone = false;
      }
      return;
    }
    if (a.state === 'charge') return charge(sim, a, def);
    if (a.state === 'flee') {
      walkToward(sim, a, a.goalX, a.goalZ, def.run, 4, 18);
      if (a.t <= 0 || distanceTo(a, a.goalX, a.goalZ) < 3) {
        a.homeX = a.x;
        a.homeZ = a.z;
        root(sim, a);
      }
      return;
    }
    if (a.t <= 0) root(sim, a);
    if (a.state === 'walk' && distanceTo(a, a.goalX, a.goalZ) > 1) walkToward(sim, a, a.goalX, a.goalZ, def.walk, 2.5);
    else slowDown(sim, a);
  },
};

function charge(sim, a, def) {
  if (a.foe && a.t > 1.2) a.yaw = turnToward(a.yaw, yawTo(a.x, a.z, a.foe.body.x, a.foe.body.z), 1.6 * DT);
  drive(sim, a, def.run * 1.25, 30);
  if (!a.hitDone) a.hitDone = strike(sim, a, def.attack, 'boar');
  if (a.t > 0) return;
  a.anger--;
  if (a.anger <= 0 || a.hp < a.maxHp * 0.25) {
    const to = awayFrom(sim, a, a.foe?.body.x ?? 0, a.foe?.body.z ?? 0, 40);
    a.state = 'flee';
    a.t = 5;
    a.goalX = to.x;
    a.goalZ = to.z;
    return;
  }
  a.state = 'idle';
  a.t = 0.8;
}
