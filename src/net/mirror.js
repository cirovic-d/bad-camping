import { Track } from './track.js';

// A client's copy of everything it was told: things, animals, players, the creature and the
// shared state. Views read from here and never from the simulation.

const flat = (yaw, x, y, z) => [yaw, x, y, z];

export class Mirror {
  constructor() {
    this.things = new Map();
    this.animals = new Map();
    this.players = [];
    this.boss = null;
    this.bossTrack = new Track(4, 1);
    this.minions = new Map();
    this.state = {};
    this.pockets = { slots: new Array(6).fill(null), ammo: {}, sharp: 0, sel: 6, selN: 0, soloRevives: 0 };
    this.minutes = 0;
    this.minutesTick = 0;
  }

  addThing(d) {
    const [x, y, z] = d.p;
    const t = { id: d.id, kind: d.s ? 'item' : 'carcass', stack: d.s ?? null, animal: d.an, size: d.sz, look: d.lk, torn: d.torn, holder: d.h ?? 0, moving: !!d.mv, track: new Track(7), x, y, z, q: d.q };
    t.track.reset(0, [x, y, z, ...d.q]);
    this.things.set(d.id, t);
    return t;
  }

  changeThing(d, tick) {
    const t = this.things.get(d.id);
    if (!t) return this.addThing(d);
    t.stack = d.s ?? null;
    t.holder = d.h ?? 0;
    t.moving = !!d.mv;
    t.torn = d.torn;
    this.moveThing(t, tick, d.p[0], d.p[1], d.p[2], d.q);
    return t;
  }

  moveThing(t, tick, x, y, z, q) {
    const { track } = t;
    const last = (track.count - 1) * 7;
    const v = track.values;
    // Both signs mean the same turn. Take the one nearer to the last.
    const same = v[last + 3] * q[0] + v[last + 4] * q[1] + v[last + 5] * q[2] + v[last + 6] * q[3] >= 0 ? 1 : -1;
    track.push(tick, [x, y, z, q[0] * same, q[1] * same, q[2] * same, q[3] * same]);
  }

  addAnimal(d) {
    const [x, y, z] = d.p;
    const a = { id: d.id, type: d.ty, size: d.sz, look: d.lk, state: d.st, gone: d.gone, speed: 0, track: new Track(4, 1), marks: [] };
    a.track.reset(0, flat(d.yaw, x, y, z));
    this.animals.set(d.id, a);
    return a;
  }

  applySnapshot(s) {
    this.minutes = s.minutes;
    this.minutesTick = s.tick;
    for (const d of s.things) {
      const t = this.things.get(d.id);
      if (t && !t.holder) this.moveThing(t, s.tick, d.x, d.y, d.z, [d.q.x, d.q.y, d.q.z, d.q.w]);
    }
    for (const d of s.animals) {
      const a = this.animals.get(d.id);
      if (!a || s.tick <= a.track.newest) continue;
      if (a.gone && !d.gone) a.track.reset(s.tick, flat(d.yaw, d.x, d.y, d.z));
      else a.track.push(s.tick, flat(d.yaw, d.x, d.y, d.z));
      a.state = d.state;
      a.gone = d.gone;
      a.speed = d.speed;
    }
    s.players.forEach((d, i) => this.applyPlayer(d, i, s.tick));
    this.applyBoss(s.boss, s.tick);
  }

  applyPlayer(d, i, tick) {
    const p = (this.players[i] ??= { index: i, track: new Track(8, 2), last: null });
    const q = d.q ?? { x: 0, y: 0, z: 0, w: 1 };
    const values = [d.yaw, 0, d.x, d.y, d.z, d.pitch, 0, 0];
    const far = p.last && Math.hypot(d.x - p.last.x, d.z - p.last.z) > 6;
    if (!p.last || far) p.track.reset(tick, values);
    else p.track.push(tick, values);
    p.last = d;
    p.q = q;
  }

  applyBoss(b, tick) {
    if (!b) {
      this.boss = null;
      this.minions.clear();
      return;
    }
    const values = flat(b.yaw, b.x, b.y, b.z);
    if (!this.boss || this.boss.id !== b.id) this.bossTrack.reset(tick, values);
    else this.bossTrack.push(tick, values);
    this.boss = b;
    b.tick = tick;
    for (const m of b.minions) {
      let known = this.minions.get(m.id);
      if (!known) {
        known = { id: m.id, track: new Track(4, 1) };
        known.track.reset(tick, flat(m.yaw, m.x, m.y, m.z));
        this.minions.set(m.id, known);
      } else known.track.push(tick, flat(m.yaw, m.x, m.y, m.z));
      known.wait = m.wait;
      known.seen = tick;
    }
    for (const [id, m] of this.minions) if (m.seen !== tick) this.minions.delete(id);
  }

  // Sets x, y, z and yaw of everything to a moment in the near past.
  sampleAt(tick) {
    for (const t of this.things.values()) {
      if (t.holder) continue;
      const v = t.track.sample(tick);
      t.x = v[0];
      t.y = v[1];
      t.z = v[2];
      const len = Math.hypot(v[3], v[4], v[5], v[6]) || 1;
      t.q[0] = v[3] / len;
      t.q[1] = v[4] / len;
      t.q[2] = v[5] / len;
      t.q[3] = v[6] / len;
    }
    for (const a of this.animals.values()) place(a, a.track.sample(tick));
    for (const p of this.players) {
      const v = p.track.sample(tick);
      p.yaw = v[0];
      p.x = v[2];
      p.y = v[3];
      p.z = v[4];
      p.pitch = v[5];
    }
    if (this.boss) {
      place(this.boss, this.bossTrack.sample(tick));
      for (const m of this.minions.values()) place(m, m.track.sample(tick));
    }
  }
}

function place(o, v) {
  o.yaw = v[0];
  o.x = v[1];
  o.y = v[2];
  o.z = v[3];
}
