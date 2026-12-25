import { PLACES, HILLS, LAKE, SWAMP, CRATER, HALF, MAP_SEED, TRAILS } from '../../data/map.js';
import { smoothstep, lerp, segmentDistance } from '../math.js';
import { noise2 } from './noise.js';
import { trailAt } from './trails.js';

const S = MAP_SEED;

// Distance in units of an uneven ellipse: below 1 is inside.
export function basinDistance(basin, x, z) {
  const dx = (x - basin.x) / basin.rx;
  const dz = (z - basin.z) / basin.rz;
  const a = Math.atan2(dz, dx);
  const wobble = 1 + 0.13 * Math.sin(a * 3 + 1.1) + 0.07 * Math.sin(a * 5 + 4.0);
  return Math.hypot(dx, dz) / wobble;
}

function rolling(x, z) {
  return 4.2 + noise2(x / 92, z / 92, S) * 2.6 + noise2(x / 38, z / 38, S + 1) * 1.2;
}

function hills(x, z) {
  let h = 0;
  for (const hill of HILLS) {
    const d = Math.hypot((x - hill.x) / hill.rx, (z - hill.z) / hill.rz);
    if (d < 1) h += hill.h * smoothstep(1, 0, d);
  }
  return h;
}

// Steep rock all the way round, uneven so that it never reads as a box.
export function borderRise(x, z) {
  const ax = Math.abs(x) / HALF;
  const az = Math.abs(z + narrows(x, z)) / HALF;
  const p = Math.pow(ax ** 9 + az ** 9, 1 / 9);
  const wobble = noise2(x / 26, z / 26, S + 5) * 0.03 + noise2(x / 9, z / 9, S + 6) * 0.008;
  // Scree that one can still walk on, and behind it a wall that nobody climbs.
  const t = 0.3 * smoothstep(0.895, 0.94, p + wobble) + 0.7 * smoothstep(0.93, 0.955, p + wobble);
  if (t <= 0) return 0;
  return t * (24 + noise2(x / 30, z / 30, S + 7) * 9) * (1 - roadCut(x, z));
}

// Where the forest road leaves the valley, the rock comes further in, and the road has to
// squeeze through a gorge.
const narrows = (x, z) => (z > 100 ? 32 * smoothstep(50, 24, Math.abs(x - 5)) : 0);

const ROAD = TRAILS.find((t) => t.road).pts;
const LEAVES = 132; // z from which there is rock on both sides

function roadCut(x, z) {
  if (z < LEAVES) return 0;
  let d = 99;
  for (let i = 1; i < ROAD.length; i++) {
    const [[ax, az], [bx, bz]] = [ROAD[i - 1], ROAD[i]];
    if (bz > LEAVES) d = Math.min(d, segmentDistance(x, z, ax, az, bx, bz));
  }
  return smoothstep(12, 6, d) * smoothstep(LEAVES, LEAVES + 12, z);
}

function applyLake(h, x, z) {
  const d = basinDistance(LAKE, x, z);
  if (d > 1.6) return h;
  const shore = LAKE.level + 0.35 + smoothstep(1.0, 1.6, d) * 1.4;
  const land = lerp(shore, h, smoothstep(1.02, 1.6, d));
  const bed = LAKE.level - LAKE.depth * smoothstep(1.02, 0.45, d) + noise2(x / 9, z / 9, S + 9) * 0.25;
  return lerp(bed, land, smoothstep(0.93, 1.07, d));
}

function applySwamp(h, x, z) {
  const d = basinDistance(SWAMP, x, z);
  if (d > 1.5) return h;
  const mounds = noise2(x / 7, z / 7, S + 11) * 0.75 + noise2(x / 17, z / 17, S + 12) * 0.5;
  const bog = SWAMP.level - 0.28 + mounds * 0.62;
  return lerp(bog, h, smoothstep(0.88, 1.5, d));
}

function applyCrater(h, x, z) {
  const d = Math.hypot(x - CRATER.x, z - CRATER.z);
  if (d > CRATER.rim * 1.5) return h;
  const uneven = noise2(x / 8, z / 8, S + 14) * 0.7;
  const rim = smoothstep(CRATER.rim * 1.5, CRATER.r * 1.08, d) * CRATER.rimHeight;
  const bowl = smoothstep(CRATER.r * 1.1, 2, d) * (CRATER.depth + CRATER.rimHeight);
  return lerp(h, 6.2, smoothstep(CRATER.rim * 1.5, CRATER.r, d)) + rim - bowl + uneven;
}

function flatten(h, x, z) {
  for (const id in PLACES) {
    const p = PLACES[id];
    if (!p.flat) continue;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > p.flat * 2.1) continue;
    h = lerp(p.h + noise2(x / 6, z / 6, S + 20) * 0.1, h, smoothstep(p.flat * 0.85, p.flat * 2.1, d));
  }
  return h;
}

// Ground height before it is turned into facets.
export function rawHeight(x, z) {
  let h = rolling(x, z) + hills(x, z);
  h = applySwamp(h, x, z);
  const trail = trailAt(x, z);
  h += noise2(x / 12, z / 12, S + 2) * 0.42 * (1 - trail * 0.8);
  h = applyLake(h, x, z);
  h = applyCrater(h, x, z);
  h = flatten(h, x, z);
  h -= trail * 0.14;
  return h + borderRise(x, z);
}
