import { CreaturePose, bump, clamp01, ease, wave } from './base.js';

const LEGS = [['legFL', 0, false], ['legFR', 0.5, false], ['legBL', 0.5, true], ['legBR', 0, true]];
const GALLOP = [['legFL', 0, false], ['legFR', 0.1, false], ['legBL', 0.5, true], ['legBR', 0.6, true]];

export class CrownPose extends CreaturePose {
  pose(dt, s) {
    const { t } = this;
    const fast = clamp01(this.w('charge') + this.w('skid') * 0.3);
    const go = this.gait(dt, fast > 0.5 ? GALLOP : LEGS, { rate: fast > 0.5 ? 2.3 : 0.45 + this.pace * 0.2, reach: 0.34 + fast * 0.42, lift: 0.4 + fast * 0.5, bend: 0.7 + fast * 0.5 });
    const bob = wave(this.stride * 2) * go;
    this.move('root', 0, Math.abs(wave(this.stride)) * 0.12 * go * (1 + fast), 0).turn('body', bob * 0.03 + wave(this.stride) * 0.12 * fast, 0, -this.lean * 0.12);
    // All that wood goes where it wants to, a moment later.
    this.turn('neck', 0.05 + bob * 0.03, -this.lean * 0.2, Math.sin(t * 0.7) * 0.03).turn('head', 0, Math.sin(t * 0.53) * 0.12 - this.lean * 0.15, Math.sin(t * 0.9) * 0.05 + this.lean * 0.1);
    this.threat(s);
    this.blows();
    this.caught();
    if (this.w('dying') > 0.01) this.dies();
    const open = this.w('call') * ease(0.15, 0.5, this.k('call')) + this.w('intro') * ease(0.2, 0.5, this.k('intro'));
    this.turn('jaw', 0.03 + 0.55 * clamp01(open) + 0.12 * this.w('stuck') * Math.abs(this.shiver(8)));
    const glow = 1 + Math.sin(t * 5) * 0.08 + open * 0.3;
    this.size('eyeL', glow).size('eyeR', glow * (1 - this.blink(0) * 0.9));
    this.size('chest', 1 + Math.sin(t * 1.9) * 0.012);
  }

  threat(s) {
    const { t } = this;
    const paw = this.w('paw');
    if (paw > 0.01) {
      const k = this.k('paw');
      const low = paw * ease(0.1, 0.75, k);
      this.turn('neck', 0.95 * low).turn('head', 0.42 * low).turn('body', 0.06 * low).move('root', 0, -0.1 * low, -0.25 * ease(0.6, 1, k) * paw);
      const scrape = paw * (1 - ease(0.78, 0.9, k));
      this.turn('legFL', (-0.55 + Math.sin(t * 9) * 0.55) * scrape).turn('legFL2', (0.7 + Math.cos(t * 9) * 0.5) * scrape).turn('legBL', 0.18 * low).turn('legBR', 0.1 * low);
    }
    const charge = this.w('charge');
    if (charge > 0.01) this.turn('neck', 1.02 * charge).turn('head', 0.34 * charge, 0, this.shiver(11) * 0.03 * charge);
    const skid = this.w('skid') * (1 - ease(0.7, 1, this.k('skid')));
    if (skid > 0.01) this.turn('body', -0.2 * skid).turn('neck', 0.3 * skid).turn('legFL', -0.55 * skid).turn('legFR', -0.45 * skid).turn('legBL', -0.4 * skid).turn('legBR', -0.35 * skid).move('root', 0, -0.16 * skid, 0);
    const call = this.w('call') + this.w('intro') * ease(0.1, 0.4, this.k('intro')) * (1 - ease(0.85, 1, this.k('intro')));
    if (call > 0.01) this.turn('neck', -0.42 * call).turn('head', -0.62 * call, 0, Math.sin(t * 13) * 0.03 * call).turn('chest', -0.06 * call);
    if (this.act === 'intro') this.move('root', 0, (ease(0, 0.3, s.k) - 1) * 4.6, 0);
  }

  blows() {
    const low = this.w('lower');
    const wind = low * ease(0, 0.6, this.k('lower'));
    // Winds up to one side and mows to the other.
    const mow = this.swung < 0.6 ? bump(this.swung, 0.13, 0.45) : 0;
    if (wind > 0.01 || mow > 0) this.turn('neck', 0.85 * Math.max(wind, mow), 0.75 * wind - 1.0 * mow).turn('head', 0.3 * Math.max(wind, mow), 0.3 * wind - 0.4 * mow, 0.25 * wind - 0.35 * mow).turn('chest', 0, 0.2 * wind - 0.3 * mow).turn('body', 0, 0.12 * wind - 0.16 * mow);
    const rear = this.w('rear');
    if (rear > 0.01) {
      const k = this.k('rear');
      const up = rear * ease(0, 0.6, k) * (1 - ease(0.88, 1, k));
      const { t } = this;
      this.turn('root', -0.88 * up).move('root', 0, 0.5 * up, -0.9 * up).turn('legBL', 0.75 * up).turn('legBR', 0.68 * up).turn('neck', 0.55 * up).turn('head', 0.3 * up);
      this.turn('legFL', (-0.8 + Math.sin(t * 13) * 0.35) * up).turn('legFR', (-0.55 - Math.sin(t * 13) * 0.35) * up).turn('legFL2', 1.2 * up).turn('legFR2', 1.0 * up);
    }
  }

  // Antlers in a trunk, neck in the open.
  caught() {
    const { t } = this;
    const stuck = this.w('stuck');
    if (stuck < 0.01) return;
    const out = stuck * (1 - ease(0.9, 1, this.k('stuck')));
    const pull = Math.max(0, Math.sin(t * 4.2)) * out;
    this.turn('neck', 0.52 * out - 0.1 * pull, Math.sin(t * 2.1) * 0.1 * out).turn('head', 0.72 * out, 0, Math.sin(t * 7) * 0.08 * out).turn('body', -0.1 * pull).move('root', 0, -0.12 * out - 0.1 * pull, -0.16 * pull);
    this.turn('legFL', (-0.35 - 0.2 * pull) * out).turn('legFR', (-0.2 - 0.3 * pull) * out).turn('legBL', (-0.3 + Math.sin(t * 8.4) * 0.35) * out).turn('legBR', (-0.3 - Math.sin(t * 8.4) * 0.35) * out).turn('legBL2', 0.4 * out).turn('legBR2', 0.4 * out);
  }

  dies() {
    const { t } = this;
    const k = this.k('dying');
    const w = this.w('dying');
    const kneel = ease(0.05, 0.3, k) * w;
    const fall = ease(0.32, 0.58, k) * w;
    this.turn('neck', -0.5 * w * (1 - kneel) + 0.4 * kneel).turn('head', 0.3 * kneel);
    this.turn('legFL', -1.2 * kneel).turn('legFR', -1.1 * kneel).turn('legFL2', 2.1 * kneel).turn('legFR2', 2.0 * kneel).turn('body', 0.34 * kneel * (1 - fall));
    this.turn('root', 0, 0, 1.3 * fall).move('root', 0.5 * fall, -0.55 * kneel * (1 - fall) + 0.35 * fall - ease(0.8, 1, k) * 1.6, 0);
    this.turn('legBL', Math.sin(t * 10) * 0.3 * fall * (1 - ease(0.6, 0.75, k)));
    this.size('eyeL', 1 - ease(0.55, 0.7, k)).size('eyeR', 1 - ease(0.45, 0.6, k));
  }
}
