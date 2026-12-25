import { DT } from '../../config.js';
import { clamp, dirX, dirZ, yawTo } from '../math.js';
import { putOutFire } from '../fire.js';
import { nearFire } from '../players.js';
import { setAct, pause, open, warn, pickTarget, faceTarget, areaHit, standBoss, distTo, fighters } from './moves.js';
import { fan } from './lucky.js';

// The Quiet. It cannot see in its own darkness, so it listens: to running feet, to guns and
// to the real voices of the players. A noisy thing thrown away from everybody fools it.

export const quiet = {
  start(sim, boss, def) {
    boss.decide = choose;
    listen(boss);
    boss.keepsDark = true;
    boss.high = 0;
    darken(sim, boss, def);
  },

  hears(sim, boss, x, z, radius, kind, by) {
    noteSound(boss, x, z, radius, kind, by);
  },

  step(sim, boss, def) {
    fadeSounds(boss);
    if (sim.tick % 20 === 0) darken(sim, boss, def);
    ACTS[boss.act]?.(sim, boss, def);
  },

  phase(sim, boss, def) {
    darken(sim, boss, def);
  },
};

export function listen(boss) {
  boss.ears = new Map(); // player index -> { v, x, z }
  boss.lure = null;
}

export function noteSound(boss, x, z, radius, kind, by) {
  if (kind === 'thing' && radius >= 9) {
    boss.lure = { x, z, t: 5 };
    return;
  }
  if (!by || by.state !== 'up' || radius < 4) return;
  const ear = boss.ears.get(by.index) ?? { v: 0, x, z };
  ear.v = Math.max(ear.v, radius);
  ear.x = x;
  ear.y = by.body.y;
  ear.z = z;
  boss.ears.set(by.index, ear);
}

export function fadeSounds(boss) {
  for (const ear of boss.ears.values()) ear.v = Math.max(0, ear.v - 14 * DT);
  if (boss.lure && (boss.lure.t -= DT) <= 0) boss.lure = null;
}

// Every light near it goes out, and stays out while it lives.
export function darken(sim, boss, def) {
  for (const p of sim.playerList) {
    if (!p.lantern || distTo(boss, p) > def.dark) continue;
    p.lantern = false;
    sim.event('lanternOut', { p: p.index });
  }
  if (nearFire(boss.x, boss.z, def.dark)) putOutFire(sim);
}

// Whom or what it goes for next: a noisy thing first, then the loudest camper.
export function loudest(sim, boss) {
  if (boss.lure) return { x: boss.lure.x, z: boss.lure.z, lure: true };
  let best = null;
  for (const p of fighters(sim)) {
    const ear = boss.ears.get(p.index);
    if (ear && ear.v > 5 && (!best || ear.v > best.v)) best = { v: ear.v, x: ear.x, y: ear.y, z: ear.z, p };
  }
  if (best) return best;
  const p = pickTarget(sim, boss);
  // Silence. It guesses, and not very well.
  return p ? { x: p.body.x + sim.rng.range(-3, 3), y: p.body.y, z: p.body.z + sim.rng.range(-3, 3), p } : null;
}

function choose(sim, boss, def) {
  boss.weak = false;
  boss.plan++;
  const aim = loudest(sim, boss);
  if (!aim) return setAct(boss, 'glide', 1.5);
  boss.aim = aim;
  if ((boss.phase === 2 || boss.crowd > 1) && boss.plan % 3 === 2) return warn(sim, boss, 'ruffle', def.darts.windup);
  startEyes(sim, boss, def);
}

// It corrects its aim all the time, but only by what it hears. Whoever hushes in time and
// takes three soft steps aside is not where it comes down.
function followSound(boss, aim) {
  const ear = aim.p && boss.ears.get(aim.p.index);
  if (!ear || ear.v <= 6) return;
  aim.x = ear.x;
  aim.y = ear.y;
  aim.z = ear.z;
}

// The floor its target stands on. Up on the watchtower nobody is safe from something that flies.
const floorOf = (sim, aim) => Math.max(aim.y ?? -99, sim.world.height(aim.x, aim.z));

// Two huge eyes open in the dark, some way off, and look at what it heard.
export function startEyes(sim, boss, def) {
  const { aim } = boss;
  const a = sim.rng.next() * Math.PI * 2;
  boss.perch = { x: clamp(aim.x + Math.cos(a) * 15, -176, 176), z: clamp(aim.z + Math.sin(a) * 15, -176, 170) };
  boss.start = { x: boss.x, y: boss.y, z: boss.z };
  warn(sim, boss, 'eyes', def.dive.windup);
}

function flyTo(sim, boss, x, y, z, k) {
  boss.x += (x - boss.x) * k;
  boss.y += (y - boss.y) * k;
  boss.z += (z - boss.z) * k;
}

export const ACTS = {
  intro(sim, boss) {
    boss.y = sim.world.height(boss.x, boss.z) + 7 * clamp(1 - boss.t / boss.dur, 0, 1);
    if (boss.t <= 0) setAct(boss, 'glide', 1.5);
  },

  // Silent circles above the trees.
  glide(sim, boss, def) {
    const c = fighters(sim)[0]?.body ?? boss.home;
    const a = boss.clock * 0.5;
    const x = c.x + Math.cos(a) * 13;
    const z = c.z + Math.sin(a) * 13;
    faceTarget(boss, x, z, 3);
    flyTo(sim, boss, x, sim.world.height(x, z) + 8 + Math.sin(boss.clock) * 0.8, z, 1.5 * DT);
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },

  eyes(sim, boss, def) {
    const { perch, aim } = boss;
    const k = clamp((1 - boss.t / boss.dur) * 2.2, 0, 1);
    boss.x = boss.start.x + (perch.x - boss.start.x) * k;
    boss.z = boss.start.z + (perch.z - boss.start.z) * k;
    const y = sim.world.height(perch.x, perch.z) + 6.5;
    boss.y = boss.start.y + (y - boss.start.y) * k;
    faceTarget(boss, aim.x, aim.z, 8);
    followSound(boss, aim);
    if (boss.lure && !aim.lure) boss.aim = { x: boss.lure.x, z: boss.lure.z, lure: true };
    if (boss.t > 0) return;
    boss.start = { x: boss.x, y: boss.y, z: boss.z };
    boss.struckOne = false;
    const far = Math.hypot(boss.aim.x - boss.x, boss.aim.z - boss.z, 6);
    setAct(boss, 'dive', far / def.dive.speed);
    sim.event('dive', { x: boss.x, y: boss.y, z: boss.z });
  },

  dive(sim, boss, def) {
    const k = clamp(1 - boss.t / boss.dur, 0, 1);
    const { aim, start } = boss;
    if (k < def.dive.home) followSound(boss, aim);
    boss.x = start.x + (aim.x - start.x) * k;
    boss.z = start.z + (aim.z - start.z) * k;
    boss.y = start.y + (floorOf(sim, aim) + 0.2 - start.y) * k * k;
    boss.yaw = yawTo(start.x, start.z, aim.x, aim.z);
    if (boss.t > 0) return;
    if (areaHit(sim, boss, boss.x, boss.z, def.dive.r, def.dive.damage, { knock: 8, lift: 6, limp: 1.4 })) {
      return setAct(boss, 'climb', 1.3);
    }
    boss.lure = null;
    standBoss(sim, boss);
    sim.event('slam', { x: boss.x, y: boss.y, z: boss.z, type: boss.type });
    open(boss, 'grounded', def.dive.grounded);
  },

  // Beak in the ground, feathers everywhere, eyes wide open.
  grounded(sim, boss, def) {
    standBoss(sim, boss);
    if (boss.t > 0) return;
    boss.weak = false;
    if (boss.phase >= 2 && def.screech && fighters(sim).some((p) => distTo(boss, p) < def.screech.r)) {
      return warn(sim, boss, 'inhale', def.screech.windup);
    }
    setAct(boss, 'climb', 1.3);
  },

  inhale(sim, boss, def) {
    if (boss.t > 0) return;
    sim.event('screech', { x: boss.x, y: boss.y, z: boss.z });
    areaHit(sim, boss, boss.x, boss.z, def.screech.r, def.screech.damage, { knock: 12, lift: 4 });
    setAct(boss, 'climb', 1.3);
  },

  climb(sim, boss) {
    boss.y += 6.2 * DT;
    boss.x += dirX(boss.yaw) * 4 * DT;
    boss.z += dirZ(boss.yaw) * 4 * DT;
    if (boss.t <= 0) pause(boss, 'glide', boss.phase >= 2 ? 1.6 : 2.6);
  },

  ruffle(sim, boss, def) {
    faceTarget(boss, boss.aim.x, boss.aim.z, 6);
    if (boss.t > 0) return;
    const d = Math.max(4, Math.hypot(boss.aim.x - boss.x, boss.aim.z - boss.z));
    const drop = (boss.y - floorOf(sim, boss.aim)) / (d / def.darts.speed);
    fan(sim, boss, 'feather', def.darts.shots, 0.7, def.darts.speed, def.darts.damage, { g: 0, y: boss.y + 1, vy: -drop + 0.6, r: 0.4 });
    pause(boss, 'glide', 1.4);
  },
};
