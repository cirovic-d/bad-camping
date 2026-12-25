import { stateKeys, readState, readPockets } from './state.js';

// Watches the simulation and turns every change into messages that must arrive: new and
// vanished things, shared state and events. Positions travel separately, in snapshot.js.

const round = (v) => Math.round(v * 1000) / 1000;

export class Replicator {
  constructor(sim) {
    this.sim = sim;
    this.things = new Map();
    this.animals = new Set();
  }

  // Everything a newcomer needs.
  full(p) {
    const { sim } = this;
    const s = {};
    for (const key of stateKeys()) s[key] = readState(sim, key);
    for (const name in sim.containers) s[`box:${name}`] = readState(sim, `box:${name}`);
    s.me = readPockets(p);
    return { k: 'full', t: sim.tick, index: p.index, s, a: [...sim.things.values()].map(describeThing), n: [...sim.animals.values()].map(describeAnimal) };
  }

  // Changes since the last call, or null. `me` parts are kept apart, for their owner only.
  collect() {
    const { sim } = this;
    const out = { k: 'u', t: sim.tick, s: {}, a: [], c: [], r: [], n: [], g: [], e: [], me: null };
    this.collectThings(out);
    this.collectAnimals(out);
    for (const key of sim.dirty) this.collectKey(out, key);
    sim.dirty.clear();
    out.e = sim.drainEvents();
    const quiet = !out.me && !out.e.length && !out.a.length && !out.c.length && !out.r.length && !out.n.length && !out.g.length;
    return quiet && !Object.keys(out.s).length ? null : out;
  }

  collectKey(out, key) {
    if (!key.startsWith('inv:')) {
      out.s[key] = readState(this.sim, key);
      return;
    }
    const p = this.sim.playerList[+key.slice(4)];
    out.me ??= {};
    out.me[p.index] = readPockets(p);
  }

  collectThings(out) {
    const { things } = this.sim;
    for (const id of this.things.keys()) {
      if (things.has(id)) continue;
      this.things.delete(id);
      out.r.push(id);
    }
    for (const t of things.values()) {
      const known = this.things.get(t.id);
      if (!known) {
        this.things.set(t.id, remember(t, {}));
        out.a.push(describeThing(t));
      } else if (differs(t, known)) {
        remember(t, known);
        out.c.push(describeThing(t));
      }
    }
  }

  collectAnimals(out) {
    const { animals } = this.sim;
    for (const id of this.animals) {
      if (animals.has(id)) continue;
      this.animals.delete(id);
      out.g.push(id);
    }
    for (const a of animals.values()) {
      if (this.animals.has(a.id)) continue;
      this.animals.add(a.id);
      out.n.push(describeAnimal(a));
    }
  }
}

// The message one player gets: without what was meant for somebody else.
export function forPlayer(update, index) {
  const { me, e, ...rest } = update;
  const events = [];
  for (const ev of e) if (ev.to < 0 || ev.to === index) events.push([ev.type, ev.data]);
  const mine = me?.[index];
  return JSON.stringify({ ...rest, e: events, ...(mine ? { me: mine } : null) });
}

function remember(t, known) {
  known.n = t.stack?.n;
  known.st = t.stack?.st;
  known.up = t.stack?.up;
  known.holder = t.holder;
  known.moving = !!t.body;
  return known;
}

// The end of a movement counts as a change too, so the last position always arrives.
function differs(t, known) {
  return known.holder !== t.holder || known.moving !== !!t.body || known.n !== t.stack?.n || known.st !== t.stack?.st || known.up !== t.stack?.up;
}

function describeThing(t) {
  const d = { id: t.id, p: [round(t.x), round(t.y), round(t.z)], q: [round(t.q.x), round(t.q.y), round(t.q.z), round(t.q.w)] };
  if (t.body) d.mv = 1;
  if (t.holder) d.h = t.holder.index + 1;
  if (t.kind === 'item') return { ...d, s: t.stack };
  return { ...d, an: t.animal, sz: round(t.size), lk: t.look, torn: t.torn };
}

function describeAnimal(a) {
  return { id: a.id, ty: a.type, sz: round(a.size), lk: a.look, p: [round(a.x), round(a.y), round(a.z)], yaw: round(a.yaw), st: a.state, gone: a.gone };
}
