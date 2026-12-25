import { Sim } from '../../src/sim/sim.js';
import { makeStack } from '../../src/sim/inventory.js';
import { newBody } from '../../src/sim/movement.js';
import { emptyInput } from '../../src/sim/players.js';

// A small empty forest with a few campers in it, for testing one rule at a time.

export function newGame({ players = 1, difficulty = 'normal', at = null, ...options } = {}) {
  const sim = new Sim({ seed: 5, difficulty, empty: true, ...options });
  for (let i = 0; i < players; i++) sim.join({ id: `p${i}`, name: `P${i}` });
  sim.drainEvents();
  if (at !== null) sim.minutes = sim.lastAged = at;
  return sim;
}

// Steps the game and collects what it reported. until: stop as soon as this is true.
export function run(sim, seconds, until = null) {
  const events = [];
  for (let i = 0; i < seconds * 30; i++) {
    sim.step();
    events.push(...sim.drainEvents());
    if (until?.()) break;
  }
  return events;
}

export function put(sim, p, x, z) {
  Object.assign(p.body, newBody(x, sim.world.height(x, z), z));
}

export function give(p, type, n = 1, extra = undefined) {
  const i = p.slots.indexOf(null);
  p.slots[i] = makeStack(type, n, extra);
  return i;
}

// Holds keys down the way a client would.
export function press(p, buttons, more = {}) {
  p.press = { ...emptyInput(), yaw: p.yaw, sel: p.sel, selN: p.selN, b: buttons, ...more };
}

// Like run, but with everybody's keys as set by press.
export function play(sim, seconds, until = null) {
  const events = [];
  for (let i = 0; i < seconds * 30; i++) {
    for (const p of sim.playerList) if (p.press && p.online) sim.input(p, { ...p.press, seq: p.lastSeq + 1 + p.queue.length });
    sim.step();
    events.push(...sim.drainEvents());
    if (until?.()) break;
  }
  return events;
}

export const near = (value, wanted, slack) => Math.abs(value - wanted) <= slack;
