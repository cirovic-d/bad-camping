import { ITEMS } from '../data/items.js';
import { RIDDLES, RIDDLE_IDS, HOURS, WINDOW, CALL_RANGE } from '../data/riddles.js';
import { DIFFICULTY } from '../data/difficulty.js';
import { inWindow, minutesUntil } from './clock.js';
import { isUp } from './players.js';
import { removeThing, spawnItem } from './things.js';
import { startBoss } from './bosses/index.js';
import { makeStack } from './inventory.js';

// Watches the natural spots. Bait is simply the right things lying in the right place.

export function isBait(riddle, stack) {
  if (riddle.item === 'spoiled') return ITEMS[stack.type].kind === 'meat' && stack.st === 'spoiled';
  return stack.type === riddle.item;
}

function* baitAt(sim, riddle, spot) {
  for (const t of sim.things.values()) {
    if (t.kind !== 'item' || t.holder || !isBait(riddle, t.stack)) continue;
    if (Math.hypot(t.x - spot.x, t.z - spot.z) < spot.r && Math.abs(t.y - spot.y) < 1.6) yield t;
  }
}

// Bait that waits for its creature must not be tidied away.
export function liesAsBait(sim, thing) {
  return openRiddles(sim).some((riddle) => {
    if (thing.kind !== 'item' || !isBait(riddle, thing.stack)) return false;
    const spot = sim.world.baitSpot(riddle.spot);
    return Math.hypot(thing.x - spot.x, thing.z - spot.z) < spot.r;
  });
}

export function countBait(sim, riddle) {
  let n = 0;
  for (const t of baitAt(sim, riddle, sim.world.baitSpot(riddle.spot))) n += t.stack.n;
  return n;
}

export const openRiddles = (sim) => RIDDLE_IDS.map((id) => sim.riddles[id]).filter((r) => r.told && !r.done);

export function stepBait(sim) {
  if (sim.tick % 10 !== 0 || sim.boss) return;
  for (const riddle of openRiddles(sim)) {
    const n = Math.min(riddle.count, countBait(sim, riddle));
    const before = sim.baitCount[riddle.id] ?? 0;
    if (n !== before) onProgress(sim, riddle, n, before);
    if (n < riddle.count || !inWindow(sim.minutes, HOURS[riddle.hour], HOURS[riddle.hour] + WINDOW)) continue;
    const spot = sim.world.baitSpot(riddle.spot);
    if (!sim.playerList.some((p) => isUp(p) && Math.hypot(p.body.x - spot.x, p.body.z - spot.z) < CALL_RANGE)) continue;
    takeBait(sim, riddle, spot);
    startBoss(sim, riddle.id, spot);
    return;
  }
}

// The only answer the forest gives: a hum, and then less wind and fewer birds.
function onProgress(sim, riddle, n, before) {
  sim.baitCount[riddle.id] = n;
  sim.touch('hush');
  if (n <= before) return;
  const spot = sim.world.baitSpot(riddle.spot);
  sim.event('baitStep', { x: spot.x, y: spot.y, z: spot.z, v: n / riddle.count, full: n === riddle.count });
}

// Only as many as the story named. The rest stays where it lies.
function takeBait(sim, riddle, spot) {
  let left = riddle.count;
  for (const t of [...baitAt(sim, riddle, spot)]) {
    const take = Math.min(left, t.stack.n);
    t.stack.n -= take;
    left -= take;
    t.changed = sim.tick;
    if (t.stack.n <= 0) removeThing(sim, t);
    if (left === 0) break;
  }
  sim.baitCount[riddle.id] = 0;
  sim.baitTaken = { id: riddle.id, type: riddle.item === 'spoiled' ? 'boar_meat' : riddle.item, n: riddle.count, spot };
  sim.touch('hush');
}

// A lost fight costs the bait, or half of it when the forest is in a good mood.
export function returnBait(sim) {
  const b = sim.baitTaken;
  sim.baitTaken = null;
  const back = b ? Math.floor(b.n * DIFFICULTY[sim.difficulty].baitBack) : 0;
  if (!back) return;
  const extra = RIDDLES[b.id].item === 'spoiled' ? { st: 'spoiled' } : undefined;
  spawnItem(sim, makeStack(b.type, back, extra), b.spot.x, b.spot.y + 0.4, b.spot.z);
}

// Where a full bait waits and how many minutes are left until something comes for it.
export function nextCall(sim) {
  let best = null;
  for (const riddle of openRiddles(sim)) {
    if ((sim.baitCount[riddle.id] ?? 0) < riddle.count) continue;
    const start = HOURS[riddle.hour];
    const now = inWindow(sim.minutes, start, start + WINDOW);
    const wait = now ? 0 : minutesUntil(sim.minutes, start);
    if (!best || wait < best.wait) best = { riddle, wait };
  }
  return best;
}
