import { loadPhysics } from '../../src/sim/physics.js';
import { spawnItem } from '../../src/sim/things.js';
import { makeStack } from '../../src/sim/inventory.js';
import { ITEMS } from '../../src/data/items.js';
import { PLACES } from '../../src/data/map.js';
import { Rng } from '../../src/sim/rng.js';
import { Party } from '../lib/party.mjs';

// Four clients grab, drop, throw and trade as wildly as they can, often the same thing at the
// same moment, over a slow and forgetful line. After every single step the host counts
// everything there is, and in the end every client must see exactly the same.

export const title = 'Items';

const WANTED = 1000; // successful moves of an item in each game
const PILE = {
  rabbit_foot: 12, frog_eye: 9, owl_feather: 8, rabbit_meat: 6, deer_meat: 3, gold_coin: 7, boot: 3, bowling_ball: 2, gnome: 3,
  television: 2, antler: 3, pistol: 2, sniper: 1, toaster: 3, trumpet: 1,
};

export const parts = () => [
  { seed: 1, delay: 0, loss: 0 },
  { seed: 2, delay: 75, loss: 0.02 },
  { seed: 3, delay: 150, loss: 0.02 },
];

export async function run({ seed, delay, loss }) {
  await loadPhysics();
  const party = new Party({ options: { seed, empty: true }, delay, loss, seed });
  const dice = new Rng(seed + 100);
  layOut(party.sim, dice);
  const start = census(party.sim);
  const count = watchCommands(party.host);
  let wrong = '';
  let ticks = 0;
  while (count.done.total < WANTED && ticks < 60000 && !wrong) {
    ticks++;
    if (ticks % 6 === 0) act(party, dice);
    if (ticks % 45 === 0) wander(party, dice);
    if (ticks % 1500 === 0) comeAndGo(party, dice, ticks);
    party.tick();
    const now = census(party.sim);
    if (now !== start) wrong = `after ${count.done.total} moves (last: ${count.last}) there was ${now} instead of ${start}`;
  }
  for (const c of [...party.campers]) if (c.gone) party.join(c.id);
  for (const c of party.campers) c.controls.mz = 0;
  party.run(14);
  return { delay, loss, moves: count.done, refused: count.refused, wrong: wrong || compare(party), minutes: ticks / 1800 };
}

function layOut(sim, dice) {
  for (const [type, n] of Object.entries(PILE)) {
    for (let i = 0; i < n; i++) {
      const extra = ITEMS[type].kind === 'meat' ? { st: 'raw', age: 0 } : ITEMS[type].kind === 'weapon' ? { mag: 3 } : undefined;
      const x = PLACES.camp.x + dice.range(-9, 9);
      const z = PLACES.camp.z + dice.range(-9, 9);
      spawnItem(sim, makeStack(type, 1, extra), x, sim.world.height(x, z) + 0.6, z);
    }
  }
}

// How many of each kind there are anywhere: on the ground, in hands, pockets, boxes and on the grill.
function census(sim) {
  const n = {};
  const add = (s) => s && (n[s.type] = (n[s.type] ?? 0) + s.n);
  for (const t of sim.things.values()) add(t.stack);
  for (const p of sim.playerList) p.slots.forEach(add);
  for (const slots of Object.values(sim.containers)) slots.forEach(add);
  for (const g of sim.fire.grill) add(g?.stack);
  return JSON.stringify(Object.keys(n).sort().map((k) => [k, n[k]]));
}

function watchCommands(host) {
  const count = { done: { total: 0 }, refused: 0, last: '' };
  const { sim } = host;
  const command = sim.command.bind(sim);
  sim.command = (p, c) => {
    const ok = command(p, c);
    if (!['pick', 'drop', 'throw', 'move', 'use'].includes(c.c)) return ok;
    if (!ok) count.refused++;
    else {
      count.done[c.c] = (count.done[c.c] ?? 0) + 1;
      count.done.total++;
      count.last = `${c.c} by ${p.index}`;
    }
    return ok;
  };
  return count;
}

// One round: each camper does something, and now and then all of them want the same.
function act(party, dice) {
  const together = dice.chance(0.3);
  const first = party.campers[0].client;
  const goal = together ? pickGoal(first, dice) : null;
  const swap = together ? tradeOf(first, dice) : null;
  const what = dice.next();
  for (const { client, controls } of party.campers) {
    if (!client.me?.last) continue;
    const kind = together ? what : dice.next();
    if (kind < 0.42) {
      const id = goal ?? pickGoal(client, dice);
      if (id) client.command('pick', { id });
    } else if (kind < 0.55) client.command('drop', { all: dice.chance(0.3) });
    else if (kind < 0.7) client.command('throw', { yaw: dice.range(-3, 3), pitch: dice.range(-0.2, 0.9), power: dice.next() * 0.5 });
    else if (kind < 0.95) client.command('move', swap ?? tradeOf(client, dice));
    else client.command('use', dice.chance(0.5) ? { on: 'grill' } : { on: 'ungrill', a: dice.int(0, 3) });
    if (!dice.chance(0.5)) continue;
    controls.sel = dice.int(0, 5);
    controls.selN++;
  }
}

function pickGoal(client, dice) {
  const near = [...client.mirror.things.values()].filter((t) => Math.hypot(t.x - client.me.x, t.z - client.me.z) < 3.4);
  return near.length ? dice.pick(near).id : null;
}

const BOXES = [0, 1, 2, 3].flatMap((i) => [`chest${i}`, `cooler${i}`]);

function tradeOf(client, dice) {
  const near = BOXES.filter((name) => {
    const at = client.world.tents[+name.at(-1)][name.slice(0, -1)];
    return Math.hypot(at.x - client.me.x, at.z - client.me.z) < 3.4;
  });
  const side = () => (near.length && dice.chance(0.6) ? dice.pick(near) : 'me');
  return { from: side(), i: dice.int(0, 5), to: side(), j: dice.int(0, 5), n: dice.chance(0.4) ? dice.int(1, 3) : undefined };
}

// They stroll about the camp and turn back before they lose sight of the boxes.
function wander(party, dice) {
  for (const { client, controls } of party.campers) {
    const { me } = client;
    if (!me) continue;
    const far = Math.hypot(me.x - PLACES.camp.x, me.z - PLACES.camp.z) > 9;
    controls.yaw = far ? Math.atan2(me.x - PLACES.camp.x, me.z - PLACES.camp.z) + dice.range(-1.3, 1.3) : dice.range(-3, 3);
    controls.mz = dice.chance(0.7) ? 1 : 0;
  }
}

// Somebody loses the line with full pockets and full hands, and is back a little later.
function comeAndGo(party, dice, ticks) {
  const gone = party.campers.find((c) => c.gone);
  if (gone) return party.join(gone.id);
  const camper = party.campers[1 + ((ticks / 1500) % 3)];
  camper.gone = true;
  camper.client.link.close();
}

// What each client believes, next to what is true.
function compare(party) {
  const { sim } = party;
  // How old meat is changes all the time and nobody is told before it turns green.
  const boxes = (slots) => JSON.stringify(slots.map((s) => s && { ...s, age: 0 }));
  const lie = (things, stackOf) => JSON.stringify([...things.values()].map((t) => [t.id, stackOf(t)?.type, stackOf(t)?.n, t.holder?.index ?? (t.holder || -1)]).sort((a, b) => a[0] - b[0]));
  const truth = lie(sim.things, (t) => t.stack);
  for (const { id, client } of party.campers) {
    const p = sim.playerList[client.index];
    const seen = lie(new Map([...client.mirror.things].map(([k, t]) => [k, { ...t, holder: t.holder ? { index: t.holder - 1 } : null }])), (t) => t.stack);
    if (seen !== truth) return `${id} sees other things than there are: ${difference(truth, seen)}`;
    if (boxes(client.mirror.pockets.slots) !== boxes(p.slots)) return `${id} sees other pockets than they have`;
    for (const name in sim.containers) if (boxes(client.mirror.state[`box:${name}`]) !== boxes(sim.containers[name])) return `${id} sees another ${name}`;
  }
  return '';
}

function difference(truth, seen) {
  const is = new Set(JSON.parse(truth).map(String));
  const says = new Set(JSON.parse(seen).map(String));
  return `true ${[...is].filter((t) => !says.has(t)).slice(0, 3).join(' ; ')}, seen ${[...says].filter((t) => !is.has(t)).slice(0, 3).join(' ; ')}`;
}

export function judge(games) {
  const sum = (key) => games.reduce((n, g) => n + (g.moves[key] ?? 0), 0);
  const bad = games.filter((g) => g.wrong || g.moves.total < WANTED);
  return {
    pass: bad.length === 0,
    value: `${sum('total')} moves by 4 clients in ${games.length} games (${sum('pick')} grabs, ${sum('drop')} drops, ${sum('throw')} throws, ${sum('move') + sum('use')} trades, ${games.reduce((n, g) => n + g.refused, 0)} came too late), nothing doubled or lost`,
    problems: bad.map((g) => `delay ${g.delay} ms: ${g.wrong || `only ${g.moves.total} moves`}`),
  };
}
