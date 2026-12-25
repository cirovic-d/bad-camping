import { DT } from '../../config.js';
import { LAKE, CRATER } from '../../data/map.js';
import { ITEMS } from '../../data/items.js';
import { yawTo, turnToward, dirX, dirZ } from '../math.js';
import { nearestPlayer, shove, isUp } from '../players.js';
import { removeThing } from '../things.js';
import { spotPlayer } from './senses.js';
import { walkToward, slowDown, distanceTo, awayFrom, drive, wanderPoint } from './steer.js';
import { strike } from './attack.js';
import { vanish, legendFalls } from '../legends.js';

// The three animals of the torn pages.

function bolt(sim, a, x, z) {
  if (a.state === 'flee') return;
  const to = awayFrom(sim, a, x, z, 80, 0.3);
  a.state = 'flee';
  a.t = 6;
  a.goalX = to.x;
  a.goalZ = to.z;
  sim.event('neigh', { id: a.id, x: a.x, y: a.y, z: a.z });
}

export const unicorn = {
  think(sim, a) {
    const p = spotPlayer(sim, a);
    if (p) bolt(sim, a, p.body.x, p.body.z);
  },
  heard(sim, a, x, z, d, kind) {
    if (kind !== 'animal') bolt(sim, a, x, z);
  },
  hurt(sim, a, x, z) {
    bolt(sim, a, x, z);
  },
  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.state === 'flee') {
      walkToward(sim, a, a.goalX, a.goalZ, def.run, 4, 24);
      if (a.t <= 0 || distanceTo(a, a.goalX, a.goalZ) < 4) vanish(sim, a);
      return;
    }
    if (a.t <= 0) {
      // Strolls along the shore and drinks.
      a.state = sim.rng.chance(0.5) ? 'eat' : 'walk';
      a.t = sim.rng.range(5, 10);
      const t = Math.atan2(a.z - LAKE.z, a.x - LAKE.x) + 0.22;
      a.goalX = LAKE.x + Math.cos(t) * LAKE.rx * 1.12;
      a.goalZ = LAKE.z + Math.sin(t) * LAKE.rz * 1.12;
    }
    if (a.state === 'walk' && distanceTo(a, a.goalX, a.goalZ) > 1) walkToward(sim, a, a.goalX, a.goalZ, def.walk, 2, 5);
    else slowDown(sim, a, 6);
  },
};

function pickFoe(sim, a, reach) {
  const p = nearestPlayer(sim, a.x, a.z);
  return p && distanceTo(a, p.body.x, p.body.z) < reach ? p : null;
}

const GRACE = 12; // seconds they wait for somebody to get up again

// Somebody on their feet to fight with. When there is nobody left, it leaves for today.
function opponent(sim, a, reach) {
  const p = a.foe;
  if (p && isUp(p) && distanceTo(a, p.body.x, p.body.z) < reach) return p;
  a.foe = pickFoe(sim, a, reach);
  if (a.foe) {
    a.alone = 0;
    a.state = 'alert';
    a.t = 1;
    return a.foe;
  }
  a.alone = (a.alone ?? 0) + DT;
  slowDown(sim, a, 14);
  if (a.alone > GRACE) vanish(sim, a);
  return null;
}

export const centaur = {
  spawn(sim, a) {
    a.calm = true;
    a.moves = 0;
  },
  think(sim, a) {
    if (a.foe) return;
    a.foe = pickFoe(sim, a, a.calm ? 11 : 45);
    if (a.foe && a.calm) wakeUp(sim, a);
  },
  heard(sim, a, x, z, d, kind, by) {
    if (kind === 'shot' && by && !a.foe) {
      a.foe = by;
      wakeUp(sim, a);
    }
  },
  hurt(sim, a, x, z, by) {
    if (by && !a.foe) a.foe = by;
    if (a.calm) wakeUp(sim, a);
  },
  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.calm) return stroll(sim, a, def);
    const p = opponent(sim, a, 60);
    if (p) duel(sim, a, def, p);
  },
};

// Potters about with the deer, a few steps at a time.
function stroll(sim, a, def) {
  if (a.t <= 0) {
    const to = wanderPoint(sim, a, 6);
    Object.assign(a, { state: a.state === 'walk' ? 'idle' : 'walk', t: sim.rng.range(4, 9), goalX: to.x, goalZ: to.z });
  }
  if (a.state === 'walk' && distanceTo(a, a.goalX, a.goalZ) > 1) walkToward(sim, a, a.goalX, a.goalZ, def.walk, 2, 5);
  else slowDown(sim, a, 6);
}

function wakeUp(sim, a) {
  a.calm = false;
  a.state = 'alert';
  a.t = 1.2;
  sim.event('challenge', { id: a.id, x: a.x, y: a.y, z: a.z });
}

// Keeps its distance, then thrusts or rides its enemy down.
function duel(sim, a, def, p) {
  const d = distanceTo(a, p.body.x, p.body.z);
  const face = yawTo(a.x, a.z, p.body.x, p.body.z);
  if (a.state === 'windup') {
    slowDown(sim, a, 22);
    a.yaw = turnToward(a.yaw, face, 3 * DT);
    if (a.t > 0) return;
    a.state = a.next;
    a.t = a.next === 'charge' ? 1.5 : 0.35;
    a.hitDone = false;
    return;
  }
  if (a.state === 'thrust' || a.state === 'charge') {
    if (a.state === 'charge') drive(sim, a, 12.5, 40);
    else drive(sim, a, 4, 30);
    if (!a.hitDone) a.hitDone = strike(sim, a, def.attack, 'centaur');
    if (a.t <= 0) {
      a.state = 'rest';
      a.t = 1.5;
    }
    return;
  }
  if (a.state === 'rest' || a.state === 'alert') {
    slowDown(sim, a, 14);
    if (a.t <= 0) {
      a.state = 'walk';
      a.t = sim.rng.range(0.6, 1.8);
      a.side = sim.rng.chance(0.5) ? 1 : -1;
    }
    return;
  }
  const yaw = face + a.side * (d > 9 ? 0.4 : 1.35);
  walkToward(sim, a, a.x + dirX(yaw) * 4, a.z + dirZ(yaw) * 4, def.run * 0.75, 5, 18);
  if (a.t > 0) return;
  a.next = d < 4.5 ? 'thrust' : 'charge';
  a.state = 'windup';
  a.t = sim.windup(a.next === 'thrust' ? def.attack.windup : 1.05);
  sim.event('growl', { id: a.id, x: a.x, y: a.y, z: a.z });
}

const HEADS = 3;
const LEASH = 65; // metres from the crater's middle it will go
const BED = { x: CRATER.x - 4, z: CRATER.z + 9 };

export const cerberus = {
  spawn(sim, a) {
    a.fed = 0;
    a.patience = 30;
    a.state = 'walk';
  },
  think(sim, a) {
    if (a.state === 'content') return;
    eatDinner(sim, a);
    if (a.angry || a.fed >= HEADS) return;
    const p = pickFoe(sim, a, 20);
    if (!p) return;
    a.foe = p;
    a.patience -= 0.2;
    if (a.patience <= 0 || distanceTo(a, p.body.x, p.body.z) < 4.5) provoke(sim, a, p);
  },
  heard(sim, a, x, z, d, kind, by) {
    if (kind === 'shot' && by && d < 40) provoke(sim, a, by);
  },
  hurt(sim, a, x, z, by) {
    if (by) provoke(sim, a, by);
  },
  move(sim, a) {
    a.t -= DT;
    const def = sim.animalDef(a);
    if (a.state === 'content') return calmDown(sim, a);
    if (!a.angry) {
      if (a.state === 'walk') {
        if (distanceTo(a, BED.x, BED.z) < 2) a.state = 'sit';
        return walkToward(sim, a, BED.x, BED.z, def.walk, 2, 6);
      }
      if (a.foe) a.yaw = turnToward(a.yaw, yawTo(a.x, a.z, a.foe.body.x, a.foe.body.z), 2 * DT);
      return slowDown(sim, a);
    }
    const strayed = distanceTo(a, CRATER.x, CRATER.z);
    if (strayed > LEASH) a.homing = true;
    if (a.homing) {
      a.homing = strayed > LEASH * 0.6;
      a.state = 'close';
      return walkToward(sim, a, BED.x, BED.z, def.run, 4, 16);
    }
    const p = opponent(sim, a, 60);
    if (p) hound(sim, a, def, p);
  },
};

function provoke(sim, a, p) {
  if (a.angry || a.state === 'content') return;
  a.angry = true;
  a.foe = p;
  a.state = 'close';
  a.t = 4;
  sim.event('bark', { id: a.id, x: a.x, y: a.y, z: a.z });
}

// One piece of cooked meat for each head, thrown to it or left in front of it.
function eatDinner(sim, a) {
  for (const t of [...sim.things.values()]) {
    if (t.kind !== 'item' || t.holder || ITEMS[t.stack.type].kind !== 'meat' || t.stack.st !== 'cooked') continue;
    if (distanceTo(a, t.x, t.z) > 5) continue;
    a.fed += t.stack.n;
    removeThing(sim, t);
    sim.event('fed', { id: a.id, n: Math.min(HEADS, a.fed), x: a.x, y: a.y, z: a.z });
    a.state = 'eat';
    a.t = 2;
    if (a.fed < HEADS) return;
    a.state = 'content';
    a.t = 7;
    a.angry = false;
    a.foe = null;
    return;
  }
}

// Three full bellies. It leaves the paw it was chewing and goes back to sleep.
function calmDown(sim, a) {
  slowDown(sim, a);
  if (a.t > 0) return;
  sim.animals.delete(a.id);
  legendFalls(sim, a, null);
}

function hound(sim, a, def, p) {
  const d = distanceTo(a, p.body.x, p.body.z);
  const face = yawTo(a.x, a.z, p.body.x, p.body.z);
  if (a.state === 'eat') {
    slowDown(sim, a, 20);
    if (a.t <= 0) a.state = 'close';
    return;
  }
  if (a.state === 'close') {
    walkToward(sim, a, p.body.x, p.body.z, def.run, 4, 16);
    if (d < 5.5) startBite(sim, a, 3);
    return;
  }
  if (a.state === 'windup') {
    slowDown(sim, a, 26);
    a.yaw = turnToward(a.yaw, face, 4 * DT);
    if (a.t > 0) return;
    a.state = 'lunge';
    a.t = 0.4;
    a.hitDone = false;
    return;
  }
  if (a.state === 'lunge') {
    drive(sim, a, 10, 60);
    if (!a.hitDone) a.hitDone = strike(sim, a, def.attack, 'cerberus');
    if (a.t > 0) return;
    // Three heads, three bites, then all of them have to breathe.
    if (--a.bites > 0) return startBite(sim, a, a.bites, 0.55);
    a.state = 'rest';
    a.t = 2.4;
    if (d < 5) shove(sim, p, a.x, a.z, 5, 2);
    sim.event('bark', { id: a.id, x: a.x, y: a.y, z: a.z });
    return;
  }
  slowDown(sim, a, 14);
  if (a.t <= 0) a.state = 'close';
}

function startBite(sim, a, bites, haste = 1) {
  a.bites = bites;
  a.state = 'windup';
  a.t = sim.windup(sim.animalDef(a).attack.windup * haste);
  sim.event('growl', { id: a.id, x: a.x, y: a.y, z: a.z });
}
