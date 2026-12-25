import { ITEMS } from '../../src/data/items.js';
import { dirX, dirZ } from '../../src/sim/math.js';
import { maxHp } from '../../src/sim/players.js';
import { Body, isFood } from './body.mjs';
import { Fighter } from './fighter.mjs';
import { attacker, skirmish } from './hunt.mjs';
import { inHut, leaveHut } from './chores.mjs';

// One test camper from morning to morning. What to do next comes from the team's plan. What
// cannot wait (a creature, a wolf, a friend on the ground) interrupts it.

const JOIN = 75; // metres from which a camper gets drawn into a fight

export class Camper extends Body {
  constructor(sim, p, team, { seed = 1, care = 0.6, human = false } = {}) {
    super(sim, p, seed);
    this.team = team;
    this.care = care;
    this.human = human;
    this.skip = new Set(); // things and animals not worth another try
    this.shunned = [];
    this.fighter = null;
    this.job = null; // the generator that is running
    this.doing = '';
    this.before = p.state;
    this.stateT = 0;
    this.helping = null;
  }

  shun(id, seconds) {
    this.skip.add(id);
    this.shunned.push({ id, until: this.sim.tick + seconds * 30 });
  }

  step() {
    const { p, sim } = this;
    if (!p.online) return;
    if (p.state !== this.before) this.stateChanged();
    if (sim.tick % 60 === 0) this.forgive();
    if (p.state === 'down') this.lieThere();
    else if (p.state === 'bed') this.lieInBed();
    else if (p.state === 'inside') this.fight();
    else if (p.state === 'up' && !this.urgent()) this.advance();
    this.send();
  }

  // Whoever has something else to do gets up again.
  lieInBed() {
    if (this.doing === 'sleeps') this.advance();
    else if (this.sim.tick % 30 === 0) this.say({ c: 'wake' });
  }

  forgive() {
    const { tick } = this.sim;
    this.shunned = this.shunned.filter((s) => s.until > tick || !this.skip.delete(s.id));
  }

  stateChanged() {
    const { state } = this.p;
    // After falling over a person picks up where they left off. After worse they think again.
    if (['down', 'dead'].includes(state) || (state === 'up' && this.before !== 'tumble')) this.drop();
    this.before = state;
  }

  drop() {
    this.job = null;
    this.helping = null;
    this.warned = 0;
    if (this.p.hold) this.say({ c: 'unhold' });
  }

  advance() {
    this.job ??= this.live();
    this.job.next();
  }

  *live() {
    for (;;) {
      const job = this.team.next(this);
      const from = this.sim.tick;
      for (let r = job.next(); !r.done; r = job.next()) {
        yield;
        if (this.sim.tick > from + 600 * 30) break;
      }
      // People stop between two things to talk and look around. And when nothing came of an
      // idea, everybody takes a breath before the next one.
      yield* this.wait(this.took(0.1, 5) + (this.sim.tick < from + 10 ? 1 : 0));
    }
  }

  // Alone the last strength may be enough to get up again.
  lieThere() {
    const { p } = this;
    if (p.soloRevives <= 0 || this.sim.playerList.filter((o) => o.online).length > 1) return;
    if (!p.hold) this.say({ c: 'hold', kind: 'self' });
    this.press('INTERACT');
  }

  // What cannot wait. True when it took this tick.
  urgent() {
    const { sim } = this;
    if (sim.boss && sim.boss.act !== 'dying') {
      if (this.dist(sim.boss) < JOIN) return this.fight();
      if (!sim.boss.shunned) return this.runToBattle();
    } else if (this.fighter) {
      this.fighter = null;
      this.drop();
    }
    if (this.p.hold?.kind === 'help' || this.p.hold?.kind === 'revive') return false;
    const foe = attacker(this);
    if (foe) {
      if (this.p.carry) this.say({ c: 'drop' });
      this.wayToBattle = null;
      this.interrupted = true;
      skirmish(this, foe);
      return true;
    }
    if (this.interrupted) {
      this.interrupted = false;
      this.drop();
    }
    return this.helpFriend() || this.eatIfHurt();
  }

  fight() {
    this.wayToBattle = null;
    this.eating = null;
    if (!this.fighter) {
      // After every lost fight people know a creature's habits a little better.
      const learned = 0.08 * (this.team.lost[this.sim.boss.type] ?? 0);
      this.fighter = new Fighter(this, { care: Math.min(0.98, this.care + learned) });
      this.fighter.crew = this.team.campers.map((c) => c.fighter).filter(Boolean);
      for (const f of this.fighter.crew) f.crew = [...this.fighter.crew, this.fighter];
      this.fighter.startCounting();
      this.team.fought(this);
      if (this.p.carry) this.say({ c: 'drop' });
    }
    this.fighter.step();
    return true;
  }

  runToBattle() {
    const { boss } = this.sim;
    this.wayToBattle ??= this.walk(boss.x, boss.z, { near: JOIN * 0.6, patience: 60 });
    if (this.wayToBattle.next().done) this.wayToBattle = null;
    return true;
  }

  helpFriend() {
    if (!this.helping) {
      const friend = this.team.campers.find((c) => c !== this && c.p.online && c.p.state === 'down' && this.dist(c) < 60 && !this.team.campers.some((o) => o !== this && o.helping?.p === c.p));
      if (!friend) return false;
      this.helping = { p: friend.p, routine: this.help(friend.p) };
    }
    if (this.helping.routine.next().done) this.helping = null;
    return true;
  }

  *help(friend) {
    yield* this.walk(friend.body.x, friend.body.z, { near: 1.7, patience: 40, until: () => friend.state !== 'down' });
    if (friend.state === 'down') yield* this.hold('help', friend.index + 1, 4, () => friend.state === 'down');
  }

  eatIfHurt() {
    const { p } = this;
    if (this.eating) {
      if (this.eating.next().done) this.eating = null;
      return true;
    }
    if (p.hp > maxHp(this.sim) * 0.55 || this.sim.tick % 30) return false;
    const slot = this.slotOf(isFood);
    if (slot < 0) return false;
    this.eating = this.eat(slot);
    return true;
  }

  // The path finder knows nothing about the hut's narrow door.
  *walk(x, z, how) {
    if (inHut(this.sim, this) && !inHut(this.sim, { x, z })) yield* leaveHut(this);
    return yield* super.walk(x, z, how);
  }

  // A point a few steps away from something, on ground a person can stand on.
  besides(at, r) {
    for (let i = 0; i < 16; i++) {
      const a = this.p.index * 1.7 + (i * 6.283) / 16;
      const x = at.x + dirX(a) * r;
      const z = at.z + dirZ(a) * r;
      if (this.nav.open(x, z) && this.sim.world.waterDepth(x, z) < 0.6 && this.nav.room(x, z) > 0.6) return { x, z };
    }
    return { x: at.x + 2, z: at.z + 2 };
  }

  holds(kind) {
    return this.slotOf((s) => ITEMS[s.type].kind === kind);
  }
}
