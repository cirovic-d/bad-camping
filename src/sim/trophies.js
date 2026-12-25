import { RIDDLE_IDS } from '../data/riddles.js';
import { ITEMS } from '../data/items.js';
import { PLACES } from '../data/map.js';
import { LAYOUT } from '../data/layout.js';
import { heldStack, maxHp } from './players.js';
import { spawnItem } from './things.js';
import { makeStack } from './inventory.js';
import { scatterPages } from './legends.js';

// The post at camp. A trophy on it changes the whole team and loosens one root on the road.

export const countTrophies = (sim) => RIDDLE_IDS.filter((id) => sim.trophies[id]).length;

const post = LAYOUT.camp.find((o) => o.p === 'trophypost');
export const POST = { x: PLACES.camp.x + post.x, z: PLACES.camp.z + post.z };

export function dropTrophy(sim, id, x, y, z) {
  sim.riddles[id].done = true;
  sim.touch('journal');
  sim.trophyAt[id] = { x, z };
  spawnItem(sim, makeStack(`trophy_${id}`), x, y + 1, z, { vy: 4, spin: 3 });
}

export function hangTrophy(sim, p) {
  const stack = heldStack(p);
  const boss = stack && ITEMS[stack.type].kind === 'trophy' ? ITEMS[stack.type].boss : null;
  if (!boss || sim.trophies[boss]) return false;
  p.slots[p.sel] = null;
  sim.trophies[boss] = true;
  sim.touch('trophies');
  sim.touchInv(p);
  const n = countTrophies(sim);
  sim.event('trophy', { id: boss, n, p: p.index });
  if (boss === 'bear') for (const o of sim.playerList) if (o.state !== 'dead' && o.hp > 0) o.hp = Math.min(maxHp(sim), o.hp + 40);
  if (n === 5) clearRoad(sim);
  scatterPages(sim);
  sim.wantSave = true;
  return true;
}

export function clearRoad(sim) {
  for (const col of sim.world.roadSolids) sim.setSolid(col, false);
  sim.touch('trophies');
  sim.event('roadClear', {});
}

// A trophy that ended up nowhere comes back to where the creature fell.
export function returnLostTrophies(sim) {
  for (const id of RIDDLE_IDS) {
    if (!sim.trophyAt[id] || sim.trophies[id] || sim.itemExists(`trophy_${id}`)) continue;
    const { x, z } = sim.trophyAt[id];
    spawnItem(sim, makeStack(`trophy_${id}`), x, sim.world.height(x, z) + 0.6, z);
  }
}
