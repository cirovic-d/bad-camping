import { Host } from '../net/host.js';
import { Client } from '../net/client.js';
import { loopback, slowLink } from '../net/links.js';
import { TickClock, startWorkerPump } from '../net/clock.js';
import { openParty, joinParty } from '../net/peer.js';
import { loadPhysics } from '../sim/physics.js';

// One trip, from the first knock to going home. The host's page runs the simulation and a
// client like everybody else's; a guest's page runs only the client.

const SILENCE = 7; // seconds without a word from the host

export class Session {
  constructor(me) {
    this.me = me; // id, name, look
    this.controls = { mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, sel: 6, selN: 0 };
    this.gather = null; // fills the controls once per tick
    this.onEnd = null; // the line went dead, with a reason
    this.afterTick = null;
    this.host = null;
    this.peer = null;
    this.code = '';
    this.over = false;
  }

  // options: difficulty, friendlyFire, mods, seed. party: let friends in.
  static async host({ me, options, save, party, server, slow, onSave }) {
    await loadPhysics();
    const s = new Session(me);
    s.host = new Host({ options, save });
    s.host.onSave = onSave;
    const [near, far] = loopback();
    s.host.accept(near, true);
    s.setClient(new Client(far, { delay: 1.5 }));
    s.host.beforeTick = () => s.step();
    if (party) await s.openDoor(server, slow);
    s.client.hello({ ...me, voice: s.peer?.id ?? null });
    s.run(() => s.host.tick());
    return s;
  }

  // Without the introduction server nobody can come, but the trip goes on.
  async openDoor(server, slow) {
    try {
      const { code, peer } = await openParty({ server, onLink: (link) => this.host.accept(slow ? slowLink(link, slow) : link) });
      this.code = code;
      this.peer = peer;
    } catch (e) {
      this.offline = e.message;
    }
  }

  static async join({ me, code, server, slow }) {
    const { peer, link } = await joinParty({ code, server });
    const s = new Session(me);
    s.peer = peer;
    s.code = code;
    s.setClient(new Client(slow ? slowLink(link, slow) : link));
    const ready = new Promise((done, fail) => {
      s.client.on('ready', done);
      s.client.on('denied', (why) => fail(new Error(why)));
      s.client.on('lost', () => fail(new Error('failed')));
      setTimeout(() => fail(new Error('failed')), 12000);
    });
    s.client.hello({ ...me, voice: peer.id });
    s.run(() => s.step());
    try {
      await ready;
    } catch (e) {
      s.leave();
      throw e;
    }
    s.client.on('lost', () => s.end('failed'));
    s.client.on('hostLeft', () => s.end('hostLeft'));
    return s;
  }

  setClient(client) {
    this.client = client;
    this.command = (c, data) => client.command(c, data);
  }

  get hosting() {
    return !!this.host;
  }

  step() {
    this.gather?.(this.controls);
    this.client.tick(this.controls);
    this.afterTick?.(this.controls);
    if (!this.host && this.client.quiet > SILENCE) this.end('hostLeft');
  }

  run(tick) {
    this.clock = new TickClock(tick);
    this.stopPump = startWorkerPump(() => this.clock.pump());
    this.goodbye = () => this.leave();
    this.hidden = () => document.hidden && this.host?.started && this.host.save();
    window.addEventListener('pagehide', this.goodbye);
    // A closing page may not get another chance to write.
    document.addEventListener('visibilitychange', this.hidden);
  }

  // Called for every drawn frame. Returns how far between two ticks the picture is.
  frame(dt) {
    this.clock.pump();
    const alpha = this.clock.alpha();
    this.client.sample(alpha);
    this.client.predictor.settle(dt);
    return alpha;
  }

  start() {
    this.host.start();
  }

  // Whoever is alone may stop the time to look at the signpost. With friends it runs on.
  rest(yes) {
    this.clock.resting = yes && this.host ? () => this.host.clients.length < 2 : null;
  }

  end(reason) {
    if (this.over) return;
    this.leave();
    this.onEnd?.(reason);
  }

  leave() {
    if (this.over) return;
    this.over = true;
    window.removeEventListener('pagehide', this.goodbye);
    document.removeEventListener('visibilitychange', this.hidden);
    this.stopPump?.();
    if (this.host) {
      if (this.host.started) this.host.save();
      this.host.stop();
    } else this.client.bye();
    const { peer } = this;
    setTimeout(() => peer?.destroy(), 400);
  }
}
