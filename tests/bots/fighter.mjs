import { BOSSES } from '../../src/data/bosses.js';
import { WEAPONS, BAYONET, gunStats } from '../../src/data/weapons.js';
import { ITEMS } from '../../src/data/items.js';
import { KNIFE } from '../../src/sim/inventory.js';
import { falloff } from '../../src/sim/gunstate.js';
import { dirX, dirZ } from '../../src/sim/math.js';
import { raycastWorld } from '../../src/sim/world/raycast.js';
import { eyeHeight } from '../../src/sim/players.js';
import { snap, threatsFrom, jumpable, LAG, LAG_TICKS } from './danger.mjs';
import { isFood, isMeat } from './body.mjs';

// Fights a creature the way an average person would on a first meeting. It sees everything a
// third of a second late and sends four shots out of ten past the target. It does not know an
// attack before it has met it once, decides where to run only a few times a second and does
// not shoot while sprinting. Average people are not all alike: `care` from 0 to 1 says how
// often it overlooks a warning or a chance later on, and how well it judges distances and
// moments.

const RANGE = { rabbit: 11, frog: 9, deer: 13, bear: 11, owl: 9, rade: 11 };
const HURRY = 0.27; // fastest a hand clicks, in seconds

export class Fighter {
  constructor(body, { miss = 0.4, care = 0.6 } = {}) {
    this.me = body;
    this.miss = miss;
    this.sloppy = 1 - care;
    this.overlook = 0.75 * this.sloppy ** 1.5;
    this.planEvery = Math.round(5 + 6 * this.sloppy); // ticks
    this.film = [];
    this.seenActs = 0;
    this.met = new Set();
    this.asleep = false; // did not notice that the weak spot is open
    this.blind = false;
    this.judge = 1;
    this.plan = null;
    this.side = body.rng.chance(0.5) ? 1 : -1;
    this.shot = null;
    this.busy = null; // a routine that takes both hands: eating, helping
    this.jumpAt = 0;
    this.clear = true;
    this.lured = 0;
  }

  // Keeps the last moments in mind. Returns the picture from LAG ago.
  watch() {
    const { sim } = this.me;
    this.film.push(snap(sim.boss));
    if (this.film.length > LAG_TICKS) this.film.shift();
    const seen = this.film[0];
    if (seen && seen.acts !== this.seenActs) {
      this.seenActs = seen.acts;
      this.blind = !this.met.has(seen.act) || this.me.rng.chance(this.overlook);
      this.met.add(seen.act);
      this.asleep = this.me.rng.chance(0.55 * this.sloppy);
      this.jumpAt = 0.33 + this.me.rng.range(-1, 1) * (0.06 + 0.18 * this.sloppy);
      this.judge = 1 + this.me.rng.range(-0.4, 0.12) * this.sloppy;
    }
    return seen;
  }

  // One tick of the fight.
  step() {
    const { me } = this;
    const { p, sim } = me;
    const seen = this.watch();
    if (!seen || seen.act === 'intro' || seen.act === 'dying') return this.stroll(seen);
    if (p.state === 'inside') return this.stabInside();
    const threats = threatsFrom(seen, this.blind, this.judge);
    this.feet(seen, threats);
    if (this.busy) {
      const hurry = threats.some((t) => t.hits(() => p.body));
      if (hurry && this.busy.kind !== 'help') this.busy = null;
      else if (this.busy.routine.next().done) this.busy = null;
      if (this.busy) return;
    }
    const pause = this.needs(seen, threats);
    if (pause) {
      this.busy = pause;
      return;
    }
    if (sim.tick % 6 === p.index) this.clear = this.sees(this.target(seen));
    this.shoot(seen);
  }

  stroll(seen) {
    const at = seen ?? this.me.sim.boss;
    if (!at) return;
    this.me.lookAt(at.x, at.y + 1.5, at.z);
    if (this.me.dist(at) < 9) this.me.head(this.me.x * 2 - at.x, this.me.z * 2 - at.z);
  }

  stabInside() {
    const { me } = this;
    this.busy = null;
    if (me.sim.tick % 15 < 7) me.press('FIRE');
  }

  // ---- feet

  feet(seen, threats) {
    const { me } = this;
    const { body } = me.p;
    const low = jumpable(threats);
    if (low !== null && low < this.jumpAt && low > 0.05 && body.ground && threats.some((t) => t.low && t.hits(() => body))) me.press('JUMP');
    if (!this.plan || me.sim.tick >= this.plan.until) this.plan = this.think(seen, threats);
    const { dir, sprint, crouch } = this.plan;
    if (!dir || (this.busy && this.busy.still && !this.plan.danger)) return;
    me.go = dir;
    if (sprint) me.press('SPRINT');
    if (crouch) me.press('CROUCH');
  }

  think(seen, threats) {
    const { me } = this;
    const { x, z } = me;
    const { rng } = me;
    if (rng.chance(0.08)) this.side = -this.side;
    const tired = me.p.body.tired || me.p.body.stamina < 0.1;
    const want = this.wantedRange(seen);
    const hush = !this.blind && (seen.act === 'eyes' || seen.act === 'dive');
    let best = null;
    // Under attack nobody changes their mind twice a second.
    const last = threats.some((t) => t.hits(() => me.p.body)) ? this.plan?.dir : null;
    const options = [[0, 0, 0]];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      options.push([Math.cos(a), Math.sin(a), hush ? 1.8 : 3.6]);
      if (!tired && !hush) options.push([Math.cos(a), Math.sin(a), 5.3]);
    }
    for (const [ux, uz, speed] of options) {
      const where = (t) => {
        const run = Math.max(0, t - 0.12) * speed;
        return { x: x + ux * run + me.p.body.vx * Math.min(t, 0.12), y: me.p.body.y, z: z + uz * run + me.p.body.vz * Math.min(t, 0.12) };
      };
      if (speed && !me.nav.clear(x, z, x + ux * 1.6, z + uz * 1.6)) continue;
      let score = rng.range(0, 0.8);
      let danger = 0;
      for (const t of threats) {
        const near = t.hits(where) ? 1 : t.hits(where, 0.5) ? 0.35 : 0;
        danger += near * t.damage * (t.low ? 0.5 : 1);
      }
      score -= danger;
      if (last) score += (ux * last.x + uz * last.z) * 4;
      const at = where(0.7);
      const d = Math.hypot(at.x - seen.x, at.z - seen.z);
      score -= Math.abs(d - want) * 0.35 + Math.max(0, d - want - 6) * 0.8;
      if (d < BOSSES[seen.type].radius + 1.6 && want > 4) score -= 5;
      // Circling is the natural thing to do.
      const across = ((at.x - x) * (seen.z - z) - (at.z - z) * (seen.x - x)) / (Math.hypot(seen.x - x, seen.z - z) || 1);
      score += across * this.side * 0.4;
      if (seen.weak) score += 3 * ((at.x - seen.x) * dirX(seen.yaw) + (at.z - seen.z) * dirZ(seen.yaw)) / (d || 1);
      if (me.sim.world.waterDepth(at.x, at.z) > 0.9) score -= 6;
      // Nobody likes to be driven into a corner.
      score += Math.min(0, me.nav.room(x + ux * 4, z + uz * 4) - 0.75) * 12;
      if (speed > 4) score -= danger ? 0 : 1.2;
      if (!best || score > best.score) best = { score, dir: speed ? { x: ux, z: uz } : null, sprint: speed > 4, danger };
    }
    if (!best) best = { dir: null, sprint: false, danger: 0 };
    return { ...best, crouch: hush, until: me.sim.tick + this.planEvery };
  }

  wantedRange(seen) {
    if (this.wantsKnife(seen)) return seen.weak ? 1.4 : 6;
    const gun = this.me.p.slots[this.gunSlot(seen)];
    const near = gun?.type === 'shotgun' ? 7 : RANGE[seen.type];
    return near;
  }

  // ---- hands

  wantsKnife() {
    return !this.me.guns().some(({ s }) => this.me.ammoFor(s) > 0);
  }

  // The gun that does most from here, judged like a person would: by its usual effect.
  gunSlot(seen) {
    const { me } = this;
    const d = Math.hypot(seen.x - me.x, seen.z - me.z);
    let best = -1;
    let bestV = 0;
    for (const { s, i } of me.guns()) {
      if (me.ammoFor(s) <= 0) continue;
      const g = gunStats(s);
      const cycle = g.mag * Math.max(g.rate, g.auto ? 0 : HURRY) + g.reload;
      let v = (g.damage * g.pellets * g.mag * falloff(g, d)) / cycle;
      if (s.type === 'shotgun' && d > 11) v *= 0.3;
      if (i === me.sel) v *= 1.35;
      if (v > bestV) {
        best = i;
        bestV = v;
      }
    }
    return best;
  }

  target(seen) {
    const def = BOSSES[seen.type];
    const part = seen.weak && !this.asleep ? 'weak' : 'body';
    const [up, forward, side, r] = def.spheres.find((s) => s[4] === part);
    const fx = dirX(seen.yaw);
    const fz = dirZ(seen.yaw);
    const before = this.film[Math.max(0, this.film.length - 1 - LAG_TICKS)] ?? seen;
    const vx = this.speed ? (seen.x - this.speed.x) / this.speed.dt : 0;
    const vz = this.speed ? (seen.z - this.speed.z) / this.speed.dt : 0;
    if (before && me_tick(this) % 4 === 0) this.speed = { x: seen.x, z: seen.z, dt: 4 / 30 };
    const k = Math.hypot(vx, vz) < 22 ? LAG : 0;
    return { x: seen.x + fx * forward - fz * side + vx * k, y: seen.y + up * seen.stance, z: seen.z + fz * forward + fx * side + vz * k, r };
  }

  sees(at) {
    const { me } = this;
    const y = me.p.body.y + eyeHeight(me.p);
    const dx = at.x - me.x;
    const dy = at.y - y;
    const dz = at.z - me.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    const hit = raycastWorld(me.sim.world, me.x, y, me.z, dx / d, dy / d, dz / d, d);
    return !hit.hit || hit.t > d - at.r - 0.3;
  }

  shoot(seen) {
    const { me } = this;
    const { p } = me;
    const at = this.target(seen);
    me.lookAt(at.x, at.y, at.z);
    if (seen.hidden || seen.act === 'eyes' || (seen.act === 'dive' && !this.blind) || !this.clear) return this.reloadIfQuiet();
    if (this.wantsKnife(seen)) return this.stabIt(seen, at);
    if (this.plan?.sprint) return;
    if ((!seen.weak || this.asleep) && this.saving()) return this.reloadIfQuiet();
    const slot = this.gunSlot(seen);
    if (slot < 0 || !me.hand(slot)) return;
    const stack = p.slots[slot];
    const g = gunStats(stack);
    const d = Math.hypot(at.x - me.x, at.z - me.z);
    if (d > 3 && g.zoom && !this.plan?.sprint && p.gun.reload <= 0) me.press('ALT');
    if (p.gun.reload > 0) return;
    if (stack.mag <= 0) return this.pull(0.3);
    if (d > 45 || me.aimError(at) > Math.max(0.02, (at.r / Math.max(1, d)) * 0.85)) return;
    if (g.auto) this.burst(at, d, g);
    else if (this.pull(Math.max(g.rate, HURRY))) this.perhapsMiss(at, d, g);
  }

  // Once the pouch gets lighter than the creature, bullets are kept for the soft spots.
  saving() {
    const { me } = this;
    const rounds = me.guns().reduce((n, { s }) => n + me.ammoFor(s) * WEAPONS[s.type].damage * WEAPONS[s.type].pellets, 0);
    this.full ??= rounds;
    const boss = me.sim.boss;
    return rounds / this.full < (boss.hp / boss.maxHp) * 0.9 + 0.1;
  }

  reloadIfQuiet() {
    const { me } = this;
    const stack = me.p.slots[me.p.sel];
    if (!stack || !WEAPONS[stack.type]) return;
    const g = gunStats(stack);
    if (stack.mag < g.mag * 0.6 && me.p.gun.reload <= 0 && me.sim.tick % 3 === 0) me.press('RELOAD');
  }

  // Clicks once, if the finger has rested long enough.
  pull(every) {
    const { me } = this;
    if (me.sim.tick < (this.nextPull ?? 0)) return false;
    this.nextPull = me.sim.tick + Math.ceil(every * 30) + me.rng.int(0, 2);
    me.press('FIRE');
    return true;
  }

  burst(at, d, g) {
    const { me } = this;
    me.press('FIRE');
    if (me.p.gun.cool <= 1 / 30) this.perhapsMiss(at, d, g);
  }

  // Misses are part of the job description: four in ten shots go past the creature.
  perhapsMiss(at, d, g) {
    const { me } = this;
    const own = me.sim.perPlayer[me.p.index] ?? {};
    const shots = (own.shots ?? 0) - (this.shotsBefore ?? 0);
    const missed = (own.missed ?? 0) - (this.missedBefore ?? 0);
    const rate = shots > 5 ? missed / shots : this.miss;
    if (!me.rng.chance(this.miss + (this.miss - rate) * 1.5)) return;
    const wide = Math.atan2(2.6, Math.max(2, d)) + (g.spread * Math.PI) / 180;
    me.flick = { yaw: (me.rng.chance(0.5) ? 1 : -1) * wide, pitch: wide * 0.6 };
  }

  startCounting() {
    const own = this.me.sim.perPlayer[this.me.p.index] ?? {};
    this.shotsBefore = own.shots ?? 0;
    this.missedBefore = own.missed ?? 0;
  }

  stabIt(seen, at) {
    const { me } = this;
    if (!me.hand(KNIFE)) return;
    if (Math.hypot(at.x - me.x, at.z - me.z) < BAYONET.range + at.r * 0.7) this.pull(BAYONET.rate + 0.1);
  }

  // ---- needs: food, friends, and a piece of meat for the bear

  needs(seen, threats) {
    const { me } = this;
    const { p, sim } = me;
    if (threats.some((t) => t.t < 1.2 && t.hits(() => p.body))) return null;
    const friend = this.fallen();
    if (friend && this.quietEnough(seen, friend)) return { kind: 'help', routine: this.help(friend) };
    const food = me.slotOf(isFood);
    if (p.hp < 48 && food >= 0) return { kind: 'eat', routine: me.eat(food) };
    if (seen.type === 'bear' && !seen.weak && sim.tick > this.lured && me.dist(seen) < 13 && me.dist(seen) > 5) {
      const meat = me.slotOf((s) => isMeat(s) && s.st !== 'cooked');
      if (meat >= 0) {
        this.lured = sim.tick + 20 * 30;
        return { kind: 'lure', routine: this.toss(meat, seen) };
      }
    }
    if (seen.type === 'owl' && sim.tick > this.lured) {
      const toy = me.slotOf((s) => (ITEMS[s.type].noise ?? 0) >= 9);
      if (toy >= 0) {
        this.lured = sim.tick + 15 * 30;
        const a = me.rng.next() * 6.28;
        return { kind: 'lure', routine: this.toss(toy, { x: me.x + Math.cos(a) * 14, y: seen.y, z: me.z + Math.sin(a) * 14 }) };
      }
    }
    return null;
  }

  fallen() {
    const { me } = this;
    let best = null;
    for (const o of me.sim.playerList) {
      if (o === me.p || !o.online || o.state !== 'down' || o.helper?.sim === null) continue;
      if (this.crew?.some((f) => f !== this && f.busy?.kind === 'help' && f.busy.whom === o)) continue;
      const d = me.dist(o.body);
      if (!best || d < best.d) best = { o, d };
    }
    return best?.d < 30 ? best.o : null;
  }

  quietEnough(seen, friend) {
    if (seen.target === this.me.p.index && !seen.weak && this.me.dist(seen) < 9) return false;
    return Math.hypot(friend.body.x - seen.x, friend.body.z - seen.z) > 5 || seen.weak || friend.timer < 15;
  }

  *help(friend) {
    const { me } = this;
    this.busy = { ...this.busy, whom: friend };
    for (let i = 0; i < 30 * 12 && friend.state === 'down'; i++) {
      if (me.dist(friend.body) > 1.9) {
        me.head(friend.body.x, friend.body.z, 'sprint');
        yield;
        continue;
      }
      if (!me.p.hold && !me.say({ c: 'hold', kind: 'help', id: friend.index + 1 })) return;
      me.go = null;
      me.press('INTERACT');
      yield;
    }
  }

  *toss(slot, at) {
    const { me } = this;
    if (!(yield* me.take(slot))) return;
    for (let i = 0; i < 12; i++) {
      me.lookAt(at.x, at.y + 3.5, at.z);
      yield;
    }
    me.say({ c: 'throw', yaw: me.yaw, pitch: me.pitch, power: 0.6 });
  }
}

const me_tick = (f) => f.me.sim.tick;
