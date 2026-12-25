import { CreaturePose, bump, clamp01, ease, wave } from './base.js';

const UNDER = 2.95; // so deep that only one ear shows

export class LuckyPose extends CreaturePose {
  constructor(rig, view) {
    super(rig, view);
    this.deep = UNDER;
    this.depth = 0;
  }

  pose(dt, s) {
    this.hops(dt);
    this.earth(dt, s);
    this.wind();
    this.belly();
    this.face(s);
    if (this.w('dying') > 0.01) this.dies();
  }

  hops(dt) {
    const go = clamp01(this.pace * 0.6) * this.w('hop');
    this.stride += dt * (1.15 + this.pace * 0.16) * (go > 0.05 ? 1 : 0);
    const k = this.stride % 1;
    const air = k < 0.66 ? Math.sin((k / 0.66) * Math.PI) : 0;
    const push = bump(((k + 0.12) % 1) * 0.9, 0.14, 0.3) * go;
    this.move('root', 0, air * 0.75 * go, 0);
    this.turn('body', (Math.cos(k * 4.4) * -0.3 + 0.06) * go).turn('chest', Math.sin(k * 6.28) * 0.2 * go);
    for (const [n, late] of [['L', 0], ['R', 0.1]]) {
      this.turn(`legB${n}`, push * 1.1 - air * go * 0.5 + late * go).turn(`legB${n}2`, push * 0.9);
      this.turn(`legF${n}`, -Math.sin(k * 6.28 + 0.5 + late) * 0.75 * go).turn(`legF${n}2`, air * go * 0.8);
    }
    this.turn('head', -this.b.body.rotation.x * 0.6);
  }

  // Under the ground and out of it again.
  earth(dt, s) {
    const { t } = this;
    const dig = this.w('dig');
    const under = s.boss.hidden || this.act === 'ridge' || this.act === 'tremble';
    const intro = this.act === 'intro' ? 1 - ease(0.05, 0.26, s.k) : 0;
    const goal = under ? this.deep : this.act === 'dig' ? ease(0.45, 1, s.k) * this.deep : this.act === 'stuck' ? 0.62 * (1 - ease(0.86, 1, s.k)) : intro * 3.4;
    const rate = goal > this.depth ? 9 : 13;
    this.depth += (goal - this.depth) * (1 - Math.exp(-rate * dt));
    this.move('root', 0, -this.depth, 0);
    if (dig > 0.01) {
      this.turn('body', dig * 0.42).turn('head', dig * 0.35);
      this.turn('legFL', dig * (-0.5 + Math.sin(t * 30) * 0.7)).turn('legFR', dig * (-0.5 - Math.sin(t * 30) * 0.7)).turn('legBL', dig * 0.3).turn('legBR', dig * 0.2);
    }
    const quake = this.w('tremble');
    if (quake > 0.01) this.move('root', this.shiver(38) * 0.09 * quake, 0, this.shiver(33, 2) * 0.09 * quake).turn('root', 0, 0, this.shiver(29, 1) * 0.12 * quake);
    if (under) this.turn('earR', 0.1).turn('earR2', Math.sin(t * 9) * 0.1);
  }

  wind() {
    const { t } = this;
    const crouch = this.w('crouch') * ease(0, 0.6, this.k('crouch'));
    if (crouch > 0.01) {
      this.move('root', 0, -0.36 * crouch, -0.25 * crouch).turn('body', 0.12 * crouch, Math.sin(t * 17) * 0.09 * crouch).turn('head', -0.25 * crouch);
      for (const n of ['L', 'R']) this.turn(`legB${n}`, -0.55 * crouch).turn(`legB${n}2`, 0.6 * crouch).turn(`legF${n}`, -0.45 * crouch).turn(`legF${n}2`, 0.4 * crouch).turn(`ear${n}`, -0.95 * crouch);
    }
    const leap = this.w('leap');
    if (leap > 0.01) {
      const k = this.k('leap');
      const stretch = leap * (1 - ease(0.45, 0.9, k));
      const tuck = leap * ease(0.5, 0.95, k);
      this.turn('body', -0.55 * stretch + 0.5 * tuck).turn('chest', -0.2 * stretch);
      for (const n of ['L', 'R']) this.turn(`legF${n}`, -1.35 * stretch - 0.7 * tuck).turn(`legB${n}`, 1.2 * stretch - 0.6 * tuck).turn(`legB${n}2`, 0.9 * stretch).turn(`ear${n}`, -0.9 * stretch + 0.6 * tuck);
    }
    const kick = this.w('kickup');
    if (kick > 0.01) {
      // Up on his haunches, both fists ready.
      const k = this.k('kickup');
      const up = kick * ease(0, 0.6, k);
      const hit = kick * ease(0.8, 1, k);
      this.turn('body', -0.95 * up + 0.7 * hit).turn('legBL', 0.9 * up).turn('legBR', 0.9 * up).turn('head', 0.6 * up);
      this.turn('legFL', -0.7 * up - 0.8 * hit + Math.sin(t * 16) * 0.2 * up).turn('legFR', -0.9 * up - 0.7 * hit - Math.sin(t * 16) * 0.2 * up).turn('legFL2', 0.9 * up).turn('legFR2', 0.7 * up);
    }
    const shake = this.w('shake');
    if (shake > 0.01) this.turn('body', -0.25 * shake, 0, Math.sin(t * 31) * 0.24 * shake).turn('chest', 0, Math.sin(t * 31 + 0.6) * 0.42 * shake).turn('head', -0.2 * shake, -Math.sin(t * 31) * 0.5 * shake);
    const rest = this.w('rest');
    this.turn('head', rest * (0.22 + Math.sin(t * 7) * 0.07)).turn('chest', rest * Math.sin(t * 7) * 0.05);
    const roar = this.w('intro') * ease(0.22, 0.34, this.k('intro')) * (1 - ease(0.85, 1, this.k('intro')));
    if (roar > 0.01) this.rear(roar, 0.8);
  }

  rear(w, wild) {
    const { t } = this;
    this.turn('body', -0.85 * w).turn('legBL', 0.8 * w).turn('legBR', 0.8 * w).turn('head', 0.25 * w, Math.sin(t * 5.3) * 0.18 * w, Math.sin(t * 23) * 0.05 * w).turn('jaw', 0.5 * w);
    this.turn('legFL', (-0.8 + Math.sin(t * 11) * 0.4 * wild) * w).turn('legFR', (-0.8 - Math.sin(t * 11 + 0.7) * 0.4 * wild) * w).turn('earL', 0.3 * w).turn('earR', 0.35 * w);
  }

  // Stuck to the hips, with the soft side up.
  belly() {
    const { t } = this;
    const stuck = this.w('stuck');
    if (stuck < 0.01) return;
    const out = stuck * (1 - ease(0.88, 1, this.k('stuck')));
    this.turn('body', (-0.98 + Math.sin(t * 6.1) * 0.07) * out, 0, Math.sin(t * 5) * 0.1 * out).turn('chest', -0.16 * out).turn('head', (0.35 + Math.sin(t * 9) * 0.12) * out, Math.sin(t * 4.2) * 0.35 * out);
    this.turn('legFL', (-1.1 + Math.sin(t * 14) * 0.7) * out, 0, 0.4 * out).turn('legFR', (-1.1 - Math.sin(t * 14) * 0.7) * out, 0, -0.4 * out).turn('jaw', (0.25 + Math.sin(t * 9) * 0.12) * out);
    this.turn('legBL', 0.6 * out).turn('legBR', 0.6 * out);
  }

  face(s) {
    const { b, t } = this;
    const mad = s.boss.phase === 2 ? 1 : 0;
    this.turn('head', Math.sin(t * 1.3) * 0.03, Math.sin(t * 0.63) * 0.14 * (1 - this.w('crouch')), Math.sin(t * 0.8) * 0.06 + mad * this.shiver(19) * 0.03);
    this.turn('jaw', 0.05 + 0.05 * Math.sin(t * 21) * (0.4 + mad));
    this.turn('earL', Math.sin(t * 1.9) * 0.06).turn('earR', Math.sin(t * 2.3 + 1) * 0.05);
    const breath = 1 + Math.sin(t * (2.1 + mad * 1.4)) * 0.018;
    b.body.scale.set(breath, breath, 1);
    b.eyeL.scale.set(1, 1 - this.blink(0) * 0.9, 1);
    b.eyeR.scale.setScalar(1 + mad * 0.14 + Math.sin(t * 3.7) * 0.02);
    this.turn('eyeL', wave(t * 0.13) * 0.2, wave(t * 0.17) * 0.4).turn('eyeR', wave(t * 0.31) * 0.2, wave(t * 0.23) * 0.3);
  }

  dies() {
    const { t } = this;
    const k = this.k('dying');
    const w = this.w('dying');
    const fall = ease(0.1, 0.34, k) * w;
    this.rear(w * (1 - ease(0.08, 0.3, k)), 1);
    this.turn('root', 0, 0, 1.42 * fall).move('root', -0.5 * fall, 0.72 * fall - ease(0.78, 1, k) * 1.5, 0);
    const kick = fall * (1 - ease(0.4, 0.7, k));
    for (const [n, i] of [['legBL', 0], ['legBR', 1], ['legFL', 2], ['legFR', 3]]) this.turn(n, Math.sin(t * 15 + i * 2) * 0.5 * kick);
    this.turn('head', -0.3 * fall).turn('earR', -0.9 * fall).turn('jaw', 0.4 * fall);
  }
}
