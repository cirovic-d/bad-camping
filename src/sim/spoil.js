import { ITEMS } from '../data/items.js';
import { SPOIL_AFTER } from './harvest.js';

const EVERY = 30; // ticks

const isRaw = (s) => s && ITEMS[s.type].kind === 'meat' && s.st === 'raw';

function ageStack(sim, stack, minutes) {
  if (!isRaw(stack)) return false;
  stack.age = (stack.age ?? 0) + minutes;
  if (stack.age < SPOIL_AFTER) return false;
  stack.st = 'spoiled';
  delete stack.age;
  sim.addStat('spoiled', stack.n);
  return true;
}

// Raw meat gets older everywhere except in a cooler.
export function ageAllMeat(sim, minutes) {
  for (const p of sim.playerList) {
    let turned = false;
    for (const s of p.slots) turned = ageStack(sim, s, minutes) || turned;
    if (turned) sim.touchInv(p);
  }
  for (const [name, slots] of Object.entries(sim.containers)) {
    if (name.startsWith('cooler')) continue;
    let turned = false;
    for (const s of slots) turned = ageStack(sim, s, minutes) || turned;
    if (turned) sim.touch(`box:${name}`);
  }
  for (const t of sim.things.values()) {
    if (t.kind === 'carcass') t.age += minutes;
    else if (ageStack(sim, t.stack, minutes)) t.changed = sim.tick;
  }
}

export function stepSpoil(sim) {
  if (sim.tick % EVERY !== 0) return;
  ageAllMeat(sim, sim.minutes - sim.lastAged);
  sim.lastAged = sim.minutes;
}
