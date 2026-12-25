import { Sim } from '../../src/sim/sim.js';
import { BOSSES } from '../../src/data/bosses.js';
import { HOURS } from '../../src/data/riddles.js';
import { WEAPONS } from '../../src/data/weapons.js';
import { makeStack } from '../../src/sim/inventory.js';
import { startBoss } from '../../src/sim/bosses/index.js';
import { hutToWorld } from '../../src/sim/vendor.js';
import { Body } from '../bots/body.mjs';
import { Fighter } from '../bots/fighter.mjs';

// One creature against a group of test campers, without the rest of the game around it.

export const SPOTS = { rabbit: ['stump', 'circle', 'oldcamp'], frog: ['altar', 'jetty', 'boat'], deer: ['oak', 'circle', 'ridge'], bear: ['cave', 'wreck', 'giant'], owl: ['tower', 'lightning', 'ruin'] };
const HOUR = { rabbit: 'midnight', frog: 'dusk', deer: 'dawn', bear: 'noon', owl: 'deepnight' };
const NAMES = ['A', 'B', 'C', 'D'];

// What people usually have by the time they meet each creature, see check 6.
export const KIT = {
  rabbit: { guns: ['pistol'], ammo: { nine: 120 }, sharp: 1, food: 3 },
  frog: { guns: ['pistol'], ammo: { nine: 120 }, sharp: 1, food: 3 },
  deer: { guns: ['pistol', 'shotgun'], ammo: { nine: 96, shell: 32 }, sharp: 1, food: 3 },
  bear: { guns: ['shotgun', 'uzi'], ammo: { shell: 32, fortyfive: 240 }, sharp: 2, food: 3, raw: 2 },
  owl: { guns: ['shotgun', 'uzi'], ammo: { shell: 32, fortyfive: 240 }, sharp: 2, food: 3, toys: 2 },
  rade: { guns: ['uzi', 'rifle'], ammo: { fortyfive: 300, threeoheight: 60 }, sharp: 3, food: 4 },
};

export function equip(p, kit) {
  p.slots.fill(null);
  kit.guns.forEach((g, i) => (p.slots[i] = makeStack(g, 1, { mag: WEAPONS[g].mag })));
  Object.assign(p.ammo, kit.ammo);
  p.sharp = kit.sharp ?? 0;
  const free = () => p.slots.indexOf(null);
  if (kit.food) p.slots[free()] = makeStack('deer_meat', kit.food, { st: 'cooked' });
  if (kit.raw) p.slots[free()] = makeStack('rabbit_meat', kit.raw, { st: 'raw' });
  for (let i = 0; i < (kit.toys ?? 0) && free() >= 0; i++) p.slots[free()] = makeStack('bucket');
}

// care: how attentive the group is on the whole, 0 to 1. Friends are alike, but not the same.
export function duel({ type, players = 1, difficulty = 'normal', seed = 1, kit = KIT[type], care = 0.6, log = null, watch = null, limit = 900 }) {
  const sim = new Sim({ seed: seed * 31 + players, difficulty, empty: true });
  const camp = [];
  for (let i = 0; i < players; i++) camp.push(new Body(sim, sim.join({ id: `bot${i}`, name: NAMES[i] }), seed));
  const where = type === 'rade' ? { ...hutToWorld(sim, -1.6, 9.5) } : sim.world.baitSpot(SPOTS[type][seed % 3]);
  sim.minutes = type === 'rade' ? 1440 + 1260 : 1440 + HOURS[HOUR[type]] + 10;
  for (const id of ['bear']) if (type === 'rade' || (type === 'owl' && seed % 2)) sim.trophies[id] = true;
  const team = camp.map((b, i) => new Fighter(b, { care: Math.min(1, Math.max(0, care + (players > 1 ? i / (players - 1) - 0.5 : 0) * 0.5)) }));
  team.forEach((f) => (f.crew = team));
  for (const b of camp) {
    const at = standNear(b, where, 13);
    Object.assign(b.p.body, { x: at.x, z: at.z, y: sim.world.height(at.x, at.z) });
    b.p.hp = sim.trophies.bear ? 140 : 100;
    equip(b.p, kit);
  }
  startBoss(sim, type, where);
  const from = sim.tick;
  let boss = sim.boss;
  const downs = { n: 0 };
  while (sim.tick - from < limit * 30) {
    boss = sim.boss ?? boss;
    for (const f of team) {
      if (f.me.p.state === 'down' && players === 1 && f.me.p.soloRevives > 0) selfRevive(f.me);
      else if (sim.boss && (f.me.p.state === 'up' || f.me.p.state === 'inside')) f.step();
      f.me.send();
    }
    sim.step();
    for (const e of sim.drainEvents()) {
      if (e.type === 'down') downs.n++;
      log?.(e, sim, team);
    }
    watch?.(sim);
    if (!sim.boss || boss.act === 'dying' || camp.every((b) => b.p.state === 'dead')) break;
  }
  const won = boss.act === 'dying' || boss.hp <= 0;
  const totals = sim.stats;
  return {
    type, players, difficulty, seed, won, seconds: Math.round((sim.tick - from) / 30), left: Math.max(0, boss.hp / boss.maxHp), downs: downs.n,
    shots: totals.shots ?? 0, missed: totals.missed ?? 0, ammo: camp.map((b) => Object.values(b.p.ammo).reduce((a, n) => a + n, 0)), food: camp.map((b) => b.count((s) => s.st === 'cooked')),
  };
}

function selfRevive(me) {
  if (!me.p.hold) me.say({ c: 'hold', kind: 'self' });
  me.press('INTERACT');
}

function standNear(b, at, r) {
  for (let i = 0; i < 40; i++) {
    const a = b.rng.next() * 6.283;
    const x = at.x + Math.cos(a) * r;
    const z = at.z + Math.sin(a) * r;
    if (b.nav.open(x, z) && b.sim.world.waterDepth(x, z) < 0.8 && b.nav.path(x, z, at.x, at.z)) return { x, z };
    if (i % 8 === 7) r += 2;
  }
  return { x: at.x + 8, z: at.z + 8 };
}

export const bossNames = Object.keys(BOSSES);
