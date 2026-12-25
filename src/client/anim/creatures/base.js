import { bump, clamp01, ease, follow, lerp, wave } from '../ease.js';

// What every creature's motion shares. Each act of the rules fades in and out by itself, so
// a pose is the sum of the acts that are on, and nothing ever snaps.

export class CreaturePose {
  constructor(rig, view) {
    this.b = rig.bones;
    this.mesh = rig.mesh;
    this.view = view;
    this.all = Object.values(rig.bones);
    this.t = 0;
    this.on = new Map();
    this.how = new Map();
    this.pace = 0;
    this.stride = 0;
    this.last = null;
    this.swung = 9; // seconds since a blow
    this.lean = 0;
    this.blinkAt = 2;
    this.blinks = [0, 0];
  }

  update(dt, s) {
    this.t += dt;
    this.swung += dt;
    this.walk(dt, s.boss);
    for (const bone of this.all) {
      bone.position.copy(bone.userData.rest);
      bone.rotation.set(0, 0, 0);
      bone.scale.set(1, 1, 1);
    }
    if (!this.on.has(s.act)) this.on.set(s.act, 0);
    for (const [name, w] of this.on) this.on.set(name, follow(w, name === s.act ? 1 : 0, name === s.act ? 13 : 8, dt));
    this.how.set(s.act, s.k);
    this.act = s.act;
    this.blinkAt -= dt;
    if (this.blinkAt < -0.4) this.blinkAt = 1.6 + (Math.sin(this.t * 77) + 1) * 2;
    this.pose(dt, s);
  }

  // Speed over the ground along its nose, and how hard it turns.
  walk(dt, boss) {
    const { last } = this;
    if (last && dt > 0) {
      const speed = Math.hypot(boss.x - last.x, boss.z - last.z) / dt;
      this.pace = follow(this.pace, Math.min(16, speed), 8, dt);
      let turn = boss.yaw - last.yaw;
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      this.lean = follow(this.lean, Math.max(-1, Math.min(1, turn / dt / 3)), 6, dt);
    }
    this.last = { x: boss.x, z: boss.z, yaw: boss.yaw };
  }

  // How much of an act is on, and how far it has come.
  w(name) {
    return this.on.get(name) ?? 0;
  }

  k(name) {
    return this.how.get(name) ?? 0;
  }

  turn(name, x = 0, y = 0, z = 0) {
    const r = this.b[name].rotation;
    r.x += x;
    r.y += y;
    r.z += z;
    return this;
  }

  move(name, x = 0, y = 0, z = 0) {
    const p = this.b[name].position;
    p.x += x;
    p.y += y;
    p.z += z;
    return this;
  }

  size(name, x, y = x, z = x) {
    this.b[name].scale.set(x, y, z);
    return this;
  }

  // 0 open, 1 shut. The two eyes never agree.
  blink(i) {
    return bump(-this.blinkAt - i * 0.14, 0.07, 0.1);
  }

  strike() {
    this.swung = 0;
  }

  shiver(rate, i = 0) {
    return Math.sin(this.t * rate + i * 1.9) * 0.6 + Math.sin(this.t * rate * 1.73 + i) * 0.4;
  }

  // The four legs of something that trots or gallops. phase per leg, sizes in radians.
  gait(dt, legs, { rate, reach, lift, bend }) {
    this.stride += dt * rate;
    const go = clamp01(this.pace / 1.2);
    for (const [name, phase, hind] of legs) {
      const p = this.stride + phase;
      const swing = wave(p) * reach * go;
      const up = Math.max(0, Math.cos(p * Math.PI * 2)) * go;
      this.turn(name, swing - (hind ? 0 : up * lift));
      this.turn(`${name}2`, hind ? up * bend : up * bend * 1.2);
    }
    return go;
  }
}

export { bump, clamp01, ease, follow, lerp, wave };
