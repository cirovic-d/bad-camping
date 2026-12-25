import { DT } from '../config.js';
import { BAYONET, WEAPONS, FRIENDLY_FIRE, HEADSHOT, gunStats } from '../data/weapons.js';
import { ITEMS, HEAL } from '../data/items.js';
import { clamp, dirX, dirZ, angleDelta } from './math.js';
import { BTN } from './movement.js';
import { stepGun, shotSpread, falloff } from './gunstate.js';
import { traceRay } from './trace.js';
import { hurtAnimal } from './animals/index.js';
import { hurtBoss, hurtMinion } from './bosses/index.js';
import { hurtPlayer, healPlayer, canAct, eyeHeight, heldStack, holdsKnife, maxHp } from './players.js';
import { makeNoise } from './noise.js';
import { hitVendor } from './vendor.js';

export const EAT_TIME = 1.1;

export function stepCombat(sim) {
  for (const p of sim.playerList) {
    if (!p.online) continue;
    if (p.state === 'inside') {
      stepKnife(sim, p);
      continue;
    }
    if (!canAct(p) || p.carry) {
      p.gun.trigger = true;
      p.gun.cool = Math.max(0, p.gun.cool - DT);
      p.eat = 0;
      continue;
    }
    if (holdsKnife(p)) stepKnife(sim, p);
    else stepHeld(sim, p, heldStack(p));
  }
}

function stepHeld(sim, p, stack) {
  if (stack && ITEMS[stack.type].kind === 'meat') return stepEating(sim, p, stack);
  p.eat = 0;
  const did = stepGun(p.gun, stack, p.ammo, p.input.b);
  if (did === 'fire') fire(sim, p, stack);
  else if (did === 'reload') sim.event('reload', { p: p.index, w: stack.type });
  else if (did === 'empty') sim.event('empty', { p: p.index, w: stack.type });
  if (did === 'fire') p.invLater = sim.tick + 24;
  else if (did === 'reloaded') sim.touchInv(p);
}

function stepEating(sim, p, stack) {
  const pressed = !!(p.input.b & BTN.FIRE);
  const edible = stack.st !== 'spoiled' && p.hp < maxHp(sim);
  p.gun.trigger = pressed;
  if (!pressed || !edible) {
    p.eat = 0;
    return;
  }
  if (p.eat === 0) sim.event('eat', { p: p.index });
  p.eat += DT;
  if (p.eat < EAT_TIME) return;
  p.eat = 0;
  healPlayer(sim, p, HEAL[stack.st ?? 'raw']);
  stack.n--;
  if (stack.n <= 0) p.slots[p.sel] = null;
  sim.stat(p, 'eaten', 1);
  sim.event('ate', { p: p.index });
  sim.touchInv(p);
}

// Works out where the player looks from, and along.
const ray = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };
export function viewRay(p) {
  const c = Math.cos(p.pitch);
  ray.x = p.body.x;
  ray.y = p.body.y + eyeHeight(p);
  ray.z = p.body.z;
  ray.dx = dirX(p.yaw) * c;
  ray.dy = Math.sin(p.pitch);
  ray.dz = dirZ(p.yaw) * c;
  return ray;
}

function stray(rng, dx, dy, dz, spread) {
  if (spread <= 0) return [dx, dy, dz];
  const a = rng.next() * Math.PI * 2;
  const r = Math.sqrt(rng.next()) * spread;
  const flat = Math.hypot(dx, dz) || 1e-6;
  const rx = -dz / flat;
  const rz = dx / flat;
  const ux = -dy * (dx / flat);
  const uz = -dy * (dz / flat);
  const cx = Math.cos(a) * r;
  const cy = Math.sin(a) * r;
  const x = dx + rx * cx + ux * cy;
  const y = dy + flat * cy;
  const z = dz + rz * cx + uz * cy;
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
}

function fire(sim, p, stack) {
  const stats = gunStats(stack);
  const view = viewRay(p);
  const { x, y, z, dx, dy, dz } = view;
  const aiming = !!(p.input.b & BTN.ALT);
  const spread = shotSpread(stats, p.body, aiming);
  const rewind = clamp(Math.round(sim.tick - (p.input.view || sim.tick)), 0, 14);
  const marks = [];
  const damaged = new Map();
  for (let i = 0; i < stats.pellets; i++) {
    const [ux, uy, uz] = stray(sim.rng, dx, dy, dz, spread);
    const hit = traceRay(sim, p, x, y, z, ux, uy, uz, 260, rewind);
    if (hit.kind === 'none') continue;
    marks.push([round(hit.x), round(hit.y), round(hit.z), hit.kind === 'world' ? hit.mat : 'flesh']);
    if (hit.kind === 'world') continue;
    const amount = stats.damage * falloff(stats, hit.t) * (hit.part === 'head' ? HEADSHOT : 1);
    const known = damaged.get(hit.ref);
    if (known) known.amount += amount;
    else damaged.set(hit.ref, { kind: hit.kind, amount, part: hit.part, x: hit.x, y: hit.y, z: hit.z });
    if (known && hit.part !== 'body') known.part = hit.part;
  }
  for (const [ref, d] of damaged) dealDamage(sim, p, ref, d, 'shot');
  if (stats.kick) {
    p.body.vx -= dx * stats.kick;
    p.body.vz -= dz * stats.kick;
  }
  sim.stat(p, 'shots', 1);
  if (!damaged.size) sim.stat(p, 'missed', 1);
  sim.event('shot', { p: p.index, w: stack.type, yaw: round(p.yaw), pitch: round(p.pitch), at: marks });
  makeNoise(sim, p.body.x, p.body.z, stats.noise, 'shot', p);
  hitVendor(sim, p, x, y, z, dx, dy, dz, 'shot');
}

const round = (v) => Math.round(v * 100) / 100;

function dealDamage(sim, p, ref, d, how) {
  const info = { by: p, x: d.x, y: d.y, z: d.z, part: d.part, how };
  if (d.kind === 'animal') hurtAnimal(sim, ref, d.amount, info);
  else if (d.kind === 'boss') hurtBoss(sim, d.amount, info);
  else if (d.kind === 'minion') hurtMinion(sim, ref, d.amount, info);
  else if (d.kind === 'player' && sim.friendlyFire) {
    hurtPlayer(sim, ref, d.amount * FRIENDLY_FIRE, { by: 'friend', x: p.body.x, z: p.body.z, knock: 1.5 });
    sim.stat(p, 'friendsHit', 1);
  }
}

export const knifeDamage = (p) => BAYONET.damage[p.sharp];

function stepKnife(sim, p) {
  p.eat = 0;
  p.gun.cool = Math.max(0, p.gun.cool - DT);
  const pressed = !!(p.input.b & BTN.FIRE);
  const edge = pressed && !p.gun.trigger;
  p.gun.trigger = pressed;
  if (!edge || p.gun.cool > 0) return;
  p.gun.cool = BAYONET.rate;
  sim.event('stab', { p: p.index });
  if (p.state === 'inside') {
    hurtBoss(sim, knifeDamage(p) * 1.6, { by: p, part: 'inside', how: 'knife', x: p.body.x, y: p.body.y + 1, z: p.body.z });
    return;
  }
  stab(sim, p);
}

// The blade is tested as a small fan, so that a hare at your feet does not need pixel aim.
function stab(sim, p) {
  const v = viewRay(p);
  const { x, y, z } = v;
  let best = null;
  for (const [side, up] of [[0, 0], [0.16, 0], [-0.16, 0], [0, -0.18], [0, 0.14], [0.13, -0.16], [-0.13, -0.16]]) {
    const yaw = p.yaw + side;
    const pitch = clamp(p.pitch + up, -1.5, 1.5);
    const c = Math.cos(pitch);
    const hit = traceRay(sim, p, x, y, z, dirX(yaw) * c, Math.sin(pitch), dirZ(yaw) * c, BAYONET.range, 0);
    if (hit.kind === 'none') continue;
    const living = hit.kind !== 'world';
    if (best && (best.living || !living)) continue;
    best = { living, kind: hit.kind, ref: hit.ref, part: hit.part === 'head' ? 'body' : hit.part, x: hit.x, y: hit.y, z: hit.z, mat: hit.mat };
    if (living) break;
  }
  if (!best) return;
  sim.event('cut', { p: p.index, x: round(best.x), y: round(best.y), z: round(best.z), mat: best.living ? 'flesh' : best.mat });
  if (!best.living) return;
  let amount = knifeDamage(p);
  if (best.kind === 'animal' && isBehind(p, best.ref)) amount *= BAYONET.behind;
  dealDamage(sim, p, best.ref, { ...best, amount }, 'knife');
}

// Behind means the animal faces away from the blade.
export function isBehind(p, a) {
  return Math.abs(angleDelta(p.yaw, a.yaw)) < 1.2;
}

export const isGun = (stack) => !!stack && !!WEAPONS[stack.type];
