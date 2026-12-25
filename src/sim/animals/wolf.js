import { DT } from '../../config.js';
import { PLACES } from '../../data/map.js';
import { angleDelta, yawTo, turnToward, dirX, dirZ } from '../math.js';
import { isUp } from '../players.js';
import { spotPlayer } from './senses.js';
import { walkToward, slowDown, distanceTo, awayFrom, wanderPoint, drive } from './steer.js';
import { strike } from './attack.js';
import { hurtAnimal } from './index.js';

const FIRE_FEAR = 15;
const pack = (sim, a) => [...sim.animals.values()].filter((o) => o.type === 'wolf' && o.herd === a.herd);
const nearCampfire = (sim, x, z, r) => sim.fire.lit && Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z) < r;

function prowl(sim, a) {
  a.state = 'walk';
  a.t = sim.rng.range(3, 7);
  a.foe = null;
  const lead = pack(sim, a)[0];
  if (lead === a) {
    const p = wanderPoint(sim, a, 45);
    a.homeX = p.x;
    a.homeZ = p.z;
  }
  a.goalX = lead.homeX + sim.rng.range(-5, 5);
  a.goalZ = lead.homeZ + sim.rng.range(-5, 5);
}

function retreat(sim, a, x, z, seconds) {
  const to = awayFrom(sim, a, x, z, 26);
  a.state = 'flee';
  a.t = seconds;
  a.goalX = to.x;
  a.goalZ = to.z;
}

function stalk(sim, a, p) {
  for (const o of pack(sim, a)) {
    if (o.foe || o.state === 'flee') continue;
    o.foe = p;
    o.state = 'circle';
    o.t = sim.rng.range(2.2, 4.5);
    o.side = sim.rng.chance(0.5) ? 1 : -1;
  }
  sim.event('howl', { id: a.id, x: a.x, y: a.y, z: a.z });
}

function findDeer(sim, a) {
  for (const o of sim.animals.values()) if (o.type === 'deer' && distanceTo(a, o.x, o.z) < 24) return o;
  return null;
}

export const wolf = {
  think(sim, a) {
    if (nearCampfire(sim, a.x, a.z, FIRE_FEAR)) return retreat(sim, a, PLACES.camp.x, PLACES.camp.z, 4);
    if (a.state === 'flee' || a.foe) return;
    const p = spotPlayer(sim, a);
    if (p && !nearCampfire(sim, p.body.x, p.body.z, FIRE_FEAR)) return stalk(sim, a, p);
    if (!a.prey && sim.rng.chance(0.08)) a.prey = findDeer(sim, a);
  },

  heard(sim, a, x, z, d, kind, by) {
    if (kind === 'animal' || a.foe || a.state === 'flee') return;
    // Curious, not frightened: a noise at night is an invitation.
    a.state = 'walk';
    a.t = 9;
    a.goalX = x;
    a.goalZ = z;
    if (by && d < 14) stalk(sim, a, by);
  },

  hurt(sim, a, x, z, by) {
    if (a.hp < sim.animalDef(a).hp * 0.34) return retreat(sim, a, x, z, 6);
    if (by && !a.foe) stalk(sim, a, by);
  },

  died(sim, a) {
    for (const o of pack(sim, a)) if (o !== a && sim.rng.chance(0.35)) retreat(sim, o, a.x, a.z, 6);
  },

  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.state === 'flee') {
      walkToward(sim, a, a.goalX, a.goalZ, def.run, 5, 22);
      if (a.t <= 0) prowl(sim, a);
      return;
    }
    if (a.foe) return harass(sim, a, def);
    if (a.prey) return chaseDeer(sim, a, def);
    if (a.t <= 0) prowl(sim, a);
    if (distanceTo(a, a.goalX, a.goalZ) > 1.5) walkToward(sim, a, a.goalX, a.goalZ, def.walk, 3);
    else slowDown(sim, a);
  },
};

function harass(sim, a, def) {
  const p = a.foe;
  const d = distanceTo(a, p.body.x, p.body.z);
  if (!isUp(p) || d > 48 || nearCampfire(sim, p.body.x, p.body.z, FIRE_FEAR)) return prowl(sim, a);
  if (a.state === 'circle') return circle(sim, a, def, p, d);
  if (a.state === 'close') {
    walkToward(sim, a, p.body.x, p.body.z, def.run, 7, 26);
    if (d < 2.6) {
      a.state = 'windup';
      a.t = sim.windup(def.attack.windup);
      sim.event('growl', { id: a.id, x: a.x, y: a.y, z: a.z });
    } else if (a.t <= 0) back(sim, a);
    return;
  }
  if (a.state === 'windup') {
    slowDown(sim, a, 26);
    a.yaw = turnToward(a.yaw, yawTo(a.x, a.z, p.body.x, p.body.z), 5 * DT);
    if (a.t > 0) return;
    a.state = 'lunge';
    a.t = 0.42;
    a.hitDone = false;
    a.speed = 8.5;
    return;
  }
  drive(sim, a, 8.5, 40);
  if (!a.hitDone) a.hitDone = strike(sim, a, def.attack, 'wolf');
  if (a.t <= 0) back(sim, a);
}

function back(sim, a) {
  a.state = 'circle';
  a.t = sim.rng.range(1.8, 4);
  a.side = -a.side;
}

function circle(sim, a, def, p, d) {
  const toward = yawTo(a.x, a.z, p.body.x, p.body.z);
  const lean = d > 11 ? 0.35 : d < 7 ? 2.3 : 1.45;
  const yaw = toward + a.side * lean;
  walkToward(sim, a, a.x + dirX(yaw) * 4, a.z + dirZ(yaw) * 4, def.run * 0.62, 6, 18);
  if (a.t > 0) return;
  // Only one at a time, and rather from behind.
  const busy = pack(sim, a).some((o) => o !== a && (o.state === 'close' || o.state === 'windup' || o.state === 'lunge'));
  const seen = Math.abs(angleDelta(p.yaw, yawTo(p.body.x, p.body.z, a.x, a.z))) < 0.8;
  if (busy || (seen && sim.rng.chance(0.4))) {
    a.t = 0.7;
    return;
  }
  a.state = 'close';
  a.t = 3.5;
}

function chaseDeer(sim, a, def) {
  const o = a.prey;
  if (o.hp <= 0 || distanceTo(a, o.x, o.z) > 45 || a.t < -12) {
    a.prey = null;
    return prowl(sim, a);
  }
  walkToward(sim, a, o.x, o.z, def.run * 1.25, 6, 24);
  if (distanceTo(a, o.x, o.z) > 1.3) return;
  hurtAnimal(sim, o, 34, { by: null, x: a.x, y: a.y, z: a.z, part: 'body', how: 'animal' });
  a.t = 0;
  if (o.hp <= 0) a.prey = null;
}
