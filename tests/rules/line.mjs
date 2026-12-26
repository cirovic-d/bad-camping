import assert from 'node:assert/strict';
import { goDown } from '../../src/sim/players.js';
import { BTN } from '../../src/sim/movement.js';
import { RANGE } from '../../src/sim/range.js';
import { makeStack } from '../../src/sim/inventory.js';
import { spawnItem } from '../../src/sim/things.js';
import { Party } from '../lib/party.mjs';
import { put } from '../lib/stage.mjs';

// What a guest does has to count as they did it, although all of it arrives late.

// Milliseconds one way, and from how far away somebody runs up: where the last step ends matters.
const RUNS = [0, 30, 150].flatMap((delay) => [7, 7.06, 7.12].map((far) => ({ delay, far })));
const GOAL = { x: 0, z: 40 };

function party({ delay }) {
  const crew = new Party({ options: { seed: 5, empty: true }, players: 3, delay });
  const guest = crew.campers[1];
  const { index } = guest.client;
  return { crew, sim: crew.sim, guest, p: crew.sim.playerList[index], friend: crew.sim.playerList[3 - index] };
}

// Sprints to the goal and gives the command as soon as the screen would offer it. The key
// stays down from then on. Returns whether it worked.
function onTheRun({ crew, sim, guest, p }, far, near, command, done) {
  put(sim, p, GOAL.x + 5, GOAL.z + far);
  crew.run(1.5);
  const { client, controls } = guest;
  const { body } = client.predictor;
  Object.assign(controls, { mz: 1, b: BTN.SPRINT });
  for (let i = 0, asked = false; i < 240 && !done(); i++) {
    controls.yaw = Math.atan2(body.x - GOAL.x, body.z - GOAL.z);
    crew.tick();
    const d = Math.hypot(body.x - GOAL.x, body.z - GOAL.z);
    if (d < 1.2) Object.assign(controls, { mz: 0, b: controls.b & ~BTN.SPRINT });
    if (asked || d > near) continue;
    asked = true;
    client.command(...command);
    controls.b |= BTN.INTERACT;
  }
  return !!done();
}

export default [
  ['whoever runs up to a fallen friend and presses E at once helps them up', () => {
    for (const run of RUNS) {
      const all = party(run);
      put(all.sim, all.friend, GOAL.x, GOAL.z);
      goDown(all.sim, all.friend);
      const id = all.friend.index + 1;
      assert.ok(onTheRun(all, run.far, RANGE.down, ['hold', { kind: 'help', id }], () => all.friend.state === 'up'), `not with ${run.delay} ms`);
    }
  }],
  ['whoever reaches for a thing on the run gets it', () => {
    for (const run of RUNS) {
      const all = party(run);
      const { id } = spawnItem(all.sim, makeStack('gnome'), GOAL.x, all.sim.world.height(GOAL.x, GOAL.z) + 0.3, GOAL.z);
      assert.ok(onTheRun(all, run.far, RANGE.thing - 0.15, ['pick', { id }], () => all.p.slots.some((s) => s?.type === 'gnome')), `not with ${run.delay} ms`);
    }
  }],
  ['when the host stumbles, the guests are not late for the rest of the trip', () => {
    const { crew, p } = party({ delay: 60 });
    const { host } = crew;
    host.tick = () => {};
    crew.run(0.4);
    delete host.tick;
    crew.run(6);
    let waiting = 0;
    for (let i = 0; i < 60; i++) {
      crew.tick();
      waiting += p.queue.length / 60;
    }
    assert.ok(waiting < 2.5, `${waiting.toFixed(1)} steps are waiting`);
  }],
];
