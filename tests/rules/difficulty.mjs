import assert from 'node:assert/strict';
import { ANIMALS } from '../../src/data/animals.js';
import { BOSSES } from '../../src/data/bosses.js';
import { PLAYER_SCALE } from '../../src/data/difficulty.js';
import { startBoss } from '../../src/sim/bosses/index.js';
import { areaHit, warn } from '../../src/sim/bosses/moves.js';
import { goDown, die } from '../../src/sim/players.js';
import { createAnimal } from '../../src/sim/animals/index.js';
import { dropChance } from '../../src/sim/harvest.js';
import { spawnItem } from '../../src/sim/things.js';
import { makeStack } from '../../src/sim/inventory.js';
import { BTN } from '../../src/sim/movement.js';
import { newGame, run, play, press, put, near } from '../lib/stage.mjs';

// Every row of the difficulty table, written down again from the design and then measured in
// the running game.

const TABLE = {
  relaxed: { damage: 0.6, health: 0.65, windup: 1.4, rescue: 90, bonus: 0.15, lost: 0, bait: 0.5, revives: 2 },
  normal: { damage: 0.8, health: 0.8, windup: 1.2, rescue: 60, bonus: 0.05, lost: 0.2, bait: 0, revives: 1 },
  hard: { damage: 1, health: 1, windup: 1, rescue: 40, bonus: 0, lost: 0.35, bait: 0, revives: 0 },
};

const each = (test) => () => {
  for (const [difficulty, wanted] of Object.entries(TABLE)) test(difficulty, wanted);
};

const SPOT = { x: 0, z: 40 };

function creatureHit(difficulty) {
  const sim = newGame({ difficulty });
  const [p] = sim.playerList;
  put(sim, p, SPOT.x, SPOT.z);
  const boss = startBoss(sim, 'rabbit', SPOT);
  areaHit(sim, boss, SPOT.x, SPOT.z, 3, 50);
  return 100 - p.hp;
}

function animalHit(difficulty) {
  const sim = newGame({ difficulty });
  const [p] = sim.playerList;
  put(sim, p, SPOT.x, SPOT.z);
  const boar = createAnimal(sim, 'boar', SPOT.x + 6, SPOT.z);
  Object.assign(boar, { foe: p, state: 'charge', t: 3, yaw: Math.PI / 2 });
  run(sim, 6, () => p.hp < 100);
  return 100 - p.hp;
}

function creatureHealth(difficulty, players) {
  const sim = newGame({ difficulty, players });
  return startBoss(sim, 'deer', SPOT).maxHp / BOSSES.deer.hp;
}

function animalHealth(difficulty, type) {
  const sim = newGame({ difficulty });
  return createAnimal(sim, type, SPOT.x, SPOT.z).hp / ANIMALS[type].hp;
}

function windup(difficulty) {
  const sim = newGame({ difficulty });
  const boss = startBoss(sim, 'rabbit', SPOT);
  warn(sim, boss, 'crouch', 1);
  return boss.dur;
}

function secondsToRescue(difficulty) {
  const sim = newGame({ difficulty, players: 2 });
  const [a, b] = sim.playerList;
  goDown(sim, a);
  let t = 0;
  run(sim, 200, () => (t += 1 / 30) && a.state === 'dead');
  assert.equal(b.state, 'up');
  return t;
}

function moneyLost(difficulty) {
  const sim = newGame({ difficulty, players: 2 });
  sim.money = 1000;
  for (const p of sim.playerList) die(sim, p);
  run(sim, 8);
  assert.ok(sim.playerList.every((p) => p.state === 'up'), 'the group wakes up again');
  return (1000 - sim.money) / 1000;
}

function baitBack(difficulty) {
  const sim = newGame({ difficulty, at: 1435 });
  const riddle = Object.assign(sim.riddles.rabbit, { told: 1, count: 12, spot: 'stump' });
  const spot = sim.world.baitSpot('stump');
  for (let i = 0; i < 3; i++) spawnItem(sim, makeStack('rabbit_foot', 4), spot.x, spot.y + 0.3, spot.z);
  const [p] = sim.playerList;
  put(sim, p, spot.x + 12, spot.z);
  run(sim, 30, () => sim.boss);
  assert.equal(sim.boss?.type, 'rabbit', 'the creature comes');
  assert.equal(feet(sim), 0, 'the bait is gone while it is there');
  die(sim, p);
  run(sim, 8);
  assert.equal(sim.boss, null, 'the creature leaves after a lost fight');
  return feet(sim) / riddle.count;
}

const feet = (sim) => [...sim.things.values()].reduce((n, t) => n + (t.stack?.type === 'rabbit_foot' ? t.stack.n : 0), 0);

// How often one camper alone gets up again in a day, holding the key every time.
function selfRevives(difficulty) {
  const sim = newGame({ difficulty });
  const [p] = sim.playerList;
  let times = 0;
  for (let i = 0; i < 4; i++) {
    goDown(sim, p);
    sim.command(p, { c: 'hold', kind: 'self' });
    press(p, BTN.INTERACT);
    play(sim, 6, () => p.state !== 'down');
    if (p.state !== 'up') break;
    times++;
  }
  return times;
}

export default [
  ['enemy damage, creatures', each((d, w) => assert.ok(near(creatureHit(d), 50 * w.damage, 0.1), `${d}: ${creatureHit(d)}`))],
  ['enemy damage, animals', each((d, w) => assert.ok(near(animalHit(d), 18 * w.damage, 0.1), `${d}: ${animalHit(d)}`))],
  ['enemy health', each((d, w) => {
    for (const n of [1, 2, 3, 4]) assert.ok(near(creatureHealth(d, n), w.health * [0, 1, 1.6, 2.1, 2.6][n], 0.001), `${d} with ${n}`);
    assert.deepEqual(PLAYER_SCALE.slice(1), [1, 1.6, 2.1, 2.6]);
  })],
  ['enemy health, animals: those that fight back, not those that run', each((d, w) => {
    for (const type of ['wolf', 'boar']) assert.ok(near(animalHealth(d, type), w.health, 0.001), `${d}: ${type}`);
    for (const type of ['rabbit', 'deer', 'fox', 'owl']) assert.equal(animalHealth(d, type), 1, `${d}: ${type}`);
  })],
  ['wind-up time', each((d, w) => assert.ok(near(windup(d), w.windup, 0.001), d))],
  ['time to rescue a friend', each((d, w) => assert.ok(near(secondsToRescue(d), w.rescue, 0.2), `${d}: ${secondsToRescue(d)}`))],
  ['bonus to the drop chance', each((d, w) => assert.ok(near(dropChance({ solo: false, misses: 0, difficulty: d }), 0.5 + w.bonus, 1e-9), d))],
  ['money lost when all die', each((d, w) => assert.ok(near(moneyLost(d), w.lost, 0.001), `${d}: ${moneyLost(d)}`))],
  ['bait after a lost fight', each((d, w) => assert.equal(baitBack(d), w.bait, d))],
  ['solo self-revives per day', each((d, w) => assert.equal(selfRevives(d), w.revives, d))],
  ['only the host makes it easier, and never harder', () => {
    const sim = newGame({ players: 2, difficulty: 'normal' });
    const [host, guest] = sim.playerList;
    sim.command(guest, { c: 'easier', to: 'relaxed' });
    assert.equal(sim.difficulty, 'normal');
    sim.command(host, { c: 'easier', to: 'hard' });
    assert.equal(sim.difficulty, 'normal');
    sim.command(host, { c: 'easier', to: 'relaxed' });
    assert.equal(sim.difficulty, 'relaxed');
  }],
  ['made easier, the extra self-revives are there at once', () => {
    const sim = newGame({ difficulty: 'hard' });
    const [p] = sim.playerList;
    assert.equal(p.soloRevives, TABLE.hard.revives);
    sim.command(p, { c: 'easier', to: 'normal' });
    assert.equal(p.soloRevives, TABLE.normal.revives);
    p.soloRevives = 0; // used up today
    sim.command(p, { c: 'easier', to: 'relaxed' });
    assert.equal(p.soloRevives, TABLE.relaxed.revives - TABLE.normal.revives);
  }],
];
