import { ANIMALS } from '../../src/data/animals.js';
import { BOSSES } from '../../src/data/bosses.js';
import { DIFFICULTY, PLAYER_SCALE } from '../../src/data/difficulty.js';
import { ITEMS, itemPrice } from '../../src/data/items.js';
import { PLACES } from '../../src/data/map.js';
import { LEGENDS, LEGEND_IDS, RIDDLES } from '../../src/data/riddles.js';
import { offerPrice } from '../../src/data/shop.js';
import { AMMO, WEAPONS } from '../../src/data/weapons.js';
import { countBait, isBait, nextCall, openRiddles } from '../../src/sim/bait.js';
import { inWindow, isNightAt, timeOfDay } from '../../src/sim/clock.js';
import { nextStory } from '../../src/sim/stories.js';
import { countTrophies } from '../../src/sim/trophies.js';
import { isBig } from '../../src/sim/inventory.js';
import { Rng } from '../../src/sim/rng.js';
import { isFood, isMeat } from './body.mjs';
import * as chores from './chores.mjs';
import { hunt, sweep, nearest } from './hunt.mjs';
import { carryHome, fetch, lastEvening, seekLegend, waitFor } from './trips.mjs';

// What a group of friends would agree on: what to keep, what to sell, what to buy next, when
// to carry the bait out and when to call it a day.

const DAY_RATE = 840 / 720; // game minutes per second
const NIGHT_RATE = 600 / 360;

// When to set out with the bait, in minutes after midnight, so that the hour is not missed.
const SET_OUT = { rabbit: [840, 1150], frog: [930, 1165], deer: [900, 1150], bear: [450, 705], owl: [880, 1150] };
const WISHES = [
  ['pistol', 'sharpen', 'shotgun', 'sniper', 'up_shotgun', 'sharpen2', 'up_sniper', 'up_pistol'],
  ['pistol', 'sharpen', 'uzi', 'rifle', 'up_uzi', 'sharpen2', 'up_rifle'],
];
const LUXURY = new Set(['up_shotgun', 'up_uzi', 'up_rifle', 'up_sniper', 'up_pistol', 'sharpen2']);
const POUCH = { nine: 40, shell: 12, fortyfive: 90, threeoheight: 12, fifty: 6 }; // for everyday hunting

export class Team {
  constructor(sim, { human = false } = {}) {
    this.sim = sim;
    this.human = human;
    this.campers = [];
    this.greedy = false; // turns everything into money and has no ear for stories
    this.swept = {}; // place: day it was searched
    this.looked = new Map(); // point: tick somebody was there
    this.lost = {}; // creature: fights lost
    this.diary = []; // what happened when
    this.taken = new Map(); // thing: camper who fetches it
    this.rng = new Rng(sim.seed + 17);
    this.guesses = {}; // story or page: when it will make sense, and whether the first idea is wrong
    this.milestones = []; // money earned and hours played when a trophy went up
    this.purchases = []; // what was bought when, and how many trophies hung on the post by then
  }

  note(what) {
    this.diary.push({ what, tick: this.sim.tick, minutes: this.sim.minutes, money: this.sim.money });
  }

  // ---- what the stories mean

  // People need a few minutes to work out a story, and three times in ten they get it wrong
  // at first and find out in the evening, in the wrong place.
  guess(id) {
    return (this.guesses[id] ??= { from: this.sim.tick + this.rng.range(60, 240) * 30, wrong: this.rng.chance(0.3) });
  }

  // A torn page read wrongly costs a day as well.
  readPage(id) {
    if (this.guesses[id]) return;
    const g = this.guess(id);
    if (g.wrong) g.from += 18 * 60 * 30;
    g.wrong = false;
  }

  understood(id) {
    if (!this.human) return true;
    const g = this.guess(id);
    return !g.wrong && this.sim.tick >= g.from;
  }

  // Somebody is about to waste an evening.
  mistaken(me, t) {
    if (!this.human || this.campers.some((c) => c !== me && c.doing.startsWith('tries'))) return null;
    return openRiddles(this.sim).find((r) => this.guess(r.id).wrong && this.sim.tick >= this.guess(r.id).from && this.have(r) >= r.count && t >= SET_OUT[r.id][0] && t <= SET_OUT[r.id][1]);
  }

  *tryWrong(me, riddle) {
    const places = Object.keys(PLACES).filter((id) => id !== riddle.spot && !['camp', 'vendor', 'lake', 'swamp'].includes(id));
    const at = PLACES[places[this.rng.int(0, places.length - 1)]];
    yield* me.walk(at.x, at.z, { near: Math.max(3, at.r * 0.6), patience: 120 });
    yield* me.wait(this.rng.range(90, 180));
    this.guesses[riddle.id] = { from: this.sim.tick + 60 * 30, wrong: false };
  }

  // ---- what the stories ask for

  matches(riddle, stack) {
    return isBait(riddle, stack) || (riddle.item === 'spoiled' && ITEMS[stack.type].kind === 'meat' && stack.st === 'raw');
  }

  inPockets(test) {
    return this.campers.reduce((n, c) => n + (c.p.online ? c.count(test) : 0), 0);
  }

  inChests(test) {
    let n = 0;
    for (const [name, box] of Object.entries(this.sim.containers)) if (name.startsWith('chest')) for (const s of box) if (s && test(s)) n += s.n;
    return n;
  }

  have(riddle, test = (s) => this.matches(riddle, s)) {
    return this.inPockets(test) + this.inChests(test) + countBait(this.sim, riddle);
  }

  wants(stack) {
    return !this.greedy && openRiddles(this.sim).some((r) => this.matches(r, stack) && this.have(r) < r.count);
  }

  // Bait that already lies where it should.
  liesRight(t) {
    return openRiddles(this.sim).some((r) => {
      const spot = this.sim.world.baitSpot(r.spot);
      return isBait(r, t.stack) && Math.hypot(t.x - spot.x, t.z - spot.z) < spot.r + 0.6;
    });
  }

  species() {
    const list = [];
    if (this.greedy) return list;
    for (const r of openRiddles(this.sim)) if (this.have(r) < r.count) list.push(r.item === 'spoiled' ? 'boar' : RIDDLES[r.id].species);
    return list;
  }

  // How many of a stack can go.
  spare(me, stack) {
    if (!stack) return 0;
    const def = ITEMS[stack.type];
    if (def.kind === 'weapon' && me.guns().filter(({ s }) => s.type === stack.type).length > 1) return 1; // a second one of the same
    if (def.keep) return 0;
    if (this.greedy) return stack.n;
    if (stack.st === 'cooked') return this.extraFood(me, stack);
    for (const r of openRiddles(this.sim)) {
      if (!this.matches(r, stack)) continue;
      return Math.max(0, Math.min(stack.n, this.have(r) - r.count));
    }
    // A little raw meat is supper.
    if (isMeat(stack) && stack.st === 'raw') return Math.max(0, Math.min(stack.n, me.count((s) => isMeat(s) && s.st !== 'spoiled') - 3));
    return stack.n;
  }

  // Four pieces in two pockets are enough supper for anybody.
  extraFood(me, stack) {
    const plates = me.p.slots.filter((s) => s && isFood(s)).sort((a, b) => b.n - a.n);
    return plates.indexOf(stack) > 1 ? stack.n : Math.max(0, me.count(isFood) - 4);
  }

  // What waits in the chest until its hour comes.
  stashable(stack) {
    return ITEMS[stack.type].kind === 'legend' || this.asked(stack);
  }

  // Is there anything a camper with full pockets could get rid of?
  roomy(me) {
    return me.p.slots.some((s) => s && (this.stashable(s) || this.spare(me, s) > 0));
  }

  // ---- money

  firepower(me) {
    return me.guns().reduce((n, { s }) => n + me.ammoFor(s) * WEAPONS[s.type].damage * WEAPONS[s.type].pellets, 0);
  }

  needed(id) {
    const n = this.campers.length;
    return (BOSSES[id].hp * PLAYER_SCALE[n] * DIFFICULTY[this.sim.difficulty].health * 0.75 * (1 + 0.25 * (this.lost[id] ?? 0))) / n;
  }

  // Enough in the pouches, or at least as much as they hold.
  loaded(me, id) {
    if (!me.guns().length) return false;
    return this.firepower(me) >= this.needed(id) || me.guns().every(({ s }) => me.p.ammo[WEAPONS[s.type].ammo] >= AMMO[WEAPONS[s.type].ammo].max * 0.95);
  }

  ready(id) {
    const here = this.campers.filter((c) => c.p.online);
    return here.every((c) => this.loaded(c, id) && c.count(isFood) >= 1) && this.inPockets(isFood) >= here.length * 2 - 1;
  }

  // Everything they are getting ready for: creatures whose bait is complete, and the last one.
  due() {
    if (this.greedy) return [];
    const ids = openRiddles(this.sim).filter((r) => this.have(r) >= r.count).map((r) => r.id);
    if (this.sim.final.ready && this.sim.endings.first) ids.push('rade');
    return ids;
  }

  // Everybody gets the guns they want first. The smaller things wait while the group saves up.
  wish(me) {
    const saving = !this.campers.some((c) => c.slotOf((s) => s.type === 'sniper') >= 0);
    for (const w of WISHES[me.p.index % 2]) {
      if (saving && LUXURY.has(w)) continue;
      if (w === 'sharpen' ? me.p.sharp < 1 : w === 'sharpen2' ? me.p.sharp < 3 : w.startsWith('up_') ? me.slotOf((s) => s.type === w.slice(3) && !s.up) >= 0 : me.slotOf((s) => s.type === w) < 0) return w.replace('2', '');
    }
    return null;
  }

  // The next thing this camper should buy with the common purse, or null.
  purchase(me) {
    const { sim } = this;
    const price = (id) => offerPrice(id, me.p.sharp) ?? Infinity;
    for (const { s } of me.guns()) {
      const { ammo } = WEAPONS[s.type];
      if (me.p.ammo[ammo] < POUCH[ammo] && sim.money >= price(`ammo_${ammo}`)) return `ammo_${ammo}`;
    }
    for (const id of this.due()) {
      if (this.loaded(me, id)) continue;
      const best = me.guns().map(({ s }) => s.type).filter((g) => me.p.ammo[WEAPONS[g].ammo] < AMMO[WEAPONS[g].ammo].max * 0.95).sort((a, b) => WEAPONS[b].price - WEAPONS[a].price)[0];
      if (best && sim.money >= price(`ammo_${WEAPONS[best].ammo}`)) return `ammo_${WEAPONS[best].ammo}`;
    }
    const mine = this.wish(me);
    if (!mine || me.free < 1) return null;
    const cost = price(mine);
    const others = this.campers.filter((c) => c !== me && c.p.online).map((c) => (this.wish(c) ? offerPrice(this.wish(c), c.p.sharp) ?? Infinity : Infinity));
    if (others.some((o) => o < cost)) return null; // somebody else's turn
    return sim.money >= cost ? mine : null;
  }

  // ---- where to look

  lookout(me, list, types) {
    const { tick } = this.sim;
    if (!this.human) {
      let best = null;
      for (const a of this.sim.animals.values()) {
        if (!types.includes(a.type) || a.gone || me.skip.has(a.id)) continue;
        const d = me.dist(a) + (this.campers.some((c) => c !== me && c.dist(a) < 25) ? 60 : 0);
        if (!best || d < best.d) best = { x: a.x, z: a.z, r: 6, d, id: a.id };
      }
      if (best) return best;
    }
    let best = null;
    for (const at of list) {
      const since = (tick - (this.looked.get(at) ?? -99999)) / 30;
      const score = me.dist(at) + (me.dist(at) < 12 ? 500 : 0) + (since < 260 ? 400 - since : 0) + (this.campers.some((c) => c !== me && c.dist(at) < 30) ? 80 : 0) + me.rng.range(0, 30);
      if (!best || score < best.score) best = { at, score };
    }
    this.looked.set(best.at, tick);
    return best.at;
  }

  // A place nobody has searched today, rather a near one.
  unsearched(me) {
    let best = null;
    for (const id in PLACES) {
      if (id === 'swamp' || id === 'lake' || this.swept[id] === this.sim.day) continue;
      const d = me.dist(PLACES[id]) * me.rng.range(0.8, 1.3);
      if (!best || d < best.d) best = { id, d };
    }
    return best?.id ?? null;
  }

  // ---- the plan

  fought(me) {
    if (this.lastFight === this.sim.boss.id) return;
    this.lastFight = this.sim.boss.id;
    this.foe = this.sim.boss.type;
    this.note(`meets ${this.foe}`);
    this.met = me;
  }

  // What to do now. The first thing on this list that makes sense.
  next(me) {
    const { sim } = this;
    const t = timeOfDay(sim.minutes);
    const night = isNightAt(sim.minutes);
    const say = (doing, job) => {
      me.doing = doing;
      return job;
    };
    if (sim.ending || sim.boss) return say('waits', me.wait(0.5));
    const dead = this.campers.find((c) => c.p.online && c.p.state === 'dead' && !c.p.carriedBy);
    if (dead && !this.campers.some((c) => c !== me && c.doing === `carries ${dead.p.name}`)) return say(`carries ${dead.p.name}`, carryHome(me, dead.p));
    if (me.holds('trophy') >= 0) return say('hangs a trophy', chores.hang(me));
    const relic = this.relic(me);
    if (relic) return say(`fetches ${relic.stack.type}`, fetch(me, relic));
    if (this.hungry(me) && this.inChests(isFood)) return say('takes supper along', chores.unstash(me, isFood, () => me.count(isFood) >= 4));
    const call = nextCall(sim);
    if (call && this.dueSoon(me, call) && this.ready(call.riddle.id)) return say(`waits for ${call.riddle.id}`, waitFor(me, call.riddle));
    if (countTrophies(sim) === 5 && !sim.endings.first) return say('drives home', chores.driveHome(me));
    if (sim.final.ready && sim.endings.first && inWindow(sim.minutes, 1140, 300) && this.ready('rade')) return say('last evening', lastEvening(me));
    const treasure = (s) => ITEMS[s.type].kind === 'legend';
    if (me.slotOf(treasure) >= 0 && !inWindow(sim.minutes, 1140, 300)) return say('hides a treasure', chores.stash(me, treasure));
    const legend = this.legend(me);
    if (legend) return say(`seeks ${legend}`, seekLegend(me, legend));
    if (chores.isOpen(sim) && t < 1185 && this.shouldShop(me, t)) return say('shops', this.shop(me));
    const mistake = this.mistaken(me, t);
    if (mistake) return say(`tries a wrong place for ${mistake.id}`, this.tryWrong(me, mistake));
    const bait = openRiddles(sim).find((r) => this.mayLay(me, r, t));
    if (bait) return say(`lays bait for ${bait.id}`, this.layBait(me, bait));
    if (night || t > 1185) return this.evening(me, t, say);
    if (me.free < 2) {
      if (chores.isOpen(sim) && me.p.slots.some((s) => s && this.spare(me, s) > 0)) return say('sells', this.shop(me));
      if (me.slotOf((s) => this.stashable(s)) >= 0) return say('fills the chest', chores.stash(me, (s) => this.stashable(s)));
    }
    return this.work(me, say);
  }

  // Something a story asked for, no matter how much of it there is already.
  asked(stack) {
    return !this.greedy && openRiddles(this.sim).some((r) => this.matches(r, stack));
  }

  *layBait(me, riddle) {
    const fits = (s) => isBait(riddle, s);
    if (this.inChests(fits)) {
      if (me.free < 2) yield* chores.stash(me, (s) => this.asked(s) && !fits(s));
      yield* chores.unstash(me, fits);
    }
    yield* chores.layDown(me, riddle.spot, fits);
  }

  *shop(me) {
    const { sim } = this;
    if (!(yield* chores.sell(me, (s) => this.spare(me, s)))) return;
    const fresh = nextStory(sim);
    if ((fresh || !sim.vendor.met) && (yield* chores.talk(me))) this.note(`story ${fresh}`);
    for (let i = 0; i < 12; i++) {
      const id = this.purchase(me);
      if (!id || !(yield* chores.buy(me, id))) break;
      this.note(`buys ${id}`);
      this.purchases.push({ id, day: sim.day, minutes: sim.minutes, trophies: countTrophies(sim), tick: sim.tick });
    }
    me.shopped = sim.minutes;
    yield* chores.leaveHut(me);
  }

  shouldShop(me, t) {
    const { sim } = this;
    if (this.campers.some((c) => c !== me && c.doing === 'shops') === false && nextStory(sim)) return true;
    if (sim.minutes - (me.shopped ?? -999) < 45) return false;
    if (this.purchase(me)) return true;
    const value = me.p.slots.reduce((n, s) => n + (s ? itemPrice(s) * this.spare(me, s) : 0), 0);
    return value >= (t > 1080 ? 12 : me.free < 2 ? 40 : 90 + 0.5 * me.dist(PLACES.vendor));
  }

  mayLay(me, r, t) {
    const [from, to] = SET_OUT[r.id];
    if (this.greedy) return false;
    if (t < from || t > to || !this.ready(r.id) || !this.understood(r.id)) return false;
    const fits = (s) => isBait(r, s);
    if (this.have(r, fits) < r.count || countBait(this.sim, r) >= r.count) return false;
    if (me.slotOf(fits) >= 0) return true;
    return this.inChests(fits) > 0 && !this.campers.some((c) => c !== me && c.doing.startsWith('lays'));
  }

  dueSoon(me, call) {
    const { sim } = this;
    const seconds = call.wait / (isNightAt(sim.minutes) ? NIGHT_RATE : DAY_RATE);
    return seconds < me.dist(sim.world.baitSpot(call.riddle.spot)) / 3.4 + 25;
  }

  // Precious things that lie about somewhere.
  relic(me) {
    for (const t of this.sim.things.values()) {
      if (t.kind !== 'item' || t.holder || t.body || me.skip.has(t.id) || this.liesRight(t)) continue;
      const def = ITEMS[t.stack.type];
      if (def.kind === 'weapon' && (me.slotOf((s) => s.type === t.stack.type) >= 0 || !this.forMe(me, t.stack.type))) continue;
      if (!def.keep && !(this.wants(t.stack) && this.sim.day > 1 && me.dist(t) < 90)) continue;
      if (def.kind === 'legend' && this.sim.final.laid.length && !this.sim.final.ready) continue;
      const other = this.taken.get(t.id);
      if (other && other !== me && other.p.state === 'up' && other.doing.startsWith('fetches')) continue;
      if (me.free < 1 && !this.dropWorst(me)) continue;
      this.taken.set(t.id, me);
      return t;
    }
    return null;
  }

  // A gun goes to whoever had it in mind, or to anybody when nobody did.
  forMe(me, type) {
    const wants = (c) => WISHES[c.p.index % 2].includes(type) && c.slotOf((s) => s.type === type) < 0;
    return wants(me) || !this.campers.some((c) => c.p.online && wants(c));
  }

  dropWorst(me) {
    const i = me.slotOf((s) => this.spare(me, s) === s.n && !isBig(s.type));
    if (i < 0) return false;
    me.hand(i);
    me.p.sel = i;
    return me.say({ c: 'drop', all: true });
  }

  legend(me) {
    const { sim } = this;
    if (!sim.pages.out || sim.final.ready || sim.final.won) return null;
    for (const id of LEGEND_IDS) if (sim.pages.found[id]) this.readPage(id);
    for (const id of LEGEND_IDS) {
      if (sim.legendDone[id] || !sim.pages.found[id] || !this.understood(id) || sim.legendGone[id] === Math.floor(sim.minutes / 1440)) continue;
      const { from, to } = LEGENDS[id];
      if (!inWindow(sim.minutes, (from + 1440 - 50) % 1440, to)) continue;
      if (id === 'cerberus' && this.inPockets(isFood) < 3) continue;
      if (id !== 'unicorn' && this.firepower(me) < ANIMALS[id].hp) continue;
      return id;
    }
    return null;
  }

  // Raw meat this camper may cook without robbing the story that wants it spoiled.
  rawFor(me) {
    const raw = me.count((s) => isMeat(s) && s.st === 'raw');
    const bear = openRiddles(this.sim).find((r) => r.item === 'spoiled');
    return bear ? Math.min(raw, Math.max(0, this.have(bear) - bear.count)) : raw;
  }

  // Nobody walks into a fight without something to eat.
  hungry(me) {
    if (me.count(isFood) >= 2) return false;
    return this.due().length > 0;
  }

  // From eight in the evening: owls, if they are wanted, then supper and bed.
  *evening(me, t, say) {
    if (this.rawFor(me) && me.count(isFood) < 4 && me.cooked !== this.sim.day) {
      me.cooked = this.sim.day;
      yield* say('cooks', chores.cook(me));
      return;
    }
    const late = t < 360 || t > 1410;
    if (me.free < 2 && me.slotOf((s) => this.stashable(s)) >= 0) {
      yield* say('fills the chest', chores.stash(me, (s) => this.stashable(s)));
      return;
    }
    if (this.species().includes('owl') && !late && this.firepower(me) > 200) {
      yield* say('hunts owls', hunt(me, ['owl'], 60, () => !this.species().includes('owl')));
      return;
    }
    if (!isNightAt(this.sim.minutes)) {
      yield* say('goes home', chores.goHome(me));
      yield* me.wait(2);
      return;
    }
    yield* say('sleeps', chores.sleep(me));
    yield* me.wait(1);
  }

  // One of the three only shows itself after an afternoon without a shot.
  quiet() {
    const { sim } = this;
    return sim.pages.found.centaur && !sim.legendDone.centaur && inWindow(sim.minutes, LEGENDS.centaur.from - LEGENDS.centaur.quiet - 5, LEGENDS.centaur.to);
  }

  // The daylight hours: what the stories need first, then whatever brings money.
  work(me, say) {
    if (this.quiet()) {
      const near = this.unsearched(me);
      if (this.hungry(me) && this.rawFor(me)) return say('cooks', chores.cook(me));
      if (!near) return say('rests', me.wait(5));
      this.swept[near] = this.sim.day;
      return say(`searches ${near}`, sweep(me, near));
    }
    if (this.hungry(me)) {
      if (this.rawFor(me)) return say('cooks', chores.cook(me));
      return say('hunts for supper', hunt(me, ['rabbit', 'pheasant', 'deer', 'boar', 'frog'], 80, () => this.rawFor(me) > 1));
    }
    const need = this.species().filter((s) => s !== 'owl');
    const armed = this.firepower(me) > 150;
    const foodless = me.count((s) => isMeat(s) && s.st !== 'spoiled') < 3;
    const place = this.unsearched(me);
    // Nobody lives on frog eyes alone.
    const poor = this.wish(me) && this.sim.money < (offerPrice(this.wish(me), me.p.sharp) ?? 0);
    if (need.length && (armed || need[0] === 'frog') && !(place && poor && me.rng.chance(0.5))) return say(`hunts ${need[0]}`, hunt(me, need, 100, () => !this.species().some((s) => need.includes(s))));
    if (armed && (foodless || !place || me.rng.chance(0.45))) return say('hunts', hunt(me, ['deer', 'boar', 'fox', 'pheasant', 'rabbit'], 120));
    if (!place) return say('hunts', hunt(me, ['frog', 'rabbit', 'pheasant'], 90));
    this.swept[place] = this.sim.day;
    return say(`searches ${place}`, sweep(me, place));
  }

  near(me, types) {
    return nearest(me, types);
  }
}

