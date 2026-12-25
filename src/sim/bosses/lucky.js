import { DT } from '../../config.js';
import { dirX, dirZ } from '../math.js';
import { setAct, pause, open, warn, pickTarget, faceTarget, walkTo, moveBoss, areaHit, startLeap, stepLeap, standBoss, distTo, lead, shoot } from './moves.js';

// Old Lucky, a hare the size of a car. Digs, leaps and slams.

export const lucky = {
  start(sim, boss) {
    boss.decide = choose;
    boss.noisy = null;
  },

  // Under the ground it follows feet. The loudest runner draws the ridge.
  hears(sim, boss, x, z, radius, kind, by) {
    if (!boss.hidden || !by || by.state !== 'up' || radius < 7) return;
    if (!boss.noisy || radius >= boss.noisy.radius) boss.noisy = { p: by, radius, t: 0.7 };
  },

  step(sim, boss, def) {
    if (boss.noisy && (boss.noisy.t -= DT) <= 0) boss.noisy = null;
    ACTS[boss.act]?.(sim, boss, def);
    if (boss.act !== 'leap') standBoss(sim, boss);
  },
};

function choose(sim, boss, def) {
  boss.weak = false;
  boss.target = pickTarget(sim, boss);
  if (!boss.target) return setAct(boss, 'hop', 1);
  const d = distTo(boss, boss.target);
  if (d < 3.2) return warn(sim, boss, 'kickup', def.kick.windup);
  boss.plan++;
  if (boss.phase === 2 && boss.plan % 4 === 3) return warn(sim, boss, 'shake', def.storm.windup);
  if (boss.plan % 2 === 0 || d > 17) return startDig(sim, boss);
  boss.leaps = sim.rng.int(...(boss.phase === 2 ? def.leap.angry : def.leap.first)) + (boss.crowd > 2 ? 1 : 0);
  warn(sim, boss, 'crouch', def.leap.windup);
}

export function startDig(sim, boss) {
  warn(sim, boss, 'dig', 0.9);
}

export const ACTS = {
  intro(sim, boss) {
    if (boss.t <= 0) setAct(boss, 'hop', 0.8);
  },

  hop(sim, boss, def) {
    const p = boss.target ?? pickTarget(sim, boss);
    if (p) {
      const d = distTo(boss, p);
      walkTo(sim, boss, p.body.x, p.body.z, d > 9 ? def.speed : def.speed * 0.35, 3.5);
    }
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },

  dig(sim, boss, def) {
    if (boss.t > 0) return;
    boss.hidden = true;
    setAct(boss, 'ridge', def.ridge.time);
    sim.event('dug', { x: boss.x, y: boss.y, z: boss.z });
  },

  // A moving ridge of earth. It turns slowly, so sharp corners shake it off.
  ridge(sim, boss, def) {
    const p = boss.noisy?.p ?? boss.target;
    if (!p) return setAct(boss, 'tremble', 0.4);
    const speed = def.ridge.speed + (boss.phase - 1) * def.ridge.faster;
    faceTarget(boss, p.body.x, p.body.z, 2.5);
    const hit = moveBoss(sim, boss, dirX(boss.yaw) * speed, dirZ(boss.yaw) * speed);
    if (hit) boss.yaw += 1.9 * DT;
    if (distTo(boss, p) < 1.5 || boss.t <= 0) warn(sim, boss, 'tremble', def.burst.windup);
  },

  tremble(sim, boss, def) {
    if (boss.t > 0) return;
    boss.hidden = false;
    const hits = areaHit(sim, boss, boss.x, boss.z, def.burst.r, def.burst.damage, { knock: 6, lift: 7, limp: 1.4 });
    sim.event('burst', { x: boss.x, y: boss.y, z: boss.z });
    if (hits) return pause(boss, 'rest', 1.1);
    open(boss, 'stuck', def.burst.stuck);
  },

  stuck(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },

  crouch(sim, boss, def) {
    const p = boss.target;
    if (p) faceTarget(boss, p.body.x, p.body.z, 5);
    if (boss.t > 0) return;
    const to = p ? lead(p, def.leap.air, 0.55) : boss;
    startLeap(boss, to.x, to.z, def.leap.air);
    setAct(boss, 'leap', def.leap.air);
  },

  leap(sim, boss, def) {
    if (!stepLeap(sim, boss, 5.5)) return;
    areaHit(sim, boss, boss.x, boss.z, def.leap.r, def.leap.damage, { knock: 8, lift: 4, low: true });
    boss.leaps--;
    if (boss.leaps > 0) boss.target = pickTarget(sim, boss);
    if (boss.leaps > 0 && boss.target) return warn(sim, boss, 'crouch', def.leap.windup * 0.62);
    pause(boss, 'rest', def.leap.rest);
  },

  kickup(sim, boss, def) {
    if (boss.t > 0) return;
    areaHit(sim, boss, boss.x, boss.z, def.kick.r, def.kick.damage, { knock: 11, lift: 4 });
    sim.event('swing', { x: boss.x, y: boss.y, z: boss.z });
    pause(boss, 'rest', 0.9);
  },

  // Shakes the stolen feet off its strings, straight at somebody.
  shake(sim, boss, def) {
    const p = boss.target;
    if (p) faceTarget(boss, p.body.x, p.body.z, 4);
    if (boss.t > 0) return;
    fan(sim, boss, 'foot', def.storm.shots, 1.5, def.storm.speed, def.storm.damage);
    pause(boss, 'rest', 1.2);
  },

  rest(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
};

// A spread of small things thrown forward.
export function fan(sim, boss, kind, n, width, speed, damage, extra = {}) {
  for (let i = 0; i < n; i++) {
    const yaw = boss.yaw + (n > 1 ? (i / (n - 1) - 0.5) * width : 0) + sim.rng.range(-0.04, 0.04);
    const pace = speed * sim.rng.range(0.85, 1.1);
    shoot(sim, boss, { k: kind, x: boss.x + dirX(yaw) * 1.4, y: boss.y + 1.6, z: boss.z + dirZ(yaw) * 1.4, vx: dirX(yaw) * pace, vy: 1.8, vz: dirZ(yaw) * pace, r: 0.32, damage, ...extra });
  }
}
