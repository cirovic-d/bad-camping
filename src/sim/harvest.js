import { ANIMALS } from '../data/animals.js';
import { DROP, DIFFICULTY } from '../data/difficulty.js';
import { makeStack } from './inventory.js';
import { spawnItem, removeThing } from './things.js';
import { isSolo } from './players.js';
import { makeNoise, NOISE } from './noise.js';

export const HARVEST_TIME = 1.3;
export const SPOIL_AFTER = 1440; // in-game minutes

// Nobody buys a hide with holes in it.
const isHide = (part) => /_(hide|pelt)$/.test(part);

// Chance of one part, given how often it has been missed in a row.
export function dropChance({ solo, misses, difficulty }) {
  const start = solo ? DROP.soloStart : DROP.start;
  return Math.min(1, start + misses * DROP.miss + DIFFICULTY[difficulty].dropBonus);
}

export function rollPart(sim, part) {
  const misses = sim.misses[part] ?? 0;
  const chance = dropChance({ solo: isSolo(sim), misses, difficulty: sim.difficulty });
  if (sim.rng.chance(chance)) {
    sim.misses[part] = 0;
    return true;
  }
  sim.misses[part] = misses + 1;
  return false;
}

export function harvest(sim, p, carcass) {
  const def = ANIMALS[carcass.animal];
  const old = carcass.age >= SPOIL_AFTER;
  const [meat, amount] = def.meat;
  const pieces = [];
  for (let i = 0; i < amount; i++) pieces.push(makeStack(meat, 1, old ? { st: 'spoiled' } : { st: 'raw', age: 0 }));
  for (const part of def.parts) if (!(carcass.torn && isHide(part)) && rollPart(sim, part)) pieces.push(makeStack(part));
  removeThing(sim, carcass);
  pieces.forEach((stack, i) => {
    const a = (i / pieces.length) * 6.28 + sim.rng.range(-0.4, 0.4);
    spawnItem(sim, stack, carcass.x + Math.cos(a) * 0.15, carcass.y + 0.25, carcass.z + Math.sin(a) * 0.15, {
      vx: Math.cos(a) * 0.9, vy: 2.6, vz: Math.sin(a) * 0.9, spin: 4,
    });
  });
  makeNoise(sim, carcass.x, carcass.z, NOISE.harvest, 'step', p);
  sim.event('harvested', { p: p.index, x: carcass.x, y: carcass.y, z: carcass.z, type: carcass.animal, size: carcass.size });
}
