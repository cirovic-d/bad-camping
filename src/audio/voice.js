import { VOICE_CLEAR, VOICE_SILENT } from '../data/sounds.js';

// Friends' voices. Every pair of browsers has a line of its own. A voice comes from its
// owner's head, is clear up to 8 m and gone at 35 m.

export class Voice {
  constructor(engine, settings) {
    this.engine = engine;
    this.settings = settings;
    this.lines = new Map(); // by player index
    this.peer = null;
    this.me = -1;
    this.mic = null;
    this.talkKey = false;
    this.level = 0; // own loudness, 0 to 1
    this.state = 'off'; // off, on, denied
    this.data = new Float32Array(512);
  }

  // The own line out exists from the start and stays the same, with or without a microphone.
  prepare() {
    const { ctx } = this.engine;
    if (this.out || !ctx) return;
    this.out = ctx.createMediaStreamDestination();
    this.gate = ctx.createGain();
    this.gate.gain.value = 0;
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 512;
    this.gate.connect(this.out);
  }

  async openMic() {
    this.prepare();
    if (!this.out) return this.state;
    this.closeMic();
    try {
      const { mic } = this.settings;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: mic ? { exact: mic } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.mic = { stream, source: this.engine.ctx.createMediaStreamSource(stream) };
      this.mic.source.connect(this.meter);
      this.mic.source.connect(this.gate);
      this.state = 'on';
    } catch {
      this.state = 'denied';
    }
    return this.state;
  }

  closeMic() {
    if (!this.mic) return;
    this.mic.source.disconnect();
    for (const track of this.mic.stream.getTracks()) track.stop();
    this.mic = null;
    this.state = 'off';
  }

  async devices() {
    const list = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []);
    return (list ?? []).filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default').map((d) => ({ id: d.deviceId, name: d.label }));
  }

  get open() {
    return !this.settings.muted && (this.settings.micMode === 'open' || this.talkKey);
  }

  // ---- lines to friends

  connect(peer, me) {
    this.peer = peer;
    this.me = me;
    peer.on('call', (call) => {
      this.prepare();
      const seat = this.seats?.find((s) => s.voice === call.peer);
      call.answer(this.out.stream);
      this.take(call, seat?.index ?? call.metadata?.index);
    });
  }

  // seats: [{ index, voice }]. In each pair the later one calls, so nobody calls twice.
  setSeats(seats) {
    this.seats = seats;
    if (!this.peer) return;
    for (const [index, line] of this.lines) if (!seats.some((s) => s.index === index && s.voice === line.peerId)) this.hangUp(index);
    for (const s of seats) {
      if (!s.voice || s.index >= this.me || this.lines.has(s.index)) continue;
      this.prepare();
      if (!this.out) return;
      const call = this.peer.call(s.voice, this.out.stream, { metadata: { index: this.me } });
      if (call) this.take(call, s.index);
    }
  }

  take(call, index) {
    if (index === undefined) return;
    this.hangUp(index);
    const line = { call, peerId: call.peer, at: null, level: 0 };
    this.lines.set(index, line);
    call.on('stream', (stream) => this.hear(line, stream));
    call.on('close', () => this.lines.get(index) === line && this.hangUp(index));
    call.on('error', () => this.lines.get(index) === line && this.hangUp(index));
  }

  hear(line, stream) {
    if (line.source) return;
    const { ctx, bus, room } = this.engine;
    // Chromium gives Web Audio only silence unless the stream also plays in an element.
    line.element = new Audio();
    line.element.muted = true;
    line.element.srcObject = stream;
    line.element.play().catch(() => {});
    line.source = ctx.createMediaStreamSource(stream);
    line.meter = ctx.createAnalyser();
    line.meter.fftSize = 512;
    line.dull = ctx.createBiquadFilter();
    line.dull.type = 'lowpass';
    line.panner = ctx.createPanner();
    line.panner.panningModel = 'HRTF';
    line.panner.distanceModel = 'linear';
    line.panner.refDistance = VOICE_CLEAR;
    line.panner.maxDistance = VOICE_SILENT;
    line.panner.rolloffFactor = 1;
    line.after = ctx.createAnalyser();
    line.after.fftSize = 2048;
    line.source.connect(line.meter);
    line.source.connect(line.dull).connect(line.panner).connect(line.after).connect(bus.voices);
    line.after.connect(room);
  }

  hangUp(index) {
    const line = this.lines.get(index);
    if (!line) return;
    this.lines.delete(index);
    line.call.close();
    line.panner?.disconnect();
    line.after?.disconnect();
    if (line.element) line.element.srcObject = null;
  }

  // ---- every frame. headOf(index, out) fills in where a friend's mouth is.

  update(headOf) {
    const { ctx, ear } = this.engine;
    if (!ctx || !this.out) return;
    const t = ctx.currentTime;
    this.gate.gain.setTargetAtTime(this.open ? 1 : 0, t, 0.02);
    this.level = this.mic ? loudness(this.meter, this.data) : 0;
    for (const [index, line] of this.lines) {
      if (!line.panner) continue;
      line.level = loudness(line.meter, this.data);
      if (!headOf(index, HEAD)) continue;
      line.panner.positionX.setTargetAtTime(HEAD.x, t, 0.03);
      line.panner.positionY.setTargetAtTime(HEAD.y, t, 0.03);
      line.panner.positionZ.setTargetAtTime(HEAD.z, t, 0.03);
      const far = Math.hypot(HEAD.x - ear.x, HEAD.y - ear.y, HEAD.z - ear.z);
      line.dull.frequency.setTargetAtTime(Math.max(700, 16000 * Math.exp(-Math.max(0, far - VOICE_CLEAR) / 9)), t, 0.05);
    }
  }

  // What the host may know: how loud, and only while the line is open.
  get heard() {
    return this.open ? this.level : 0;
  }

  levelOf(index) {
    return this.lines.get(index)?.level ?? 0;
  }

  // Loudness of a friend after distance has had its say. For the tests.
  arriving(index) {
    const line = this.lines.get(index);
    if (!line?.after) return 0;
    const data = new Float32Array(line.after.fftSize);
    line.after.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
  }

  close() {
    for (const index of [...this.lines.keys()]) this.hangUp(index);
    this.peer = null;
  }
}

const HEAD = { x: 0, y: 0, z: 0 };

// 0 for a quiet room, about 0.3 for talking, 1 for a scream.
function loudness(meter, data) {
  meter.getFloatTimeDomainData(data);
  let sum = 0;
  for (const v of data) sum += v * v;
  const db = 20 * Math.log10(Math.sqrt(sum / data.length) + 1e-6);
  return Math.max(0, Math.min(1, (db + 48) / 40));
}
