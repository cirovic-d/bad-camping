import { MAP_SIZE, HALF, MAP_SEED } from '../../data/map.js';
import { clamp } from '../math.js';
import { hash01 } from '../rng.js';
import { rawHeight } from './height.js';

export const FACETS = 128; // facets along one side of the map
const CELL = MAP_SIZE / FACETS;
const FINE = 800; // lookup samples along one side
const FINE_CELL = MAP_SIZE / FINE;

// Uneven triangles over a piece of land. i0, j0: its first cell, counted from the north-west
// corner of the map. The edges are straight, so that pieces fit together.
export function carve(i0, j0, cols, rows) {
  const side = cols + 1;
  const land = {
    cols, rows, px: new Float32Array(side * (rows + 1)), py: new Float32Array(side * (rows + 1)), pz: new Float32Array(side * (rows + 1)), index: new Uint32Array(cols * rows * 6),
  };
  const { px, py, pz, index } = land;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const edge = i === 0 || j === 0 || i === cols || j === rows;
      const jx = edge ? 0 : (hash01(i + i0, j + j0, MAP_SEED) - 0.5) * 0.62 * CELL;
      const jz = edge ? 0 : (hash01(i + i0, j + j0, MAP_SEED + 1) - 0.5) * 0.62 * CELL;
      const k = j * side + i;
      px[k] = (i + i0) * CELL - HALF + jx;
      pz[k] = (j + j0) * CELL - HALF + jz;
      py[k] = rawHeight(px[k], pz[k]);
    }
  }
  let n = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * side + i;
      const [b, c, d] = [a + 1, a + side, a + side + 1];
      // Cut each cell along the diagonal that follows the slope, which reads as carved facets.
      const flip = Math.abs(py[a] - py[d]) > Math.abs(py[b] - py[c]);
      const tris = flip ? [a, c, b, b, c, d] : [a, c, d, a, d, b];
      for (const v of tris) index[n++] = v;
    }
  }
  return land;
}

// The ground is one mesh of uneven triangles. The renderer draws exactly these triangles
// and the rules read heights rasterised from them, so feet never float or sink.
export class Terrain {
  constructor() {
    Object.assign(this, carve(0, 0, FACETS, FACETS));
    this.fine = new Float32Array((FINE + 1) * (FINE + 1));
    this.rasterise();
  }

  rasterise() {
    for (let t = 0; t < this.index.length; t += 3) {
      this.rasteriseTriangle(this.index[t], this.index[t + 1], this.index[t + 2]);
    }
  }

  rasteriseTriangle(a, b, c) {
    const { px, py, pz, fine } = this;
    const ax = px[a], az = pz[a], bx = px[b], bz = pz[b], cx = px[c], cz = pz[c];
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) + HALF) / FINE_CELL - 1e-6));
    const i1 = Math.min(FINE, Math.floor((Math.max(ax, bx, cx) + HALF) / FINE_CELL + 1e-6));
    const j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) + HALF) / FINE_CELL - 1e-6));
    const j1 = Math.min(FINE, Math.floor((Math.max(az, bz, cz) + HALF) / FINE_CELL + 1e-6));
    for (let j = j0; j <= j1; j++) {
      const z = j * FINE_CELL - HALF;
      for (let i = i0; i <= i1; i++) {
        const x = i * FINE_CELL - HALF;
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
        const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
        const w = 1 - u - v;
        if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
        fine[j * (FINE + 1) + i] = u * py[a] + v * py[b] + w * py[c];
      }
    }
  }

  height(x, z) {
    const fx = clamp((x + HALF) / FINE_CELL, 0, FINE - 0.001);
    const fz = clamp((z + HALF) / FINE_CELL, 0, FINE - 0.001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const k = j * (FINE + 1) + i;
    const f = this.fine;
    const top = f[k] + (f[k + 1] - f[k]) * u;
    const bottom = f[k + FINE + 1] + (f[k + FINE + 2] - f[k + FINE + 1]) * u;
    return top + (bottom - top) * v;
  }

  // Writes the upward normal into out as {x, y, z}.
  normal(x, z, out) {
    const e = 0.6;
    const dx = this.height(x - e, z) - this.height(x + e, z);
    const dz = this.height(x, z - e) - this.height(x, z + e);
    const len = Math.hypot(dx, 2 * e, dz);
    out.x = dx / len;
    out.y = (2 * e) / len;
    out.z = dz / len;
    return out;
  }

  // Column-major heights for a Rapier heightfield with one sample per `step` lookup cells.
  heightfield(step = 2) {
    const n = FINE / step;
    const heights = new Float32Array((n + 1) * (n + 1));
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n; j++) {
        heights[i * (n + 1) + j] = this.fine[j * step * (FINE + 1) + i * step];
      }
    }
    return { n, heights };
  }
}
