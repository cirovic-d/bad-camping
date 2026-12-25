import assert from 'node:assert/strict';
import { ANIMALS } from '../../src/data/animals.js';
import { BOSSES } from '../../src/data/bosses.js';
import { createAnimal } from '../../src/sim/animals/index.js';
import { startBoss } from '../../src/sim/bosses/index.js';
import { BTN } from '../../src/sim/movement.js';
import { traceRay } from '../../src/sim/trace.js';
import { newGame, run, play, press, put } from '../lib/stage.mjs';

// The house rules that a finished trip unlocks: light feet, big heads and no sunrise.

const SPOT = { x: 0, z: 40 };

// Shoots level from ten metres north and `high` metres above the ground. What does it meet?
function shotAt(sim, high) {
  const y = sim.world.height(SPOT.x, SPOT.z) + high;
  const { kind, part } = traceRay(sim, null, SPOT.x, y, SPOT.z - 10, 0, 0, 1, 30);
  return `${kind} ${part}`;
}

function deerAt(mods) {
  const sim = newGame({ mods });
  put(sim, sim.playerList[0], 30, 40);
  // Facing the shot, so that the head is in front of everything else.
  const deer = createAnimal(sim, 'deer', SPOT.x, SPOT.z, { size: 1 });
  deer.yaw = 0;
  return sim;
}

function jump(mods) {
  const sim = newGame({ mods });
  const [p] = sim.playerList;
  put(sim, p, SPOT.x, SPOT.z);
  run(sim, 0.5);
  const from = p.body.y;
  let top = 0;
  press(p, BTN.JUMP);
  play(sim, 2, () => {
    top = Math.max(top, p.body.y - from);
    return false;
  });
  return top;
}

export default [
  ['big heads are as big to a bullet as to the eye', () => {
    const [up, , r] = ANIMALS.deer.head;
    const high = up + r * 1.25; // above the ears of an ordinary deer
    assert.equal(shotAt(deerAt({}), high), 'none body');
    assert.equal(shotAt(deerAt({ bigHeads: true }), high), 'animal head');
  }],
  ['big heads go for friends and for creatures too', () => {
    for (const [mods, wanted] of [[{}, 'none body'], [{ bigHeads: true }, 'player head']]) {
      const sim = newGame({ mods });
      put(sim, sim.playerList[0], SPOT.x, SPOT.z);
      run(sim, 0.7);
      assert.equal(shotAt(sim, 2.05), wanted);
    }
    const [up, , , r] = BOSSES.rabbit.spheres[1];
    for (const [mods, wanted] of [[{}, 'none body'], [{ bigHeads: true }, 'boss head']]) {
      const sim = newGame({ mods });
      put(sim, sim.playerList[0], 30, 40);
      startBoss(sim, 'rabbit', SPOT);
      Object.assign(sim.boss, { hidden: false, stance: 1, x: SPOT.x, z: SPOT.z, y: sim.world.height(SPOT.x, SPOT.z), yaw: 0 });
      assert.equal(shotAt(sim, up + r * 1.2), wanted);
    }
  }],
  ['light feet jump twice as high', () => {
    const [usual, light] = [jump({}), jump({ lowGravity: true })];
    assert.ok(usual > 0.6 && light > usual * 1.8, `${usual.toFixed(2)} m, ${light.toFixed(2)} m`);
  }],
  ['without a sunrise it is night at noon', () => {
    const noon = (mods) => {
      const sim = newGame({ mods });
      sim.minutes = 720;
      return sim.isDark();
    };
    assert.equal(noon({}), false);
    assert.equal(noon({ endlessNight: true }), true);
  }],
];
