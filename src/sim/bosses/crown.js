import { DT } from '../../config.js';
import { SOUTH_END } from '../../data/map.js';
import { DIFFICULTY } from '../../data/difficulty.js';
import { clamp, dirX, dirZ, yawTo } from '../math.js';
import { hurtPlayer } from '../players.js';
import { setAct, pause, open, warn, pickTarget, faceTarget, walkTo, moveBoss, areaHit, arcHit, standBoss, distTo, fighters } from './moves.js';

// The Crown, a stag with a tree on its head. Long charges that end in a trunk, if you are quick.

export const crown = {
  start(sim, boss) {
    boss.decide = choose;
    boss.side = 1;
    boss.called = 0;
  },
  step(sim, boss, def) {
    stepGhosts(sim, boss, def);
    ACTS[boss.act]?.(sim, boss, def);
    standBoss(sim, boss);
  },
  phase(sim, boss) {
    boss.called = 0;
  },
};

function choose(sim, boss, def) {
  boss.weak = false;
  boss.target = pickTarget(sim, boss);
  if (!boss.target) return pause(boss, 'pace', 1);
  const d = distTo(boss, boss.target);
  boss.plan++;
  if (boss.phase === 2 && !boss.minions.length && boss.plan - boss.called > 3) {
    boss.called = boss.plan;
    return warn(sim, boss, 'call', def.call.windup);
  }
  if (d < 4.4) return warn(sim, boss, boss.plan % 2 ? 'lower' : 'rear', boss.plan % 2 ? def.sweep.windup : def.stomp.windup);
  if (d < 7) return pause(boss, 'pace', 1.1);
  warn(sim, boss, 'paw', def.charge.windup);
}

export function startCharge(sim, boss, def) {
  boss.struckOne = null;
  setAct(boss, 'charge', def.charge.time);
  sim.event('charge', { x: boss.x, y: boss.y, z: boss.z, type: boss.type });
}

// One tick of a charge. Says 'hit' for a trunk or a stone, 'end' when it runs out of breath.
export function runCharge(sim, boss, def) {
  const p = boss.target;
  if (p && distTo(boss, p) > 5) faceTarget(boss, p.body.x, p.body.z, def.charge.turn);
  const solid = moveBoss(sim, boss, dirX(boss.yaw) * def.charge.speed, dirZ(boss.yaw) * def.charge.speed);
  for (const o of fighters(sim)) {
    if (boss.struckOne === o || distTo(boss, o) > boss.radius + 0.75 || o.body.y > boss.y + 2.4) continue;
    boss.struckOne = o;
    hurtPlayer(sim, o, def.charge.damage * DIFFICULTY[sim.difficulty].damage, { by: boss.type, x: boss.x, z: boss.z, knock: 9, lift: 5, limp: 1.4 });
  }
  if (solid && boss.dur - boss.t > 0.25) return 'hit';
  return boss.t <= 0 ? 'end' : '';
}

export const ACTS = {
  intro(sim, boss) {
    if (boss.t <= 0) setAct(boss, 'pace', 0.8);
  },
  // Walks a wide circle and makes up its mind.
  pace(sim, boss, def) {
    const p = boss.target ?? pickTarget(sim, boss);
    if (p) {
      const d = distTo(boss, p);
      const yaw = yawTo(boss.x, boss.z, p.body.x, p.body.z) + boss.side * (d < 11 ? 2.2 : 1.1);
      if (walkTo(sim, boss, boss.x + dirX(yaw) * 5, boss.z + dirZ(yaw) * 5, def.speed, 3)) boss.side = -boss.side;
    }
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  paw(sim, boss, def) {
    const p = boss.target;
    if (p && boss.t > boss.dur * 0.18) faceTarget(boss, p.body.x, p.body.z, 4.5);
    if (boss.t <= 0) startCharge(sim, boss, def);
  },
  charge(sim, boss, def) {
    const what = runCharge(sim, boss, def);
    if (!what) return;
    if (what === 'hit') {
      sim.event('antlersStick', { x: boss.x, y: boss.y, z: boss.z, yaw: boss.yaw });
      return open(boss, 'stuck', def.charge.stuck);
    }
    setAct(boss, 'skid', 0.9);
  },
  stuck(sim, boss) {
    if (boss.t > 0) return;
    boss.weak = false;
    pause(boss, 'pace', 1.2);
  },
  skid(sim, boss) {
    moveBoss(sim, boss, boss.vx * 0.9, boss.vz * 0.9);
    if (boss.t <= 0) pause(boss, 'pace', clamp(1.4 - boss.phase * 0.3, 0.6, 1.4));
    else if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 2);
  },
  lower(sim, boss, def) {
    if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 3);
    if (boss.t > 0) return;
    arcHit(sim, boss, def.sweep.r, def.sweep.damage, { knock: 10 });
    sim.event('swing', { x: boss.x, y: boss.y, z: boss.z });
    pause(boss, 'pace', 1.2);
  },
  rear(sim, boss, def) {
    if (boss.t > 0) return;
    areaHit(sim, boss, boss.x, boss.z, def.stomp.r, def.stomp.damage, { knock: 6, lift: 4, low: true });
    sim.event('slam', { x: boss.x, y: boss.y, z: boss.z, type: boss.type });
    pause(boss, 'pace', 1.3);
  },
  call(sim, boss, def) {
    if (boss.t > 0) return;
    callGhosts(sim, boss, def);
    pause(boss, 'pace', 1);
  },
};

function callGhosts(sim, boss, def) {
  const n = def.call.ghosts + Math.floor(sim.playerList.filter((p) => p.online).length / 2);
  for (let i = 0; i < n; i++) {
    const a = boss.yaw + ((i + 0.5) / n - 0.5) * 3.6;
    boss.minions.push({ id: sim.newId(), kind: 'ghost', x: boss.x + dirX(a) * 5, y: boss.y, z: boss.z + dirZ(a) * 5, yaw: a, hp: 20, t: 1.4 + i * 0.7, passes: 3, wait: true, hit: null });
  }
  sim.event('ghosts', { x: boss.x, y: boss.y, z: boss.z });
}

// Pale deer that run straight through everything, three times, and then are gone.
function stepGhosts(sim, boss, def) {
  for (let i = boss.minions.length - 1; i >= 0; i--) {
    const g = boss.minions[i];
    g.t -= DT;
    if (g.hp <= 0 || (g.passes <= 0 && g.wait)) {
      boss.minions.splice(i, 1);
      sim.event('ghostGone', { id: g.id, x: g.x, y: g.y, z: g.z });
      continue;
    }
    if (g.wait) {
      const p = pickNear(sim, g);
      if (p) g.yaw = yawTo(g.x, g.z, p.body.x, p.body.z);
      if (g.t <= 0) Object.assign(g, { wait: false, t: 1.9, hit: null });
      continue;
    }
    g.x = clamp(g.x + dirX(g.yaw) * def.call.speed * DT, -184, 184);
    g.z = clamp(g.z + dirZ(g.yaw) * def.call.speed * DT, -184, SOUTH_END);
    g.y = sim.world.height(g.x, g.z);
    for (const p of fighters(sim)) {
      if (g.hit === p || Math.hypot(p.body.x - g.x, p.body.z - g.z) > 1.0) continue;
      g.hit = p;
      hurtPlayer(sim, p, def.call.damage * DIFFICULTY[sim.difficulty].damage, { by: 'deer', x: g.x, z: g.z, knock: 5, lift: 2 });
    }
    if (g.t <= 0) Object.assign(g, { wait: true, t: sim.windup(1.0), passes: g.passes - 1 });
  }
}

function pickNear(sim, g) {
  const list = fighters(sim);
  list.sort((a, b) => Math.hypot(a.body.x - g.x, a.body.z - g.z) - Math.hypot(b.body.x - g.x, b.body.z - g.z));
  return list[0] ?? null;
}
