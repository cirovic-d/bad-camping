import { AWAY, FILES, SOUNDS } from '../data/sounds.js';
import { Loop } from './loop.js';
import { echoes, FOREST, CLOSE } from './echo.js';

// Plays recordings. Sounds in the world come from a place, grow dull with distance and, if
// they are loud, come back from the trees. All sounds are listed in data/sounds.js.

const MAX_VOICES = 44;
const AT_ONCE = 20; // files fetched side by side
const BUSES = ['effects', 'nature', 'music', 'voices', 'ui'];

export class AudioEngine {
  constructor(settings) {
    this.settings = settings;
    this.buffers = new Map();
    this.starts = new Map(); // where the sound itself begins in each file
    this.last = new Map();
    this.voices = 0;
    this.loops = new Set();
    this.ctx = null;
    this.ear = { x: 0, y: 0, z: 0 };
    this.muffled = 0;
  }

  // Fetches and unpacks every file. Needs no click from the player.
  async load(onStep = () => {}) {
    const decoder = new OfflineAudioContext(1, 1, 44100);
    let done = 0;
    const queue = [...FILES];
    const worker = async () => {
      while (queue.length) {
        const file = queue.pop();
        const data = await fetch(`audio/${file}.mp3`).then((r) => r.arrayBuffer());
        const buffer = await decoder.decodeAudioData(data);
        this.buffers.set(file, buffer);
        this.starts.set(file, firstSound(buffer));
        onStep(++done / FILES.length);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }

  // Browsers only allow sound after a click or a key.
  start() {
    if (this.ctx) return this.ctx.resume();
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.limiter = ctx.createDynamicsCompressor();
    Object.assign(this.limiter.threshold, { value: -9 });
    Object.assign(this.limiter.ratio, { value: 7 });
    Object.assign(this.limiter.attack, { value: 0.003 });
    Object.assign(this.limiter.release, { value: 0.22 });
    this.master.connect(this.limiter).connect(ctx.destination);
    // The world can be heard through a closed mouth or a pillow. Menus and friends cannot.
    this.wall = ctx.createBiquadFilter();
    this.wall.type = 'lowpass';
    this.wall.frequency.value = 20000;
    this.wall.connect(this.master);
    this.bus = {};
    for (const name of BUSES) {
      const g = ctx.createGain();
      g.connect(name === 'effects' || name === 'nature' ? this.wall : this.master);
      this.bus[name] = g;
    }
    this.forest = echoes(ctx, this.bus.effects, FOREST);
    this.room = echoes(ctx, this.bus.voices, CLOSE);
    this.applySettings();
    return ctx.resume();
  }

  applySettings() {
    if (!this.ctx) return;
    const s = this.settings;
    const to = (param, v) => param.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    to(this.master.gain, s.master);
    to(this.bus.effects.gain, s.effects);
    to(this.bus.ui.gain, s.effects);
    to(this.bus.nature.gain, s.nature);
    to(this.bus.music.gain, s.music);
    to(this.bus.voices.gain, s.voices * 1.4);
  }

  // 0: open air. 1: from inside something.
  muffle(k) {
    if (!this.ctx || Math.abs(k - this.muffled) < 0.01) return;
    this.muffled = k;
    this.wall.frequency.setTargetAtTime(20000 * (1 - k) ** 3 + 260, this.ctx.currentTime, 0.08);
  }

  // Follows the camera.
  // drop: how far below the camera the listener really is.
  listen(camera, drop = 0) {
    const { ctx } = this;
    if (!ctx) return;
    const e = [...camera.matrixWorld.elements];
    e[13] -= drop;
    this.ear.x = e[12];
    this.ear.y = e[13];
    this.ear.z = e[14];
    const l = ctx.listener;
    const t = ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(e[12], t, 0.015);
      l.positionY.setTargetAtTime(e[13], t, 0.015);
      l.positionZ.setTargetAtTime(e[14], t, 0.015);
      l.forwardX.setTargetAtTime(-e[8], t, 0.015);
      l.forwardY.setTargetAtTime(-e[9], t, 0.015);
      l.forwardZ.setTargetAtTime(-e[10], t, 0.015);
      l.upX.setTargetAtTime(e[4], t, 0.015);
      l.upY.setTargetAtTime(e[5], t, 0.015);
      l.upZ.setTargetAtTime(e[6], t, 0.015);
    } else {
      l.setPosition(e[12], e[13], e[14]);
      l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
    }
  }

  // Any of its recordings, but never the last one again.
  choose(name, def) {
    const n = def.files.length;
    let i = Math.floor(Math.random() * n);
    if (n > 1 && i === this.last.get(name)) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n;
    this.last.set(name, i);
    return def.files[i];
  }

  // at: { x, y, z } or nothing for a sound inside the head. Returns the source, or null.
  play(name, { at = null, gain = 1, rate = 1, delay = 0 } = {}) {
    const def = SOUNDS[name];
    if (!def) throw new Error(`Unknown sound: ${name}`);
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running' || this.voices >= MAX_VOICES) return null;
    const far = at ? Math.hypot(at.x - this.ear.x, at.y - this.ear.y, at.z - this.ear.z) : 0;
    if (far > def.far) return null;
    if (def.away && far > AWAY) return this.play(def.away, { at, gain, rate, delay });
    const file = this.choose(name, def);
    const buffer = this.buffers.get(file);
    if (!buffer) return null;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (def.rate ?? 1) * (1 + (Math.random() - 0.5) * 2 * def.vary);
    const volume = ctx.createGain();
    volume.gain.value = gain * def.gain * (1 + (Math.random() - 0.5) * 0.24);
    source.connect(volume);
    const from = at ? this.place(volume, def, at, far) : volume;
    from.connect(this.bus[def.bus]);
    if (def.echo) this.send(volume, def.echo * Math.min(1, 0.35 + far / 60));
    const when = ctx.currentTime + delay + (at ? far / 343 : 0);
    source.start(when, this.starts.get(file));
    this.voices++;
    source.onended = () => {
      this.voices--;
      volume.disconnect();
      if (from !== volume) from.disconnect();
    };
    return source;
  }

  place(node, def, at, far) {
    const { ctx } = this;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = Math.max(500, 19000 * Math.exp(-far / (def.near * 5 + 22)));
    const panner = ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = def.near;
    panner.rolloffFactor = 1.15;
    panner.positionX.value = at.x;
    panner.positionY.value = at.y;
    panner.positionZ.value = at.z;
    node.connect(dull).connect(panner);
    return panner;
  }

  send(node, amount) {
    const g = this.ctx.createGain();
    g.gain.value = amount;
    node.connect(g).connect(this.forest);
  }

  // A sound without an end. at may be moved later with loop.move(at).
  loop(name, options = {}) {
    if (!SOUNDS[name]) throw new Error(`Unknown sound: ${name}`);
    const loop = new Loop(this, name, options);
    this.loops.add(loop);
    return loop;
  }

  // Called often. Starts the next round of every loop in time.
  update(dt) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    for (const loop of this.loops) if (!loop.update(dt)) this.loops.delete(loop);
  }
}

// Encoders put a little silence in front. A gun must not wait for it.
function firstSound(buffer) {
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, buffer.sampleRate * 0.2);
  for (let i = 0; i < end; i++) if (Math.abs(data[i]) > 0.012) return Math.max(0, i / buffer.sampleRate - 0.002);
  return 0;
}
