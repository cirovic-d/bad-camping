import { DT, SNAPSHOT_EVERY } from '../config.js';
import { World } from '../sim/world/world.js';
import { emptyInput } from '../sim/players.js';
import { takeRoom } from '../sim/bosses/shape.js';
import { decodeSnapshot } from './snapshot.js';
import { encodeInputs } from './inputs.js';
import { Mirror } from './mirror.js';
import { Predictor } from './predictor.js';
import { PROTOCOL } from './host.js';

// One player's end of the game. It sends inputs and commands, predicts the own body, and
// keeps a mirror of what the host says. It knows nothing about drawing.

const STATE_NOW = new Set(['money', 'time', 'players', 'rules']);

export class Client {
  // delay: ticks that everything else is shown in the past, so that it moves smoothly.
  constructor(link, { delay = SNAPSHOT_EVERY + 1.5 } = {}) {
    this.link = link;
    this.delay = delay;
    this.world = new World();
    this.mirror = new Mirror();
    this.predictor = new Predictor(this.world);
    this.index = -1;
    this.started = false;
    this.seats = [];
    this.seq = 0;
    this.input = emptyInput();
    this.sent = [];
    this.loud = 0;
    this.clock = 0; // own ticks since the start
    this.lead = null; // host tick minus own tick, smoothed
    this.waiting = []; // reliable updates whose moment has not come yet
    this.listeners = new Map();
    this.quiet = 0; // seconds without a snapshot
    link.onMessage = (text) => this.read(JSON.parse(text));
    link.onFast = (buffer) => this.readFast(buffer);
    link.onClose = () => this.emit('lost', {});
  }

  on(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
    return this;
  }

  emit(type, data) {
    for (const fn of this.listeners.get(type) ?? []) fn(data);
    for (const fn of this.listeners.get('*') ?? []) fn(type, data);
  }

  hello({ id, name, look, voice }) {
    this.link.send(JSON.stringify({ k: 'hello', v: PROTOCOL, id, name, look, voice }));
  }

  // n: the last step taken before it. See obey() in host.js.
  command(c, data = {}) {
    this.link.send(JSON.stringify({ k: 'cmd', n: this.seq, c: { c, ...data } }));
  }

  bye() {
    this.link.send(JSON.stringify({ k: 'bye' }));
    this.link.close();
  }

  get me() {
    return this.mirror.players[this.index];
  }

  // ---- reliable messages

  read(msg) {
    if (msg.k === 'full') this.begin(msg);
    else if (msg.k === 'u') this.receive(msg);
    else if (msg.k === 'seats') {
      this.seats = msg.seats;
      this.emit('seats', msg.seats);
    } else if (msg.k === 'start') {
      this.started = true;
      this.emit('start', {});
    } else if (msg.k === 'deny') this.emit('denied', msg.why);
    else if (msg.k === 'bye') this.emit('hostLeft', {});
  }

  begin(msg) {
    if (this.index >= 0) this.forget();
    this.index = msg.index;
    this.started = msg.started;
    this.seats = msg.seats;
    for (const d of msg.a) this.mirror.addThing(d);
    for (const d of msg.n) this.mirror.addAnimal(d);
    this.mirror.pockets = msg.s.me;
    delete msg.s.me;
    for (const key in msg.s) this.setState(key, msg.s[key]);
    this.lead = msg.t - this.clock;
    this.emit('ready', {});
  }

  // The host packed for another trip while everybody was still in the lobby.
  forget() {
    this.mirror = new Mirror();
    this.waiting = [];
    this.lastSnapshot = undefined;
    this.world.tents.forEach((_, i) => this.world.setTent(i, false));
  }

  // Own pockets and money change at once. What happens in the world waits for its moment,
  // so that a rabbit does not drop dead before the picture of it gets there.
  receive(msg) {
    if (msg.me) {
      this.mirror.pockets = msg.me;
      this.emit('pockets', msg.me);
    }
    for (const key in msg.s) {
      if (!STATE_NOW.has(key)) continue;
      this.setState(key, msg.s[key]);
      delete msg.s[key];
    }
    msg.e = msg.e.filter(([type, data]) => {
      if (!this.isMine(type, data)) return true;
      this.emit(type, data);
      return false;
    });
    this.waiting.push(msg);
  }

  // Events about the own body are felt at once.
  isMine(type, data) {
    return OWN_NOW.has(type) && data.p === this.index;
  }

  setState(key, value) {
    const old = this.mirror.state[key];
    this.mirror.state[key] = value;
    this.switchWorld(key, value, old);
    this.emit('state', { key, value, old });
  }

  // The parts of the state that open or close ways through the world.
  switchWorld(key, value, old) {
    const { world } = this;
    if (key === 'players') value.forEach((p, i) => world.setTent(i, true));
    else if (key === 'vendor') world.door.on = !value.open;
    else if (key === 'trophies') for (const col of world.roadSolids) col.on = value.n < 5;
    else if (key === 'trees') {
      for (const id of old ?? []) world.treeColliders[id].on = true;
      for (const id of value) world.treeColliders[id].on = false;
    }
  }

  apply(msg) {
    const { mirror } = this;
    for (const d of msg.n) mirror.addAnimal(d);
    for (const d of msg.a) mirror.addThing(d);
    for (const d of msg.c) mirror.changeThing(d, msg.t);
    for (const key in msg.s) this.setState(key, msg.s[key]);
    for (const [type, data] of msg.e) this.emit(type, data);
    for (const id of msg.r) mirror.things.delete(id);
    for (const id of msg.g) mirror.animals.delete(id);
  }

  // ---- fast packets

  readFast(buffer) {
    if (this.index < 0) return;
    const s = decodeSnapshot(buffer);
    this.quiet = 0;
    this.syncClock(s.tick);
    if (s.tick <= this.lastSnapshot) return;
    this.lastSnapshot = s.tick;
    this.mirror.applySnapshot(s);
    if (this.predictor.correct(s.own)) this.emit('warp', {});
  }

  syncClock(tick) {
    const lead = tick - this.clock;
    if (this.lead === null || Math.abs(lead - this.lead) > 12) this.lead = lead;
    else this.lead += (lead - this.lead) * (lead > this.lead ? 0.1 : 0.03);
  }

  // ---- time

  // Thirty times a second: take the controls, move, and tell the host.
  tick(controls) {
    this.clock++;
    if (this.index < 0) return;
    this.quiet += DT;
    this.settle();
    if (!this.started) return;
    const input = {
      seq: ++this.seq, mx: controls.mx, mz: controls.mz, yaw: Math.fround(controls.yaw), pitch: Math.fround(controls.pitch), b: controls.b,
      sel: controls.sel, selN: controls.selN & 255, view: Math.fround(this.viewTick(1)),
    };
    this.input = input;
    this.sent.push(input);
    if (this.sent.length > 8) this.sent.shift();
    this.link.sendFast(encodeInputs(this.sent, this.loud));
    takeRoom(this.world.beast, this.mirror.boss);
    this.predictor.step(input);
  }

  // Lets everything happen whose moment has come.
  settle() {
    const now = this.viewTick(1);
    while (this.waiting.length && (this.waiting[0].t <= now || this.waiting.length > 60)) this.apply(this.waiting.shift());
  }

  // The host tick that is on the screen now.
  viewTick(alpha) {
    return this.clock - 1 + alpha + (this.lead ?? 0) - this.delay;
  }

  minutesAt(alpha) {
    const { mirror } = this;
    const ahead = this.viewTick(alpha) - mirror.minutesTick;
    const rate = mirror.minutes % 1440 >= 360 && mirror.minutes % 1440 < 1200 ? 14 / 12 / 30 : 10 / 6 / 30;
    return mirror.minutes + ahead * rate;
  }

  sample(alpha) {
    this.mirror.sampleAt(this.viewTick(alpha));
  }
}

const OWN_NOW = new Set(['hurt', 'tumble', 'stand', 'down', 'died', 'picked', 'select', 'noRoom', 'noSale', 'notice', 'bought', 'bed', 'swallowed', 'freed', 'moved', 'toot', 'lantern', 'eat', 'ate']);
