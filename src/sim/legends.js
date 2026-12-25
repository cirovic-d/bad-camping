import { ANIMALS } from '../data/animals.js';
import { LEGENDS, LEGEND_IDS, PAGES_AFTER } from '../data/riddles.js';
import { PLACES, LAKE, CRATER } from '../data/map.js';
import { borderRise } from './world/height.js';
import { PLAYER_SCALE, DIFFICULTY } from '../data/difficulty.js';
import { inWindow } from './clock.js';
import { inSight } from './sight.js';
import { countTrophies } from './trophies.js';
import { onlinePlayers } from './players.js';
import { spawnItem, removeThing } from './things.js';
import { makeStack } from './inventory.js';
import { createAnimal } from './animals/index.js';

// Torn pages after the third trophy, and the three animals they speak of.

const HERD = 3; // deer that come with the centaur

export const newPages = () => ({ out: false, spots: {}, found: {} });

export function scatterPages(sim) {
  if (sim.pages.out || countTrophies(sim) < PAGES_AFTER) return;
  sim.pages.out = true;
  for (const id of LEGEND_IDS) {
    const pick = sim.rng.int(0, LEGENDS[id].pageSpots.length - 1);
    sim.pages.spots[id] = { spot: LEGENDS[id].pageSpots[pick], pick };
    layPage(sim, id);
  }
  sim.touch('journal');
}

function layPage(sim, id) {
  const at = sim.world.baitSpot(sim.pages.spots[id].spot);
  spawnItem(sim, makeStack('page', 1, { legend: id }), at.x + 0.5, at.y + 0.3, at.z - 0.5);
}

export function findPage(sim, p, thing) {
  const id = thing.stack.legend;
  sim.pages.found[id] = true;
  removeThing(sim, thing);
  sim.touch('journal');
  sim.event('page', { id, p: p.index });
  return true;
}

export function returnLostPages(sim) {
  if (!sim.pages.out) return;
  for (const id of LEGEND_IDS) {
    if (!sim.pages.found[id] && !sim.itemExists('page', id)) layPage(sim, id);
  }
}

const alive = (sim, type) => [...sim.animals.values()].find((a) => a.type === type);
const about = (sim, id) => inWindow(sim.minutes, LEGENDS[id].from, LEGENDS[id].to);

// Rings round the lake, the standing stones and the crater. Whoever waits in the middle of one
// makes them come from further out.
const RINGS = {
  unicorn: { x: LAKE.x, z: LAKE.z, rx: LAKE.rx, rz: LAKE.rz, at: [1.14] },
  centaur: { x: PLACES.circle.x, z: PLACES.circle.z, rx: 1, rz: 1, at: [17, 25, 34] },
  cerberus: { x: CRATER.x, z: CRATER.z, rx: 1, rz: 1, at: [10, 21, 34] },
};
const WAYS = 16; // directions tried on every ring
const SHY = 30; // metres they keep from everybody

// The spot furthest from anybody where nobody sees it arrive.
function birthplace(sim, id) {
  const { x, z, rx, rz, at } = RINGS[id];
  const people = onlinePlayers(sim);
  let best = null;
  for (const r of at) {
    for (let i = 0; i < WAYS; i++) {
      const t = (i / WAYS) * Math.PI * 2;
      const spot = { x: x + Math.cos(t) * rx * r, z: z + Math.sin(t) * rz * r };
      if (sim.world.waterDepth(spot.x, spot.z) > 0.05 || borderRise(spot.x, spot.z) > 1) continue;
      if (inSight(sim, spot.x, sim.world.height(spot.x, spot.z) + 1.2, spot.z, SHY)) continue;
      spot.d = Math.min(...people.map((p) => Math.hypot(p.body.x - spot.x, p.body.z - spot.z)));
      if (!best || spot.d > best.d) best = spot;
    }
    if (best) return best;
  }
  return null;
}

function mayAppear(sim, id) {
  if (sim.legendDone[id] || !sim.pages.out || !about(sim, id) || alive(sim, id)) return false;
  if (sim.legendGone[id] === Math.floor(sim.minutes / 1440)) return false; // frightened off today
  if (id === 'centaur') return sim.minutes - sim.lastShot >= LEGENDS.centaur.quiet;
  return true;
}

export function stepLegends(sim) {
  if (sim.tick % 45 !== 0 || sim.boss) return;
  for (const id of LEGEND_IDS) {
    const a = alive(sim, id);
    if (a && !about(sim, id) && !a.foe) vanish(sim, a);
    if (!mayAppear(sim, id)) continue;
    const spot = birthplace(sim, id);
    if (spot) appear(sim, id, spot);
  }
}

function appear(sim, id, spot) {
  const a = createAnimal(sim, id, spot.x, spot.z, { size: 1 });
  if (id === 'unicorn') return;
  a.hp = ANIMALS[id].hp * PLAYER_SCALE[onlinePlayers(sim).length] * DIFFICULTY[sim.difficulty].health;
  a.maxHp = a.hp;
  if (id === 'centaur') bringHerd(sim, a);
}

// It walks among the deer as if it were one of them.
function bringHerd(sim, a) {
  Object.assign(a, { homeX: PLACES.circle.x - 14, homeZ: PLACES.circle.z - 9 });
  const herd = sim.newId();
  for (let index = 0; index < HERD; index++) {
    const t = (index / HERD) * Math.PI * 2;
    const deer = createAnimal(sim, 'deer', a.x + Math.cos(t) * 3.5, a.z + Math.sin(t) * 3.5, { herd, index });
    Object.assign(deer, { homeX: a.homeX, homeZ: a.homeZ });
  }
}

export function vanish(sim, a) {
  sim.legendGone[a.type] = Math.floor(sim.minutes / 1440);
  sim.animals.delete(a.id);
  sim.event('vanish', { id: a.id, type: a.type, x: a.x, y: a.y, z: a.z });
}

// It leaves one thing behind and no body.
export function legendFalls(sim, a, info) {
  sim.legendDone[a.type] = true;
  sim.legendAt[a.type] = { x: a.x, z: a.z };
  spawnItem(sim, makeStack(ANIMALS[a.type].legend), a.x, a.y + 1.2, a.z, { vy: 3.5, spin: 4 });
  sim.event('legend', { id: a.id, type: a.type, x: a.x, y: a.y, z: a.z, by: info?.by?.index ?? -1 });
  sim.touch('journal');
  sim.final.ready = LEGEND_IDS.every((id) => sim.legendDone[id]) && !sim.final.won;
  sim.wantSave = true;
}

// Which of the three things are nowhere to be found, and where each was earned.
export function lostLegends(sim, laid = sim.final.laid) {
  const lost = [];
  for (const id of LEGEND_IDS) {
    const type = LEGENDS[id].drop;
    if (!sim.legendDone[id] || laid.includes(id) || sim.itemExists(type)) continue;
    const { x, z } = sim.legendAt[id];
    lost.push({ type, x, y: sim.world.height(x, z) + 0.8, z });
  }
  return lost;
}

export function returnLostLegends(sim) {
  if (sim.final.won || sim.final.fighting) return;
  for (const { type, x, y, z } of lostLegends(sim)) spawnItem(sim, makeStack(type), x, y, z);
}
