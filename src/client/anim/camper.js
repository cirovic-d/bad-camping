import { Group, Vector3 } from 'three';
import { ITEMS } from '../../data/items.js';
import { WEAPONS, kin } from '../../data/weapons.js';
import { Arm } from './arms.js';
import { bump, clamp01, follow, lerp, Spring, wave } from './ease.js';

// Poses a camper from what the host says about a player. Models face +z.

const target = new Vector3();
const elbowL = new Vector3(0.5, -1, -0.35);
const elbowR = new Vector3(-0.5, -1, -0.35);
const SHOULDERS = 1.24;

// How things are held: where the thing sits, how it is turned, and where the hands are, all
// from the middle of the shoulders, looking along +z.
const HOLD = {
  knife: { at: [-0.2, -0.24, 0.36], turn: [-0.5, Math.PI, 0.1], right: [-0.2, -0.24, 0.36] },
  pistol: { at: [-0.05, 0.05, 0.44], turn: [0, Math.PI, 0], right: [-0.07, 0.0, 0.4], left: [0.01, -0.02, 0.41] },
  long: { at: [-0.12, 0.03, 0.3], turn: [0, Math.PI - 0.12, 0], right: [-0.13, -0.02, 0.24], left: [-0.04, 0.0, 0.5] },
  small: { at: [-0.2, -0.17, 0.42], turn: [0, 0.4, 0], right: [-0.2, -0.24, 0.38] },
  medium: { at: [-0.19, -0.16, 0.45], turn: [0, 0.25, 0], right: [-0.21, -0.27, 0.4] },
};

export const holdKind = (type) => {
  if (type === 'bayonet') return 'knife';
  if (kin(type) === 'pistol' || kin(type) === 'uzi') return 'pistol';
  if (WEAPONS[type]) return 'long';
  return ITEMS[type]?.size === 'small' ? 'small' : 'medium';
};

export class CamperPose {
  constructor(rig, seed = 0) {
    this.b = rig.bones;
    this.all = Object.values(rig.bones);
    const wrist = (s) => this.b[`hand${s}`].userData.rest;
    this.armL = new Arm(this.b.armL, this.b.armL2, wrist('L'));
    this.armR = new Arm(this.b.armR, this.b.armR2, wrist('R'));
    this.hold = new Group(); // held things hang here
    this.hold.rotation.order = 'YXZ';
    this.b.chest.add(this.hold);
    this.phase = seed;
    this.t = seed * 9.7;
    this.seed = seed;
    this.pace = 0;
    this.crouch = 0;
    this.sit = 0;
    this.lie = 0;
    this.air = 0;
    this.raise = 0;
    this.kneel = 0;
    this.bite = 0;
    this.throwT = 9;
    this.stabT = 9;
    this.wide = 0;
    this.mouth = 0;
    this.blinkAt = 1 + seed;
    this.gaze = { x: 0, y: 0, at: 0 };
    this.squash = new Spring(260, 16, 0);
    this.recoil = new Spring(300, 20, 0);
    this.leanX = new Spring(58, 6.5);
    this.leanZ = new Spring(58, 6.5);
  }

  // s: state, speed, forward (-1 to 1, walking backward or forward), pitch, crouch, ground,
  // swim, aim, held, carry, progress, scared (0 to 1), loud (0 to 1), sitting
  update(dt, s) {
    this.t += dt;
    this.throwT += dt;
    this.stabT += dt;
    this.reset();
    this.pace = follow(this.pace, s.speed, 10, dt);
    this.crouch = follow(this.crouch, s.crouch ? 1 : 0, 12, dt);
    this.sit = follow(this.sit, s.sitting ? 1 : 0, 9, dt);
    this.lie = follow(this.lie, s.state === 'down' ? 1 : 0, 7, dt);
    this.air = follow(this.air, s.ground || s.swim ? 0 : 1, 12, dt);
    this.kneel = follow(this.kneel, s.progress > 0 && !s.eating ? 1 : 0, 8, dt);
    this.bite = follow(this.bite, s.eating ? 1 : 0, 9, dt);
    this.raise = follow(this.raise, s.aim ? 1 : 0, 11, dt);
    this.legs(dt, s);
    this.body(s);
    this.arms(s);
    this.balance(dt, s);
    if (this.lie > 0.01) this.crawl();
    this.face(dt, s);
  }

  reset() {
    for (const bone of this.all) {
      bone.position.copy(bone.userData.rest);
      bone.rotation.set(0, 0, 0);
      bone.scale.set(1, 1, 1);
    }
  }

  legs(dt, s) {
    const { b } = this;
    const run = clamp01((this.pace - 3.6) / 2);
    this.phase += dt * this.pace * lerp(0.36, 0.3, run) * (s.forward < -0.3 ? -1 : 1) * (1 + this.crouch * 0.35);
    const go = clamp01(this.pace / 1.6) * (1 - this.sit);
    const beat = this.phase * Math.PI * 2;
    const swing = go * lerp(0.52, 0.86, run) * (1 - this.crouch * 0.3);
    const low = Math.max(this.crouch * 0.62, this.kneel * 0.75);
    // As far as bent knees bring the hips down with the feet still on the ground.
    this.drop = 0.36 * (1 - Math.cos(low * 1.25)) + 0.36 * (1 - Math.cos(low * 0.95)) + this.sit * 0.44;
    b.hips.position.y -= this.drop + swing * swing * 0.1 - Math.abs(Math.cos(beat)) * 0.045 * go;
    for (const [side, k] of [['L', 0], ['R', Math.PI]]) {
      const a = Math.sin(beat + k);
      const lift = Math.max(0, Math.cos(beat + k)) * go;
      const up = b[`leg${side}`];
      const down = b[`leg${side}2`];
      up.rotation.x = -a * swing - low * 1.25 - this.sit * 1.5 - this.air * (k ? 0.75 : 0.2);
      down.rotation.x = lift * lerp(0.85, 1.55, run) + low * 2.2 + this.sit * 1.35 + this.air * (k ? 1.2 : 0.6);
      up.rotation.z = (k ? -1 : 1) * (0.03 + this.sit * 0.16 + low * 0.16);
      // Soles stay level on the ground and hang while the foot swings through.
      b[`foot${side}`].rotation.x = -(up.rotation.x + down.rotation.x) * (1 - lift * 0.55) * (1 - this.air * 0.6) + Math.max(0, a) * 0.35 * go;
    }
    this.beat = beat;
    this.go = go;
    this.run = run;
  }

  body(s) {
    const { b, beat, go, run } = this;
    b.hips.rotation.x = run * go * 0.12 * Math.sign(s.forward || 1) + this.crouch * 0.22 + this.kneel * 0.3 + (s.swim ? 0.75 : 0) - this.sit * 0.08;
    b.hips.rotation.y = Math.sin(beat) * 0.1 * go;
    b.hips.rotation.z = Math.sin(beat) * 0.03 * go;
    b.chest.rotation.y = -Math.sin(beat) * 0.2 * go;
    const breath = Math.sin(this.t * 1.7 + this.seed) * 0.012;
    b.chest.rotation.x = breath + s.pitch * -0.28 + this.crouch * 0.12;
    b.chest.scale.set(1 + breath, 1, 1 + breath * 1.5);
    const squash = this.squash.at;
    b.root.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    b.head.rotation.x = -s.pitch * 0.72 - b.hips.rotation.x - this.crouch * 0.12 + this.kneel * 0.2;
    b.head.rotation.y = (s.headTurn ?? 0) - b.chest.rotation.y - b.hips.rotation.y;
    b.head.rotation.z = Math.sin(this.t * 0.7 + this.seed * 3) * 0.035 - b.hips.rotation.z;
  }

  // ---- arms

  arms(s) {
    const { b, beat, go, run } = this;
    const sway = Math.sin(beat) * go * lerp(0.42, 0.85, run);
    b.armL.rotation.x = sway - this.sit * 0.55;
    b.armR.rotation.x = -sway - this.sit * 0.5;
    b.armL2.rotation.x = -0.18 - go * lerp(0.25, 1.1, run) - this.sit * 0.55;
    b.armR2.rotation.x = -0.18 - go * lerp(0.25, 1.1, run) - this.sit * 0.55;
    b.armL.rotation.z = 0.05 + this.air * 1.1;
    b.armR.rotation.z = -0.05 - this.air * 1.1;
    if (s.swim) this.paddle();
    else if (s.carry) this.carry();
    else if (s.held) this.holdThing(s);
    if (this.kneel > 0.05) this.work();
  }

  // Points given from the shoulders, turned with the look, into the chest's space.
  aimPoint([x, y, z], pitch, out) {
    const c = Math.cos(pitch);
    const n = Math.sin(pitch);
    const up = SHOULDERS - this.b.chest.userData.rest.y - this.b.hips.userData.rest.y;
    return out.set(x, y * c + z * n + up, z * c - y * n);
  }

  holdThing(s) {
    const { b, hold } = this;
    const kind = holdKind(s.held);
    const h = HOLD[kind];
    const pitch = s.pitch * 0.72 - b.hips.rotation.x + (this.lie > 0.5 ? 0.9 : 0);
    const gun = kind === 'pistol' || kind === 'long';
    const bob = Math.sin(this.beat * 2) * 0.012 * this.go;
    const calm = gun ? (1 - this.raise) * (this.run * this.go) : 0; // guns point down while running
    const back = gun ? 0 : this.raise * (this.throwT > 0.3 ? 1 : 0);
    const thrown = bump(this.throwT, 0.07, 0.25);
    const stab = kind === 'knife' ? bump(this.stabT, 0.08, 0.22) : 0;
    const eat = this.bite * (0.85 + 0.15 * wave(this.t * 2.4));
    const kick = this.recoil.at;
    const dx = -0.12 * back + eat * 0.17 + stab * 0.08;
    const dy = bob + 0.4 * back + thrown * 0.2 + eat * 0.42 - calm * 0.12 + stab * 0.12;
    const dz = -0.42 * back + thrown * 0.3 - eat * 0.17 + stab * 0.34 - kick * 0.09;
    const shift = ([x, y, z]) => [x + dx, y + dy, z + dz];
    hold.position.copy(this.aimPoint(shift(h.at), pitch, target));
    hold.rotation.set(-pitch * (h.turn[1] > 2 ? -1 : 1) + h.turn[0] - calm * 0.5 * (h.turn[1] > 2 ? 1 : 0) + kick * 0.3, h.turn[1], h.turn[2]);
    this.armR.reach(this.aimPoint(shift(h.right), pitch, target), elbowR);
    b.handR.rotation.set(0, 0, 0);
    if (h.left && !s.oneHand) this.armL.reach(this.aimPoint(shift(h.left), pitch, target), elbowL);
  }

  carry() {
    const up = 0.95 - this.b.hips.position.y - this.b.chest.position.y;
    const heave = Math.sin(this.beat * 2) * 0.02 * this.go;
    this.armL.reach(target.set(0.27, up - 0.05 + heave, 0.42), elbowL);
    this.armR.reach(target.set(-0.27, up - 0.05 + heave, 0.42), elbowR);
    this.b.chest.rotation.x -= 0.14;
  }

  paddle() {
    const { b, t } = this;
    for (const [side, k] of [['L', 0], ['R', Math.PI]]) {
      const a = t * 4 + k;
      b[`arm${side}`].rotation.x = -1.7 + Math.sin(a) * 0.9;
      b[`arm${side}`].rotation.z = (k ? -1 : 1) * (0.5 + Math.cos(a) * 0.3);
      b[`arm${side}2`].rotation.x = -0.4;
      b[`leg${side}`].rotation.x = Math.sin(t * 6 + k) * 0.35;
      b[`foot${side}`].rotation.x = 0.8;
    }
  }

  // Hit by something light: they sway where it sent them, one foot goes after the weight, and
  // the arms look for something to hold on to.
  balance(dt, s) {
    const x = this.leanX.update(0, dt);
    const z = this.leanZ.update(0, dt);
    const much = clamp01(Math.hypot(x, z) * 3.4);
    if (much < 0.02) return;
    const { b, t } = this;
    b.root.rotation.x += x;
    b.root.rotation.z += z;
    b.chest.rotation.x += x * 0.9;
    b.chest.rotation.z += z * 0.9;
    b.head.rotation.x -= x * 1.5;
    b.head.rotation.z -= z * 1.4;
    const [near, far, k] = z < 0 ? ['L', 'R', 1] : ['R', 'L', -1];
    b[`leg${near}`].rotation.x -= x * 1.7;
    b[`leg${near}`].rotation.z += k * Math.abs(z) * 1.5;
    b[`leg${far}`].rotation.x += x * 1.1;
    b[`leg${far}2`].rotation.x += much * 0.35;
    for (const [side, m] of [['L', 1], ['R', -1]]) {
      if (s.carry || (side === 'R' && s.held)) continue;
      b[`arm${side}`].rotation.z = lerp(b[`arm${side}`].rotation.z, m * 1.35, much);
      b[`arm${side}`].rotation.x += Math.sin(t * 17 + m) * 0.75 * much;
      b[`arm${side}2`].rotation.x += Math.cos(t * 15 + m) * 0.3 * much;
    }
  }

  // On their knees, busy with something on the ground.
  work() {
    const { b, t, kneel } = this;
    for (const [side, k] of [['L', 0], ['R', Math.PI]]) {
      const pump = Math.sin(t * 9 + k * 0.5) * 0.22;
      b[`arm${side}`].rotation.x = lerp(b[`arm${side}`].rotation.x, -0.85 + pump, kneel);
      b[`arm${side}2`].rotation.x = lerp(b[`arm${side}2`].rotation.x, -0.5 - pump, kneel);
    }
  }

  // Dragging themselves along on their belly.
  crawl() {
    const { b, lie, t } = this;
    const drag = Math.sin(t * 2.6) * clamp01(this.pace * 2);
    b.hips.position.y = lerp(b.hips.position.y, 0.2, lie);
    b.hips.position.z -= lie * 0.3;
    b.hips.rotation.x = lerp(b.hips.rotation.x, 1.38, lie);
    b.hips.rotation.y = lie * drag * 0.18;
    b.chest.rotation.x = lerp(b.chest.rotation.x, -0.2, lie);
    b.head.rotation.x = lerp(b.head.rotation.x, -0.95, lie);
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      b[`arm${side}`].rotation.set(lerp(b[`arm${side}`].rotation.x, -2.3 + s * drag * 0.55, lie), 0, lie * s * 0.45);
      b[`arm${side}2`].rotation.set(lerp(b[`arm${side}2`].rotation.x, -0.65 - s * drag * 0.4, lie), 0, 0);
      b[`leg${side}`].rotation.x = lerp(b[`leg${side}`].rotation.x, 0.05 + s * drag * 0.2, lie);
      b[`leg${side}2`].rotation.x = lerp(b[`leg${side}2`].rotation.x, 0.25 + Math.max(0, s * drag) * 0.6, lie);
      b[`leg${side}`].rotation.z = s * 0.14 * lie;
      b[`foot${side}`].rotation.x = lerp(b[`foot${side}`].rotation.x, 0.9, lie);
    }
  }

  // Flat on the back, asleep.
  sleep(dt) {
    this.t += dt;
    this.reset();
    const { b } = this;
    const breath = Math.sin(this.t * 1.2 + this.seed);
    b.hips.position.set(0, 0.24, 0.1);
    b.hips.rotation.x = -1.54;
    b.chest.scale.set(1, 1, 1 + breath * 0.05);
    b.head.rotation.z = 0.2;
    b.armL.rotation.set(-0.5, 0, 0.12);
    b.armL2.rotation.x = -1.5;
    b.armR.rotation.set(0.1, 0, -0.5);
    b.legR.rotation.z = -0.24;
    b.lidL.scale.setScalar(1.3);
    b.lidR.scale.setScalar(1.3);
    b.mouth.scale.set(1.1, 1.4 + breath * 0.6, 1);
  }

  // ---- face

  face(dt, s) {
    const { b, gaze } = this;
    this.wide = follow(this.wide, s.scared ?? 0, s.scared > this.wide ? 18 : 3, dt);
    this.mouth = follow(this.mouth, s.loud ?? 0, 24, dt);
    if (this.t > gaze.at) {
      gaze.at = this.t + 0.5 + ((this.seed * 7.1 + this.t * 3.3) % 1) * 2.2;
      gaze.x = Math.sin(this.t * 12.9 + this.seed) * 0.38;
      gaze.y = Math.sin(this.t * 7.7) * 0.16;
    }
    const eye = 1 + this.wide * 0.3;
    for (const side of ['L', 'R']) {
      b[`eye${side}`].scale.setScalar(eye);
      b[`eye${side}`].rotation.set(gaze.y * (1 - this.wide), gaze.x * (1 - this.wide), 0);
    }
    this.blink(s);
    b.mouth.scale.set(1 + this.mouth * 0.35 + this.wide * 0.15, 1 + this.mouth * 3.4 + this.wide * 1.2 + this.bite * Math.max(0, wave(this.t * 2.4)) * 2, 1);
    b.brows.position.y += this.wide * 0.035 + this.mouth * 0.012;
  }

  blink(s) {
    const { b } = this;
    if (this.t > this.blinkAt + 0.16) this.blinkAt = this.t + 1.2 + ((this.seed * 3.7 + this.t) % 1) * 3.4;
    const shut = s.state === 'dead' || (this.t > this.blinkAt && this.wide < 0.5);
    const lid = shut ? 1.29 * (1 + this.wide * 0.3) : 0.02;
    b.lidL.scale.setScalar(lid);
    b.lidR.scale.setScalar(lid);
  }

  // ---- things that happen in a moment

  threw() {
    this.throwT = 0;
  }

  stabbed() {
    this.stabT = 0;
  }

  shot(power) {
    this.recoil.kick(4 + power * 2.2);
  }

  landed(speed) {
    this.squash.kick(Math.min(4, speed * 0.32));
  }

  // x, z: the way the blow went, as this body sees it.
  staggered({ x, z, power }) {
    const v = 2.6 + power * 1.8;
    this.leanX.kick(z * v);
    this.leanZ.kick(-x * v);
  }

  settle(dt) {
    this.squash.update(0, dt);
    this.recoil.update(0, dt);
  }
}
