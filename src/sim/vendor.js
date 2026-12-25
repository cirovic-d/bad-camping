import { DT } from '../config.js';
import { ITEMS, itemPrice } from '../data/items.js';
import { ANIMALS } from '../data/animals.js';
import { WEAPONS } from '../data/weapons.js';
import { LEGEND_IDS } from '../data/riddles.js';
import { COUNTER, VENDOR_SPOT, FLOOR, OPEN_FROM, OPEN_TO } from '../data/shop.js';
import { STR } from '../data/strings.js';
import { timeOfDay, inWindow } from './clock.js';
import { toWorld } from './world/world.js';
import { removeThing } from './things.js';
import { layLegend } from './finale.js';

// Uncle Rade: opening hours, buying whatever lands on his counter, and small talk.

const RESALE = 0.5; // share of a gun's price that he gives back

export const newVendor = () => ({
  open: true, busy: 0, queue: null, talkT: 0, met: false, storyDay: 0, again: 0, grudge: 0, lookAt: -1, said: {}, trophySaid: 0, pageSaid: 0,
});

export function hutToWorld(sim, x, z) {
  return toWorld(sim.world.hut, x, z);
}

// Into the hut's own space, to test whether a thing lies on the counter.
export function worldToHut(world, x, z) {
  const { hut } = world;
  const dx = x - hut.x;
  const dz = z - hut.z;
  const c = Math.cos(hut.yaw);
  const s = Math.sin(hut.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export const vendorPos = (sim) => ({ ...hutToWorld(sim, VENDOR_SPOT.x, VENDOR_SPOT.z), y: sim.world.hut.y + FLOOR });

// Once he is gone the shop is still there: things on the counter vanish, coins appear.
export const shopOpen = (sim) => sim.vendor.open && !sim.final.fighting;
export const vendorIn = (sim) => shopOpen(sim) && !sim.final.gone;

// A line is named by its path in the strings, so every client shows its own language.
export function say(sim, path, index = null) {
  if (sim.final.gone && !path.startsWith('final')) return;
  const lines = path.split('.').reduce((o, k) => o?.[k], STR.vendor);
  if (!lines) return;
  let i = index;
  if (Array.isArray(lines) && i === null) {
    i = sim.rng.int(0, lines.length - 1);
    if (lines.length > 1 && sim.vendor.said[path] === i) i = (i + 1) % lines.length;
    sim.vendor.said[path] = i;
  }
  sim.vendor.talkT = 3.5;
  sim.event('say', { path, i });
}

export function stepVendor(sim) {
  const v = sim.vendor;
  v.talkT = Math.max(0, v.talkT - DT);
  v.grudge = Math.max(0, v.grudge - DT);
  if (sim.tick % 15 === 0) openOrShut(sim);
  if (!shopOpen(sim)) return;
  if (v.queue) return inspect(sim);
  if (sim.tick % 8 === 0) lookOnCounter(sim);
  if (sim.tick % 300 === 0) idleTalk(sim);
}

// He is never seen outside, and never after dark. Until the very end.
function openOrShut(sim) {
  const t = timeOfDay(sim.minutes);
  const day = t >= OPEN_FROM && t < OPEN_TO;
  const waiting = sim.final.ready && inWindow(sim.minutes, OPEN_TO, 330);
  const open = day || waiting || sim.final.gone;
  if (open === sim.vendor.open) return;
  sim.vendor.open = open;
  sim.setSolid(sim.world.door, !open);
  sim.touch('vendor');
  sim.event(open ? 'hutOpens' : 'hutShuts', {});
  if (!open) sweepOut(sim);
}

// Nobody gets locked in.
function sweepOut(sim) {
  const out = hutToWorld(sim, -1.65, 4.9);
  for (const p of sim.playerList) {
    const at = worldToHut(sim.world, p.body.x, p.body.z);
    if (Math.abs(at.x) > 4 || Math.abs(at.z) > 3.2) continue;
    p.body.x = out.x + sim.rng.range(-0.5, 0.5);
    p.body.z = out.z + sim.rng.range(-0.5, 0.5);
    p.body.y = sim.world.height(p.body.x, p.body.z) + 0.1;
  }
}

export function onCounter(sim, t) {
  if (t.holder) return false;
  const at = worldToHut(sim.world, t.x, t.z);
  const y = t.y - sim.world.hut.y;
  return at.x > COUNTER.x0 && at.x < COUNTER.x1 && at.z > COUNTER.z0 && at.z < COUNTER.z1 && y > COUNTER.y0 && y < COUNTER.y1;
}

function lookOnCounter(sim) {
  for (const t of sim.things.values()) {
    if (t.body || !onCounter(sim, t)) continue;
    if (t.kind === 'item' && ITEMS[t.stack.type].kind === 'legend') {
      if (layLegend(sim, t)) return;
      if (!t.refused) refuse(sim, t);
      continue;
    }
    if (t.kind === 'item' && ITEMS[t.stack.type].unsellable) {
      if (!t.refused) refuse(sim, t);
      continue;
    }
    sim.vendor.queue = t;
    sim.vendor.busy = 0.75;
    sim.event('inspect', { id: t.id });
    return;
  }
}

function refuse(sim, t) {
  t.refused = true;
  say(sim, 'refuse');
}

function inspect(sim) {
  const v = sim.vendor;
  v.busy -= DT;
  const t = v.queue;
  if (!sim.things.has(t.id) || t.holder || !onCounter(sim, t)) {
    v.queue = null;
    return;
  }
  if (v.busy > 0) return;
  v.queue = null;
  buyFromTeam(sim, t);
}

export const carcassPrice = (t) => {
  const [meat, n] = ANIMALS[t.animal].meat;
  return Math.max(1, Math.round(itemPrice({ type: meat, st: t.age > 1440 ? 'spoiled' : 'raw' }) * n * 0.8));
};

export function sellPrice(t) {
  if (t.kind === 'carcass') return carcassPrice(t);
  const def = ITEMS[t.stack.type];
  if (def.kind === 'weapon') return Math.round(WEAPONS[t.stack.type].price * RESALE);
  return itemPrice(t.stack) * t.stack.n;
}

function buyFromTeam(sim, t) {
  const price = sellPrice(t);
  sim.earn(price);
  sim.addStat('sold', t.stack?.n ?? 1);
  if (t.stack && ITEMS[t.stack.type].kind === 'junk') sim.soldJunk.push(t.stack.type);
  sim.event('sold', { type: t.stack?.type ?? t.animal, n: t.stack?.n ?? 1, price, x: t.x, y: t.y, z: t.z });
  if (sim.vendor.talkT <= 0 || sim.rng.chance(0.25)) commentOn(sim, t);
  removeThing(sim, t);
}

function commentOn(sim, t) {
  const pool = STR.vendor.item;
  if (t.kind === 'carcass') return say(sim, 'item.carcass');
  const { type, st } = t.stack;
  const { kind } = ITEMS[type];
  if (kind === 'meat') return say(sim, `item.${st === 'raw' ? 'meat' : st}`);
  if (kind === 'weapon') return say(sim, 'item.weapon');
  say(sim, pool[type] ? `item.${type}` : 'item.any');
}

const near = (sim, p, r) => {
  const at = vendorPos(sim);
  return p.online && Math.hypot(p.body.x - at.x, p.body.z - at.z) < r;
};

function idleTalk(sim) {
  if (sim.vendor.talkT > 0 || !sim.playerList.some((p) => p.state === 'up' && near(sim, p, 5.5))) return;
  if (sim.rng.chance(0.55)) say(sim, 'idle');
}

export function hitVendor(sim, by, x, y, z, dx, dy, dz, how, thing = null) {
  if (!vendorIn(sim) || sim.vendor.grudge > 0) return;
  const at = vendorPos(sim);
  if (Math.hypot(at.x - x, at.z - z) > 14) return;
  const len = Math.hypot(dx, dy, dz) || 1;
  const reach = how === 'shot' ? 14 : 0.5;
  const t = Math.max(0, Math.min(reach, ((at.x - x) * dx + (at.y + 1.3 - y) * dy + (at.z - z) * dz) / len));
  const miss = Math.hypot(x + (dx / len) * t - at.x, z + (dz / len) * t - at.z);
  if (miss > 0.5 || Math.abs(y + (dy / len) * t - at.y - 1.3) > 1.1) return;
  sim.vendor.grudge = 1.5;
  sim.event('vendorHit', { how, type: thing?.stack?.type ?? '' });
  say(sim, how === 'shot' ? 'shotAt' : how === 'heavy' ? 'hitByHeavy' : 'hitByThing');
}

export const legendsHeld = (sim) => LEGEND_IDS.filter((id) => sim.legendDone[id]).length;
