import { Host } from '../../src/net/host.js';
import { Client } from '../../src/net/client.js';
import { loopback, slowLink } from '../../src/net/links.js';
import { Rng } from '../../src/sim/rng.js';

// A host and several clients in one process. They talk over the real protocol, on lines
// that are as slow and as forgetful as asked. Time only moves when somebody calls tick.

const TICK = 1000 / 30;

export class Party {
  constructor({ options = {}, save = null, players = 4, delay = 0, loss = 0, seed = 1 } = {}) {
    this.time = 0;
    this.post = []; // packets on their way
    this.line = { delay, jitter: delay * 0.2, loss };
    this.dice = new Rng(seed);
    this.host = new Host({ options, save });
    this.campers = [];
    for (let i = 0; i < players; i++) this.join(`camper-${i}`, i === 0);
    this.host.start();
    this.run(1);
  }

  get sim() {
    return this.host.sim;
  }

  // The first one plays on the host's own page, where nothing is ever late.
  join(id, local = false) {
    const [near, far] = loopback();
    this.host.accept(local ? near : this.slow(near), local);
    const client = new Client(local ? far : this.slow(far), local ? { delay: 1.5 } : {});
    const controls = { mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, sel: 6, selN: 0 };
    const camper = { id, client, controls };
    this.campers = [...this.campers.filter((c) => c.id !== id), camper];
    client.hello({ id, name: id, look: {} });
    return camper;
  }

  slow(link) {
    if (!this.line.delay && !this.line.loss) return link;
    return slowLink(link, {
      ...this.line, random: () => this.dice.next(), now: () => this.time,
      later: (fn, ms) => this.post.push({ at: this.time + ms, fn }),
    });
  }

  tick() {
    this.time += TICK;
    const due = this.post.filter((m) => m.at <= this.time).sort((a, b) => a.at - b.at);
    if (due.length) this.post = this.post.filter((m) => m.at > this.time);
    for (const m of due) m.fn();
    for (const { client, controls } of this.campers) client.tick(controls);
    this.host.tick();
    for (const { client } of this.campers) client.sample(1);
  }

  run(seconds) {
    for (let i = 0; i < seconds * 30; i++) this.tick();
  }
}
