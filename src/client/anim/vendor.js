import { Vector3 } from 'three';
import { Arm } from './arms.js';
import { bump, clamp01, ease, follow, lerp, Spring, wave } from './ease.js';

// Uncle Rade behind his counter: leaning, fidgeting, reaching for things, and looking at
// people for a moment longer than people do. His model faces +z, toward the door.

const v = new Vector3();
const elbow = { L: new Vector3(1, -0.45, -0.4), R: new Vector3(-1, -0.45, -0.4) };

export class VendorPose {
  constructor(rig) {
    this.b = rig.bones;
    this.mesh = rig.mesh;
    this.all = Object.values(rig.bones);
    this.arms = { L: new Arm(this.b.armL, this.b.armL2, this.b.handL.userData.rest), R: new Arm(this.b.armR, this.b.armR2, this.b.handR.userData.rest) };
    this.hands = { L: new Vector3(0.36, 1.12, 0.86), R: new Vector3(-0.4, 1.12, 0.84) };
    this.t = 0;
    this.side = 0; // how far he has shuffled along the counter
    this.look = { x: 0, y: 0 };
    this.lean = 0;
    this.fear = 0;
    this.talk = 0;
    this.jaw = 0;
    this.jolt = new Spring(170, 13, 0);
    this.gesture = 0;
    this.blinkAt = 3;
  }

  // s: eye (where he looks, in his own space), item (what he inspects, or null), loud (0..1),
  // talking, sinceHit, sinceSold, tale (telling a story)
  update(dt, s) {
    this.t += dt;
    for (const bone of this.all) {
      bone.position.copy(bone.userData.rest);
      bone.rotation.set(0, 0, 0);
      bone.scale.set(1, 1, 1);
    }
    this.side = follow(this.side, s.item ? Math.max(-2.5, Math.min(1.9, s.item.x)) : 0, s.item ? 7 : 1.6, dt);
    this.lean = follow(this.lean, s.item ? 1 : s.tale ? 0.62 : 0, 8, dt);
    this.fear = follow(this.fear, s.sinceHit < 0.7 ? 1 : 0, s.sinceHit < 0.7 ? 22 : 2.2, dt);
    this.talk = follow(this.talk, s.talking ? 1 : 0, 6, dt);
    this.jaw = follow(this.jaw, s.loud ?? 0, 26, dt);
    this.body();
    this.face(dt, s);
    this.reach(dt, s);
  }

  body() {
    const { b, t, lean, fear } = this;
    const breath = Math.sin(t * 1.3) * 0.02;
    b.root.position.x = this.side;
    b.hips.position.y -= 0.1 + lean * 0.14 - fear * 0.08;
    b.hips.position.z -= 0.12 + fear * 0.34;
    b.hips.rotation.x = 0.2 + lean * 0.24 - fear * 0.36;
    b.chest.rotation.x = 0.24 + breath + lean * 0.24 - fear * 0.3 + this.jolt.at * 0.2;
    b.chest.rotation.z = Math.sin(t * 0.7) * 0.035;
    b.chest.rotation.y = Math.sin(t * 0.43) * 0.05;
    // The knees give, so that the feet stay on the boards.
    const bend = 0.36 + lean * 0.3;
    for (const [k, off] of [['L', 0.02], ['R', -0.03]]) {
      b[`leg${k}`].rotation.x = -bend - b.hips.rotation.x + off;
      b[`leg${k}2`].rotation.x = bend * 1.7;
    }
    b.keys.rotation.z = Math.sin(t * 1.9) * 0.06;
  }

  face(dt, s) {
    const { b, t, lean, fear, talk } = this;
    const { eye } = s;
    const dx = eye.x - this.side;
    const far = Math.max(0.4, Math.hypot(dx, eye.z));
    const at = s.item ? { x: 0.1, y: -0.95 } : { x: Math.atan2(dx, Math.max(0.3, eye.z)), y: Math.atan2(eye.y - 2.35, far) };
    this.look.x = follow(this.look.x, Math.max(-1.25, Math.min(1.25, at.x)), 5, dt);
    this.look.y = follow(this.look.y, at.y, 6, dt);
    const stoop = b.hips.rotation.x + b.chest.rotation.x;
    // The neck pokes out like a turtle's, and the head goes back up to look.
    b.neck.rotation.x = 0.42 + lean * 0.2 - fear * 0.55;
    b.neck2.rotation.x = -0.12 - fear * 0.25;
    b.neck.rotation.y = this.look.x * 0.45;
    b.head.rotation.y = this.look.x * 0.55;
    b.head.rotation.x = -stoop - b.neck.rotation.x - b.neck2.rotation.x - this.look.y + talk * Math.sin(t * 7.3) * 0.05;
    b.head.rotation.z = Math.sin(t * 0.51) * 0.13 + talk * Math.sin(t * 3.1) * 0.07;
    b.neck.scale.y = 1 + fear * 0.35 + lean * 0.12;
    b.jaw.position.y -= this.jaw * 0.075;
    b.jaw.scale.set(1 - this.jaw * 0.1, 1 + this.jaw * 0.6, 1);
    b.brows.position.y += 0.012 * wave(t * 0.11) + fear * 0.05 + this.jaw * 0.02;
    this.eyes(dt, s);
  }

  // He blinks with one eye, and then with the other.
  eyes(dt, s) {
    const { b, t } = this;
    this.blinkAt -= dt;
    if (this.blinkAt < -0.34) this.blinkAt = 2.5 + (Math.sin(t * 91) + 1) * 2.4;
    const shut = (from) => bump(-this.blinkAt - from, 0.06, 0.09);
    const wide = 1 + this.fear * 0.34 + (s.item ? 0.12 : 0);
    b.eyeL.scale.set(wide, wide * (1 - shut(0) * 0.92), wide);
    b.eyeR.scale.set(wide, wide * (1 - shut(0.17) * 0.92), wide);
    b.eyeL.rotation.y = b.eyeR.rotation.y = Math.sin(t * 0.37) > 0.93 ? 0.5 : 0;
  }

  reach(dt, s) {
    const { t, hands, talk, fear } = this;
    const { mesh, b } = this;
    const rest = { L: [0.34, 1.13, 0.84], R: [-0.4, 1.13, 0.82] };
    const wring = ease(0.55, 0.9, Math.sin(t * 0.21));
    if (wring > 0 && !s.item && talk < 0.1) {
      rest.L = [lerp(0.34, 0.09, wring), 1.2 + Math.sin(t * 3) * 0.02 * wring, 0.7];
      rest.R = [lerp(-0.4, -0.06, wring), 1.22 - Math.sin(t * 3) * 0.02 * wring, 0.72];
    }
    if (talk > 0.05) rest.R = [-0.42 + Math.sin(t * 2.3) * 0.14, 1.36 + Math.sin(t * 3.7) * 0.15, 0.78 + Math.sin(t * 1.7) * 0.1];
    if (s.tale) rest.L = [0.5 + Math.sin(t * 0.9) * 0.18, 1.42 + Math.sin(t * 1.37) * 0.16, 0.9];
    if (s.item) rest.L = [s.item.x - this.side + 0.02, s.item.y + 0.04 + Math.sin(t * 9) * 0.012, s.item.z];
    if (s.sinceSold < 0.45) rest.L = [0.16, 1.32 - ease(0.1, 0.4, s.sinceSold) * 0.5, 0.26];
    if (fear > 0.1) {
      rest.L = [0.36, 2.1, 0.62];
      rest.R = [-0.36, 2.16, 0.6];
    }
    mesh.updateMatrixWorld(true);
    for (const k of ['L', 'R']) {
      const h = hands[k];
      const [x, y, z] = rest[k];
      const rate = s.item || s.sinceSold < 0.45 || fear > 0.1 ? 13 : 5;
      h.set(follow(h.x, x, rate, dt), follow(h.y, y, rate, dt), follow(h.z, z, rate, dt));
      v.copy(h);
      v.x += this.side;
      b.chest.worldToLocal(mesh.localToWorld(v));
      this.arms[k].reach(v, elbow[k]);
      b[`hand${k}`].rotation.set(-0.5 - fear * 0.6, 0, k === 'L' ? 0.12 : -0.12);
    }
  }

  hit() {
    this.jolt.kick(-5);
  }

  // Where his glove is, for things that he takes.
  glove(out) {
    return this.b.handL.getWorldPosition(out);
  }

  mouth(out) {
    return this.b.jaw.getWorldPosition(out);
  }
}

export const talkCurve = (t) => clamp01(Math.abs(wave(t * 2.7)) * 0.7 + Math.abs(wave(t * 4.3)) * 0.4 - 0.15);
