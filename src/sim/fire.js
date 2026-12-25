import { DT } from '../config.js';
import { PLACES } from '../data/map.js';
import { ITEMS, COOK_TIME, BURN_TIME } from '../data/items.js';
import { addToSlots, takeFrom, GRILL_SLOTS } from './inventory.js';
import { heldStack } from './players.js';
import { spawnItem } from './things.js';

export const newFire = () => ({ lit: true, grill: new Array(GRILL_SLOTS).fill(null) });

export const heatOf = (t) => (t >= BURN_TIME ? 'burnt' : t >= COOK_TIME ? 'cooked' : 'raw');

// Meat browns while the fire burns: raw, then cooked, then burnt.
export function stepFire(sim) {
  const { fire } = sim;
  if (!fire.lit) return;
  for (const piece of fire.grill) {
    if (!piece || piece.t > BURN_TIME + 1) continue;
    const before = heatOf(piece.t);
    piece.t += DT;
    if (heatOf(piece.t) === before) continue;
    piece.stack.st = heatOf(piece.t);
    delete piece.stack.age;
    sim.touch('grill');
    sim.event('grillTurn', { st: piece.stack.st });
  }
}

export function putOnGrill(sim, p) {
  const stack = heldStack(p);
  if (!stack || ITEMS[stack.type].kind !== 'meat' || stack.st !== 'raw') return false;
  const i = sim.fire.grill.indexOf(null);
  if (i < 0) return false;
  sim.fire.grill[i] = { stack: takeFrom(p.slots, p.sel, 1), t: 0 };
  sim.touch('grill');
  sim.touchInv(p);
  sim.event('grillOn', { i });
  return true;
}

export function takeOffGrill(sim, p, i) {
  const piece = sim.fire.grill[i];
  if (!piece) return false;
  sim.fire.grill[i] = null;
  const { type, st } = piece.stack;
  addToSlots(p.slots, piece.stack);
  if (piece.stack.n > 0) {
    spawnItem(sim, piece.stack, PLACES.camp.x + 0.9, sim.world.height(PLACES.camp.x, PLACES.camp.z) + 0.8, PLACES.camp.z + 0.9);
  }
  sim.touch('grill');
  sim.touchInv(p);
  sim.event('grillOff', { i, type, st, p: p.index });
  return true;
}

export function lightFire(sim) {
  if (sim.fire.lit || sim.boss?.keepsDark) return false;
  sim.fire.lit = true;
  sim.touch('fire');
  sim.event('fireLit', {});
  return true;
}

export function putOutFire(sim) {
  if (!sim.fire.lit) return;
  sim.fire.lit = false;
  sim.touch('fire');
  sim.event('fireOut', {});
}
