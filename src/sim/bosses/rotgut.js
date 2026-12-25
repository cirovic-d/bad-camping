import { DT } from '../../config.js';
import { DIFFICULTY } from '../../data/difficulty.js';
import { ITEMS } from '../../data/items.js';
import { dirX, dirZ } from '../math.js';
import { hurtPlayer } from '../players.js';
import { removeThing } from '../things.js';
import { setAct, pause, open, pickTargets, warn, pickTarget, faceTarget, walkTo, arcHit, areaHit, standBoss, distTo, lead, shoot, aimShot, fighters } from './moves.js';
import { startCharge, runCharge } from './crown.js';

// Rotgut. Slow, strong and always hungry.

export const rotgut = {
  start(sim, boss) {
    boss.decide = choose;
    boss.full = 0;
    boss.standing = 4;
  },
  step(sim, boss, def) {
    boss.full = Math.max(0, boss.full - DT);
    if (FREE.has(boss.act) && boss.full === 0 && sim.tick % 6 === 0) smellMeat(sim, boss, def);
    ACTS[boss.act]?.(sim, boss, def);
    standBoss(sim, boss);
  },
};

const FREE = new Set(['lumber', 'rest', 'snack']);

// Any meat on the ground is more interesting than the people around it.
function smellMeat(sim, boss, def) {
  let best = null;
  let bestD = def.eat.reach;
  for (const t of sim.things.values()) {
    if (t.kind !== 'item' || t.holder || t.body || t === boss.sour || ITEMS[t.stack.type].kind !== 'meat') continue;
    const d = Math.hypot(t.x - boss.x, t.z - boss.z);
    if (d < bestD && Math.abs(t.y - boss.y) < 2.5) {
      best = t;
      bestD = d;
    }
  }
  if (!best) return;
  boss.snack = best;
  if (boss.act !== 'snack') setAct(boss, 'snack', 6);
}

function choose(sim, boss, def) {
  boss.weak = false;
  boss.target = pickTarget(sim, boss);
  if (!boss.target) return setAct(boss, 'lumber', 1);
  const d = distTo(boss, boss.target);
  boss.plan++;
  if (boss.plan % 5 === 4) {
    sim.event('roar', { x: boss.x, y: boss.y, z: boss.z });
    return open(boss, 'roar', def.roar.time);
  }
  if (boss.phase === 2 && boss.plan % 4 === 1) return warn(sim, boss, 'heave', def.vomit.windup);
  if (boss.phase === 2 && d > 6 && boss.plan % 4 === 3) return warn(sim, boss, 'snort', def.rush.windup);
  if (d < def.swipe.r) return startSwipe(sim, boss, def);
  if (d > 7.5 && boss.act !== 'rest') {
    const tree = treeBetween(sim, boss, boss.target);
    if (tree && boss.plan % 2) {
      boss.tree = tree;
      return warn(sim, boss, 'push', def.topple.windup);
    }
    boss.weak = true; // both arms up, belly out
    return warn(sim, boss, 'lift', def.log.windup);
  }
  pause(boss, 'lumber', 1.6);
}

function startSwipe(sim, boss, def) {
  boss.swipes = boss.phase === 2 ? 2 : 1;
  warn(sim, boss, 'swipeup', def.swipe.windup);
}

// A tree close to the bear that would fall on its target.
function treeBetween(sim, boss, p) {
  let best = null;
  sim.world.colliders.forNear(boss.x, boss.z, 5, (col) => {
    if (col.tree === undefined || sim.felled.has(col.tree)) return;
    const d = Math.hypot(col.x - boss.x, col.z - boss.z);
    if (d > 4.2) return;
    const reach = Math.hypot(p.body.x - col.x, p.body.z - col.z);
    if (reach < 9 && reach > 2 && reach < distTo(boss, p)) best = col;
  });
  return best;
}

// Where a log is going to land is settled while it is still over his head: at somebody's feet,
// or where they are running to. He stops turning then, and that is the moment to turn off.
function markFor(sim, boss, p, def) {
  const flight = boss.t + distTo(boss, p) / def.log.speed;
  return lead(p, flight, sim.rng.pick(def.log.leads));
}

function throwLog(sim, boss, to, def) {
  const from = { x: boss.x + dirX(boss.yaw) * 1.2, y: boss.y + 3.3, z: boss.z + dirZ(boss.yaw) * 1.2 };
  const v = aimShot(from, to.x, sim.world.height(to.x, to.z) + 0.6, to.z, def.log.speed, 9);
  shoot(sim, boss, { k: 'log', ...from, ...v, r: def.log.r, damage: def.log.damage, knock: 9, limp: 1.3 });
}

const ACTS = {
  intro(sim, boss) {
    if (boss.t <= 0) setAct(boss, 'lumber', 1);
  },
  lumber(sim, boss, def) {
    const p = boss.target ?? pickTarget(sim, boss);
    if (p) {
      const solid = walkTo(sim, boss, p.body.x, p.body.z, def.speed * (boss.phase === 2 ? 1.22 : 1), 2.2);
      if (solid?.tree !== undefined) sim.fellTree(solid.tree, boss.yaw);
      if (distTo(boss, p) < def.swipe.r * 0.85) return startSwipe(sim, boss, def);
    }
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  swipeup(sim, boss, def) {
    if (boss.target && boss.t > boss.dur * 0.25) faceTarget(boss, boss.target.body.x, boss.target.body.z, 3.2);
    if (boss.t > 0) return;
    arcHit(sim, boss, def.swipe.r, def.swipe.damage, { knock: 9, half: 1.05 });
    sim.event('swing', { x: boss.x, y: boss.y, z: boss.z });
    if (--boss.swipes > 0) return warn(sim, boss, 'swipeup', def.swipe.windup * 0.7);
    pause(boss, 'rest', 1.5);
  },
  lift(sim, boss, def) {
    if (boss.t > boss.dur * def.log.lock) {
      if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 2.8);
      boss.marks = null;
    } else boss.marks ??= pickTargets(sim, boss).map((p) => markFor(sim, boss, p, def));
    if (boss.t > 0) return;
    boss.weak = false;
    for (const mark of boss.marks ?? []) throwLog(sim, boss, mark, def);
    pause(boss, 'rest', 1.4);
  },
  push(sim, boss, def) {
    const { tree } = boss;
    faceTarget(boss, tree.x, tree.z, 4);
    if (boss.t > 0) return;
    const p = boss.target;
    const yaw = p ? Math.atan2(tree.x - p.body.x, tree.z - p.body.z) : boss.yaw;
    sim.fellTree(tree.tree, yaw);
    sim.after(0.75, 'treeLands', { x: tree.x, z: tree.z, yaw, reach: def.topple.reach, width: def.topple.width, damage: def.topple.damage });
    pause(boss, 'rest', 1.7);
  },
  roar(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  snack(sim, boss, def) {
    const t = boss.snack;
    if (!t || !sim.things.has(t.id) || t.holder || boss.t <= 0) {
      if (boss.t <= 0) Object.assign(boss, { sour: t, full: 4 }); // out of reach, so it was never tasty
      boss.snack = null;
      return setAct(boss, 'lumber', 0.5);
    }
    walkTo(sim, boss, t.x, t.z, def.speed * 1.25, 4);
    if (Math.hypot(t.x - boss.x, t.z - boss.z) > 1.9) return;
    const cooked = t.stack.st === 'cooked';
    t.stack.n--;
    t.changed = sim.tick;
    if (t.stack.n <= 0) removeThing(sim, t);
    boss.snack = null;
    boss.full = def.eat.wait;
    sim.event('munch', { x: boss.x, y: boss.y, z: boss.z });
    open(boss, 'eat', cooked ? def.eat.cooked : def.eat.raw);
  },
  eat(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  snort(sim, boss, def) {
    if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 3);
    if (boss.t <= 0) {
      startCharge(sim, boss, RUSH(def));
    }
  },
  charge(sim, boss, def) {
    const what = runCharge(sim, boss, RUSH(def));
    if (what === 'hit') {
      areaHit(sim, boss, boss.x, boss.z, 2, 8, { knock: 4 });
      sim.event('slam', { x: boss.x, y: boss.y, z: boss.z, type: boss.type });
    }
    if (what) pause(boss, 'rest', 1.8);
  },
  heave(sim, boss, def) {
    const p = boss.target;
    if (boss.t > boss.dur * def.vomit.lock) {
      if (p) faceTarget(boss, p.body.x, p.body.z, 2);
      boss.marks = null;
    } else boss.marks ??= [p ? lead(p, boss.t, 0.4) : boss, { x: boss.x + dirX(boss.yaw + 0.5) * 6, z: boss.z + dirZ(boss.yaw + 0.5) * 6 }];
    if (boss.t > 0) return;
    for (const s of boss.marks) {
      const zone = { id: sim.newId(), x: s.x, z: s.z, r: def.vomit.r, t: def.vomit.time, dps: def.vomit.dps };
      boss.zones.push(zone);
      sim.event('zone', { id: zone.id, x: zone.x, z: zone.z, r: zone.r, t: zone.t });
    }
    pause(boss, 'rest', 1.2);
  },
  rest(sim, boss, def) {
    if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 1);
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
};

const rushCache = new Map();
function RUSH(def) {
  if (!rushCache.has(def)) rushCache.set(def, { charge: { speed: def.rush.speed, time: def.rush.time, damage: def.rush.damage, turn: def.rush.turn } });
  return rushCache.get(def);
}

// A felled tree comes down along a line.
export function treeLands(sim, { x, z, yaw, reach, width, damage }) {
  for (const p of fighters(sim)) {
    const dx = p.body.x - x;
    const dz = p.body.z - z;
    const t = dx * dirX(yaw) + dz * dirZ(yaw);
    if (t < 0 || t > reach || Math.abs(dx * dirZ(yaw) - dz * dirX(yaw)) > width) continue;
    hurtPlayer(sim, p, damage * DIFFICULTY[sim.difficulty].damage, { by: 'tree', x, z, knock: 4, lift: 2, limp: 1.4 });
  }
}
