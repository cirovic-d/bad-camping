import assert from 'node:assert/strict';
import { PLACES } from '../../src/data/map.js';
import { die, goDown } from '../../src/sim/players.js';
import { spawnItem } from '../../src/sim/things.js';
import { makeStack } from '../../src/sim/inventory.js';
import { BTN } from '../../src/sim/movement.js';
import { newGame, run, play, press, put, give, near } from '../lib/stage.mjs';

// What friends do to each other: shooting, throwing, helping up, carrying, and coming back.

const FIRE = PLACES.camp;

function pair(options = {}) {
  const sim = newGame({ players: 2, difficulty: 'hard', at: 720, ...options });
  const [a, b] = sim.playerList;
  put(sim, a, 0, 44);
  put(sim, b, 0, 40);
  a.yaw = b.yaw = 0;
  return { sim, a, b };
}

function shootAt(options) {
  const { sim, a, b } = pair(options);
  a.sel = give(a, 'pistol', 1, { mag: 12 });
  press(a, 0, { pitch: -0.12 });
  play(sim, 0.4);
  press(a, BTN.FIRE | BTN.ALT, { pitch: -0.12 });
  play(sim, 0.1);
  return 100 - b.hp;
}

function throwAt(type) {
  const { sim, a, b } = pair();
  a.sel = give(a, type);
  a.pitch = 0;
  sim.command(a, { c: 'throw', yaw: 0, pitch: -0.05, power: 1 });
  const events = run(sim, 1.2, () => b.state === 'tumble');
  return { sim, a, b, events };
}

export default [
  ['a bullet hurts a friend for a quarter', () => assert.ok(near(shootAt({}), 22 * 0.25, 0.3), `${shootAt({})}`)],
  ['and not at all when the host said so', () => assert.equal(shootAt({ friendlyFire: false }), 0)],
  ['a thrown boot makes a friend stumble, a bowling ball knocks them over, and neither hurts', () => {
    const boot = throwAt('boot');
    assert.ok(boot.events.some((e) => e.type === 'bonk'));
    assert.deepEqual([boot.b.state, boot.b.hp], ['up', 100]);
    const ball = throwAt('bowling_ball');
    assert.deepEqual([ball.b.state, ball.b.hp], ['tumble', 100]);
    run(ball.sim, 1.6);
    assert.equal(ball.b.state, 'up', 'and they stand up by themselves');
  }],
  ['a friend on the ground is up again after four seconds of help', () => {
    const { sim, a, b } = pair();
    goDown(sim, b);
    put(sim, a, 0, 41.5);
    sim.command(a, { c: 'hold', kind: 'help', id: 2 });
    press(a, BTN.INTERACT);
    play(sim, 3.8);
    assert.equal(b.state, 'down');
    play(sim, 0.4);
    assert.equal(b.state, 'up');
    assert.ok(b.hp > 0 && b.hp < 100);
  }],
  ['letting go starts the help again', () => {
    const { sim, a, b } = pair();
    goDown(sim, b);
    put(sim, a, 0, 41.5);
    sim.command(a, { c: 'hold', kind: 'help', id: 2 });
    press(a, BTN.INTERACT);
    play(sim, 3);
    press(a, 0);
    play(sim, 0.4);
    press(a, BTN.INTERACT);
    play(sim, 2);
    assert.equal(b.state, 'down');
  }],
  ['the dead come back at the campfire after six seconds, and nowhere else', () => {
    const { sim, a, b } = pair();
    die(sim, b);
    run(sim, 2);
    put(sim, a, b.body.x + 1, b.body.z + 1);
    assert.equal(sim.command(a, { c: 'hold', kind: 'revive', id: 2 }), false, 'not out in the forest');
    assert.ok(sim.command(a, { c: 'pick', id: 2 }), 'but they can be carried');
    put(sim, a, FIRE.x + 2, FIRE.z + 2);
    run(sim, 0.2);
    sim.command(a, { c: 'drop' });
    run(sim, 1);
    assert.ok(sim.command(a, { c: 'hold', kind: 'revive', id: 2 }));
    press(a, BTN.INTERACT);
    play(sim, 5.8);
    assert.equal(b.state, 'dead');
    play(sim, 0.4);
    assert.equal(b.state, 'up');
    press(b, 0, { mz: 1 });
    const from = { ...b.body };
    play(sim, 1);
    assert.ok(Math.hypot(b.body.x - from.x, b.body.z - from.z) > 2, 'and can walk again');
  }],
  ['the dead wake up in their tent in the morning', () => {
    const { sim, b } = pair({ at: 1440 + 355 });
    die(sim, b);
    run(sim, 5);
    assert.equal(b.state, 'up');
    assert.ok(Math.hypot(b.body.x - sim.world.tents[1].x, b.body.z - sim.world.tents[1].z) < 5);
  }],
  ['when everybody is dead they wake up in the morning and their things lie where they fell', () => {
    const { sim, a, b } = pair();
    give(a, 'gnome');
    die(sim, a);
    die(sim, b);
    run(sim, 6);
    assert.ok(a.state === 'up' && b.state === 'up' && sim.day === 2);
    const gnome = [...sim.things.values()].find((t) => t.stack?.type === 'gnome');
    assert.ok(gnome && Math.hypot(gnome.x, gnome.z - 44) < 4);
    assert.equal(a.slots[0], null);
  }],
  ['whoever loses the line gets everything back', () => {
    const { sim, b } = pair();
    give(b, 'trumpet');
    b.ammo.nine = 33;
    sim.leave(b);
    run(sim, 5);
    assert.equal(b.online, false);
    const again = sim.join({ id: 'p1', name: 'P1' });
    assert.equal(again, b);
    assert.deepEqual([again.online, again.slots[0].type, again.ammo.nine], [true, 'trumpet', 33]);
    assert.equal(sim.playerList.length, 2);
  }],
  ['the fifth one finds no tent', () => {
    const sim = newGame({ players: 4 });
    assert.equal(sim.join({ id: 'p4', name: 'P4' }), null);
  }],
  ['the bayonet cannot be dropped, thrown or sold', () => {
    const sim = newGame();
    const [p] = sim.playerList;
    p.sel = 6;
    assert.equal(sim.command(p, { c: 'drop' }), false);
    assert.equal(sim.command(p, { c: 'throw', power: 1 }), false);
    assert.equal(sim.things.size, 0);
  }],
  ['a television needs both hands and slows down', () => {
    const { sim, a } = pair();
    a.sel = give(a, 'pistol', 1, { mag: 12 });
    const tv = spawnItem(sim, makeStack('television'), 0, sim.world.height(0, 43) + 0.5, 43);
    run(sim, 1);
    assert.ok(sim.command(a, { c: 'pick', id: tv.id }));
    press(a, BTN.FIRE | BTN.SPRINT, { mz: 1 });
    play(sim, 1.5);
    assert.equal(a.slots[0].mag, 12, 'no shooting');
    assert.ok(Math.hypot(a.body.vx, a.body.vz) < 3.8, `walks at ${Math.hypot(a.body.vx, a.body.vz).toFixed(1)}`);
  }],
];
