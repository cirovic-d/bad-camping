import { Reader, Writer, packPos, unpackPos, packAngle, unpackAngle, packUnit, unpackUnit, packShare, unpackShare } from './bytes.js';
import { SNAPSHOT_EVERY } from '../config.js';
import { FAST, ITEM_IDS, NO_ITEM, KNIFE_IN_HAND, PLAYER_STATES, ANIMAL_STATES, BOSS_IDS, BOSS_ACTS, codeOf } from './protocol.js';
import { BTN } from '../sim/movement.js';
import { KNIFE } from '../sim/inventory.js';
import { heldStack } from '../sim/players.js';
import { EAT_TIME } from '../sim/combat.js';

// The fast packet: where everything is right now. Written by the host for one client.

const MAX_BYTES = 1150;
const THING_BYTES = 16;
const ANIMAL_BYTES = 13;
const NEAR = 130; // metres within which a client hears about animals and things at once
const FAR_EVERY = 30; // ticks between two words about something that moves further away

const writer = new Writer(4096);

// Which quiet animals get repeated this time. Lost packets heal themselves that way.
const REFRESH = 5;

export function encodeSnapshot(sim, me, client) {
  const w = writer.reset();
  w.u8(FAST.SNAPSHOT);
  w.u32(sim.tick);
  w.f32(sim.minutes);
  writeOwn(w, me);
  writePlayers(w, sim);
  writeBoss(w, sim);
  writeThings(w, sim, me);
  writeAnimals(w, sim, me, client);
  return w.done();
}

export function decodeSnapshot(buffer) {
  const r = new Reader(buffer);
  r.u8();
  const s = { tick: r.u32(), minutes: r.f32() };
  s.own = readOwn(r);
  s.players = readPlayers(r);
  s.boss = readBoss(r);
  s.things = readThings(r);
  s.animals = readAnimals(r);
  return s;
}

// ---- the player's own body, exact, so that prediction can be checked against it

const BODY = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'air', 'wantJump', 'stamina', 'rest'];
const BODY_FLAGS = ['ground', 'tired', 'crouch', 'sprinting', 'swimming'];
const MODS = ['speed', 'jump', 'sprintBonus', 'sprintDrain', 'gravity'];
const MODES = ['none', 'walk', 'crawl'];

function writeOwn(w, p) {
  w.u32(p.lastSeq);
  w.u8((p.warp ?? 0) & 255);
  for (const k of BODY) w.f32(p.body[k]);
  let flags = 0;
  BODY_FLAGS.forEach((k, i) => (flags |= p.body[k] ? 1 << i : 0));
  if (p.mods.noSprint) flags |= 128;
  w.u8(flags);
  w.u8(codeOf(MODES, p.mods.mode));
  for (const k of MODS) w.f32(p.mods[k]);
}

function readOwn(r) {
  const own = { seq: r.u32(), warp: r.u8(), body: {}, mods: {} };
  for (const k of BODY) own.body[k] = r.f32();
  const flags = r.u8();
  BODY_FLAGS.forEach((k, i) => (own.body[k] = !!(flags & (1 << i))));
  own.mods.noSprint = !!(flags & 128);
  own.mods.mode = MODES[r.u8()];
  for (const k of MODS) own.mods[k] = r.f32();
  return own;
}

// ---- everybody

const P = { ONLINE: 1, LANTERN: 2, CROUCH: 4, SPRINT: 8, GROUND: 16, ALT: 32, LIMP: 64, SWIM: 128 };

function writePlayers(w, sim) {
  w.u8(sim.playerList.length);
  for (const p of sim.playerList) writePlayer(w, p);
}

function writePlayer(w, p) {
  const b = p.body;
  let flags = 0;
  if (p.online) flags |= P.ONLINE;
  if (p.lantern) flags |= P.LANTERN;
  if (b.crouch) flags |= P.CROUCH;
  if (b.sprinting) flags |= P.SPRINT;
  if (b.ground) flags |= P.GROUND;
  if (p.input.b & BTN.ALT) flags |= P.ALT;
  if (p.limp || p.carriedBy) flags |= P.LIMP;
  if (b.swimming) flags |= P.SWIM;
  w.u8(flags);
  w.u8(codeOf(PLAYER_STATES, p.state));
  w.i16(packPos(b.x));
  w.i16(packPos(b.y));
  w.i16(packPos(b.z));
  w.u16(packAngle(p.yaw));
  w.i8(packUnit(p.pitch / 1.6));
  w.u8(Math.ceil(Math.max(0, Math.min(255, p.hp))));
  w.u8(Math.ceil(Math.max(0, Math.min(255, p.timer))));
  writeHand(w, p);
  w.u16(p.carry);
  w.u8(packShare(p.loud));
  w.u8(packShare(progressOf(p)));
  if (flags & P.LIMP) for (const k of ['x', 'y', 'z', 'w']) w.i8(packUnit(p.q[k]));
}

function writeHand(w, p) {
  const stack = heldStack(p);
  w.u8(p.sel === KNIFE ? KNIFE_IN_HAND : stack ? codeOf(ITEM_IDS, stack.type) : NO_ITEM);
  w.u8(stack ? codeOf(CONDITIONS, stack.st ?? '') | (stack.up ? 8 : 0) : 0);
}

export const CONDITIONS = ['', 'raw', 'cooked', 'burnt', 'spoiled'];

// How far along a held action or a bite is.
const progressOf = (p) => (p.hold ? Math.max(0.004, p.hold.t / p.hold.time) : p.eat > 0 ? p.eat / EAT_TIME : 0);

function readPlayers(r) {
  const list = [];
  for (let n = r.u8(); n > 0; n--) {
    const flags = r.u8();
    const p = {
      online: !!(flags & P.ONLINE), lantern: !!(flags & P.LANTERN), crouch: !!(flags & P.CROUCH), sprint: !!(flags & P.SPRINT),
      ground: !!(flags & P.GROUND), aim: !!(flags & P.ALT), limp: !!(flags & P.LIMP), swim: !!(flags & P.SWIM),
      state: PLAYER_STATES[r.u8()], x: unpackPos(r.i16()), y: unpackPos(r.i16()), z: unpackPos(r.i16()), yaw: unpackAngle(r.u16()),
      pitch: unpackUnit(r.i8()) * 1.6, hp: r.u8(), timer: r.u8(), held: null, heldSt: '', heldUp: false,
    };
    const held = r.u8();
    const cond = r.u8();
    p.held = held === KNIFE_IN_HAND ? 'bayonet' : held === NO_ITEM ? null : ITEM_IDS[held];
    p.heldSt = CONDITIONS[cond & 7];
    p.heldUp = !!(cond & 8);
    p.carry = r.u16();
    p.loud = unpackShare(r.u8());
    p.progress = unpackShare(r.u8());
    p.q = p.limp ? readQuat(r) : null;
    list.push(p);
  }
  return list;
}

const readQuat = (r) => ({ x: unpackUnit(r.i8()), y: unpackUnit(r.i8()), z: unpackUnit(r.i8()), w: unpackUnit(r.i8()) });

// ---- the creature

function writeBoss(w, sim) {
  const b = sim.boss;
  w.u8(b ? 1 : 0);
  if (!b) return;
  w.u16(b.id);
  w.u8(codeOf(BOSS_IDS, b.type));
  w.i16(packPos(b.x));
  w.i16(packPos(b.y));
  w.i16(packPos(b.z));
  w.u16(packAngle(b.yaw));
  w.u8(codeOf(BOSS_ACTS, b.act));
  w.u8(b.acts & 255);
  w.u8(packShare(1 - Math.max(0, b.t) / b.dur));
  w.u16(Math.min(65535, Math.round(b.dur * 1000)));
  w.u8(packShare(Math.max(0, b.hp) / b.maxHp));
  w.u8(b.phase | (b.weak ? 16 : 0) | (b.hidden ? 32 : 0));
  w.u8(b.target ? b.target.index : 255);
  w.u8(b.minions.length);
  for (const m of b.minions) {
    w.u16(m.id);
    w.i16(packPos(m.x));
    w.i16(packPos(m.y));
    w.i16(packPos(m.z));
    w.u16(packAngle(m.yaw));
    w.u8(m.wait ? 1 : 0);
  }
}

function readBoss(r) {
  if (!r.u8()) return null;
  const b = {
    id: r.u16(), type: BOSS_IDS[r.u8()], x: unpackPos(r.i16()), y: unpackPos(r.i16()), z: unpackPos(r.i16()), yaw: unpackAngle(r.u16()),
    act: BOSS_ACTS[r.u8()], acts: r.u8(), k: unpackShare(r.u8()), dur: r.u16() / 1000, hp: unpackShare(r.u8()),
  };
  const flags = r.u8();
  b.phase = flags & 15;
  b.weak = !!(flags & 16);
  b.hidden = !!(flags & 32);
  b.target = r.u8();
  b.minions = [];
  for (let n = r.u8(); n > 0; n--) {
    b.minions.push({ id: r.u16(), x: unpackPos(r.i16()), y: unpackPos(r.i16()), z: unpackPos(r.i16()), yaw: unpackAngle(r.u16()), wait: !!r.u8() });
  }
  return b;
}

// ---- loose things that are moving

function writeThings(w, sim, me) {
  const countAt = w.at;
  let n = 0;
  w.u8(0);
  for (const t of sim.moving) {
    if (n >= 255 || w.at + THING_BYTES > MAX_BYTES) break;
    const near = Math.abs(t.x - me.body.x) < NEAR && Math.abs(t.z - me.body.z) < NEAR;
    if (!near && (sim.tick + t.id) % FAR_EVERY >= SNAPSHOT_EVERY) continue;
    w.u16(t.id);
    w.i16(packPos(t.x));
    w.i16(packPos(t.y));
    w.i16(packPos(t.z));
    for (const k of ['x', 'y', 'z', 'w']) w.i8(packUnit(t.q[k]));
    n++;
  }
  w.patch(countAt, n);
}

function readThings(r) {
  const list = [];
  for (let n = r.u8(); n > 0; n--) {
    list.push({ id: r.u16(), x: unpackPos(r.i16()), y: unpackPos(r.i16()), z: unpackPos(r.i16()), q: readQuat(r) });
  }
  return list;
}

// ---- animals

function writeAnimals(w, sim, me, client) {
  const countAt = w.at;
  let n = 0;
  w.u8(0);
  const since = client.sentTick;
  client.sentTick = sim.tick;
  let i = 0;
  client.turn = (client.turn + 1) % REFRESH;
  for (const a of sim.animals.values()) {
    const near = Math.abs(a.x - me.body.x) < NEAR && Math.abs(a.z - me.body.z) < NEAR;
    const due = i++ % REFRESH === client.turn;
    if (!due && !(near && a.changed > since)) continue;
    if (n >= 255 || w.at + ANIMAL_BYTES > MAX_BYTES) break;
    w.u16(a.id);
    w.i16(packPos(a.x));
    w.i16(packPos(a.y));
    w.i16(packPos(a.z));
    w.u16(packAngle(a.yaw));
    w.u8(codeOf(ANIMAL_STATES, a.state) | (a.gone ? 128 : 0));
    w.u8(packShare(Math.max(0, a.speed) / 16));
    n++;
  }
  w.patch(countAt, n);
}

function readAnimals(r) {
  const list = [];
  for (let n = r.u8(); n > 0; n--) {
    const a = { id: r.u16(), x: unpackPos(r.i16()), y: unpackPos(r.i16()), z: unpackPos(r.i16()), yaw: unpackAngle(r.u16()) };
    const state = r.u8();
    a.state = ANIMAL_STATES[state & 127];
    a.gone = !!(state & 128);
    a.speed = unpackShare(r.u8()) * 16;
    list.push(a);
  }
  return list;
}
