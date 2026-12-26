import { SNAPSHOT_EVERY, TICK_RATE, MAX_PLAYERS } from '../config.js';
import { Replicator, forPlayer } from './replicator.js';
import { encodeSnapshot } from './snapshot.js';
import { decodeInputs } from './inputs.js';
import { Sim } from '../sim/sim.js';
import { serialize, restore } from '../sim/save.js';
import { cleanName } from '../sim/players.js';

export const PROTOCOL = 1;
const SILENCE = 12 * TICK_RATE; // ticks without a word before a guest counts as gone
const PATIENCE = 20; // ticks that a command waits for steps that may never come

// Runs the simulation and talks to every client, including the one on the same page.
// A link is anything with send, sendFast, close and the callbacks onMessage, onFast, onClose.
export class Host {
  constructor({ options = {}, save = null } = {}) {
    this.sim = save ? restore(save) : new Sim(options);
    this.replicator = new Replicator(this.sim);
    this.clients = [];
    this.started = false; // the trip has begun, the lobby is closed
    this.beforeTick = null;
    this.onSave = null;
    this.onChange = null; // somebody came or went
  }

  accept(link, local = false) {
    const client = { link, local, player: null, sentTick: 0, turn: 0, heard: this.sim.tick, voice: null, orders: [] };
    link.onMessage = (text) => this.read(client, text);
    link.onFast = (buffer) => this.readFast(client, buffer);
    link.onClose = () => this.drop(client);
    this.clients.push(client);
    return client;
  }

  read(client, text) {
    let msg;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    client.heard = this.sim.tick;
    if (msg.k === 'hello') return this.greet(client, msg);
    if (!client.player) return;
    if (msg.k === 'cmd') {
      client.orders.push({ c: msg.c, n: msg.n, until: this.sim.tick + PATIENCE });
      this.obey(client);
    } else if (msg.k === 'bye') this.drop(client);
  }

  // Commands and steps travel on two lines. A command waits until the steps that were taken
  // before it are here, or whoever runs up to a friend and presses E is still too far away.
  obey({ orders, player }) {
    const { sim } = this;
    while (orders.length && (player.lastSeq >= orders[0].n || sim.tick > orders[0].until || sim.paused)) sim.command(player, orders.shift().c);
  }

  greet(client, msg) {
    if (client.player) return;
    if (msg.v !== PROTOCOL) return this.deny(client, 'version');
    const twin = this.clients.find((c) => c !== client && c.player?.id === msg.id);
    if (twin?.local) msg.id += '-guest'; // a second window in the host's own browser
    else if (twin) this.drop(twin); // the same person came back before the old line was noticed dead
    client.hello = msg;
    this.seat(client);
    this.tellSeats();
  }

  seat(client) {
    const msg = client.hello;
    const { playerList } = this.sim;
    const known = playerList.some((p) => p.id === msg.id);
    if (!known && playerList.length >= MAX_PLAYERS && !this.takeOver(msg, client.local)) return this.deny(client, 'full');
    client.player = this.sim.join({ id: String(msg.id), name: cleanName(msg.name), look: msg.look ?? {} });
    client.voice = msg.voice ?? null;
    if (client.local) this.sim.hostIndex = client.player.index;
    // Changes up to now go to the others first, so nobody hears them twice.
    this.flush(client);
    client.link.send(JSON.stringify({ ...this.replicator.full(client.player), started: this.started, seats: this.seats() }));
    client.ready = true;
  }

  // All four tents are taken, but somebody is away. Whoever knocks may have a new browser, or be
  // a new friend, so they get that tent with all that is in it: the one with their name first.
  takeOver({ id, name }, local) {
    const away = this.sim.playerList.filter((p) => !p.online);
    const first = local ? this.sim.hostIndex : -1;
    const p = away.find((o) => o.name === cleanName(name)) ?? away.find((o) => o.index === first) ?? away[0];
    if (p) p.id = String(id);
    return !!p;
  }

  // Packs for another trip while everybody still sits in the lobby.
  setup({ options = {}, save = null } = {}) {
    if (this.started) return;
    const there = this.clients.filter((c) => c.player);
    for (const c of there) Object.assign(c, { player: null, ready: false, turn: 0, sentTick: 0, orders: [] });
    this.sim = save ? restore(save) : new Sim(options);
    this.replicator = new Replicator(this.sim);
    for (const c of there) {
      c.heard = this.sim.tick;
      this.seat(c);
    }
    this.tellSeats();
  }

  deny(client, why) {
    client.link.send(JSON.stringify({ k: 'deny', why }));
    setTimeout(() => client.link.close(), 400);
    this.clients = this.clients.filter((c) => c !== client);
  }

  drop(client) {
    if (!this.clients.includes(client)) return;
    this.clients = this.clients.filter((c) => c !== client);
    if (client.player) this.sim.leave(client.player);
    client.link.close();
    this.tellSeats();
  }

  // Who can be called for a voice line, by player.
  seats() {
    return this.clients.filter((c) => c.player).map((c) => ({ index: c.player.index, voice: c.voice }));
  }

  tellSeats() {
    this.broadcast(JSON.stringify({ k: 'seats', seats: this.seats() }));
    this.onChange?.();
  }

  broadcast(text) {
    for (const c of this.clients) if (c.ready) c.link.send(text);
  }

  readFast(client, buffer) {
    if (!client.player) return;
    client.heard = this.sim.tick;
    let packet;
    try {
      packet = decodeInputs(buffer);
    } catch {
      return;
    }
    for (const input of packet.inputs) this.sim.input(client.player, input);
    client.loud = packet.loud;
  }

  start() {
    this.started = true;
    this.broadcast(JSON.stringify({ k: 'start' }));
  }

  // One step of the game. The caller keeps the time, see clock.js.
  tick() {
    this.beforeTick?.();
    const { sim } = this;
    if (this.started) {
      for (const c of this.clients) if (c.player) sim.loudness(c.player, c.loud ?? 0);
      sim.step();
      for (const c of [...this.clients]) if (c.player) this.obey(c);
    } else sim.tick++;
    this.flush();
    for (const c of this.clients) {
      if (!c.ready) continue;
      if (c.local || sim.tick % SNAPSHOT_EVERY === 0) c.link.sendFast(encodeSnapshot(sim, c.player, c));
      if (!c.local && sim.tick - c.heard > SILENCE) this.drop(c);
    }
    if (sim.wantSave) this.save();
  }

  flush(except = null) {
    const update = this.replicator.collect();
    if (!update) return;
    for (const c of this.clients) if (c.ready && c !== except) c.link.send(forPlayer(update, c.player.index));
  }

  save() {
    this.sim.wantSave = false;
    this.onSave?.(serialize(this.sim));
  }

  stop() {
    this.broadcast(JSON.stringify({ k: 'bye' }));
    for (const c of this.clients) c.link.close();
    this.clients = [];
  }
}

