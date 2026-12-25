import { PLACES } from '../data/map.js';
import { LAYOUT } from '../data/layout.js';
import { countTrophies } from './trophies.js';
import { isAlive } from './players.js';

const van = LAYOUT.camp.find((o) => o.p === 'van');
export const VAN = { x: PLACES.camp.x + van.x, z: PLACES.camp.z + van.z };

// Everybody who lives has to be at the van. Nobody is left behind by accident.
export function driveHome(sim, p) {
  if (countTrophies(sim) < 5) {
    sim.event('notice', { key: 'vanBlocked' }, p);
    return false;
  }
  if (sim.boss) return false;
  const here = sim.playerList.filter((o) => isAlive(o)).every((o) => Math.hypot(o.body.x - VAN.x, o.body.z - VAN.z) < 14);
  if (!here) {
    sim.event('notice', { key: 'ending' });
    return false;
  }
  startEnding(sim, 'first');
  return true;
}

export function startEnding(sim, which) {
  if (sim.ending) return;
  sim.endings[which] = true;
  sim.ending = which;
  sim.paused = true;
  sim.wantSave = true;
  sim.touch('trophies');
  sim.event('ending', { which, stats: sim.report() });
}

export function leaveEnding(sim) {
  if (!sim.ending) return;
  sim.ending = null;
  sim.paused = false;
  sim.event('endingOver', {});
}
