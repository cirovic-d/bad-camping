import { ANIMALS } from '../../data/animals.js';
import { bump, clamp01, ease, follow, lerp, Spring, wave } from './ease.js';

// Turns what an animal does into turned bones. Every bone starts from its resting pose each
// frame. Positive x bends a head down and swings a foot back, for models that face +z.

const HOPPERS = new Set(['rabbit', 'frog']);
const BIRDS = new Set(['pheasant', 'owl', 'bat']);
const FLYING = new Set(['fly', 'hunt', 'circle', 'steal']);
const STRIKE = { boar: 0.24, wolf: 0.3, fox: 0.24, centaur: 0.4, cerberus: 0.42 };

export class AnimalPose {
  constructor(type, rig, seed) {
    this.type = type;
    this.def = ANIMALS[type];
    this.b = rig.bones;
    this.seed = seed;
    this.phase = seed % 1;
    this.t = seed * 7.3;
    this.pace = 0; // smoothed speed
    this.alert = 0;
    this.graze = 0;
    this.air = BIRDS.has(type) ? 0 : 1;
    this.crouch = 0;
    this.since = 0; // seconds in the present state
    this.state = '';
    this.wasYaw = 0;
    this.lean = 0;
    this.hopped = 0; // how far through the last hop
    this.all = Object.values(rig.bones);
    this.stride = STRIDES[type] ?? 1;
    this.give = new Spring(250, 12, 0); // squashed above zero, stretched below
    this.lids = Object.keys(rig.bones).filter((name) => name.startsWith('lid')).map((name) => rig.bones[name]);
    this.blinkAt = 0.8 + this.phase * 3;
  }

  update(dt, { state, speed, yaw, y = 0, ground = 0 }) {
    if (state !== this.state) {
      this.startled(state);
      this.state = state;
      this.since = 0;
    } else this.since += dt;
    this.t += dt;
    this.pace = follow(this.pace, speed, 9, dt);
    let turn = yaw - this.wasYaw;
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    this.wasYaw = yaw;
    this.lean = follow(this.lean, Math.max(-1, Math.min(1, dt > 0 ? turn / dt / 4 : 0)), 7, dt);
    this.alert = follow(this.alert, state === 'alert' || state === 'windup' ? 1 : 0, 10, dt);
    this.graze = follow(this.graze, state === 'eat' ? 1 : 0, 5, dt);
    this.crouch = follow(this.crouch, state === 'windup' ? 1 : 0, 9, dt);
    this.air = follow(this.air, FLYING.has(state) || y - ground > 0.6 && this.type !== 'owl' ? 1 : 0, 10, dt);
    for (const bone of this.all) {
      bone.position.copy(bone.userData.rest);
      bone.rotation.set(0, 0, 0);
      bone.scale.set(1, 1, 1);
    }
    if (HOPPERS.has(this.type)) this.hopper(dt);
    else if (BIRDS.has(this.type)) this.bird(dt);
    else this.runner(dt);
    this.breathe();
    this.squash(dt);
    this.blink(dt);
  }

  // Shoots up when it hears something, and lands on soft knees.
  startled(next) {
    if (next === 'alert') this.jolt(-3.4);
    else if (FLYING.has(this.state) && !FLYING.has(next)) this.jolt(3.2);
    else if (this.state === 'lunge' || this.state === 'thrust') this.jolt(2);
  }

  jolt(v) {
    this.give.kick(v);
  }

  // What a body loses in height it gains in width.
  squash(dt) {
    const s = Math.max(-0.24, Math.min(0.32, this.give.update(0, dt)));
    this.b.root.scale.set(1 + s * 0.6, 1 - s, 1 + s * 0.6);
  }

  // One lid is always a little late. Whoever has just been startled does not blink at all.
  blink(dt) {
    this.blinkAt -= dt;
    if (this.alert > 0.5) this.blinkAt = Math.max(this.blinkAt, 0.3);
    if (this.blinkAt < -0.24 - this.lids.length * 0.12) this.blinkAt = 1.3 + ((this.t * 7.7) % 1) * 3.4;
    this.lids.forEach((lid, i) => lid.scale.setScalar(Math.max(0.02, bump(-this.blinkAt - i * 0.05, 0.05, 0.11))));
  }

  breathe() {
    const s = 1 + Math.sin(this.t * (1.8 + this.pace * 0.5)) * 0.014;
    this.b.body.scale.set(s, s, 1);
  }

  // ---- rabbit and frog

  hopper(dt) {
    const { b } = this;
    const run = clamp01(this.pace / this.def.run);
    const rate = this.pace < 0.15 ? 0 : lerp(1.9, 3.4, run);
    this.phase += dt * rate;
    const k = this.phase % 1;
    const go = clamp01(this.pace * 1.5);
    // Down on all fours again.
    if (k >= 0.74 && this.hopped < 0.74) this.jolt(go * lerp(1.1, 2.9, run));
    this.hopped = k;
    const up = go * Math.sin(Math.min(1, k * 1.35) * Math.PI) * (k < 0.74 ? 1 : 0);
    const frog = this.type === 'frog';
    const reach = lerp(0.6, 1.25, run) * go;
    b.root.position.y += up * lerp(0.07, frog ? 0.3 : 0.2, run);
    this.give.at -= up * dt * lerp(0.4, 1.6, run);
    b.body.rotation.x = -Math.cos(k * Math.PI * 1.35) * 0.34 * reach * (k < 0.74 ? 1 : 0.4);
    b.chest.rotation.x = Math.sin(k * Math.PI * 2) * 0.24 * reach;
    const push = Math.max(0, Math.sin(k * Math.PI * 1.9 + 0.5)) * reach;
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const late = s > 0 ? 0 : 0.12;
      b[`legB${side}`].rotation.x = (push * 1.25 - (k > 0.55 ? reach * 0.9 : 0)) * (1 - late);
      b[`legB${side}2`].rotation.x = frog ? push * 1.6 : push * 0.9;
      if (frog) b[`legB${side}`].rotation.y = -s * push * 0.7;
      b[`legF${side}`].rotation.x = -Math.sin(k * Math.PI * 2 + 0.4 + late) * 0.9 * reach;
    }
    b.head.rotation.x = -this.alert * 0.35 + this.graze * (0.5 + 0.12 * wave(this.t * 3)) - b.body.rotation.x * 0.6;
    b.head.rotation.y = (1 - go) * this.glance() * 0.5;
    if (frog) this.frogOnly(go);
    else this.rabbitOnly(go);
  }

  rabbitOnly(go) {
    const { b } = this;
    const flat = go * clamp01(this.pace / 5);
    b.earL.rotation.x = -flat * 1.1;
    b.earR.rotation.x = -flat * 1.25 + this.alert * 0.2;
    // Sits up to look around, and sinks to the ground when it hopes nobody has seen it.
    const sit = this.alert * (1 - go);
    b.body.rotation.x -= sit * 0.55;
    b.legFL.rotation.x += sit * 0.9;
    b.legFR.rotation.x += sit * 0.7;
    b.head.rotation.x += sit * 0.45;
    if (this.state === 'under') b.root.position.y -= 0.4;
    if (this.state === 'burrow') b.root.position.y -= ease(0, 0.4, this.since) * 0.35;
  }

  frogOnly(go) {
    const { b } = this;
    // The throat goes like a pump.
    const throat = 1 + Math.max(0, wave(this.t * 1.3)) * 0.22 * (1 - go);
    b.jaw.scale.set(throat, 1, throat);
    b.jaw.rotation.x = 0.04 + Math.max(0, wave(this.t * 0.31 + 0.2) - 0.96) * 4;
  }

  // Looks to one side, holds, then to the other.
  glance() {
    const t = this.t * 0.23 + this.seed;
    return Math.tanh(4 * wave(t)) * (0.6 + 0.4 * wave(t * 0.37));
  }

  // ---- everything on four legs

  runner(dt) {
    const { b, def } = this;
    const run = clamp01((this.pace - def.walk) / (def.run - def.walk));
    const long = lerp(0.62, 1.7, run) * this.stride;
    this.phase += (dt * this.pace) / (long * 2.1);
    const go = clamp01(this.pace * 1.6);
    const swing = go * lerp(0.42, 0.92, run);
    const beat = this.phase * Math.PI * 2;
    // From a four-beat walk to a gallop in which front and hind legs work in pairs.
    const at = { BL: 0, FL: lerp(0.25, 0.55, run), BR: lerp(0.5, 0.1, run), FR: lerp(0.75, 0.66, run) };
    for (const leg in at) this.leg(leg, beat + at[leg] * Math.PI * 2, swing, run, go);
    const bound = run * go;
    b.root.position.y += Math.abs(Math.sin(beat + 0.6)) * lerp(0.012, 0.09, bound) * this.stride * go - this.crouch * 0.09 * this.stride;
    b.body.rotation.x = Math.sin(beat + 0.4) * 0.12 * bound;
    b.chest.rotation.x = -Math.sin(beat + 1.0) * 0.17 * bound + this.crouch * 0.12;
    b.body.rotation.z = -this.lean * 0.16 * run + Math.sin(beat) * 0.035 * go * (1 - run);
    this.headOf(beat, go, bound);
    b.tail.rotation.y = Math.sin(this.t * (3 + this.alert * 5)) * 0.18;
    b.tail.rotation.x = -bound * 0.55 - this.alert * 0.5;
    if (this.state === 'lunge' || this.state === 'thrust') this.strike();
    if (b.armL) this.arms(beat, go);
    if (b.neckL) this.threeHeads();
  }

  leg(name, beat, swing, run, go) {
    const { b } = this;
    const up = b[`leg${name}`];
    const low = b[`leg${name}2`];
    const lift = Math.max(0, Math.cos(beat)) * go;
    up.rotation.x = -Math.sin(beat) * swing - this.crouch * (name[0] === 'F' ? 0.35 : -0.2);
    const bend = lift * lerp(0.7, 1.35, run) + this.crouch * 0.5;
    low.rotation.x = name[0] === 'F' ? bend : -bend * 0.75;
  }

  headOf(beat, go, bound) {
    const { b, type } = this;
    const nod = Math.sin(beat * 2 + 0.5) * 0.05 * go * (1 - bound) + Math.sin(beat + 2.4) * 0.12 * bound;
    const low = type === 'fox' ? 0.18 * go : 0;
    b.neck.rotation.x = nod + low - this.alert * 0.22 + bound * 0.24;
    b.head.rotation.x = -nod * 0.7 - low - this.alert * 0.05 - bound * 0.15;
    b.neck.rotation.y = (1 - bound) * this.glance() * 0.32 * (1 - this.graze) + this.lean * 0.3;
    b.head.rotation.y = (1 - bound) * this.glance() * 0.3;
    if (type === 'boar') {
      b.head.rotation.x += this.crouch * 0.42 + bound * 0.25 + this.graze * 0.34;
      b.jaw.rotation.x = this.graze * (0.12 + 0.12 * wave(this.t * 4));
      return;
    }
    if (this.graze > 0.01) this.grazeOf();
    const pant = type === 'wolf' ? 0.18 + 0.05 * wave(this.t * 3) : 0;
    if (b.jaw) b.jaw.rotation.x = pant * (1 - this.alert) + this.crouch * 0.4;
  }

  grazeOf() {
    const { b } = this;
    const g = this.graze;
    const chew = wave(this.t * 1.9) * 0.05;
    if (b.neck2) {
      b.neck.rotation.x += g * 1.35;
      b.neck2.rotation.x = g * 0.75;
      b.head.rotation.x += g * (-0.55 + chew);
    } else {
      b.neck.rotation.x += g * 0.95;
      b.head.rotation.x += g * (0.25 + chew);
    }
    if (b.jaw) b.jaw.rotation.x = g * Math.max(0, wave(this.t * 1.9)) * 0.2;
    b.legFL.rotation.x -= g * 0.18;
    b.legFR.rotation.x += g * 0.16;
  }

  strike() {
    const { b, type } = this;
    const k = bump(this.since, 0.09, STRIKE[type] ?? 0.3);
    if (type === 'boar') {
      b.head.rotation.x -= k * 0.9;
      b.chest.rotation.x -= k * 0.25;
      return;
    }
    b.neck.rotation.x += k * 0.3;
    b.head.rotation.x -= k * 0.35;
    if (b.jaw) b.jaw.rotation.x = k * 0.75;
    b.root.position.z += k * 0.22 * this.stride;
    b.body.rotation.x -= k * 0.16;
  }

  // The centaur's own arms, and the spear in one of them.
  arms(beat, go) {
    const { b } = this;
    const sway = Math.sin(beat) * 0.2 * go;
    b.armL.rotation.x = sway - 0.2 - this.crouch * 0.4;
    b.armL2.rotation.x = -0.5;
    b.armR.rotation.x = -sway - 0.45 + this.crouch * 1.15;
    b.armR2.rotation.x = -0.75 - this.crouch * 0.4;
    if (this.state !== 'thrust' && this.state !== 'lunge') return;
    const k = bump(this.since, 0.1, 0.45);
    b.armR.rotation.x -= k * 1.35;
    b.armR2.rotation.x += k * 0.7;
    b.neck.rotation.y = -k * 0.4;
  }

  // One sleeps, one is angry, one is just happy to be here.
  threeHeads() {
    const { b } = this;
    const bite = this.state === 'lunge' ? bump(this.since, 0.1, 0.35) : 0;
    const late = this.state === 'lunge' ? bump(this.since - 0.16, 0.1, 0.35) : 0;
    b.headL.rotation.x = 0.1 * wave(this.t * 0.4) - bite * 0.5;
    b.headR.rotation.x = 0.35 + 0.08 * wave(this.t * 0.25) - late * 0.8;
    b.headL.rotation.y = this.glance() * 0.5;
    if (b.jawL) b.jawL.rotation.x = 0.15 + 0.1 * wave(this.t * 2) + bite * 0.6;
    if (b.jawR) b.jawR.rotation.x = Math.max(0, wave(this.t * 0.25)) * 0.12 + late * 0.7;
  }

  // ---- birds and the bat

  bird(dt) {
    const { b, type } = this;
    const beat = FLAPS[type];
    this.phase += dt * beat.rate * (this.state === 'fly' && this.since < 0.8 ? 1.25 : 1);
    const glide = beat.glide * ease(0.2, 0.7, Math.sin(this.t * 1.1 + this.seed * 9));
    const amp = this.air * beat.amp * (1 - glide);
    const t = this.phase * Math.PI * 2;
    const flap = Math.sin(t) * amp + this.air * beat.up;
    const tip = Math.sin(t - 0.95) * amp * 0.8;
    const fold = 1 - this.air;
    this.wing('L', 1, flap, tip, fold);
    this.wing('R', -1, flap, tip, fold);
    b.root.position.y += -Math.sin(t) * amp * 0.05 * this.air;
    const legs = this.air;
    b.legL.rotation.x = legs * 1.1;
    b.legR.rotation.x = legs * 1.2;
    if (type === 'bat') return this.batOnly();
    if (type === 'owl') return this.owlOnly();
    this.walkOnTwo();
    return undefined;
  }

  wing(side, s, flap, tip, fold) {
    const up = this.b[`wing${side}`];
    const out = this.b[`wing${side}2`];
    if (this.type === 'pheasant') {
      up.rotation.set(-1.15 * fold, s * 1.38 * fold, s * flap);
      out.rotation.set(0, s * 0.12 * fold, s * tip);
      up.scale.x = lerp(1, 0.62, fold);
    } else {
      up.rotation.set(0, 0, s * (flap - 1.42 * fold));
      out.rotation.set(0, 0, s * (tip + 0.14 * fold));
      up.scale.x = lerp(1, 0.46, fold);
    }
  }

  batOnly() {
    const { b } = this;
    b.body.rotation.x = -0.35;
    b.head.rotation.x = 0.25;
    b.body.rotation.z = this.lean * 0.5;
  }

  owlOnly() {
    const { b } = this;
    // Upright on a branch, flat in the air. The head turns almost all the way round.
    b.body.rotation.x = this.air * 1.2;
    b.neck.rotation.x = -this.air * 0.9;
    b.head.rotation.y = this.glance() * 2.4 * (1 - this.air);
    b.head.rotation.z = (1 - this.air) * wave(this.t * 0.11 + 0.3) * 0.28;
    b.body.rotation.z = this.lean * 0.5 * this.air;
  }

  walkOnTwo() {
    const { b } = this;
    const go = clamp01(this.pace * 1.4) * (1 - this.air);
    const step = this.t * 9;
    b.legL.rotation.x += Math.sin(step) * 0.6 * go;
    b.legR.rotation.x -= Math.sin(step) * 0.6 * go;
    // The head stays where it is for a moment, then catches up, like a hen's.
    const peck = ((step / Math.PI) % 1) - 0.5;
    b.neck.rotation.x = peck * 0.5 * go + this.graze * (1.1 + 0.4 * wave(this.t * 2.6)) - this.alert * 0.15 + this.air * 0.9;
    b.head.rotation.x = -peck * 0.5 * go - this.graze * 0.2 - this.air * 0.7;
    b.head.rotation.y = this.glance() * 0.8 * (1 - go);
    b.tail.rotation.x = -0.15 * this.alert + this.air * 0.1;
    b.body.rotation.x = -this.air * 0.25 - this.alert * 0.12;
  }
}

const STRIDES = { fox: 0.62, wolf: 0.95, boar: 0.72, deer: 1.35, unicorn: 1.45, centaur: 1.5, cerberus: 1.5 };
const FLAPS = {
  pheasant: { rate: 8.5, amp: 0.95, up: 0.12, glide: 0.25 },
  owl: { rate: 2.6, amp: 0.85, up: 0.1, glide: 0.8 },
  bat: { rate: 8, amp: 0.95, up: 0.1, glide: 0.15 },
};
