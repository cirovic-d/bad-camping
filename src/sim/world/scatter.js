import { PLACES, HALF, MAP_SEED, CRATER, LAKE, SWAMP } from '../../data/map.js';
import { hash01 } from '../rng.js';
import { smoothstep, clamp } from '../math.js';
import { noise2 } from './noise.js';
import { trailDistance } from './trails.js';
import { basinDistance, borderRise } from './height.js';

export const TREE_KINDS = ['spruce', 'pine', 'birch', 'oak', 'maple', 'willow', 'dead', 'strange'];
const TRUNK = [0.3, 0.3, 0.18, 0.44, 0.3, 0.46, 0.26, 0.32];
const TREE_CELL = 4.3;
const S = MAP_SEED + 100;

// 0 far from the crater, 1 beside it. Everything strange in the forest scales with this.
export function strangeness(x, z) {
  return smoothstep(88, 30, Math.hypot(x - CRATER.x, z - CRATER.z));
}

// How deep in the forest a point is. Clearings, paths and water push it to 0.
export function forestDensity(x, z) {
  let d = 0.72 + noise2(x / 46, z / 46, S) * 0.75 + noise2(x / 17, z / 17, S + 1) * 0.25;
  d += smoothstep(0, 1.5, borderRise(x, z)) * 0.8;
  for (const id in PLACES) {
    const p = PLACES[id];
    const dist = Math.hypot(x - p.x, z - p.z);
    d *= smoothstep(p.r * 0.92, p.r * 1.35, dist);
    if (d <= 0) return 0;
  }
  d *= smoothstep(1.06, 1.32, basinDistance(LAKE, x, z));
  d *= 0.35 + 0.65 * smoothstep(0.75, 1.3, basinDistance(SWAMP, x, z));
  d *= smoothstep(0.4, 3.2, trailDistance(x, z));
  return clamp(d, 0, 1);
}

function pickKind(x, z, roll) {
  const odd = strangeness(x, z);
  if (roll < odd * 0.85) return roll < odd * 0.6 ? 7 : 6;
  const swamp = basinDistance(SWAMP, x, z);
  if (swamp < 1.35) return roll < 0.55 ? 6 : 5;
  const lake = basinDistance(LAKE, x, z);
  if (lake < 1.7) return roll < 0.62 ? 2 : roll < 0.8 ? 5 : 1;
  const grove = noise2(x / 58, z / 58, S + 3) + (z > 20 ? 0.22 : -0.26) - (borderRise(x, z) > 1 ? 0.6 : 0);
  if (grove < -0.28) return roll < 0.8 ? 0 : 1;
  if (grove < 0.02) return roll < 0.55 ? 1 : roll < 0.8 ? 0 : 2;
  if (grove < 0.3) return roll < 0.55 ? 3 : roll < 0.78 ? 2 : 4;
  return roll < 0.42 ? 4 : roll < 0.8 ? 3 : 2;
}

// No tree finds a hold on a rock face.
const isWall = (height, x, z) => Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) > 2.6;

const TREE_ROWS = Math.floor((HALF * 2) / TREE_CELL);

export const scatterTrees = (terrain) => plantTrees([0, TREE_ROWS], [0, TREE_ROWS], (x, z) => terrain.height(x, z));

// One tree at most in every cell of a piece of land, counted from the north-west corner.
export function plantTrees([i0, i1], [j0, j1], height) {
  const trees = [];
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const x = -HALF + (i + 0.5 + (hash01(i, j, S + 10) - 0.5) * 0.86) * TREE_CELL;
      const z = -HALF + (j + 0.5 + (hash01(i, j, S + 11) - 0.5) * 0.86) * TREE_CELL;
      if (hash01(i, j, S + 12) > forestDensity(x, z) || isWall(height, x, z)) continue;
      const kind = pickKind(x, z, hash01(i, j, S + 13));
      const s = 0.78 + hash01(i, j, S + 14) * 0.52;
      trees.push({
        id: trees.length, kind, x, z, y: height(x, z) - 0.12, s,
        yaw: hash01(i, j, S + 15) * Math.PI * 2, r: TRUNK[kind] * s, variant: hash01(i, j, S + 16),
      });
    }
  }
  return trees;
}

export function scatterRocks(terrain) {
  const rocks = [];
  const cell = 12;
  const n = Math.floor((HALF * 2) / cell);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -HALF + (i + 0.15 + hash01(i, j, S + 20) * 0.7) * cell;
      const z = -HALF + (j + 0.15 + hash01(i, j, S + 21) * 0.7) * cell;
      if (hash01(i, j, S + 22) > 0.34 || !isFree(x, z, 1.5)) continue;
      const s = 0.45 + hash01(i, j, S + 23) ** 2 * 1.25;
      rocks.push({ id: rocks.length, x, z, y: terrain.height(x, z), s, yaw: hash01(i, j, S + 24) * 6.28 });
    }
  }
  return rocks;
}

export function scatterLogs(terrain) {
  const logs = [];
  const cell = 27;
  const n = Math.floor((HALF * 2) / cell);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -HALF + (i + 0.2 + hash01(i, j, S + 30) * 0.6) * cell;
      const z = -HALF + (j + 0.2 + hash01(i, j, S + 31) * 0.6) * cell;
      if (hash01(i, j, S + 32) > 0.5 || !isFree(x, z, 3)) continue;
      const s = 0.75 + hash01(i, j, S + 33) * 0.6;
      logs.push({ id: logs.length, x, z, y: terrain.height(x, z), s, yaw: hash01(i, j, S + 34) * 6.28 });
    }
  }
  return logs;
}

function isFree(x, z, margin) {
  if (borderRise(x, z) > 2 || trailDistance(x, z) < margin) return false;
  if (basinDistance(LAKE, x, z) < 1.1) return false;
  for (const id in PLACES) {
    const p = PLACES[id];
    if (id !== 'crater' && Math.hypot(x - p.x, z - p.z) < p.r + margin) return false;
  }
  return Math.hypot(x - CRATER.x, z - CRATER.z) > 8;
}
