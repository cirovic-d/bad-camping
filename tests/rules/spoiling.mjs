import assert from 'node:assert/strict';
import { itemPrice } from '../../src/data/items.js';
import { makeStack } from '../../src/sim/inventory.js';
import { spawnCarcass, spawnItem } from '../../src/sim/things.js';
import { BTN } from '../../src/sim/movement.js';
import { die } from '../../src/sim/players.js';
import { harvest } from '../../src/sim/harvest.js';
import { newGame, run, play, press, give } from '../lib/stage.mjs';

// Raw meat turns green one game day after the harvest, unless it lies in a cooler.

// Lets the clock jump ahead the way a night's sleep does.
function pass(sim, minutes) {
  sim.minutes += minutes;
  run(sim, 1.1);
}

const raw = (n = 1) => makeStack('deer_meat', n, { st: 'raw', age: 0 });

export default [
  ['in a pocket, a chest and on the ground', () => {
    const sim = newGame({ at: 480 });
    const [p] = sim.playerList;
    p.slots[0] = raw(2);
    sim.containers.chest0[3] = raw(4);
    const lying = spawnItem(sim, raw(), 0, 6, 40);
    pass(sim, 1430);
    assert.deepEqual([p.slots[0].st, sim.containers.chest0[3].st, lying.stack.st], ['raw', 'raw', 'raw'], 'not before a day has passed');
    pass(sim, 15);
    assert.deepEqual([p.slots[0].st, sim.containers.chest0[3].st, lying.stack.st], ['spoiled', 'spoiled', 'spoiled']);
  }],
  ['not in a cooler', () => {
    const sim = newGame({ at: 480 });
    sim.containers.cooler0[0] = raw(3);
    pass(sim, 1440 * 4);
    assert.equal(sim.containers.cooler0[0].st, 'raw');
    assert.equal(sim.containers.cooler0[0].age, 0, 'it does not even get older');
  }],
  ['out of the cooler the clock runs on where it stopped', () => {
    const sim = newGame({ at: 480 });
    const [p] = sim.playerList;
    p.slots[0] = raw();
    pass(sim, 900);
    [sim.containers.cooler0[0], p.slots[0]] = [p.slots[0], null];
    pass(sim, 2000);
    [p.slots[0], sim.containers.cooler0[0]] = [sim.containers.cooler0[0], null];
    pass(sim, 500);
    assert.equal(p.slots[0].st, 'raw');
    pass(sim, 60);
    assert.equal(p.slots[0].st, 'spoiled');
  }],
  ['the day begins with the cut, not with the shot', () => {
    const sim = newGame({ at: 480 });
    const [p] = sim.playerList;
    const dead = spawnCarcass(sim, { type: 'deer', x: 2, y: 5, z: 40, yaw: 0, size: 1, look: 1 });
    pass(sim, 1200);
    harvest(sim, p, dead);
    const meat = [...sim.things.values()].filter((t) => t.stack?.type === 'deer_meat');
    assert.equal(meat.length, 3);
    pass(sim, 1430);
    assert.ok(meat.every((t) => t.stack.st === 'raw'));
    pass(sim, 15);
    assert.ok(meat.every((t) => t.stack.st === 'spoiled'));
  }],
  ['a body that has lain there for more than a day gives only green meat', () => {
    const sim = newGame({ at: 480 });
    const dead = spawnCarcass(sim, { type: 'deer', x: 2, y: 5, z: 40, yaw: 0, size: 1, look: 1 });
    pass(sim, 1450);
    harvest(sim, sim.playerList[0], dead);
    assert.ok([...sim.things.values()].filter((t) => t.stack?.type === 'deer_meat').every((t) => t.stack.st === 'spoiled'));
  }],
  ['the hours of a night that everybody lost count as well', () => {
    const sim = newGame({ at: 720 });
    sim.containers.chest0[0] = raw();
    die(sim, sim.playerList[0]);
    run(sim, 8);
    assert.equal(sim.day, 2);
    assert.ok(Math.abs(sim.containers.chest0[0].age - 1080) < 12, `${sim.containers.chest0[0].age}`);
  }],
  ['cooked and burnt meat stay as they are', () => {
    const sim = newGame({ at: 480 });
    const [p] = sim.playerList;
    give(p, 'deer_meat', 1, { st: 'cooked' });
    give(p, 'boar_meat', 1, { st: 'burnt' });
    pass(sim, 1440 * 5);
    assert.deepEqual(p.slots.slice(0, 2).map((s) => s.st), ['cooked', 'burnt']);
  }],
  ['green meat cannot be eaten and is worth a coin', () => {
    const sim = newGame({ at: 480 });
    const [p] = sim.playerList;
    p.hp = 50;
    p.sel = give(p, 'deer_meat', 1, { st: 'spoiled' });
    press(p, BTN.FIRE);
    play(sim, 3);
    assert.equal(p.hp, 50);
    assert.equal(p.slots[p.sel].n, 1);
    assert.equal(itemPrice(p.slots[p.sel]), 1);
  }],
  ['raw heals 5, burnt 10, cooked 35', () => {
    for (const [st, heals] of [['raw', 5], ['burnt', 10], ['cooked', 35]]) {
      const sim = newGame({ at: 480 });
      const [p] = sim.playerList;
      p.hp = 50;
      p.sel = give(p, 'deer_meat', 1, { st });
      press(p, BTN.FIRE);
      play(sim, 1.6);
      assert.equal(p.hp, 50 + heals, st);
      assert.equal(p.slots[p.sel], null, 'and it is eaten');
    }
  }],
  ['meat on the grill turns brown, then black', () => {
    const sim = newGame({ at: 480 });
    const [p] = sim.playerList;
    p.sel = give(p, 'deer_meat', 1, { st: 'raw', age: 0 });
    p.body.x = 1.8;
    p.body.z = 5.8;
    assert.ok(sim.command(p, { c: 'use', on: 'grill' }));
    const seen = [];
    for (let i = 0; i < 32; i++) {
      run(sim, 1);
      const { st } = sim.fire.grill[0].stack;
      if (seen.at(-1) !== st) seen.push(st);
    }
    assert.deepEqual(seen, ['raw', 'cooked', 'burnt']);
  }],
];
