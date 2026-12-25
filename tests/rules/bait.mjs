import assert from 'node:assert/strict';
import { spawnItem } from '../../src/sim/things.js';
import { makeStack } from '../../src/sim/inventory.js';
import { LEGENDS, LEGEND_IDS } from '../../src/data/riddles.js';
import { ITEMS } from '../../src/data/items.js';
import { ANIMALS } from '../../src/data/animals.js';
import { hutToWorld } from '../../src/sim/vendor.js';
import { restore, serialize } from '../../src/sim/save.js';
import { newGame, run, put } from '../lib/stage.mjs';

// When something comes for its bait, and when it does not.

function lay(sim, type, n, spotId = 'stump') {
  const spot = sim.world.baitSpot(spotId);
  for (let left = n; left > 0; left -= 4) spawnItem(sim, makeStack(type, Math.min(4, left)), spot.x, spot.y + 0.3, spot.z);
  return spot;
}

const feet = (sim) => [...sim.things.values()].reduce((n, t) => n + (t.stack?.type === 'rabbit_foot' ? t.stack.n : 0), 0);

// Twelve feet by the stump at midnight, with one camper `away` metres from it.
function night({ away = 15, count = 12, laid = count, told = 1, at = 1440, type = 'rabbit_foot' } = {}) {
  const sim = newGame({ at });
  Object.assign(sim.riddles.rabbit, { told, count, spot: 'stump' });
  const spot = lay(sim, type, laid);
  put(sim, sim.playerList[0], spot.x + away, spot.z);
  const events = run(sim, 4, () => sim.boss);
  return { sim, events };
}

export default [
  ['the right number at the right place and time', () => {
    const { sim, events } = night();
    assert.equal(sim.boss?.type, 'rabbit');
    assert.ok(events.some((e) => e.type === 'baitStep' && e.data.full), 'and the place answered');
  }],
  ['one too few', () => assert.equal(night({ laid: 11 }).sim.boss, null)],
  ['the wrong thing gets no answer at all', () => {
    const { sim, events } = night({ type: 'rabbit_pelt' });
    assert.equal(sim.boss, null);
    assert.ok(!events.some((e) => e.type === 'baitStep'));
  }],
  ['the wrong hour', () => assert.equal(night({ at: 1440 + 90 }).sim.boss, null)],
  ['nobody within 40 metres: the bait stays for the next night', () => {
    const { sim } = night({ away: 45 });
    assert.equal(sim.boss, null);
    assert.equal(feet(sim), 12);
    sim.minutes += 1440;
    put(sim, sim.playerList[0], sim.world.baitSpot('stump').x + 20, sim.world.baitSpot('stump').z);
    run(sim, 4, () => sim.boss);
    assert.equal(sim.boss?.type, 'rabbit');
  }],
  ['more than enough: the rest is not taken', () => assert.equal(feet(night({ laid: 15 }).sim), 3)],
  ['saved in the middle of a fight: the creature is gone and all its bait lies there again', () => {
    const { sim } = night();
    assert.equal(feet(sim), 0);
    const file = JSON.parse(JSON.stringify(serialize(sim)));
    const back = restore(file);
    assert.equal(back.boss, null);
    assert.equal(feet(back), 12);
    assert.deepEqual(JSON.parse(JSON.stringify(serialize(back))), file, 'the file says nothing the trip does not');
  }],
  ['saved during the last fight: the three things are back where they were earned', () => {
    const sim = newGame({ at: 1300 });
    for (const [i, id] of LEGEND_IDS.entries()) {
      sim.legendDone[id] = true;
      sim.legendAt[id] = { x: 20 + i * 5, z: 20 };
    }
    Object.assign(sim.final, { ready: true, laid: [...LEGEND_IDS] });
    sim.after(0.1, 'reveal', {});
    run(sim, 2, () => sim.boss);
    assert.equal(sim.boss?.type, 'rade');
    const file = JSON.parse(JSON.stringify(serialize(sim)));
    const back = restore(file);
    assert.equal(back.boss, null);
    assert.equal(back.final.fighting, false);
    for (const id of LEGEND_IDS) assert.ok(back.itemExists(LEGENDS[id].drop), id);
    assert.deepEqual(JSON.parse(JSON.stringify(serialize(back))), file, 'the file says nothing the trip does not');
  }],
  ['a story nobody has heard yet', () => assert.equal(night({ told: 0 }).sim.boss, null)],
  ['three trophies bring three torn pages', () => {
    const sim = newGame();
    const [p] = sim.playerList;
    for (const [i, id] of ['rabbit', 'frog', 'deer'].entries()) {
      assert.equal(sim.pages.out, false, `not after ${i}`);
      p.slots[0] = makeStack(`trophy_${id}`);
      p.sel = 0;
      put(sim, p, 0, 0);
      const post = [...sim.world.props].find((o) => o.p === 'trophypost' || o.kind === 'trophypost');
      if (post) put(sim, p, post.x + 1, post.z + 1);
      assert.ok(sim.command(p, { c: 'use', on: 'trophy' }), id);
    }
    const pages = [...sim.things.values()].filter((t) => t.stack?.type === 'page').map((t) => t.stack.legend).sort();
    assert.deepEqual(pages, [...LEGEND_IDS].sort());
  }],
  ['he will not buy what the last evening needs, and it comes back when it is lost', () => {
    const sim = newGame({ at: 720 });
    const at = hutToWorld(sim, -1.3, -0.4);
    const horn = spawnItem(sim, makeStack('unicorn_horn'), at.x, sim.world.hut.y + 1.5, at.z);
    const { money } = sim;
    const events = run(sim, 4);
    assert.equal(sim.money, money);
    assert.ok(sim.things.has(horn.id));
    assert.ok(events.some((e) => e.type === 'say' && e.data.path === 'refuse'));
    sim.legendDone.unicorn = true;
    sim.legendAt.unicorn = { x: 100, z: 50 };
    sim.things.delete(horn.id);
    sim.moving.delete(horn);
    sim.minutes = 1440 + 359;
    run(sim, 3);
    const back = [...sim.things.values()].find((t) => t.stack?.type === 'unicorn_horn');
    assert.ok(back && Math.hypot(back.x - 100, back.z - 50) < 3);
  }],
  ['each legend leaves one thing that cannot be sold', () => {
    for (const id of LEGEND_IDS) {
      assert.equal(ANIMALS[id].legend, LEGENDS[id].drop);
      assert.equal(ITEMS[LEGENDS[id].drop].kind, 'legend');
    }
  }],
];
