import { HALF } from '../../data/map.js';

// Result of the last ray, reused so that firing does not allocate.
export const rayHit = { hit: false, t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, mat: '', col: null };

const normal = { x: 0, y: 1, z: 0 };

// Nearest thing a ray meets among terrain and static colliders. Direction must be a unit vector.
export function raycastWorld(world, ox, oy, oz, dx, dy, dz, maxT) {
  rayHit.hit = false;
  rayHit.t = maxT;
  rayHit.col = null;
  marchTerrain(world.terrain, ox, oy, oz, dx, dy, dz, maxT);
  marchColliders(world.colliders, ox, oy, oz, dx, dy, dz);
  rayHit.x = ox + dx * rayHit.t;
  rayHit.y = oy + dy * rayHit.t;
  rayHit.z = oz + dz * rayHit.t;
  if (rayHit.hit && !rayHit.col) {
    world.terrain.normal(rayHit.x, rayHit.z, normal);
    rayHit.nx = normal.x;
    rayHit.ny = normal.y;
    rayHit.nz = normal.z;
    rayHit.mat = world.surfaceAt(rayHit.x, rayHit.z, rayHit.y);
  }
  return rayHit;
}

function marchTerrain(terrain, ox, oy, oz, dx, dy, dz, maxT) {
  let t = 0;
  let prev = oy - terrain.height(ox, oz);
  if (prev < 0) return;
  while (t < maxT) {
    const step = Math.max(0.5, Math.min(3, prev * 0.6));
    const next = Math.min(maxT, t + step);
    const x = ox + dx * next;
    const z = oz + dz * next;
    if (Math.abs(x) > HALF || Math.abs(z) > HALF) return;
    const gap = oy + dy * next - terrain.height(x, z);
    if (gap < 0) {
      rayHit.hit = true;
      rayHit.t = t + (next - t) * (prev / (prev - gap));
      return;
    }
    prev = gap;
    t = next;
  }
}

let rox = 0, roy = 0, roz = 0, rdx = 0, rdy = 0, rdz = 0;

function marchColliders(colliders, ox, oy, oz, dx, dy, dz) {
  rox = ox; roy = oy; roz = oz; rdx = dx; rdy = dy; rdz = dz;
  const end = rayHit.t;
  // Sample along the ray one grid cell at a time. Cells overlap enough not to miss any outline.
  for (let t = 0; t <= end + 4 && t - 4 <= rayHit.t; t += 4) {
    colliders.forNear(ox + dx * t, oz + dz * t, 2.9, testCollider);
  }
}

function testCollider(col) {
  if (col.box) testBox(col);
  else testCylinder(col);
}

function accept(t, nx, ny, nz, col) {
  rayHit.hit = true;
  rayHit.t = t;
  rayHit.nx = nx;
  rayHit.ny = ny;
  rayHit.nz = nz;
  rayHit.mat = col.mat;
  rayHit.col = col;
}

function testCylinder(col) {
  const fx = rox - col.x;
  const fz = roz - col.z;
  const a = rdx * rdx + rdz * rdz;
  if (a > 1e-9) {
    const b = fx * rdx + fz * rdz;
    const c = fx * fx + fz * fz - col.r * col.r;
    const disc = b * b - a * c;
    if (disc < 0) return;
    const t = (-b - Math.sqrt(disc)) / a;
    const y = roy + rdy * t;
    if (t > 0 && t < rayHit.t && y >= col.y0 && y <= col.y1) {
      accept(t, (fx + rdx * t) / col.r, 0, (fz + rdz * t) / col.r, col);
    }
  }
  testTop(col, (x, z) => (x - col.x) ** 2 + (z - col.z) ** 2 <= col.r * col.r);
}

function testTop(col, inside) {
  if (rdy >= -1e-6) return;
  const t = (col.y1 - roy) / rdy;
  if (t <= 0 || t >= rayHit.t) return;
  if (inside(rox + rdx * t, roz + rdz * t)) accept(t, 0, 1, 0, col);
}

function testBox(col) {
  const fx = rox - col.x;
  const fz = roz - col.z;
  const lox = fx * col.c - fz * col.s;
  const loz = fx * col.s + fz * col.c;
  const ldx = rdx * col.c - rdz * col.s;
  const ldz = rdx * col.s + rdz * col.c;
  let t0 = 0;
  let t1 = rayHit.t;
  let axis = -1;
  let sign = 0;
  const lo = [-col.hx, col.y0, -col.hz];
  const hi = [col.hx, col.y1, col.hz];
  const o = [lox, roy, loz];
  const d = [ldx, rdy, ldz];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      if (o[k] < lo[k] || o[k] > hi[k]) return;
      continue;
    }
    let near = (lo[k] - o[k]) / d[k];
    let far = (hi[k] - o[k]) / d[k];
    if (near > far) [near, far] = [far, near];
    if (near > t0) {
      t0 = near;
      axis = k;
      sign = d[k] > 0 ? -1 : 1;
    }
    if (far < t1) t1 = far;
    if (t0 > t1) return;
  }
  if (axis < 0) return;
  if (axis === 1) accept(t0, 0, sign, 0, col);
  else if (axis === 0) accept(t0, sign * col.c, 0, -sign * col.s, col);
  else accept(t0, sign * col.s, 0, sign * col.c, col);
}
