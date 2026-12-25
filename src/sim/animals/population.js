import { ANIMALS, ANIMAL_IDS } from '../../data/animals.js';
import { PLACES, LAKE, SWAMP } from '../../data/map.js';
import { RIDDLES } from '../../data/riddles.js';
import { forestDensity } from '../world/scatter.js';
import { basinDistance, borderRise } from '../world/height.js';
import { inSight } from '../sight.js';
import { distanceTo } from './steer.js';
import { createAnimal } from './index.js';

// Keeps the forest full. Animals come and go where no player can see it happen. These are the
// metres they keep from everybody even then.

const COMES = 58;
const ROAM = 85; // this far from everybody it may turn up somewhere else
const SLIPS_AWAY = { wolf: 34, owl: 34, bat: 18 }; // at dawn
const ROAM_CHANCE = 0.3; // every two seconds: the whole forest changes places in some seven minutes
const TRIES = 14;

const noticed = (sim, type, { x, y, z }, close) => inSight(sim, x, (y ?? sim.world.height(x, z)) + ANIMALS[type].body[0], z, close);

function dry(sim, x, z) {
  return sim.world.waterDepth(x, z) < 0.05 && borderRise(x, z) < 1.5;
}

const FITS = {
  meadow: (sim, x, z) => dry(sim, x, z) && forestDensity(x, z) < 0.5 && campDistance(x, z) > 20,
  grass: (sim, x, z) => dry(sim, x, z) && forestDensity(x, z) < 0.55 && campDistance(x, z) > 24,
  glade: (sim, x, z) => dry(sim, x, z) && forestDensity(x, z) < 0.4 && campDistance(x, z) > 48,
  forest: (sim, x, z) => dry(sim, x, z) && forestDensity(x, z) > 0.4 && campDistance(x, z) > 46,
  lights: (sim, x, z) => borderRise(x, z) < 1,
};

const campDistance = (x, z) => Math.min(Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z), Math.hypot(x - PLACES.vendor.x, z - PLACES.vendor.z) + 4);

function randomSpot(sim, where) {
  if (where === 'shore') return shoreSpot(sim);
  if (where === 'perch') {
    const a = sim.rng.next() * 6.28;
    const r = 50 + sim.rng.next() * 110;
    return randomPerch(sim, Math.cos(a) * r, Math.sin(a) * r, 0, 30);
  }
  const reach = where === 'lights' ? 60 : 168;
  const x = sim.rng.range(-reach, reach);
  const z = sim.rng.range(-reach, reach);
  return FITS[where](sim, x, z) ? { x, z } : null;
}

function shoreSpot(sim) {
  const basin = sim.rng.chance(0.5) ? LAKE : SWAMP;
  const t = sim.rng.next() * 6.28;
  for (let k = 0.6; k < 1.35; k += 0.04) {
    const x = basin.x + Math.cos(t) * basin.rx * k;
    const z = basin.z + Math.sin(t) * basin.rz * k;
    const depth = sim.world.waterDepth(x, z);
    if (basinDistance(basin, x, z) > 0.55 && depth < 0.05 && borderRise(x, z) < 1) return { x, z };
  }
  return null;
}

// A branch to sit on, between two distances from a point.
export function randomPerch(sim, x, z, from, to) {
  const { trees } = sim.world;
  for (let i = 0; i < 40; i++) {
    const t = trees[Math.floor(sim.rng.next() * trees.length)];
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < from || d > to || t.kind === 6 || sim.felled.has(t.id) || borderRise(t.x, t.z) > 1) continue;
    const side = sim.rng.next() * 6.28;
    return { x: t.x + Math.cos(side) * (t.r + 0.45), z: t.z + Math.sin(side) * (t.r + 0.45), y: t.y + (4.4 + sim.rng.next() * 1.2) * t.s, home: true };
  }
  return null;
}

const wanted = (sim, type) => {
  const def = ANIMALS[type];
  if (def.active === 'night' && !sim.isDark()) return 0;
  if (def.active === 'day' && sim.isDark()) return Math.floor(def.count * 0.4);
  return def.count;
};

// Species that an unsolved story needs come back faster.
function neededNow(sim, type) {
  for (const id in RIDDLES) if (RIDDLES[id].species === type && !sim.riddles[id].done) return true;
  return false;
}

export function countAnimals(sim, type) {
  let n = 0;
  for (const a of sim.animals.values()) if (a.type === type) n++;
  return n;
}

function spawnGroup(sim, type, distance) {
  const def = ANIMALS[type];
  for (let i = 0; i < TRIES; i++) {
    const spot = randomSpot(sim, def.where);
    if (!spot || noticed(sim, type, spot, distance)) continue;
    const herd = sim.newId();
    const n = sim.rng.int(def.group[0], def.group[1]);
    for (let k = 0; k < n; k++) {
      const x = spot.home ? spot.x : spot.x + sim.rng.range(-2.2, 2.2) * (k ? 1 : 0);
      const z = spot.home ? spot.z : spot.z + sim.rng.range(-2.2, 2.2) * (k ? 1 : 0);
      if (k && noticed(sim, type, { x, z, y: spot.y }, distance)) continue;
      createAnimal(sim, type, x, z, { herd, index: k, y: spot.y });
    }
    return true;
  }
  return false;
}

// Called every couple of seconds. One group at a time keeps the cost even.
export function stepPopulation(sim) {
  for (const type of ANIMAL_IDS) {
    const missing = wanted(sim, type) - countAnimals(sim, type);
    if (missing < ANIMALS[type].group[0]) continue;
    const urgent = missing > wanted(sim, type) * 0.4 && neededNow(sim, type);
    if (urgent || sim.rng.chance(0.3)) spawnGroup(sim, type, COMES);
  }
  if (sim.rng.chance(ROAM_CHANCE)) moveOn(sim);
  sendHome(sim);
}

// Without this only the shy ones in the far corners would be left after a few days of hunting.
// A group nobody is near leaves, and others of its kind come from somewhere else.
function moveOn(sim) {
  const all = [...sim.animals.values()];
  if (!all.length) return;
  const { type, herd } = all[sim.rng.int(0, all.length - 1)];
  const group = all.filter((a) => a.herd === herd && a.type === type);
  if (ANIMALS[type].legend || group.some((a) => a.foe || a.prey || a.gone || noticed(sim, type, a, ROAM))) return;
  for (const a of group) sim.animals.delete(a.id);
}

// Night animals slip away at dawn once nobody is looking.
function sendHome(sim) {
  if (sim.isDark()) return;
  for (const a of sim.animals.values()) {
    if (ANIMALS[a.type].active !== 'night') continue;
    a.leaving = true;
    if (!noticed(sim, a.type, a, SLIPS_AWAY[a.type] ?? ROAM)) sim.animals.delete(a.id);
  }
}

export function fillForest(sim) {
  for (const type of ANIMAL_IDS) {
    for (let i = 0; i < 30 && countAnimals(sim, type) < wanted(sim, type); i++) spawnGroup(sim, type, 26);
  }
}

export const animalNear = (sim, type, x, z, r) => {
  for (const a of sim.animals.values()) if (a.type === type && !a.gone && distanceTo(a, x, z) < r) return a;
  return null;
};
