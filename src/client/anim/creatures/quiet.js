import { CreaturePose, clamp01, ease, follow, wave } from './base.js';

// The wings lie stretched in the model. `fold` wraps them round the body like a cloak.

export class QuietPose extends CreaturePose {
  constructor(rig, view) {
    super(rig, view);
    this.beat = 0;
    this.fold = 0;
    this.flat = 0;
    this.lids = 0.4;
    this.said = 0;
  }

  pose(dt, s) {
    const { t } = this;
    this.wings(dt, s);
    const air = clamp01(this.w('glide') + this.w('climb') + this.w('eyes') * 0.5 + this.w('ruffle') * 0.6);
    const tilt = this.w('glide') * 0.62 + this.w('climb') * -0.25 + this.w('dive') * 0.95 + this.w('eyes') * 0.12;
    this.turn('root', 0, 0, -this.lean * 0.35 * air).turn('body', tilt).turn('head', -tilt * 0.86);
    this.move('root', 0, Math.sin(this.beat * 6.283) * -0.12 * air, 0);
    // Legs trail behind, and come forward for the last metres.
    const strike = this.w('dive') * ease(0.35, 0.8, this.k('dive'));
    const trail = air * 0.9 + this.w('dive') * 0.9 - strike * 2.5;
    this.turn('legL', trail).turn('legR', trail + 0.1).turn('legL2', 0.3 * air - 0.2 * strike).turn('legR2', 0.35 * air - 0.2 * strike);
    this.turn('tail', -0.5 * air + 0.5 * this.w('ruffle'));
    // The head turns by itself, further than it should.
    const listen = this.w('glide') + this.w('ruffle') * 0.4;
    this.turn('head', 0, wave(t * 0.19) * 1.5 * listen, wave(t * 0.31) * 0.35 * listen);
    this.stunned();
    this.voice(s);
    this.eyes(dt, s);
    if (this.w('dying') > 0.01) this.dies();
  }

  wings(dt, s) {
    const { act } = s;
    const hard = this.w('climb') + this.w('intro') * 0.7;
    this.beat += dt * (0.55 + hard * 1.9 + this.w('eyes') * 0.3 + this.w('ruffle') * 1.2);
    const cloak = act === 'eyes' || act === 'inhale' ? 1 : act === 'dive' ? 0.72 : 0;
    this.fold = follow(this.fold, cloak, act === 'dive' ? 12 : 6, dt);
    this.flat = follow(this.flat, act === 'grounded' ? 1 : 0, 9, dt);
    const beat = wave(this.beat);
    const late = wave(this.beat - 0.12);
    const air = (1 - this.fold) * (1 - this.flat);
    const size = 0.16 + hard * 0.55 + this.w('ruffle') * 0.35;
    const quiver = this.w('ruffle') * this.shiver(27) * 0.12;
    for (const [n, m] of [['L', 1], ['R', -1]]) {
      const { fold, flat } = this;
      this.turn(`wing${n}`, 0.12 * air, m * (-1.18 * fold + 0.1 * flat), m * ((beat * size + 0.12 + quiver) * air - 0.42 * fold - 0.72 * flat));
      this.turn(`wing${n}2`, 0, m * -1.15 * fold, m * ((late * size * 0.8 - 0.04) * air - 0.1 * fold + 0.42 * flat + this.shiver(6, m) * 0.08 * flat));
      this.turn(`wing${n}3`, 0, m * -0.75 * fold, m * ((late * size * 0.9 - 0.1) * air + 0.22 * flat + this.shiver(9, m * 2) * 0.12 * flat));
    }
  }

  stunned() {
    const { t } = this;
    const g = this.w('grounded') * (1 - ease(0.88, 1, this.k('grounded')));
    if (g < 0.01) return;
    this.move('root', 0, -0.34 * g, 0).turn('body', (0.24 + Math.sin(t * 3.1) * 0.06) * g, 0, Math.sin(t * 2.3) * 0.1 * g).turn('head', -0.12 * g, Math.sin(t * 2.3) * 0.3 * g, Math.sin(t * 3.7) * 0.34 * g);
    this.turn('legL', -0.9 * g, 0.3 * g).turn('legR', -0.7 * g, -0.3 * g);
  }

  // It learns to scream when the threads give way.
  voice(s) {
    const { b, t } = this;
    const torn = s.boss.phase >= 2;
    b.thread.scale.setScalar(torn ? 0.001 : 1);
    const inhale = this.w('inhale');
    const k = this.k('inhale');
    if (inhale > 0.01) this.turn('body', -0.34 * inhale * ease(0, 0.7, k)).turn('head', -0.3 * inhale * ease(0, 0.7, k)).size('chest', 1 + inhale * ease(0, 0.9, k) * 0.2);
    if (this.act === 'climb' && this.last && torn) this.said = Math.max(0, this.said - 0.05);
    if (this.act === 'inhale') this.said = 1;
    const cry = torn ? this.said * this.w('climb') : 0;
    this.turn('beak', -0.5 * (inhale * 0.7 + cry)).size('beak', 1 + 0.2 * cry);
    if (!torn) this.turn('beak', Math.sin(t * 23) * 0.03 * this.w('eyes')).size('thread', 1 + this.w('eyes') * 0.05 * this.shiver(20));
    const intro = this.w('intro');
    if (intro > 0.01) this.turn('head', 0.2 * intro).turn('body', 0.1 * intro);
  }

  eyes(dt, s) {
    const { b, t } = this;
    const { act } = s;
    // Nearly shut while it circles. Wide open is a warning.
    const open = act === 'eyes' ? ease(0.02, 0.2, s.k) : act === 'dive' || act === 'grounded' ? 1 : act === 'intro' ? ease(0.35, 0.6, s.k) : act === 'inhale' ? 0.8 : 0.42;
    this.lids = follow(this.lids, open, act === 'eyes' ? 20 : 7, dt);
    const shut = (i) => Math.max(1 - this.lids, this.blink(i) * (act === 'eyes' ? 0 : 1));
    this.turn('lidL', shut(0) * 1.75).turn('lidR', shut(1) * 1.75);
    const stare = 1 + this.w('eyes') * (0.32 + Math.sin(t * 9) * 0.02) + this.w('dive') * 0.2;
    b.eyeL.scale.setScalar(stare);
    b.eyeR.scale.setScalar(stare);
    const dizzy = this.w('grounded');
    this.move('eyeL', Math.cos(t * 7) * 0.04 * dizzy, Math.sin(t * 7) * 0.04 * dizzy).move('eyeR', Math.cos(-t * 6) * 0.04 * dizzy, Math.sin(-t * 6) * 0.04 * dizzy);
  }

  dies() {
    const { t } = this;
    const k = this.k('dying');
    const w = this.w('dying');
    const fall = ease(0.12, 0.42, k) * w;
    this.turn('root', 0.2 * fall, t * 1.2 * (1 - fall) * w, 0.7 * fall).turn('body', 0.35 * fall).turn('head', 0.5 * fall, 0, 0.4 * fall).move('root', 0, -0.5 * fall - ease(0.8, 1, k) * 1.7, 0);
    for (const [n, m] of [['L', 1], ['R', -1]]) this.turn(`wing${n}`, 0, 0, m * (0.8 * (1 - fall) - 0.9 * fall + this.shiver(12, m) * 0.2 * (1 - ease(0.5, 0.7, k)))).turn(`wing${n}2`, 0, 0, m * 0.5 * fall);
    this.turn('lidL', ease(0.55, 0.68, k) * 1.8).turn('lidR', ease(0.72, 0.8, k) * 1.8);
    if (Math.random() < 0.4 && k < 0.8) {
      const p = this.view.head();
      this.view.bursts.feathers(p.x, p.y, p.z, 1);
    }
  }
}
