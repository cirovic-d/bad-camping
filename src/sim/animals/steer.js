import { DT } from '../../config.js';
import { clamp, turnToward, yawTo, dirX, dirZ } from '../math.js';
import { pushOut } from '../world/colliders.js';
import { borderRise } from '../world/height.js';
import { waterLevel } from '../world/world.js';

// Moving animals over the ground and through the air.

let ax = 0;
let az = 0;
let ay = 0;
let ar = 0;

function pushAnimal(col) {
  if (col.y1 <= ay + 0.35 || col.y0 >= ay + 1.2) return;
  const p = pushOut(col, ax, az, ar);
  if (!p.hit) return;
  ax += p.x;
  az += p.z;
}

// Runs or walks toward a point. turn is in radians per second.
export function walkToward(sim, a, x, z, speed, turn = 5, accel = 14) {
  const want = yawTo(a.x, a.z, x, z);
  a.yaw = turnToward(a.yaw, want, turn * DT);
  drive(sim, a, speed, accel);
}

// Moves along the current heading.
export function drive(sim, a, speed, accel = 14) {
  a.speed += clamp(speed - a.speed, -accel * 1.5 * DT, accel * DT);
  a.vx = dirX(a.yaw) * a.speed;
  a.vz = dirZ(a.yaw) * a.speed;
  ax = a.x + a.vx * DT;
  az = a.z + a.vz * DT;
  ay = a.y;
  ar = clamp(sim.animalDef(a).body[2] * a.size * 0.8, 0.12, 0.6);
  if (a.near) sim.world.colliders.forNear(ax, az, ar + 0.1, pushAnimal);
  if (borderRise(ax, az) > 3.5) {
    // Turn back from the rock at the edge of the map.
    a.yaw = turnToward(a.yaw, yawTo(a.x, a.z, 0, 0), 9 * DT);
    ax = a.x + dirX(a.yaw) * a.speed * DT;
    az = a.z + dirZ(a.yaw) * a.speed * DT;
  }
  a.x = clamp(ax, -186, 186);
  a.z = clamp(az, -186, 186);
  standOnGround(sim, a);
}

export function standOnGround(sim, a) {
  const ground = sim.world.height(a.x, a.z);
  const water = waterLevel(a.x, a.z);
  const deep = water - ground;
  // Bigger animals swim with their back out of the water.
  a.y = deep > 0.5 * a.size ? water - 0.45 * a.size : ground;
}

export function slowDown(sim, a, accel = 14) {
  if (a.speed <= 0) return;
  drive(sim, a, 0, accel);
}

// Flies toward a point in the air. climb limits the vertical speed.
export function flyToward(sim, a, x, y, z, speed, turn = 3, climb = 3.5) {
  a.yaw = turnToward(a.yaw, yawTo(a.x, a.z, x, z), turn * DT);
  a.speed += clamp(speed - a.speed, -12 * DT, 12 * DT);
  a.vx = dirX(a.yaw) * a.speed;
  a.vz = dirZ(a.yaw) * a.speed;
  a.vy = clamp((y - a.y) * 1.8, -climb, climb);
  a.x = clamp(a.x + a.vx * DT, -186, 186);
  a.z = clamp(a.z + a.vz * DT, -186, 186);
  a.y = Math.max(a.y + a.vy * DT, sim.world.height(a.x, a.z) + 0.1);
}

export const distanceTo = (a, x, z) => Math.hypot(a.x - x, a.z - z);

// A point some way off, roughly away from a threat.
export function awayFrom(sim, a, x, z, distance, scatter = 0.7) {
  const base = yawTo(x, z, a.x, a.z) + sim.rng.range(-scatter, scatter);
  return { x: clamp(a.x + dirX(base) * distance, -176, 176), z: clamp(a.z + dirZ(base) * distance, -176, 176) };
}

export function wanderPoint(sim, a, radius) {
  const t = sim.rng.next() * Math.PI * 2;
  const r = Math.sqrt(sim.rng.next()) * radius;
  return { x: a.homeX + Math.cos(t) * r, z: a.homeZ + Math.sin(t) * r };
}
