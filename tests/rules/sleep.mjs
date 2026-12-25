import assert from 'node:assert/strict';
import { die, goDown } from '../../src/sim/players.js';
import { spawnItem } from '../../src/sim/things.js';
import { makeStack } from '../../src/sim/inventory.js';
import { timeOfDay } from '../../src/sim/clock.js';
import { newGame, run, put } from '../lib/stage.mjs';

// Every way a night can go.

const EVENING = 1200 + 60; // 21:00 on day 1

function toBed(sim, p, tent = p.index) {
  const at = sim.world.tents[tent];
  put(sim, p, at.x, at.z + 2.5);
  return sim.command(p, { c: 'use', on: 'tent', a: tent });
}

function layBait(sim, id, spotId, item, count) {
  const riddle = Object.assign(sim.riddles[id], { told: 1, count, spot: spotId });
  const spot = sim.world.baitSpot(spotId);
  const extra = item === 'spoiled' ? { st: 'spoiled' } : undefined;
  for (let n = count; n > 0; n -= 4) spawnItem(sim, makeStack(item === 'spoiled' ? 'boar_meat' : item, Math.min(4, n), extra), spot.x, spot.y + 0.3, spot.z);
  run(sim, 3);
  assert.equal(sim.baitCount[id], count, `all the bait at the ${spotId} counts`);
  return riddle;
}

// Runs until somebody gets up again.
const night = (sim) => run(sim, 6, () => sim.playerList.every((p) => p.state !== 'bed'));

const clock = (sim) => timeOfDay(sim.minutes);
const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 1.5, `the clock says ${value.toFixed(1)} instead of ${wanted}`);

export default [
  ['everybody in bed: it is six in the morning', () => {
    const sim = newGame({ players: 3, at: EVENING });
    for (const p of sim.playerList) assert.ok(toBed(sim, p));
    const events = night(sim);
    near(clock(sim), 360);
    assert.equal(sim.day, 2);
    assert.ok(sim.playerList.every((p) => p.state === 'up'));
    assert.ok(events.some((e) => e.type === 'morning'));
    assert.ok(sim.wantSave, 'every morning is saved');
  }],
  ['one friend stays up: the night goes on', () => {
    const sim = newGame({ players: 3, at: EVENING });
    toBed(sim, sim.playerList[0]);
    toBed(sim, sim.playerList[1]);
    run(sim, 10);
    near(clock(sim), EVENING + 10 * (600 / 360));
    assert.equal(sim.playerList[0].state, 'bed');
  }],
  ['nobody sleeps by day', () => {
    const sim = newGame({ at: 720 });
    assert.equal(toBed(sim, sim.playerList[0]), false);
    assert.equal(sim.playerList[0].state, 'up');
  }],
  ['getting up again before the others are ready', () => {
    const sim = newGame({ players: 2, at: EVENING });
    const [a] = sim.playerList;
    toBed(sim, a);
    run(sim, 2);
    sim.command(a, { c: 'wake' });
    assert.equal(a.state, 'up');
  }],
  ['the dead do not keep the living awake', () => {
    const sim = newGame({ players: 3, at: EVENING });
    const [a, b, c] = sim.playerList;
    put(sim, c, 60, 60);
    die(sim, c);
    toBed(sim, a);
    toBed(sim, b);
    night(sim);
    near(clock(sim), 360);
    assert.equal(c.state, 'up', 'and the dead one is alive in the morning');
    assert.ok(Math.hypot(c.body.x - sim.world.tents[2].x, c.body.z - sim.world.tents[2].z) < 5, 'at their own tent');
  }],
  ['whoever lost the line does not keep the others awake', () => {
    const sim = newGame({ players: 2, at: EVENING });
    const [a, b] = sim.playerList;
    sim.leave(b);
    toBed(sim, a);
    night(sim);
    near(clock(sim), 360);
  }],
  ['a friend on the ground does', () => {
    const sim = newGame({ players: 2, at: EVENING });
    const [a, b] = sim.playerList;
    goDown(sim, b);
    toBed(sim, a);
    run(sim, 5);
    assert.equal(sim.day, 1);
  }],
  ['a full bait ends the sleep one hour before its time', () => {
    const sim = newGame({ players: 2, at: EVENING });
    layBait(sim, 'owl', 'ruin', 'owl_feather', 6);
    for (const p of sim.playerList) toBed(sim, p);
    const events = night(sim);
    near(clock(sim), 60);
    assert.ok(events.some((e) => e.type === 'notice' && e.data.key === 'cantSleep'), 'with the line about something out there');
    assert.ok(sim.playerList.every((p) => p.state === 'up'));
  }],
  ['of several full baits the first one counts', () => {
    const sim = newGame({ at: EVENING });
    layBait(sim, 'owl', 'ruin', 'owl_feather', 6);
    layBait(sim, 'rabbit', 'stump', 'rabbit_foot', 12);
    toBed(sim, sim.playerList[0]);
    night(sim);
    near(clock(sim), 1380);
  }],
  ['bait for the daytime lets them sleep until six', () => {
    const sim = newGame({ at: EVENING });
    layBait(sim, 'bear', 'giant', 'spoiled', 4);
    toBed(sim, sim.playerList[0]);
    night(sim);
    near(clock(sim), 360);
  }],
  ['bait for dawn wakes them at five', () => {
    const sim = newGame({ at: EVENING });
    layBait(sim, 'deer', 'oak', 'antler', 3);
    toBed(sim, sim.playerList[0]);
    night(sim);
    near(clock(sim), 300);
  }],
  ['incomplete bait wakes nobody', () => {
    const sim = newGame({ at: EVENING });
    layBait(sim, 'owl', 'ruin', 'owl_feather', 6).count = 7;
    run(sim, 1);
    toBed(sim, sim.playerList[0]);
    night(sim);
    near(clock(sim), 360);
  }],
  ['staying up all night works as well', () => {
    const sim = newGame({ at: 1440 + 350 });
    const [p] = sim.playerList;
    p.hp = 40;
    run(sim, 12);
    assert.equal(sim.day, 2);
    assert.equal(p.hp, 100);
  }],
];
