import assert from 'node:assert/strict';
import { LEGEND_IDS, RIDDLE_IDS } from '../../src/data/riddles.js';
import { OFFERS, STORY_BOOK, VENDOR_SPOT } from '../../src/data/shop.js';
import { hutToWorld } from '../../src/sim/vendor.js';
import { offerPosition } from '../../src/sim/shop.js';
import { newGame, run, put } from '../lib/stage.mjs';

// One new story a day, in the right order, and none of them can ever be lost.

function visit(sim, at = VENDOR_SPOT) {
  const spot = hutToWorld(sim, at.x, 1.6);
  put(sim, sim.playerList[0], spot.x, spot.z);
}

function talk(sim) {
  const [p] = sim.playerList;
  assert.ok(sim.command(p, { c: 'use', on: 'vendor' }));
  return run(sim, 6);
}

const told = (sim) => RIDDLE_IDS.filter((id) => sim.riddles[id].told);
const tomorrow = (sim) => {
  sim.minutes += 1440;
  run(sim, 1);
};

export default [
  ['a new one every day, rabbit, frog and deer first', () => {
    const sim = newGame({ at: 600 });
    visit(sim);
    for (let day = 1; day <= 3; day++) {
      talk(sim);
      talk(sim);
      assert.equal(told(sim).length, day, `day ${day}`);
      tomorrow(sim);
      visit(sim);
    }
    assert.deepEqual(told(sim).sort(), ['deer', 'frog', 'rabbit']);
    talk(sim);
    assert.equal(told(sim).length, 3, 'the others wait for two trophies');
    sim.trophies.rabbit = sim.trophies.frog = true;
    talk(sim);
    tomorrow(sim);
    visit(sim);
    talk(sim);
    assert.equal(told(sim).length, 5);
  }],
  ['he goes on telling them while he waits for the three things', () => {
    const sim = newGame({ at: 600 });
    sim.vendor.met = true;
    for (const id of ['rabbit', 'frog', 'deer']) Object.assign(sim.riddles[id], { told: 1, done: true }), (sim.trophies[id] = true);
    sim.final.ready = true;
    visit(sim);
    talk(sim);
    assert.equal(told(sim).length, 4);
    const events = talk(sim);
    assert.equal(told(sim).length, 4, 'still one a day');
    assert.ok(events.some((e) => e.type === 'say' && e.data.path === 'final.waiting'));
    tomorrow(sim);
    visit(sim);
    talk(sim);
    assert.equal(told(sim).length, 5);
  }],
  ['once he is gone, his book tells the rest and his shop still sells', () => {
    const sim = newGame({ at: 1300 });
    for (const id of ['rabbit', 'frog', 'deer']) Object.assign(sim.riddles[id], { told: 1, done: true }), (sim.trophies[id] = true);
    for (const id of LEGEND_IDS) sim.legendDone[id] = true;
    Object.assign(sim.final, { won: true, gone: true });
    run(sim, 1);
    const [p] = sim.playerList;
    visit(sim, STORY_BOOK);
    assert.ok(!sim.command(p, { c: 'use', on: 'vendor' }), 'nobody to talk to');
    for (const n of [4, 5, 5]) {
      assert.ok(sim.command(p, { c: 'use', on: 'story' }));
      assert.equal(told(sim).length, n);
    }
    const books = run(sim, 0.1).filter((e) => e.type === 'book');
    assert.deepEqual([books.length, books.filter((e) => e.data.id).length], [3, 2]);
    sim.money = 500;
    for (const id of ['pistol', 'ammo_nine', 'sharpen']) {
      const at = offerPosition(sim, id);
      const inside = hutToWorld(sim, OFFERS[id].x - 1, Math.min(1.8, OFFERS[id].z));
      put(sim, p, inside.x, inside.z);
      assert.ok(sim.command(p, { c: 'use', on: 'buy', a: id }), `${id} at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`);
    }
    assert.ok(p.ammo.nine > 0 && p.sharp === 1);
  }],
];
