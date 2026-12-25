import { DT } from '../config.js';
import { SOUTH_END } from '../data/map.js';
import { clamp, dirX, dirZ } from './math.js';
import { pushOut, insideOutline } from './world/colliders.js';
import { waterLevel } from './world/world.js';

// Walking, shared by the host and by every guest's prediction. It must not use random
// numbers or anything a guest does not know.

export const BTN = { SPRINT: 1, CROUCH: 2, JUMP: 4, FIRE: 8, ALT: 16, INTERACT: 32, RELOAD: 64 };

export const MOVE = {
  walk: 3.8, sprint: 5.5, crouch: 1.9, crawl: 0.75, swim: 2.1,
  accel: 34, airAccel: 9, friction: 11, gravity: 17.5, jump: 5.9,
  coyote: 0.12, jumpBuffer: 0.13, step: 0.46, radius: 0.34, height: 1.72,
  staminaTime: 5.5, staminaRecover: 2.6, staminaDelay: 0.45, maxSlope: 0.62, slip: 2.8,
};

// What the movement needs to know about the player beyond position. The host fills it in.
export function moveMods() {
  return { speed: 1, jump: 1, sprintBonus: 1, sprintDrain: 1, gravity: 1, mode: 'walk', noSprint: false };
}

export function newBody(x, y, z) {
  return {
    x, y, z, vx: 0, vy: 0, vz: 0, ground: true, mat: '', air: 0, wantJump: 0,
    stamina: 1, rest: 0, tired: false, crouch: false, sprinting: false, swimming: false, landed: 0,
  };
}

const PREDICTED = Object.keys(newBody(0, 0, 0));

export function copyBody(from, to) {
  for (const k of PREDICTED) to[k] = from[k];
  return to;
}

export function stepBody(body, input, mods, world) {
  body.landed = 0;
  const depth = Math.max(0, waterLevel(body.x, body.z) - body.y);
  body.swimming = depth > 1.05;
  body.crouch = mods.mode === 'walk' && !!(input.b & BTN.CROUCH) && !body.swimming;
  const speed = chooseSpeed(body, input, mods, depth);
  steer(body, input, speed);
  const slips = isSlipping(body, world);
  if (slips) slip(body);
  jump(body, input, mods, !slips);
  fall(body, mods, depth);
  slide(body, world, mods);
}

function chooseSpeed(body, input, mods, depth) {
  const moving = Math.abs(input.mx) + Math.abs(input.mz) > 0.1;
  const forward = input.mz > 0.2;
  const wantSprint = !!(input.b & BTN.SPRINT) && moving && forward && !body.crouch && !mods.noSprint && mods.mode === 'walk';
  body.sprinting = wantSprint && !body.tired && !body.swimming;
  if (body.sprinting) {
    body.stamina = Math.max(0, body.stamina - (DT / MOVE.staminaTime) * mods.sprintDrain);
    body.rest = MOVE.staminaDelay;
    if (body.stamina === 0) body.tired = true;
  } else {
    body.rest = Math.max(0, body.rest - DT);
    if (body.rest === 0) body.stamina = Math.min(1, body.stamina + DT / MOVE.staminaRecover);
    if (body.stamina > 0.35) body.tired = false;
  }
  if (mods.mode === 'crawl') return MOVE.crawl;
  let speed = MOVE.walk;
  if (body.sprinting) speed = MOVE.sprint * mods.sprintBonus;
  else if (body.crouch) speed = MOVE.crouch;
  if (body.swimming) speed = MOVE.swim;
  else if (depth > 0.15) speed *= 1 - clamp(depth, 0, 1) * 0.45;
  return speed * mods.speed;
}

function steer(body, input, speed) {
  let mx = input.mx;
  let mz = input.mz;
  const len = Math.hypot(mx, mz);
  if (len > 1) {
    mx /= len;
    mz /= len;
  }
  // mz is forward, mx is to the right of where the player looks.
  const fx = dirX(input.yaw);
  const fz = dirZ(input.yaw);
  const wantX = (fx * mz - fz * mx) * speed;
  const wantZ = (fz * mz + fx * mx) * speed;
  const grip = body.ground || body.swimming ? (len > 0.05 ? MOVE.accel : MOVE.accel * 0.8) : MOVE.airAccel;
  const dx = wantX - body.vx;
  const dz = wantZ - body.vz;
  const d = Math.hypot(dx, dz);
  // The first moments of a step are the strongest, which gives weight without lag.
  const max = grip * DT * (0.35 + 0.65 * clamp(d / 3, 0, 1));
  const k = d > max ? max / d : 1;
  body.vx += dx * k;
  body.vz += dz * k;
}

// Rock this steep gives no hold, so nobody hops out of the valley.
function isSlipping(body, world) {
  if (!body.ground || body.mat || body.swimming) return false;
  return world.terrain.normal(body.x, body.z, normal).y < MOVE.maxSlope;
}

function slip(body) {
  const len = Math.hypot(normal.x, normal.z) || 1;
  const ux = normal.x / len;
  const uz = normal.z / len;
  const missing = MOVE.slip - (body.vx * ux + body.vz * uz);
  if (missing <= 0) return;
  body.vx += ux * missing;
  body.vz += uz * missing;
}

function jump(body, input, mods, hold) {
  body.air = !hold ? MOVE.coyote : body.ground ? 0 : body.air + DT;
  const pressed = !!(input.b & BTN.JUMP);
  body.wantJump = pressed ? body.wantJump + DT : 0;
  const fresh = body.wantJump > 0 && body.wantJump <= MOVE.jumpBuffer + DT;
  if (mods.mode !== 'walk') return;
  if (body.swimming && pressed) body.vy = Math.max(body.vy, 1.6);
  if (fresh && body.air < MOVE.coyote && body.vy < 1) {
    body.vy = MOVE.jump * mods.jump;
    body.ground = false;
    body.air = MOVE.coyote;
    body.wantJump = MOVE.jumpBuffer + 1;
  }
}

function fall(body, mods, depth) {
  if (body.swimming) {
    const lift = (depth - 1.25) * 9;
    body.vy += (lift - body.vy * 3.5) * DT;
    return;
  }
  body.vy -= MOVE.gravity * mods.gravity * DT;
  if (body.vy < -40) body.vy = -40;
}

const normal = { x: 0, y: 1, z: 0 };
let groundY = 0;
let groundMat = '';
let feet = 0;
let nx = 0;
let nz = 0;
let radius = 0;
let tall = 0;

function slide(body, world, mods) {
  nx = body.x + body.vx * DT;
  nz = body.z + body.vz * DT;
  feet = body.y;
  radius = MOVE.radius;
  tall = body.crouch || mods.mode === 'crawl' ? 1.0 : MOVE.height;
  blockSteepSlope(body, world);
  const wantX = nx;
  const wantZ = nz;
  world.colliders.forNear(nx, nz, radius + 0.1, pushFromSolid);
  if (world.beast.on) pushFromBeast(world.beast);
  world.colliders.forNear(nx, nz, radius + 0.1, pushFromSolid);
  keepSpeedAlongWalls(body, wantX, wantZ);
  body.x = clamp(nx, -194, 194);
  body.z = clamp(nz, -194, SOUTH_END);
  land(body, world);
}

function pushFromSolid(col) {
  if (col.y1 <= feet + MOVE.step || col.y0 >= feet + tall) return;
  const p = pushOut(col, nx, nz, radius);
  if (!p.hit) return;
  nx += p.x;
  nz += p.z;
}

// Gently, a little every tick: it may have landed right on top of somebody, and a guest sees
// it slightly later than the host.
function pushFromBeast({ x, z, r, y0, y1 }) {
  if (y1 <= feet + 0.2 || y0 >= feet + tall) return;
  const dx = nx - x;
  const dz = nz - z;
  const d = Math.hypot(dx, dz);
  const push = Math.min(0.2, r + radius - d);
  if (push <= 0) return;
  nx += d > 0.01 ? (dx / d) * push : push;
  nz += d > 0.01 ? (dz / d) * push : 0;
}

// Removes the part of the velocity that ran into a wall.
function keepSpeedAlongWalls(body, wantX, wantZ) {
  const px = nx - wantX;
  const pz = nz - wantZ;
  const d = Math.hypot(px, pz);
  if (d < 1e-4) return;
  const ux = px / d;
  const uz = pz / d;
  const into = body.vx * ux + body.vz * uz;
  if (into < 0) {
    body.vx -= ux * into;
    body.vz -= uz * into;
  }
}

function blockSteepSlope(body, world) {
  world.terrain.normal(nx, nz, normal);
  if (normal.y > MOVE.maxSlope || body.y > world.height(nx, nz) + 0.6) return;
  const len = Math.hypot(normal.x, normal.z) || 1;
  const ux = normal.x / len;
  const uz = normal.z / len;
  const into = body.vx * ux + body.vz * uz;
  if (into >= 0) return;
  body.vx -= ux * into;
  body.vz -= uz * into;
  nx = body.x + body.vx * DT + ux * 0.02;
  nz = body.z + body.vz * DT + uz * 0.02;
}

function findTop(col) {
  if (col.y1 > feet + MOVE.step || col.y1 <= groundY) return;
  if (!insideOutline(col, nx, nz, 0.12)) return;
  groundY = col.y1;
  groundMat = col.mat;
}

function land(body, world) {
  nx = body.x;
  nz = body.z;
  groundY = world.height(nx, nz);
  groundMat = '';
  world.colliders.forNear(nx, nz, 0.2, findTop);
  const nextY = body.y + body.vy * DT;
  const wasGround = body.ground;
  // Feet stick to the ground going down small steps and slopes.
  const reach = wasGround && body.vy <= 0 ? 0.32 : 0;
  if (nextY <= groundY + reach) {
    if (!wasGround && body.vy < -2.5) body.landed = -body.vy;
    body.y = nextY < groundY - 0.6 ? groundY : approach(body.y, groundY, wasGround);
    body.vy = 0;
    body.ground = true;
    body.mat = groundMat; // empty means bare ground, see World.surfaceAt
  } else {
    body.y = nextY;
    body.ground = false;
  }
}

// Stairs lift the feet quickly but not in one frame, so the camera does not jolt.
function approach(y, target, smooth) {
  if (!smooth || Math.abs(target - y) < 0.05) return target;
  return target > y ? Math.min(target, y + 0.16) : Math.max(target, y - 0.24);
}
