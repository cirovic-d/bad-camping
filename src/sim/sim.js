import { DIFFICULTY } from '../data/difficulty.js';
import { ANIMALS } from '../data/animals.js';
import { gravityOf } from '../data/mods.js';
import { RIDDLE_IDS } from '../data/riddles.js';
import { START_MONEY } from '../data/shop.js';
import { MAX_PLAYERS } from '../config.js';
import { Rng } from './rng.js';
import { World } from './world/world.js';
import { Physics } from './physics.js';
import { advance, dayNumber, isNightAt } from './clock.js';
import { createPlayer, stepPlayers, queueInput, setLoudness, die, dropLimp, makeLimp } from './players.js';
import { CHEST_SLOTS, COOLER_SLOTS } from './inventory.js';
import { stepThings, wakeAround } from './things.js';
import { stepCarried, releaseCarried, carryMassOf } from './hands.js';
import { stepCombat } from './combat.js';
import { stepHolds } from './interact.js';
import { stepAnimals } from './animals/index.js';
import { fillForest } from './animals/population.js';
import { stepBosses, freeGuest } from './bosses/index.js';
import { newVendor, stepVendor } from './vendor.js';
import { newFire, stepFire } from './fire.js';
import { stepSpoil } from './spoil.js';
import { rollRiddles, rollStoryOrder } from './riddles.js';
import { stepBait } from './bait.js';
import { stepSleep } from './sleep.js';
import { newDay, scatterJunk, rollWeather, stepWeather, stepWipe } from './morning.js';
import { newPages, stepLegends } from './legends.js';
import { newFinal } from './finale.js';
import { endIfWatched } from './endings.js';
import { runCommand } from './actions.js';
import { runLater } from './later.js';

const START_AT = 7 * 60 + 30; // the van arrives at half past seven

// The whole game without a screen. The host steps it 30 times a second.
export class Sim {
  constructor({ seed = 1, difficulty = 'normal', friendlyFire = true, mods = {}, golden = false, empty = false } = {}) {
    this.seed = seed;
    this.rng = new Rng(seed);
    this.difficulty = difficulty;
    this.friendlyFire = friendlyFire;
    this.mods = mods;
    this.world = new World();
    this.physics = new Physics(this.world, gravityOf(mods, 'things'));
    this.tick = 0;
    this.minutes = START_AT;
    this.day = 1;
    this.lastAged = START_AT;
    this.lastShot = 0;
    this.lastId = 9; // 1 to 4 are the players themselves
    this.playerList = [];
    this.hostIndex = 0;
    this.things = new Map();
    this.moving = new Set();
    this.animals = new Map();
    this.containers = {};
    this.events = [];
    this.dirty = new Set();
    this.later = [];
    this.felled = new Set();
    this.remains = false; // whether the first torn body was left beside a path
    this.boss = null;
    this.money = START_MONEY;
    this.fire = newFire();
    this.radio = 0;
    this.vendor = newVendor();
    this.riddles = rollRiddles(this.rng);
    this.storyOrder = rollStoryOrder(this.rng);
    this.baitCount = {};
    this.baitTaken = null;
    this.trophies = Object.fromEntries(RIDDLE_IDS.map((id) => [id, false]));
    this.trophyAt = {};
    this.pages = newPages();
    this.legendDone = {};
    this.legendAt = {};
    this.legendGone = {};
    this.final = newFinal();
    this.golden = golden;
    this.endings = {};
    this.ending = null;
    this.paused = false;
    this.soldJunk = [];
    this.misses = {};
    this.stats = {};
    this.perPlayer = {};
    this.weather = 'clear';
    this.sleepT = 0;
    this.wipeT = 0;
    this.wantSave = false;
    rollWeather(this);
    this.setSolid(this.world.door, false);
    if (!empty) {
      scatterJunk(this);
      fillForest(this);
    }
  }

  newId() {
    this.lastId = this.lastId >= 65000 ? 10 : this.lastId + 1;
    while (this.things.has(this.lastId) || this.animals.has(this.lastId)) this.lastId++;
    return this.lastId;
  }

  // ---- players

  join({ id, name = 'Camper', look = {} }) {
    const known = this.playerList.find((p) => p.id === id);
    if (known) return this.comeBack(known, name, look);
    if (this.playerList.length >= MAX_PLAYERS) return null;
    const index = this.playerList.length;
    const p = createPlayer(this, id, name, look, index);
    p.soloRevives = DIFFICULTY[this.difficulty].soloRevives;
    this.playerList.push(p);
    this.containers[`chest${index}`] = new Array(CHEST_SLOTS).fill(null);
    this.containers[`cooler${index}`] = new Array(COOLER_SLOTS).fill(null);
    this.raiseTent(index);
    this.touch('players');
    this.touch(`box:chest${index}`);
    this.touch(`box:cooler${index}`);
    this.event('joined', { p: index, name });
    return p;
  }

  comeBack(p, name, look) {
    p.online = true;
    p.name = name;
    p.look = look;
    p.lastSeq = 0;
    p.selN = 0;
    p.queue.length = 0;
    p.idle = 0;
    if (p.state === 'bed') p.state = 'up';
    p.warp = (p.warp ?? 0) + 1;
    this.touch('players');
    this.touchInv(p);
    this.event('back', { p: p.index, name });
    return p;
  }

  // A guest who drops out falls asleep where they stand. Their things stay theirs.
  leave(p) {
    if (!p.online) return;
    releaseCarried(this, p);
    if (p.state === 'inside') freeGuest(this);
    if (p.state === 'tumble') dropLimp(this, p);
    if (p.state === 'down') die(this, p);
    if (p.state !== 'dead') p.state = 'up';
    p.online = false;
    p.hold = null;
    p.lantern = false;
    this.touch('players');
    this.event('leftGame', { p: p.index, name: p.name });
    endIfWatched(this);
  }

  raiseTent(i) {
    this.world.setTent(i, true);
  }

  tentUp(i) {
    return i < this.playerList.length;
  }

  playerId = (p) => p.index + 1;
  playerById = (id) => (id >= 1 && id <= 4 ? this.playerList[id - 1] : undefined);

  input(p, input) {
    queueInput(p, input);
  }

  loudness(p, level) {
    setLoudness(this, p, level);
  }

  command(p, command) {
    if (this.paused && command.c !== 'endingOver' && command.c !== 'look') return false;
    return runCommand(this, p, command);
  }

  // ---- bodies of friends

  holdBody(friend, carrier) {
    dropLimp(this, friend);
    friend.carriedBy = carrier;
  }

  releaseBody(friend) {
    const carrier = friend.carriedBy;
    if (!carrier) return;
    carrier.carry = 0;
    friend.carriedBy = null;
    friend.body.vx = carrier.body.vx;
    friend.body.vy = 0;
    friend.body.vz = carrier.body.vz;
    if (friend.state === 'dead') makeLimp(this, friend);
  }

  dropCarried(p) {
    releaseCarried(this, p);
  }

  carryMass(id) {
    return carryMassOf(this, id);
  }

  // ---- the world

  setSolid(col, on) {
    if (col.on === on) return;
    col.on = on;
    // Whatever lay on it falls now.
    if (!on) wakeAround(this, col.x, col.y1, col.z, col.reach + 0.5);
  }

  fellTree(id, yaw) {
    if (this.felled.has(id)) return;
    this.felled.add(id);
    this.setSolid(this.world.treeColliders[id], false);
    this.touch('trees');
    this.event('treeFalls', { id, yaw });
  }

  raiseTree(id) {
    this.felled.delete(id);
    this.setSolid(this.world.treeColliders[id], true);
    this.touch('trees');
  }

  isDark() {
    return !!this.mods.endlessNight || isNightAt(this.minutes);
  }

  windup(seconds) {
    return seconds * DIFFICULTY[this.difficulty].windup;
  }

  animalDef(a) {
    return ANIMALS[a.type];
  }

  // ---- money and records

  earn(n) {
    this.money += n;
    this.addStat('earned', n);
    this.touch('money');
  }

  spend(n) {
    this.money = Math.max(0, this.money - n);
    this.touch('money');
  }

  addStat(key, n) {
    this.stats[key] = (this.stats[key] ?? 0) + n;
  }

  stat(p, key, n) {
    this.addStat(key, n);
    const own = (this.perPlayer[p.index] ??= {});
    own[key] = (own[key] ?? 0) + n;
  }

  report() {
    const names = this.playerList.map((p) => p.name);
    return { days: this.day, totals: { ...this.stats }, players: names.map((name, i) => ({ name, ...this.perPlayer[i] })) };
  }

  itemExists(type, legend) {
    const same = (s) => s && s.type === type && (legend === undefined || s.legend === legend);
    for (const t of this.things.values()) if (t.kind === 'item' && same(t.stack)) return true;
    for (const p of this.playerList) if (p.slots.some(same)) return true;
    return Object.values(this.containers).some((slots) => slots.some(same));
  }

  // ---- telling the clients

  // to: only this player hears about it.
  event(type, data = {}, to = null) {
    this.events.push({ type, data, to: to ? to.index : -1 });
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // Marks a part of the shared state as changed. The host sends it with the next packet.
  touch(key) {
    this.dirty.add(key);
  }

  touchInv(p) {
    p.invLater = 0;
    this.dirty.add(`inv:${p.index}`);
  }

  after(seconds, what, data) {
    this.later.push({ at: this.tick + Math.round(seconds * 30), what, data });
  }

  // ---- one step of 1/30 second

  step() {
    this.tick++;
    if (this.paused) return;
    const before = dayNumber(this.minutes);
    this.minutes = advance(this.minutes);
    stepPlayers(this);
    stepCombat(this);
    stepHolds(this);
    stepCarried(this);
    stepAnimals(this);
    stepBosses(this);
    this.physics.step();
    stepThings(this);
    stepFire(this);
    stepSpoil(this);
    stepVendor(this);
    stepBait(this);
    stepLegends(this);
    stepWeather(this);
    stepSleep(this);
    stepWipe(this);
    runLater(this);
    if (dayNumber(this.minutes) !== before) newDay(this);
    for (const p of this.playerList) if (p.invLater && p.invLater <= this.tick) this.touchInv(p);
  }
}
