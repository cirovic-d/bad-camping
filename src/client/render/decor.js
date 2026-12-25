import { hash01 } from '../../sim/rng.js';
import { HALF, LAKE, SWAMP, PLACES, CRATER } from '../../data/map.js';
import { forestDensity, strangeness } from '../../sim/world/scatter.js';
import { basinDistance, borderRise } from '../../sim/world/height.js';
import { trailDistance } from '../../sim/world/trails.js';
import { waterLevel } from '../../sim/world/world.js';
import { noise2 } from '../../sim/world/noise.js';
import { plantGeometry, rockGeometry } from '../../models/plants.js';
import { worldMaterial } from './material.js';
import { ScatterView } from './scatter.js';

const NAMES = ['bushRound', 'bushBerry', 'bushTwig', 'fern', 'tallGrass', 'reeds', 'mushroomRed', 'mushroomBrown', 'flowers', 'leafPile', 'twigs', 'pebbles', 'lily', 'fungus', 'tendrils', 'crystal'];
const KIND = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const STEP = 3.4;

// Decides what grows at a point of the map, or nothing. It is only for the eye: the rules
// know nothing about bushes, and nobody can get stuck on one.
function growAt(x, z, roll, pick) {
  const lake = basinDistance(LAKE, x, z);
  const swamp = basinDistance(SWAMP, x, z);
  const level = waterLevel(x, z);
  if (lake < 1.05) return lake > 0.86 && roll < 0.3 ? 'reeds' : lake < 0.8 && lake > 0.55 && roll < 0.05 ? 'lily' : null;
  if (swamp < 1.15) return roll < 0.16 ? 'reeds' : roll < 0.3 ? 'lily' : roll < 0.36 ? 'tallGrass' : roll < 0.4 ? 'mushroomBrown' : null;
  if (level > -100) return roll < 0.35 ? 'reeds' : null;
  const odd = strangeness(x, z);
  if (roll < odd * 0.5) return pick < 0.5 ? 'fungus' : pick < 0.82 ? 'tendrils' : 'crystal';
  const path = trailDistance(x, z);
  if (path < 0.35 || borderRise(x, z) > 3) return null;
  for (const id in PLACES) {
    const p = PLACES[id];
    if (p.flat && Math.hypot(x - p.x, z - p.z) < p.r * 0.62) return roll < 0.05 ? 'pebbles' : null;
  }
  const woods = forestDensity(x, z);
  if (path < 1.6) return roll < 0.1 ? 'pebbles' : roll < 0.2 ? 'tallGrass' : roll < 0.24 ? 'flowers' : null;
  if (woods > 0.45) return forestFloor(roll, pick, noise2(x / 21, z / 21, 640));
  if (woods > 0.12) return roll < 0.22 ? 'bushRound' : roll < 0.32 ? 'bushBerry' : roll < 0.45 ? 'fern' : roll < 0.52 ? 'bushTwig' : null;
  return roll < 0.2 ? 'tallGrass' : roll < 0.32 ? 'flowers' : roll < 0.35 ? 'bushRound' : null;
}

function forestFloor(roll, pick, damp) {
  if (roll < 0.24 + damp * 0.16) return 'fern';
  if (roll < 0.36) return 'twigs';
  if (roll < 0.43) return 'leafPile';
  if (roll < 0.48) return pick < 0.45 ? 'mushroomRed' : 'mushroomBrown';
  if (roll < 0.53) return 'bushTwig';
  if (roll < 0.56) return 'bushRound';
  return null;
}

const up = { x: 0, y: 1, z: 0 };

export function buildDecor(scene, world) {
  const things = [];
  const n = Math.floor((HALF * 2) / STEP);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -HALF + (i + hash01(i, j, 901)) * STEP;
      const z = -HALF + (j + hash01(i, j, 902)) * STEP;
      if (Math.hypot(x - CRATER.x, z - CRATER.z) < 5) continue;
      const name = growAt(x, z, hash01(i, j, 903), hash01(i, j, 904));
      if (!name || world.terrain.normal(x, z, up).y < 0.72) continue;
      const y = name === 'lily' ? waterLevel(x, z) : world.height(x, z);
      things.push({ kind: KIND[name], x, y, z, yaw: hash01(i, j, 905) * 6.28, s: 0.75 + hash01(i, j, 906) * 0.6 });
    }
  }
  const windy = worldMaterial({ wind: true, leafy: true });
  const soft = worldMaterial({ wind: true, leafy: true, soft: true });
  const still = worldMaterial({});
  const odd = worldMaterial({ glow: true });
  const oddWindy = worldMaterial({ glow: true, wind: true });
  const material = { fungus: odd, crystal: odd, tendrils: oddWindy, mushroomRed: still, mushroomBrown: still, leafPile: still, twigs: still, pebbles: still, lily: still };
  const kinds = NAMES.map((name) => ({ shapes: [plantGeometry(name)], material: material[name] ?? windy, near: name.startsWith('bush') ? soft : null, shadow: name.startsWith('bush') || name === 'fern', max: 1500 }));
  return new ScatterView(scene, kinds, things);
}

export function buildRocks(scene, rocks) {
  const kinds = [0, 1, 2, 3].map((v) => ({ shapes: [rockGeometry(v)], material: worldMaterial({}), shadow: true }));
  return new ScatterView(scene, kinds, rocks.map((r) => ({ kind: strangeness(r.x, r.z) > 0.45 ? 3 : r.id % 3, x: r.x, y: r.y - 0.1 * r.s, z: r.z, yaw: r.yaw, s: r.s })));
}
