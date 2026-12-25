import { ITEMS } from '../data/items.js';
import { PLACES } from '../data/map.js';
import { OFFERS, STORY_BOOK, VENDOR_SPOT } from '../data/shop.js';
import { KNIFE, moveBetween, takeFrom, isBig } from './inventory.js';
import { canAct, heldStack, updateMods } from './players.js';
import { pickUp, dropHeld, throwHeld } from './hands.js';
import { putOnGrill, takeOffGrill, lightFire } from './fire.js';
import { lieDown, leaveBed } from './sleep.js';
import { hangTrophy, POST } from './trophies.js';
import { talkToVendor, askAgain } from './stories.js';
import { hutToWorld, shopOpen } from './vendor.js';
import { buy, offerPosition } from './shop.js';
import { driveHome, leaveEnding, VAN } from './endings.js';
import { startHold, stopHold } from './interact.js';
import { spawnItem } from './things.js';
import { makeNoise } from './noise.js';
import { DIFFICULTY_ORDER } from '../data/difficulty.js';

// Everything a player can ask for, by name. The host checks distance and state every time,
// because a guest's screen is always a little behind.

const within = (p, at, r) => Math.hypot(p.body.x - at.x, p.body.z - at.z) < r;

const USES = {
  tent: (sim, p, i) => sim.world.tents[i] && sim.tentUp(i) && within(p, sim.world.tents[i], 3.8) && lieDown(sim, p, i),
  grill: (sim, p) => within(p, PLACES.camp, 3.4) && (sim.fire.lit ? putOnGrill(sim, p) : lightFire(sim)),
  ungrill: (sim, p, i) => within(p, PLACES.camp, 3.4) && takeOffGrill(sim, p, i),
  fire: (sim, p) => within(p, PLACES.camp, 3.4) && lightFire(sim),
  trophy: (sim, p) => within(p, POST, 3.2) && hangTrophy(sim, p),
  vendor: (sim, p) => within(p, hutToWorld(sim, VENDOR_SPOT.x, VENDOR_SPOT.z), 4.6) && talkToVendor(sim, p),
  story: (sim, p) => within(p, hutToWorld(sim, STORY_BOOK.x, STORY_BOOK.z), 3.6) && askAgain(sim),
  counter: (sim, p, spot) => putOnCounter(sim, p, spot),
  buy: (sim, p, id) => OFFERS[id] && within(p, offerPosition(sim, id), 3.6) && buy(sim, p, id),
  van: (sim, p) => within(p, VAN, 5) && driveHome(sim, p),
  radio: (sim) => turnDial(sim),
};

function turnDial(sim) {
  sim.radio = (sim.radio + 1) % 3;
  sim.touch('fire');
  return true;
}

// Lays the thing in hand on the counter. For those who would rather not throw it.
function putOnCounter(sim, p, all) {
  const stack = heldStack(p);
  if (!shopOpen(sim) || !stack || p.carry || !within(p, hutToWorld(sim, -1.2, 0.4), 4)) return false;
  const out = takeFrom(p.slots, p.sel, all ? stack.n : 1);
  const at = hutToWorld(sim, -3.1 + sim.rng.next() * 3.8, -0.45 + sim.rng.range(-0.15, 0.15));
  spawnItem(sim, out, at.x, sim.world.hut.y + 1.36, at.z);
  sim.touchInv(p);
  return true;
}

function boxOf(sim, p, name) {
  if (name === 'me') return p.slots;
  const m = /^(chest|cooler)(\d)$/.exec(name);
  if (!m || !sim.tentUp(+m[2])) return null;
  return within(p, sim.world.tents[+m[2]][m[1]], 3.4) ? sim.containers[name] : null;
}

const COMMANDS = {
  pick: (sim, p, c) => pickUp(sim, p, c.id),
  drop: (sim, p, c) => dropHeld(sim, p, !!c.all),
  throw: (sim, p, c) => {
    if (Number.isFinite(c.yaw)) p.yaw = c.yaw;
    if (Number.isFinite(c.pitch)) p.pitch = c.pitch;
    return throwHeld(sim, p, c.power ?? 0.5);
  },
  slot: (sim, p, c) => {
    if (!Number.isInteger(c.i) || c.i < 0 || c.i > KNIFE || c.i === p.sel) return false;
    p.sel = c.i;
    p.eat = 0;
    p.gun.reload = 0;
    p.gun.cool = Math.max(p.gun.cool, 0.25);
    sim.event('select', { p: p.index, i: c.i });
    return true;
  },
  use: (sim, p, c) => canAct(p) && !!USES[c.on]?.(sim, p, c.a),
  move: (sim, p, c) => moveItem(sim, p, c),
  hold: (sim, p, c) => startHold(sim, p, c.kind, c.id),
  unhold: (sim, p) => stopHold(p),
  toot: (sim, p) => toot(sim, p),
  lantern: (sim, p) => {
    if (p.state === 'dead' || p.state === 'inside') return false;
    p.lantern = !p.lantern;
    sim.event('lantern', { p: p.index, on: p.lantern });
    return true;
  },
  wake: (sim, p) => leaveBed(sim, p),
  look: (sim, p, c) => {
    p.look = c.look;
    if (typeof c.name === 'string') p.name = c.name.slice(0, 16);
    sim.touch('players');
    return true;
  },
  easier: (sim, p, c) => {
    // Only the host, and only downwards.
    const to = DIFFICULTY_ORDER.indexOf(c.to);
    if (p.index !== sim.hostIndex || to < 0 || to >= DIFFICULTY_ORDER.indexOf(sim.difficulty)) return false;
    sim.difficulty = c.to;
    sim.touch('rules');
    return true;
  },
  endingOver: (sim) => leaveEnding(sim),
};

function moveItem(sim, p, c) {
  const from = boxOf(sim, p, c.from);
  const to = boxOf(sim, p, c.to);
  if (!canAct(p) || !from || !to || !(c.i >= 0 && c.i < from.length) || !(c.j >= 0 && c.j < to.length)) return false;
  if (from[c.i] && isBig(from[c.i].type)) return false;
  if (!moveBetween(from, c.i, to, c.j, c.n ?? Infinity)) return false;
  sim.touchInv(p);
  for (const name of [c.from, c.to]) if (name !== 'me') sim.touch(`box:${name}`);
  sim.event('moved', { p: p.index });
  return true;
}

// Junk in the hand can always be tried out.
function toot(sim, p) {
  const stack = heldStack(p);
  const def = stack && ITEMS[stack.type];
  if (!canAct(p) || def?.kind !== 'junk' || sim.tick - (p.tooted ?? -99) < 12) return false;
  p.tooted = sim.tick;
  sim.event('toot', { p: p.index, s: def.sound, x: p.body.x, y: p.body.y + 1.2, z: p.body.z });
  makeNoise(sim, p.body.x, p.body.z, (def.noise ?? 4) * 0.8, 'thing', p);
  return true;
}

export function runCommand(sim, p, command) {
  const act = COMMANDS[command?.c];
  if (!act || !p.online) return false;
  const did = !!act(sim, p, command);
  updateMods(sim, p);
  return did;
}
