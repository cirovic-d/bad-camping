import assert from 'node:assert/strict';
import { ANIMALS, ANIMAL_IDS } from '../../src/data/animals.js';
import { rollPart, harvest } from '../../src/sim/harvest.js';
import { createAnimal } from '../../src/sim/animals/index.js';
import { spawnCarcass } from '../../src/sim/things.js';
import { newGame, near, run } from '../lib/stage.mjs';

// A part's chance starts at 50 percent (70 alone), rises 15 points after each miss of that
// part and starts again after a success.

// The highest dice roll that still gives the part.
function chanceOf(sim, part) {
  const { next } = sim.rng;
  const misses = { ...sim.misses };
  let low = 0;
  let high = 1;
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    sim.rng.next = () => middle;
    sim.misses = { ...misses };
    if (rollPart(sim, part)) low = middle;
    else high = middle;
  }
  sim.misses = misses;
  sim.rng.next = next;
  return low;
}

const withDice = (sim, value, job) => {
  const { next } = sim.rng;
  sim.rng.next = () => value;
  const out = job();
  sim.rng.next = next;
  return out;
};

export default [
  ['the chance starts at 50 percent, and at 70 alone', () => {
    assert.ok(near(chanceOf(newGame({ players: 2, difficulty: 'hard' }), 'antler'), 0.5, 0.001));
    assert.ok(near(chanceOf(newGame({ players: 4, difficulty: 'hard' }), 'antler'), 0.5, 0.001));
    assert.ok(near(chanceOf(newGame({ players: 1, difficulty: 'hard' }), 'antler'), 0.7, 0.001));
  }],
  ['it rises 15 points after each miss of that part only', () => {
    const sim = newGame({ players: 2, difficulty: 'hard' });
    for (const wanted of [0.65, 0.8, 0.95, 1]) {
      assert.equal(withDice(sim, 0.9999, () => rollPart(sim, 'antler')), false);
      assert.ok(near(chanceOf(sim, 'antler'), wanted, 0.001), `${chanceOf(sim, 'antler')} instead of ${wanted}`);
      assert.ok(near(chanceOf(sim, 'deer_hide'), 0.5, 0.001), 'other parts stay as they were');
      if (wanted === 0.95) break;
    }
  }],
  ['nobody misses five times in a row', () => {
    const sim = newGame({ players: 2, difficulty: 'hard' });
    let misses = 0;
    while (!withDice(sim, 0.9999, () => rollPart(sim, 'frog_eye'))) misses++;
    assert.equal(misses, 4);
  }],
  ['a success starts it again', () => {
    const sim = newGame({ players: 2, difficulty: 'hard' });
    withDice(sim, 0.9999, () => rollPart(sim, 'antler'));
    withDice(sim, 0.9999, () => rollPart(sim, 'antler'));
    assert.equal(withDice(sim, 0, () => rollPart(sim, 'antler')), true);
    assert.ok(near(chanceOf(sim, 'antler'), 0.5, 0.001));
  }],
  ['one carcass gives its meat and at most one of each part', () => {
    for (const type of ANIMAL_IDS) {
      const sim = newGame({ players: 2 });
      const animal = createAnimal(sim, type, 0, 40);
      sim.animals.delete(animal.id);
      const carcass = spawnCarcass(sim, animal);
      withDice(sim, 0, () => harvest(sim, sim.playerList[0], carcass));
      const got = {};
      for (const t of sim.things.values()) got[t.stack.type] = (got[t.stack.type] ?? 0) + t.stack.n;
      const [meat, n] = ANIMALS[type].meat;
      assert.deepEqual(got, { [meat]: n, ...Object.fromEntries(ANIMALS[type].parts.map((part) => [part, 1])) }, type);
    }
  }],
  ['whatever is shot on a hillside does not roll away', () => {
    const sim = newGame();
    const height = (x, z) => sim.world.height(x, z);
    const steep = (x, z) => Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) / 2;
    const spots = [];
    for (let x = -150; x <= 150; x += 17) for (let z = -150; z <= 150; z += 17) if (steep(x, z) > 0.25 && steep(x, z) < 0.45) spots.push([x, z]);
    assert.ok(spots.length > 8, `only ${spots.length} hillsides`);
    const dead = spots.map(([x, z], i) => {
      const animal = createAnimal(sim, ['deer', 'rabbit', 'boar'][i % 3], x, z);
      sim.animals.delete(animal.id);
      return spawnCarcass(sim, animal);
    });
    run(sim, 3);
    const at = dead.map((t) => ({ x: t.x, z: t.z }));
    run(sim, 6);
    const rolled = Math.max(...dead.map((t, i) => Math.hypot(t.x - at[i].x, t.z - at[i].z)));
    assert.ok(rolled < 0.5, `one rolls on for ${rolled.toFixed(1)} m`);
  }],
  // 1 / (1 + 0.5 + 0.5 * 0.35 + 0.5 * 0.35 * 0.2 + ...) = 0.584
  ['in the long run 58 of 100 rabbits give a foot', () => {
    const sim = newGame({ players: 2, difficulty: 'hard' });
    let n = 0;
    for (let i = 0; i < 20000; i++) n += rollPart(sim, 'rabbit_foot');
    assert.ok(near(n / 20000, 0.584, 0.012), `${n / 20000}`);
  }],
];
