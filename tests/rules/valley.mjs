import assert from 'node:assert/strict';
import { PLACES } from '../../src/data/map.js';
import { World } from '../../src/sim/world/world.js';
import { borderRise } from '../../src/sim/world/height.js';
import { BTN, moveMods, newBody, stepBody } from '../../src/sim/movement.js';
import { Rng } from '../../src/sim/rng.js';
import { newGame } from '../lib/stage.mjs';

// The valley has one way out, and it opens last.

// Runs and hops towards a point for a while, and tries another angle whenever it gets nowhere.
// Stops as soon as `out` says that it got where nobody should.
function clamber(world, rng, x, z, aim, out, seconds = 40) {
  const body = newBody(x, world.height(x, z), z);
  const mods = moveMods();
  let [to, from, off] = [null, null, 0];
  for (let i = 0; i < seconds * 30; i++) {
    if (i % 60 === 0) {
      off = from && Math.hypot(body.x - from.x, body.z - from.z) < 1.5 ? 1.2 : 0;
      to = aim(body);
      from = { x: body.x, z: body.z };
    }
    const yaw = Math.atan2(body.x - to[0], body.z - to[1]) + rng.range(-off, off);
    stepBody(body, { mx: 0, mz: 1, yaw, b: BTN.SPRINT | (i % 24 < 3 ? BTN.JUMP : 0) }, mods, world);
    if (out(body)) return true;
  }
  return false;
}

const past = (b) => b.z > PLACES.road.z + 6 && Math.abs(b.x - PLACES.road.x) < 16;

function goSouth(world, tries) {
  const rng = new Rng(11);
  let through = 0;
  for (let i = 0; i < tries; i++) through += clamber(world, rng, rng.range(-34, 44), rng.range(124, 138), () => [rng.range(-26, 36), 190], past);
  return through;
}

export default [
  ['nobody climbs out of the valley', () => {
    const world = new World();
    const rng = new Rng(3);
    const n = 240;
    const up = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 138 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
      const aim = (b) => [b.x * 1.5 + rng.range(-20, 20), b.z * 1.5 + rng.range(-20, 20)];
      if (clamber(world, rng, Math.sin(a) * k, Math.cos(a) * k, aim, (b) => borderRise(b.x, b.z) > 12)) up.push(Math.round((a * 180) / Math.PI));
    }
    assert.deepEqual(up, []);
  }],
  ['the forest road cannot be passed before five trophies hang on the post, and can afterwards', () => {
    const sim = newGame();
    assert.equal(goSouth(sim.world, 160), 0);
    for (const col of sim.world.roadSolids) sim.setSolid(col, false);
    assert.ok(goSouth(sim.world, 40) > 10);
  }],
];
