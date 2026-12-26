import assert from 'node:assert/strict';
import { BOSSES } from '../../src/data/bosses.js';
import { PLACES } from '../../src/data/map.js';
import { Host } from '../../src/net/host.js';
import { die, goDown } from '../../src/sim/players.js';
import { startBoss } from '../../src/sim/bosses/index.js';
import { swallow } from '../../src/sim/bosses/croak.js';
import { serialize } from '../../src/sim/save.js';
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
  ['nobody is given up while the only other friend is in bed or in a stomach', () => {
    for (const where of ['bed', 'inside']) {
      const { sim, a, b } = pair({ at: 1300 });
      if (where === 'bed') a.state = 'bed';
      else {
        const frog = startBoss(sim, 'frog', { x: 4, z: 60 });
        swallow(sim, frog, a, BOSSES.frog);
      }
      assert.equal(a.state, where);
      goDown(sim, b);
      let t = 0;
      while (b.state === 'down' && t < 60) {
        if (a.state !== 'dead') a.hp = 100;
        run(sim, 1);
        t++;
      }
      assert.ok(t >= 39, `${where}: given up after ${t} s`);
    }
  }],
  ['but when the last one falls too, it is over quickly', () => {
    const { sim, a, b } = pair();
    goDown(sim, a);
    goDown(sim, b);
    run(sim, 4);
    assert.deepEqual([a.state, b.state], ['dead', 'dead']);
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
  ['a dead friend stays where they were laid down', () => {
    const { sim, a, b } = pair();
    die(sim, b);
    for (let i = 0; i < 12; i++) {
      put(sim, a, FIRE.x + Math.cos(i) * 3, FIRE.z + Math.sin(i) * 3);
      a.yaw = i * 1.7;
      sim.holdBody(b, a);
      a.carry = 2;
      run(sim, 0.1);
      sim.command(a, { c: 'drop' });
      run(sim, 3);
      const at = { ...b.body };
      run(sim, 6);
      const rolled = Math.hypot(b.body.x - at.x, b.body.z - at.z);
      assert.ok(rolled < 0.1, `rolls on for ${rolled.toFixed(1)} m`);
    }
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
  ['what the whole team needs does not stay away with somebody who left', () => {
    const { sim, b } = pair({ at: 1200 });
    sim.riddles.deer.done = sim.legendDone.unicorn = true;
    sim.trophyAt.deer = { x: 30, z: -20 };
    sim.legendAt.unicorn = { x: 60, z: 10 };
    for (const type of ['trophy_deer', 'unicorn_horn', 'trumpet']) give(b, type);
    sim.leave(b);
    run(sim, 2);
    assert.equal(b.slots.filter(Boolean).length, 3, 'not at once');
    sim.minutes = 1440 + 359;
    run(sim, 3);
    assert.deepEqual(b.slots.filter(Boolean).map((s) => s.type), ['trumpet'], 'their own things stay theirs');
    const at = (type) => [...sim.things.values()].find((t) => t.stack?.type === type);
    assert.ok(Math.hypot(at('trophy_deer').x - 30, at('trophy_deer').z + 20) < 3);
    assert.ok(Math.hypot(at('unicorn_horn').x - 60, at('unicorn_horn').z - 10) < 3);
  }],
  ['a full trip lets in a new browser as long as one of the four is away', () => {
    const old = newGame({ players: 4 });
    give(old.playerList[2], 'gnome');
    const host = new Host({ save: serialize(old) });
    const said = [];
    const knock = (id, name, local = false) => {
      const link = { send: (text) => said.push({ id, ...JSON.parse(text) }), sendFast() {}, close() {} };
      const client = host.accept(link, local);
      host.greet(client, { v: 1, id, name });
      return client.player;
    };
    const denied = (id) => said.some((m) => m.id === id && m.k === 'deny');
    assert.equal(knock('new-host', 'Somebody', true)?.index, 0, 'the host gets the tent of the host');
    const mia = knock('new-browser', 'P2');
    assert.deepEqual([mia?.index, mia?.slots[0]?.type], [2, 'gnome'], 'the same name gets the same things');
    assert.equal(knock('p3', 'P3')?.index, 3, 'whoever is known gets their own tent');
    assert.equal(knock('stranger', 'New')?.index, 1);
    assert.equal(host.sim.playerList.length, 4);
    assert.ok(!said.some((m) => m.k === 'deny'));
    assert.equal(knock('fifth', 'Late'), null);
    assert.ok(denied('fifth'));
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
