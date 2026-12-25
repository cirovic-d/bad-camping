import { BTN } from '../../src/sim/movement.js';
import { KNIFE, SLOTS } from '../../src/sim/inventory.js';
import { ITEMS } from '../../src/data/items.js';
import { WEAPONS } from '../../src/data/weapons.js';
import { angleDelta, clamp, dirX, dirZ, yawTo } from '../../src/sim/math.js';
import { eyeHeight } from '../../src/sim/players.js';
import { Rng } from '../../src/sim/rng.js';
import { Nav } from '../lib/nav.mjs';

const TURN = 8; // radians per second, a quick flick of the mouse

// The hands and feet of a test camper. It plays through the same inputs and commands as a
// person: keys, a view direction and requests that the host may refuse.
export class Body {
  constructor(sim, p, seed = 1) {
    this.sim = sim;
    this.p = p;
    this.nav = Nav.of(sim.world);
    this.rng = new Rng(seed * 7919 + p.index * 104729 + 13);
    this.seq = 0;
    this.selN = 0;
    this.sel = p.sel;
    this.yaw = p.yaw;
    this.pitch = 0;
    this.keys = 0;
    this.go = null; // direction in the world, or null
    this.look = null; // point to look at
    this.flick = null; // a sudden slip of the aim, for one shot
    this.human = false; // takes its time, as people do
  }

  // Seconds for something small: the least it takes, and how long a person usually needs.
  took(quick, slow) {
    return this.human ? this.rng.range(0.6, 1.5) * slow : quick;
  }

  get x() {
    return this.p.body.x;
  }

  get z() {
    return this.p.body.z;
  }

  dist(o) {
    return Math.hypot(o.x - this.p.body.x, o.z - this.p.body.z);
  }

  // Sends what was decided this tick and forgets it.
  send() {
    const { p } = this;
    this.turn();
    let mx = 0;
    let mz = 0;
    if (this.go) {
      const { x, z } = this.go;
      mz = x * dirX(this.yaw) + z * dirZ(this.yaw);
      mx = -x * dirZ(this.yaw) + z * dirX(this.yaw);
    }
    const yaw = this.yaw + (this.flick?.yaw ?? 0);
    const pitch = clamp(this.pitch + (this.flick?.pitch ?? 0), -1.5, 1.5);
    this.sim.input(p, { seq: ++this.seq, mx, mz, yaw, pitch, b: this.keys, view: this.sim.tick, sel: this.sel, selN: this.selN });
    this.keys = 0;
    this.go = null;
    this.look = null;
    this.flick = null;
  }

  turn() {
    let yaw = this.yaw;
    let pitch = 0;
    if (this.look) {
      const eye = this.p.body.y + eyeHeight(this.p);
      const d = Math.hypot(this.look.x - this.x, this.look.z - this.z);
      if (d > 0.05) yaw = yawTo(this.x, this.z, this.look.x, this.look.z);
      pitch = Math.atan2(this.look.y - eye, Math.max(0.05, d));
    } else if (this.go) yaw = yawTo(0, 0, this.go.x, this.go.z);
    const step = TURN / 30;
    this.yaw += clamp(angleDelta(this.yaw, yaw), -step, step);
    this.pitch += clamp(pitch - this.pitch, -step, step);
  }

  press(...names) {
    for (const n of names) this.keys |= BTN[n];
  }

  // Moves toward a point this tick, whatever stands in between.
  head(x, z, how = 'walk') {
    const d = Math.hypot(x - this.x, z - this.z);
    if (d < 0.05) return;
    this.go = { x: (x - this.x) / d, z: (z - this.z) / d };
    if (how === 'sprint') this.press('SPRINT');
    if (how === 'crouch') this.press('CROUCH');
  }

  lookAt(x, y, z) {
    this.look = { x, y, z };
  }

  // How far off the crosshair is from a point, in radians.
  aimError(at) {
    const eye = this.p.body.y + eyeHeight(this.p);
    const d = Math.hypot(at.x - this.x, at.z - this.z);
    const dy = Math.abs(Math.atan2(at.y - eye, Math.max(0.05, d)) - this.pitch);
    return Math.hypot(angleDelta(this.yaw, yawTo(this.x, this.z, at.x, at.z)) * Math.cos(this.pitch), dy);
  }

  hand(slot) {
    if (this.p.sel === slot && this.sel === slot) return true;
    if (this.sel !== slot || this.p.sel !== slot) {
      this.sel = slot;
      if (this.p.selN === this.selN) this.selN++;
    }
    return false;
  }

  knife() {
    return this.hand(KNIFE);
  }

  slotOf(test) {
    return this.p.slots.findIndex((s) => s && test(s));
  }

  count(test) {
    return this.p.slots.reduce((n, s) => n + (s && test(s) ? s.n : 0), 0);
  }

  get free() {
    return this.p.slots.filter((s) => !s).length;
  }

  guns() {
    return this.p.slots.map((s, i) => ({ s, i })).filter(({ s }) => s && WEAPONS[s.type]);
  }

  ammoFor(stack) {
    return stack.mag + this.p.ammo[WEAPONS[stack.type].ammo];
  }

  say(command) {
    return this.sim.command(this.p, command);
  }

  // ---- small routines. Each yield is one tick.

  *wait(seconds) {
    for (let t = Math.round(seconds * 30); t > 0; t--) yield;
  }

  // Walks a path to within `near` metres. Says whether it got there.
  *walk(x, z, { near = 1.2, how = 'sprint', until = null, patience = 90 } = {}) {
    let path = null;
    let step = 0;
    let stuck = 0;
    let lastX = this.x;
    let lastZ = this.z;
    const limit = this.sim.tick + patience * 30;
    while (this.sim.tick < limit) {
      if (until?.()) return true;
      if (Math.hypot(x - this.x, z - this.z) < near) return true;
      if (!path) {
        path = this.nav.path(this.x, this.z, x, z);
        step = 0;
        if (!path) return false;
      }
      const at = path[step];
      if (Math.hypot(at[0] - this.x, at[1] - this.z) < 0.6) {
        if (++step >= path.length) {
          if (Math.hypot(x - this.x, z - this.z) < near + 0.6) return true;
          return false;
        }
        continue;
      }
      this.head(at[0], at[1], this.pace(how));
      yield;
      if (this.sim.tick % 15) continue;
      const moved = Math.hypot(this.x - lastX, this.z - lastZ);
      lastX = this.x;
      lastZ = this.z;
      stuck = moved < 0.35 ? stuck + 1 : 0;
      if (stuck >= 2) {
        yield* this.shakeFree();
        path = null;
        stuck = 0;
      }
    }
    return false;
  }

  // Nobody sprints until they fall over: catch some breath in between.
  pace(how) {
    if (how !== 'sprint') return how;
    if (this.p.body.stamina < 0.12) this.puffed = true;
    if (this.p.body.stamina > 0.75) this.puffed = false;
    return this.puffed ? 'walk' : 'sprint';
  }

  // A few steps in a straight line, for places the path finder does not know.
  *straight(x, z, near = 0.4, seconds = 8) {
    for (let i = 0; i < seconds * 30; i++) {
      if (Math.hypot(x - this.x, z - this.z) < near) return true;
      this.head(x, z);
      yield;
    }
    return false;
  }

  *shakeFree() {
    const a = this.rng.next() * 6.28;
    for (let i = 0; i < 16; i++) {
      this.head(this.x + Math.cos(a) * 3, this.z + Math.sin(a) * 3);
      if (i < 3) this.press('JUMP');
      yield;
    }
  }

  *turnTo(x, y, z, slack = 0.05, limit = 45) {
    for (let i = 0; i < limit; i++) {
      this.lookAt(x, y, z);
      yield;
      if (this.aimError({ x, y, z }) < slack) return true;
    }
    return false;
  }

  *take(slot) {
    for (let i = 0; i < 12 && !this.hand(slot); i++) yield;
    return this.p.sel === slot;
  }

  // Holds E on something until it is done.
  *hold(kind, id, seconds, still = null) {
    if (!this.say({ c: 'hold', kind, id })) return false;
    for (let i = 0; i < seconds * 30 + 12; i++) {
      if (still && !still()) break;
      this.press('INTERACT');
      yield;
      if (!this.p.hold) return true;
    }
    this.say({ c: 'unhold' });
    return false;
  }

  // Eats what is in a slot.
  *eat(slot) {
    if (!(yield* this.take(slot))) return;
    const before = this.p.slots[slot]?.n ?? 0;
    for (let i = 0; i < 40; i++) {
      if ((this.p.slots[slot]?.n ?? 0) < before) return;
      this.press('FIRE');
      yield;
    }
  }
}

export const isMeat = (s) => ITEMS[s.type].kind === 'meat';
export const isFood = (s) => isMeat(s) && s.st === 'cooked';
export const inPocket = (i) => i < SLOTS;
