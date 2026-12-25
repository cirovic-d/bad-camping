import { SAVE_VERSION } from '../config.js';
import { Sim } from './sim.js';
import { cleanName, createPlayer, die, maxHp } from './players.js';
import { createAnimal } from './animals/index.js';
import { lostLegends } from './legends.js';
import { makeStack } from './inventory.js';
import { RIDDLES } from '../data/riddles.js';

// Turns a running game into plain data and back. Nothing here touches the disk.

// Parts of the state that are already plain data and can be copied whole.
const PLAIN = [
  'seed', 'difficulty', 'friendlyFire', 'mods', 'minutes', 'day', 'lastAged', 'lastShot', 'money', 'fire', 'radio', 'riddles', 'storyOrder',
  'baitCount', 'baitTaken', 'trophies', 'trophyAt', 'pages', 'legendDone', 'legendAt', 'legendGone', 'final', 'golden', 'endings', 'soldJunk',
  'misses', 'stats', 'perPlayer', 'weather', 'forecast', 'containers', 'remains',
];
const PLAYER = ['id', 'name', 'look', 'yaw', 'hp', 'sel', 'ammo', 'sharp', 'soloRevives', 'slots'];
const ANIMAL = ['id', 'type', 'size', 'look', 'herd', 'guard', 'hp', 'homeX', 'homeZ'];
const CARCASS = ['animal', 'size', 'look', 'born', 'age', 'torn'];

const pick = (from, keys) => Object.fromEntries(keys.filter((k) => from[k] !== undefined).map((k) => [k, from[k]]));
const round = (v) => Math.round(v * 1000) / 1000;
const spot = (o) => [round(o.x), round(o.y), round(o.z)];
const copy = (data) => JSON.parse(JSON.stringify(data));

export function serialize(sim) {
  return withoutFight(sim, copy({
    version: SAVE_VERSION,
    ...pick(sim, PLAIN),
    rng: sim.rng.state,
    lastId: sim.lastId,
    vendor: { ...sim.vendor, queue: null, busy: 0, talkT: 0, grudge: 0 },
    felled: [...sim.felled],
    later: sim.later.map((j) => ({ ...j, at: j.at - sim.tick })),
    players: sim.playerList.map(savePlayer),
    things: [...sim.things.values()].map(saveThing),
    animals: [...sim.animals.values()].filter((a) => !a.foe).map((a) => ({ ...pick(a, ANIMAL), at: spot(a) })),
  }));
}

// A fight cannot be saved halfway. In the file the creature is gone and its bait lies there again.
// After the last one, the three things are back where the legends left them.
function withoutFight(sim, data) {
  const lay = (stack, x, y, z) => data.things.push({ id: ++data.lastId, kind: 'item', at: [x, y, z].map(round), q: [0, 0, 0, 1], stack });
  const b = data.baitTaken;
  data.baitTaken = null;
  if (b && !data.riddles[b.id].done) {
    const extra = RIDDLES[b.id].item === 'spoiled' ? { st: 'spoiled' } : undefined;
    lay(makeStack(b.type, b.n, extra), b.spot.x, b.spot.y + 0.3, b.spot.z);
  }
  if (!data.final.fighting) return data;
  data.final.fighting = false;
  data.final.laid = [];
  for (const { type, x, y, z } of lostLegends(sim, [])) lay(makeStack(type), x, y, z);
  return data;
}

function savePlayer(p) {
  const state = p.state === 'dead' ? 'dead' : 'up';
  return { ...pick(p, PLAYER), yaw: round(p.yaw), hp: Math.max(state === 'dead' ? 0 : 20, round(p.hp)), state, at: spot(p.body) };
}

function saveThing(t) {
  const base = { id: t.id, kind: t.kind, at: spot(t), q: [t.q.x, t.q.y, t.q.z, t.q.w].map(round) };
  return t.kind === 'item' ? { ...base, stack: t.stack } : { ...base, ...pick(t, CARCASS) };
}

// Says whether a file can be a game of ours, before anything is built from it.
export function isSave(data) {
  return !!data && data.version === SAVE_VERSION && Array.isArray(data.players) && Array.isArray(data.things)
    && Number.isFinite(data.minutes) && Number.isFinite(data.money) && !!data.riddles?.rabbit && !!data.containers;
}

export function restore(saved) {
  if (!isSave(saved)) throw new Error('badSave');
  const data = copy(saved);
  const sim = new Sim({ seed: data.seed, difficulty: data.difficulty, friendlyFire: data.friendlyFire, mods: data.mods, empty: true });
  Object.assign(sim, pick(data, PLAIN));
  Object.assign(sim.vendor, data.vendor);
  data.players.forEach((p, i) => restorePlayer(sim, p, i));
  data.things.forEach((t) => restoreThing(sim, t));
  data.animals.forEach((a) => restoreAnimal(sim, a));
  for (const id of data.felled) {
    sim.felled.add(id);
    sim.setSolid(sim.world.treeColliders[id], false);
  }
  if (Object.values(sim.trophies).every(Boolean)) for (const col of sim.world.roadSolids) sim.setSolid(col, false);
  sim.setSolid(sim.world.door, !sim.vendor.open);
  sim.later = data.later.map((j) => ({ ...j, at: j.at + sim.tick }));
  sim.rng.state = data.rng;
  sim.lastId = data.lastId;
  sim.events.length = 0;
  return sim;
}

function restorePlayer(sim, data, index) {
  const p = createPlayer(sim, data.id, data.name, data.look, index);
  Object.assign(p, pick(data, PLAYER), { name: cleanName(data.name) });
  [p.body.x, p.body.y, p.body.z] = data.at;
  p.online = false;
  sim.playerList.push(p);
  sim.raiseTent(index);
  if (data.state === 'dead') die(sim, p);
  else p.hp = Math.min(maxHp(sim), data.hp);
}

function restoreThing(sim, data) {
  const { at: [x, y, z], q: [qx, qy, qz, qw], ...rest } = data;
  sim.things.set(rest.id, {
    ...rest, x, y, z, q: { x: qx, y: qy, z: qz, w: qw }, body: null, holder: null, thrower: null, flight: 0, vx: 0, vy: 0, vz: 0, changed: 0, still: 0, spot: null,
  });
}

function restoreAnimal(sim, data) {
  const { id, at: [x, y, z], ...rest } = data;
  const a = createAnimal(sim, data.type, x, z, { herd: data.herd, y, size: data.size });
  sim.animals.delete(a.id);
  Object.assign(a, rest, { id });
  sim.animals.set(id, a);
}
