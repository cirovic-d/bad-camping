import { MAP_SIZE, HALF, MAP_SEED } from '../../data/map.js';
import { clamp } from '../math.js';
import { hash01 } from '../rng.js';
import { rawHeight } from './height.js';

export const FACETS = 128; // facets along one side of the map
const CELL = MAP_SIZE / FACETS;
const FINE = 800; // lookup samples along one side
const FINE_CELL = MAP_SIZE / FINE;

// The ground is one mesh of uneven triangles. The renderer draws exactly these triangles
// and the rules read heights rasterised from them, so feet never float or sink.
export class Terrain {
  constructor() {
    const side = FACETS + 1;
    this.side = side;
    this.px = new Float32Array(side * side);
    this.py = new Float32Array(side * side);
    this.pz = new Float32Array(side * side);
    this.index = new Uint32Array(FACETS * FACETS * 6);
    this.fine = new Float32Array((FINE + 1) * (FINE + 1));
    this.placeVertices();
    this.buildIndex();
    this.rasterise();
  }

  placeVertices() {
    const { side } = this;
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const edge = i === 0 || j === 0 || i === FACETS || j === FACETS;
        const jx = edge ? 0 : (hash01(i, j, MAP_SEED) - 0.5) * 0.62 * CELL;
        const jz = edge ? 0 : (hash01(i, j, MAP_SEED + 1) - 0.5) * 0.62 * CELL;
        const k = j * side + i;
        this.px[k] = i * CELL - HALF + jx;
        this.pz[k] = j * CELL - HALF + jz;
        this.py[k] = rawHeight(this.px[k], this.pz[k]);
      }
    }
  }

  buildIndex() {
    let n = 0;
    for (let j = 0; j < FACETS; j++) {
      for (let i = 0; i < FACETS; i++) {
        const a = j * this.side + i;
        const b = a + 1;
        const c = a + this.side;
        const d = c + 1;
        // Cut each cell along the diagonal that follows the slope, which reads as carved facets.
        const flip = Math.abs(this.py[a] - this.py[d]) > Math.abs(this.py[b] - this.py[c]);
        const tris = flip ? [a, c, b, b, c, d] : [a, c, d, a, d, b];
        for (const v of tris) this.index[n++] = v;
      }
    }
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
