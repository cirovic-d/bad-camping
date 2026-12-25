import { dirX, dirZ } from '../math.js';
import { DIFFICULTY } from '../../data/difficulty.js';
import { hurtPlayer, shove } from '../players.js';
import { say } from '../vendor.js';
import { ACTS as HARE } from './lucky.js';
import { ACTS as STAG } from './crown.js';
import { ACTS as OWL, listen, noteSound, fadeSounds, loudest, startEyes, darken } from './quiet.js';
import { setAct, pause, open, pickTargets, warn, pickTarget, faceTarget, walkTo, arcHit, standBoss, distTo, shoot, lead, aimShot, firstOnLine } from './moves.js';

// Uncle Rade without the glove. He borrows an attack from each of the five and throws back
// everything the team ever sold him.

const FALLBACK = ['boot', 'bucket', 'toaster', 'frying_pan', 'cone', 'gnome'];
const AIRBORNE = new Set(['leap', 'glide', 'eyes', 'dive', 'climb']);

export const rade = {
  start(sim, boss) {
    boss.decide = choose;
    boss.side = 1;
    boss.noisy = null;
    boss.leaps = 1;
    listen(boss);
  },

  hears(sim, boss, x, z, radius, kind, by) {
    noteSound(boss, x, z, radius, kind, by);
    if (boss.hidden && by?.state === 'up' && radius >= 7) boss.noisy = { p: by, radius, t: 0.7 };
  },

  step(sim, boss, def) {
    fadeSounds(boss);
    if (boss.keepsDark && sim.tick % 20 === 0) darken(sim, boss, def);
    (OWN[boss.act] ?? BORROWED[boss.act])?.(sim, boss, def);
    if (!AIRBORNE.has(boss.act)) standBoss(sim, boss);
  },

  phase(sim, boss, def) {
    say(sim, `final.phase${boss.phase}`);
    if (boss.phase === 3) {
      boss.keepsDark = true;
      darken(sim, boss, def);
    }
  },

  hurt(sim, boss, dealt) {
    if (dealt > boss.maxHp * 0.03 && sim.rng.chance(0.3)) say(sim, 'final.hit');
  },
};

const BORROWED = {
  dig: HARE.dig, ridge: HARE.ridge, tremble: HARE.tremble, crouch: HARE.crouch, leap: HARE.leap,
  paw: STAG.paw, charge: STAG.charge, skid: STAG.skid,
  glide: OWL.glide, eyes: OWL.eyes, dive: OWL.dive, climb: OWL.climb,
};

// Which attacks he knows in each phase. He walks through the list so that every one is seen.
const PLANS = [
  ['junk', 'grab', 'junk', 'burrow'],
  ['charge', 'junk', 'leap', 'grab', 'burrow', 'storm'],
  ['dive', 'storm', 'charge', 'dive', 'grab', 'junk', 'burrow'],
];

function choose(sim, boss, def) {
  boss.weak = false;
  boss.target = pickTarget(sim, boss);
  if (!boss.target) return setAct(boss, 'stroll', 1);
  if (boss.plan > 0 && boss.plan % def.stamina[boss.crowd - 1] === 0 && !boss.rested) {
    boss.rested = true;
    return getTired(sim, boss, def);
  }
  boss.rested = false;
  if (distTo(boss, boss.target) < 3.4) return warn(sim, boss, 'swipeup', def.swipe.windup);
  const list = PLANS[boss.phase - 1];
  START[list[boss.plan++ % list.length]](sim, boss, def);
}

const START = {
  junk: (sim, boss, def) => warn(sim, boss, 'rummage', def.junk.windup),
  storm: (sim, boss, def) => warn(sim, boss, 'gather', def.storm.windup),
  grab: (sim, boss, def) => warn(sim, boss, 'reach', def.grab.windup),
  burrow: (sim, boss) => warn(sim, boss, 'dig', 0.9),
  leap: (sim, boss, def) => {
    boss.leaps = boss.phase;
    warn(sim, boss, 'crouch', def.leap.windup);
  },
  charge: (sim, boss, def) => warn(sim, boss, 'paw', def.charge.windup),
  dive: (sim, boss, def) => {
    boss.aim = loudest(sim, boss);
    startEyes(sim, boss, def);
  },
};

function getTired(sim, boss, def) {
  open(boss, 'tired', def.tired);
}

function throwJunk(sim, boss, shot) {
  const pool = sim.soldJunk.length ? sim.soldJunk : FALLBACK;
  shoot(sim, boss, { k: sim.rng.pick(pool), r: 0.4, ...shot });
}

// Three things in a row, each a little further ahead of somebody who runs. He picks the spots
// while his arm is still going back, so turning off then is the answer.
function markArmful(boss, p, def) {
  const flight = boss.t + distTo(boss, p) / def.junk.speed;
  return Array.from({ length: def.junk.shots }, (_, i) => lead(p, flight, i / (def.junk.shots - 1)));
}

function throwAt(sim, boss, mark, def, volley) {
  const from = { x: boss.x + dirX(boss.yaw), y: boss.y + 2.4, z: boss.z + dirZ(boss.yaw) };
  const v = aimShot(from, mark.x, sim.world.height(mark.x, mark.z) + 1, mark.z, def.junk.speed, 9);
  throwJunk(sim, boss, { ...from, ...v, damage: def.junk.damage, knock: 6, volley });
}

const OWN = {
  intro(sim, boss) {
    if (boss.t <= 0) setAct(boss, 'stroll', 1);
  },
  stroll(sim, boss, def) {
    const p = boss.target ?? pickTarget(sim, boss);
    if (p) walkTo(sim, boss, p.body.x, p.body.z, distTo(boss, p) > 7 ? def.speed : def.speed * 0.4, 3);
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  rummage(sim, boss, def) {
    if (boss.t > boss.dur * def.junk.lock) {
      if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 4);
      boss.marks = null;
    } else boss.marks ??= pickTargets(sim, boss).flatMap((p) => markArmful(boss, p, def));
    if (boss.t > 0) return;
    const volley = new Set();
    for (const mark of boss.marks ?? []) throwAt(sim, boss, mark, def, volley);
    pause(boss, 'stroll', 1.2);
  },
  // All of it, all at once, in every direction.
  gather(sim, boss, def) {
    if (boss.t > 0) return;
    for (let i = 0; i < def.storm.shots; i++) {
      const yaw = (i / def.storm.shots) * Math.PI * 2;
      throwJunk(sim, boss, {
        x: boss.x + dirX(yaw), y: boss.y + 1.8, z: boss.z + dirZ(yaw), vx: dirX(yaw) * def.storm.speed, vy: 3.4, vz: dirZ(yaw) * def.storm.speed, damage: def.storm.damage, knock: 6,
      });
    }
    getTired(sim, boss, def);
  },
  // The arm under the glove is longer than it should be.
  reach(sim, boss, def) {
    if (boss.target && boss.t > boss.dur * 0.32) faceTarget(boss, boss.target.body.x, boss.target.body.z, 4);
    if (boss.t > 0) return;
    const p = firstOnLine(sim, boss, boss.yaw, def.grab.range, def.grab.width);
    sim.event('tongue', { yaw: boss.yaw, len: p ? distTo(boss, p) : def.grab.range, hit: !!p });
    if (!p) return getTired(sim, boss, def);
    hurtPlayer(sim, p, def.grab.damage * DIFFICULTY[sim.difficulty].damage, { by: boss.type });
    if (p.state === 'up') shove(sim, p, p.body.x * 2 - boss.x, p.body.z * 2 - boss.z, 11, 4);
    pause(boss, 'stroll', 0.9);
  },
  swipeup(sim, boss, def) {
    if (boss.target && boss.t > boss.dur * 0.25) faceTarget(boss, boss.target.body.x, boss.target.body.z, 3.4);
    if (boss.t > 0) return;
    arcHit(sim, boss, def.swipe.r, def.swipe.damage, { knock: 9 });
    sim.event('swing', { x: boss.x, y: boss.y, z: boss.z });
    boss.plan++;
    pause(boss, 'stroll', 1.1);
  },
  tired(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  stuck(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  grounded(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  rest(sim, boss) {
    if (boss.t <= 0) setAct(boss, 'stroll', 0.6);
  },
  // Between the borrowed attacks he always walks like himself.
  hop: (sim, boss, def) => OWN.stroll(sim, boss, def),
  pace: (sim, boss, def) => OWN.stroll(sim, boss, def),
};
