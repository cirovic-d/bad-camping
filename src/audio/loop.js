import { SOUNDS } from '../data/sounds.js';

// A long recording that never ends. Each round starts before the last one is over, and one
// fades into the other, so there is no seam to hear.

const AHEAD = 0.4;

export class Loop {
  constructor(engine, name, { at = null, gain = 0, rate = 1 } = {}) {
    this.engine = engine;
    this.name = name;
    this.def = SOUNDS[name];
    this.at = at ? { ...at } : null;
    this.volume = gain;
    this.now = 0; // the volume that is heard at the moment
    this.rate = rate;
    this.next = 0;
    this.stopping = false;
    this.playing = [];
  }

  build() {
    const { engine, def } = this;
    const { ctx } = engine;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    if (this.at) {
      this.dull = ctx.createBiquadFilter();
      this.dull.type = 'lowpass';
      this.panner = ctx.createPanner();
      this.panner.panningModel = 'equalpower';
      this.panner.distanceModel = 'inverse';
      this.panner.refDistance = def.near;
      this.panner.rolloffFactor = 1.3;
      this.out.connect(this.dull).connect(this.panner).connect(engine.bus[def.bus]);
      this.move(this.at);
    } else this.out.connect(engine.bus[def.bus]);
    this.next = ctx.currentTime;
  }

  set(gain, rate = this.rate) {
    this.volume = gain;
    this.rate = rate;
  }

  move(at) {
    Object.assign(this.at, at);
    if (!this.panner) return;
    const t = this.engine.ctx.currentTime;
    this.panner.positionX.setTargetAtTime(at.x, t, 0.05);
    this.panner.positionY.setTargetAtTime(at.y, t, 0.05);
    this.panner.positionZ.setTargetAtTime(at.z, t, 0.05);
  }

  stop() {
    this.volume = 0;
    this.stopping = true;
  }

  // Returns false once it has faded away for good.
  update(dt) {
    const { engine } = this;
    const { ctx } = engine;
    if (!this.out && (this.volume <= 0.001 || !engine.buffers.has(this.def.files[0]))) return !this.stopping;
    if (!this.out) this.build();
    this.now += (this.volume - this.now) * (1 - Math.exp(-dt * (this.def.fade ?? 2.2)));
    const far = this.at ? Math.hypot(this.at.x - engine.ear.x, this.at.y - engine.ear.y, this.at.z - engine.ear.z) : 0;
    const audible = this.now > 0.002 && far < this.def.far;
    this.out.gain.setTargetAtTime(audible ? this.now * this.def.gain : 0, ctx.currentTime, 0.04);
    if (this.dull) this.dull.frequency.setTargetAtTime(Math.max(500, 19000 * Math.exp(-far / (this.def.near * 5 + 22))), ctx.currentTime, 0.1);
    for (const s of this.playing) s.playbackRate.setTargetAtTime(this.rate * (this.def.rate ?? 1), ctx.currentTime, 0.1);
    if (!audible) {
      if (this.stopping) this.end();
      this.next = Math.max(this.next, ctx.currentTime);
      return !this.stopping;
    }
    if (this.next < ctx.currentTime + AHEAD) this.round();
    return true;
  }

  round() {
    const { engine } = this;
    const { ctx } = engine;
    const buffer = engine.buffers.get(engine.choose(this.name, this.def));
    const speed = this.rate * (this.def.rate ?? 1);
    const long = buffer.duration / speed;
    const cross = Math.min(this.def.cross ?? 1.5, long * 0.35);
    const from = Math.max(this.next, ctx.currentTime);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    const fade = ctx.createGain();
    fade.gain.setValueCurveAtTime(RISE, from, cross);
    fade.gain.setValueCurveAtTime(FALL, from + long - cross - 0.02, cross);
    source.connect(fade).connect(this.out);
    source.start(from);
    source.stop(from + long);
    this.playing.push(source);
    source.onended = () => {
      this.playing = this.playing.filter((s) => s !== source);
      fade.disconnect();
    };
    this.next = from + long - cross;
  }

  end() {
    for (const s of this.playing) s.stop();
    this.out?.disconnect();
    this.panner?.disconnect();
  }
}

// Equal power, so that the middle of a crossfade is as loud as its ends.
const RISE = Float32Array.from({ length: 32 }, (_, i) => Math.sin((i / 31) * Math.PI * 0.5));
const FALL = Float32Array.from({ length: 32 }, (_, i) => Math.cos((i / 31) * Math.PI * 0.5));
