import { DT } from '../config.js';
import { BTN } from './movement.js';
import { WEAPONS, gunStats } from '../data/weapons.js';

// The trigger, magazine and reload of the gun in hand. The host and the shooter's own client
// run the same steps, so a guest sees and hears the shot at once.

export const newGunState = () => ({ cool: 0, reload: 0, trigger: false, shots: 0 });

// Advances one tick and names what happened: fire, empty, reload, reloaded, or nothing.
export function stepGun(gun, stack, ammo, buttons) {
  gun.cool = Math.max(0, gun.cool - DT);
  const pressed = !!(buttons & BTN.FIRE);
  const edge = pressed && !gun.trigger;
  gun.trigger = pressed;
  if (!stack || !WEAPONS[stack.type]) {
    gun.reload = 0;
    return '';
  }
  const stats = gunStats(stack);
  if (gun.reload > 0) return stepReload(gun, stack, stats, ammo);
  if (gun.cool > 0) return '';
  const wantsReload = !!(buttons & BTN.RELOAD) && stack.mag < stats.mag;
  if (wantsReload || (edge && stack.mag <= 0)) return startReload(gun, stats, ammo, edge);
  if (!(stats.auto ? pressed : edge)) return '';
  if (stack.mag <= 0) return '';
  stack.mag--;
  gun.cool = stats.rate;
  gun.shots++;
  return 'fire';
}

function startReload(gun, stats, ammo, edge) {
  if (ammo[stats.ammo] <= 0) {
    if (edge) gun.cool = 0.25;
    return edge ? 'empty' : '';
  }
  gun.reload = stats.reload;
  return 'reload';
}

function stepReload(gun, stack, stats, ammo) {
  gun.reload -= DT;
  if (gun.reload > 0) return '';
  gun.reload = 0;
  const take = Math.min(stats.mag - stack.mag, ammo[stats.ammo]);
  stack.mag += take;
  ammo[stats.ammo] -= take;
  return 'reloaded';
}

// How far a shot may stray, in radians.
export function shotSpread(stats, body, aiming) {
  const speed = Math.hypot(body.vx, body.vz);
  let deg = aiming ? stats.aimSpread : stats.spread;
  deg += speed * (aiming ? 0.05 : 0.22) + (body.ground ? 0 : 1.5);
  if (body.crouch) deg *= 0.7;
  return (deg * Math.PI) / 180;
}

// Share of the damage left after `t` metres.
export function falloff(stats, t) {
  const [near, far, least] = stats.falloff;
  if (t <= near) return 1;
  if (t >= far) return least;
  return 1 - (1 - least) * ((t - near) / (far - near));
}
