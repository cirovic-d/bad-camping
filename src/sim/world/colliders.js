import { HALF } from '../../data/map.js';
import { clamp } from '../math.js';

const CELL = 4;
const SIDE = Math.ceil((HALF * 2) / CELL);
const cellOf = (v) => clamp(Math.floor((v + HALF) / CELL), 0, SIDE - 1);

// Upright cylinders and upright boxes in a grid. Walking, bullets and Rapier all use this set.
export class Colliders {
  constructor() {
    this.list = [];
    this.cells = Array.from({ length: SIDE * SIDE }, () => []);
    this.stamp = 0;
  }

  addCylinder({ x, z, r, y0, y1, mat = 'wood', tag = null }) {
    return this.insert({ box: false, x, z, r, y0, y1, mat, tag, reach: r });
  }

  addBox({ x, z, hx, hz, yaw = 0, y0, y1, mat = 'wood', tag = null }) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return this.insert({ box: true, x, z, hx, hz, yaw, c, s, y0, y1, mat, tag, reach: Math.hypot(hx, hz) });
  }

  insert(col) {
    col.id = this.list.length;
    col.on = true;
    col.mark = 0;
    this.list.push(col);
    for (let j = cellOf(col.z - col.reach); j <= cellOf(col.z + col.reach); j++) {
      for (let i = cellOf(col.x - col.reach); i <= cellOf(col.x + col.reach); i++) {
        this.cells[j * SIDE + i].push(col);
      }
    }
    return col;
  }

  // Calls fn once for every enabled collider whose cells touch the square around (x, z).
  forNear(x, z, reach, fn) {
    const stamp = ++this.stamp;
    const i1 = cellOf(x + reach);
    const j1 = cellOf(z + reach);
    for (let j = cellOf(z - reach); j <= j1; j++) {
      for (let i = cellOf(x - reach); i <= i1; i++) {
        const cell = this.cells[j * SIDE + i];
        for (let k = 0; k < cell.length; k++) {
          const col = cell[k];
          if (col.mark === stamp || !col.on) continue;
          col.mark = stamp;
          fn(col);
        }
      }
    }
  }
}

const push = { x: 0, z: 0, hit: false };

// How far a circle at (x, z) must move to leave the collider's outline.
export function pushOut(col, x, z, r) {
  push.x = 0;
  push.z = 0;
  push.hit = false;
  const dx = x - col.x;
  const dz = z - col.z;
  if (!col.box) return pushFromCircle(col, dx, dz, r);
  // Into box space. The box is rotated by yaw around y.
  const lx = dx * col.c - dz * col.s;
  const lz = dx * col.s + dz * col.c;
  const qx = clamp(lx, -col.hx, col.hx);
  const qz = clamp(lz, -col.hz, col.hz);
  let ox = lx - qx;
  let oz = lz - qz;
  const d = Math.hypot(ox, oz);
  if (d >= r) return push;
  if (d > 1e-6) {
    ox = (ox / d) * (r - d);
    oz = (oz / d) * (r - d);
  } else {
    const ex = col.hx - Math.abs(lx);
    const ez = col.hz - Math.abs(lz);
    ox = ex < ez ? Math.sign(lx || 1) * (ex + r) : 0;
    oz = ex < ez ? 0 : Math.sign(lz || 1) * (ez + r);
  }
  push.x = ox * col.c + oz * col.s;
  push.z = -ox * col.s + oz * col.c;
  push.hit = true;
  return push;
}

function pushFromCircle(col, dx, dz, r) {
  const d = Math.hypot(dx, dz);
  const need = col.r + r - d;
  if (need <= 0) return push;
  const k = d > 1e-6 ? need / d : 0;
  push.x = d > 1e-6 ? dx * k : need;
  push.z = dz * k;
  push.hit = true;
  return push;
}

// True when the point lies inside the outline grown by `grow`.
export function insideOutline(col, x, z, grow) {
  const dx = x - col.x;
  const dz = z - col.z;
  if (!col.box) return dx * dx + dz * dz < (col.r + grow) * (col.r + grow);
  const lx = dx * col.c - dz * col.s;
  const lz = dx * col.s + dz * col.c;
  return Math.abs(lx) < col.hx + grow && Math.abs(lz) < col.hz + grow;
}
