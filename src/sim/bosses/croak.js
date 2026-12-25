import { DT } from '../../config.js';
import { DIFFICULTY } from '../../data/difficulty.js';
import { ITEMS } from '../../data/items.js';
import { dirX, dirZ, yawTo, angleDelta } from '../math.js';
import { hurtPlayer, shove } from '../players.js';
import { removeThing, thingMass } from '../things.js';
import { KNIFE } from '../inventory.js';
import { setAct, pause, open, warn, pickTarget, faceTarget, areaHit, startLeap, stepLeap, standBoss, distTo, lead, shoot, aimShot, firstOnLine, walkTo } from './moves.js';

// Mother Croak. Tongue, belly, and a very bad temper about things thrown at her.

export const croak = {
  start(sim, boss) {
    boss.decide = choose;
    boss.guest = null;
    boss.sac = 0;
    boss.mouthful = null;
  },

  step(sim, boss, def) {
    if (boss.guest) digest(sim, boss, def);
    if (boss.mouthful) spitBack(sim, boss, def);
    ACTS[boss.act]?.(sim, boss, def);
    if (boss.act !== 'leap') standBoss(sim, boss);
  },

  hurt(sim, boss, dealt, info, def) {
    if (boss.guest) {
      boss.grip -= dealt;
      if (boss.grip <= 0) cough(sim, boss, def);
    }
    if (boss.act === 'swell' && info.part === 'weak') {
      boss.sac += dealt;
      if (boss.sac > boss.maxHp * def.croak.pop) burstSac(sim, boss, def);
    }
  },

  // She catches what is thrown at her face and returns it, with interest.
  thing(sim, boss, thing, def) {
    if (boss.mouthful || boss.weak || boss.act === 'intro' || boss.act === 'leap') return false;
    const d = Math.hypot(thing.x - boss.x, thing.y - boss.y - 1.7, thing.z - boss.z);
    if (d > 3 || Math.abs(angleDelta(boss.yaw, yawTo(boss.x, boss.z, thing.x, thing.z))) > 0.9) return false;
    boss.mouthful = { t: def.spit.delay, to: thing.thrower, thing: thing.kind === 'item' ? thing.stack : null, animal: thing.animal, mass: thingMass(thing) };
    if (thing.kind === 'item' && ITEMS[thing.stack.type].keep) boss.mouthful.keep = true;
    removeThing(sim, thing);
    sim.event('gulp', { x: boss.x, y: boss.y + 1.8, z: boss.z });
    return true;
  },
};

function spitBack(sim, boss, def) {
  const m = boss.mouthful;
  m.t -= DT;
  if (m.t > 0) return;
  boss.mouthful = null;
  const p = m.to?.state === 'up' ? m.to : pickTarget(sim, boss);
  const from = { x: boss.x + dirX(boss.yaw) * 1.8, y: boss.y + 1.9, z: boss.z + dirZ(boss.yaw) * 1.8 };
  const to = p ? lead(p, 0.6, 0.4) : { x: boss.x + dirX(boss.yaw) * 9, z: boss.z + dirZ(boss.yaw) * 9 };
  const v = aimShot(from, to.x, (p?.body.y ?? boss.y) + 0.8, to.z, def.spit.speed, 9);
  shoot(sim, boss, {
    k: m.thing?.type ?? m.animal ?? 'goo', ...from, ...v, r: 0.35, damage: def.spit.damage, knock: 8, limp: m.mass > 3 ? 1.2 : 0,
    // The thing itself survives and lies where it landed.
    onEnd: (s) => m.thing && sim.after(0, 'putBack', { stack: m.thing, x: s.x, y: s.y + 0.3, z: s.z }),
  });
}

function choose(sim, boss, def) {
  boss.weak = false;
  boss.target = pickTarget(sim, boss);
  if (!boss.target) return setAct(boss, 'sit', 1);
  const d = distTo(boss, boss.target);
  boss.plan++;
  // With somebody in her belly she still has time for the others.
  if (boss.guest && (boss.crowd < 2 || boss.plan % 2)) return setAct(boss, 'chew', 1.4);
  if (boss.guest) return warn(sim, boss, 'crouch', def.leap.windup);
  if (boss.plan % 5 === 3) {
    boss.sac = 0;
    boss.weak = true;
    return warn(sim, boss, 'swell', def.croak.windup);
  }
  if (d > def.tongue.range * 0.85 || (d > 4.5 && boss.plan % 5 !== 1)) return warn(sim, boss, 'crouch', def.leap.windup);
  boss.licks = (boss.phase === 2 ? 2 : 1) + (boss.crowd > 2 ? 1 : 0);
  warn(sim, boss, 'gape', def.tongue.windup);
}

function lick(sim, boss, def) {
  const p = firstOnLine(sim, boss, boss.yaw, def.tongue.range, def.tongue.width);
  sim.event('tongue', { yaw: boss.yaw, len: p ? distTo(boss, p) : def.tongue.range, hit: !!p });
  if (p) return swallow(sim, boss, p, def);
  boss.licks--;
  open(boss, 'tongueout', def.tongue.out * (boss.licks > 0 ? 0.6 : 1));
}

export function swallow(sim, boss, p, def) {
  hurtPlayer(sim, p, def.tongue.damage * DIFFICULTY[sim.difficulty].damage, { by: boss.type });
  if (p.state !== 'up') return setAct(boss, 'sit', 1);
  sim.dropCarried(p);
  p.state = 'inside';
  p.sel = KNIFE;
  sim.touchInv(p);
  boss.guest = p;
  boss.grip = boss.maxHp * def.belly.free;
  boss.belly = def.belly.time;
  sim.event('swallowed', { p: p.index });
  setAct(boss, 'chew', 1.6);
}

function digest(sim, boss, def) {
  const p = boss.guest;
  if (!p.online) return freeSwallowed(sim, boss);
  p.body.x = boss.x;
  p.body.y = boss.y;
  p.body.z = boss.z;
  p.body.vx = p.body.vy = p.body.vz = 0;
  boss.belly -= DT;
  if (sim.tick % 15 === 0) {
    p.hp -= def.belly.dps * 0.5 * DIFFICULTY[sim.difficulty].damage;
    p.hurtT = 0;
    if (p.hp <= 1) {
      p.hp = 1;
      boss.belly = 0;
    }
  }
  if (boss.belly <= 0) cough(sim, boss, def);
}

function cough(sim, boss, def) {
  freeSwallowed(sim, boss);
  open(boss, 'gag', def.belly.gag);
}

export function freeSwallowed(sim, boss) {
  const p = boss.guest;
  boss.guest = null;
  if (!p || p.state !== 'inside') return;
  p.state = 'up';
  p.body.x = boss.x + dirX(boss.yaw) * 2.6;
  p.body.z = boss.z + dirZ(boss.yaw) * 2.6;
  p.body.y = Math.max(boss.y + 1.4, sim.world.height(p.body.x, p.body.z) + 1.2);
  shove(sim, p, boss.x, boss.z, 7, 4);
  sim.event('freed', { p: p.index });
}

function burstSac(sim, boss, def) {
  sim.event('sacPop', { x: boss.x, y: boss.y + 1, z: boss.z });
  open(boss, 'gag', def.croak.stun);
}

const ACTS = {
  intro(sim, boss) {
    if (boss.t <= 0) setAct(boss, 'sit', 0.7);
  },
  sit(sim, boss, def) {
    if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 2.5);
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  gape(sim, boss, def) {
    // The aim is locked a moment before the tongue comes, which is the moment to step aside.
    if (boss.target && boss.t > boss.dur * 0.32) faceTarget(boss, boss.target.body.x, boss.target.body.z, 4);
    if (boss.t <= 0) lick(sim, boss, def);
  },
  tongueout(sim, boss, def) {
    if (boss.t > 0) return;
    if (boss.licks > 0) boss.target = pickTarget(sim, boss);
    if (boss.licks > 0 && boss.target) {
      boss.weak = false;
      return warn(sim, boss, 'gape', def.tongue.windup * 0.7);
    }
    boss.decide(sim, boss, def);
  },
  chew(sim, boss, def) {
    const p = boss.target;
    if (p && p !== boss.guest) walkTo(sim, boss, p.body.x, p.body.z, def.speed * 0.6, 1.5);
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  gag(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
  crouch(sim, boss, def) {
    const p = boss.target;
    if (p) faceTarget(boss, p.body.x, p.body.z, 4);
    if (boss.t > 0) return;
    const to = p ? lead(p, def.leap.air, 0.5) : boss;
    startLeap(boss, to.x, to.z, def.leap.air);
    setAct(boss, 'leap', def.leap.air);
  },
  leap(sim, boss, def) {
    if (!stepLeap(sim, boss, 4.6)) return;
    areaHit(sim, boss, boss.x, boss.z, def.leap.r, def.leap.damage, { knock: 9, lift: 4, low: true });
    pause(boss, 'rest', def.leap.rest);
  },
  swell(sim, boss, def) {
    if (boss.target) faceTarget(boss, boss.target.body.x, boss.target.body.z, 1.2);
    if (boss.t > 0) return;
    boss.weak = false;
    sim.event('croak', { x: boss.x, y: boss.y, z: boss.z });
    areaHit(sim, boss, boss.x, boss.z, def.croak.r, def.croak.damage, { knock: 13, lift: 5 });
    pause(boss, 'rest', 1.3);
  },
  rest(sim, boss, def) {
    if (boss.t <= 0) boss.decide(sim, boss, def);
  },
};

