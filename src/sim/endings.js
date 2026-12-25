import { PLACES } from '../data/map.js';
import { LAYOUT } from '../data/layout.js';
import { countTrophies } from './trophies.js';
import { nextMorning } from './clock.js';
import { getUp, isAlive, maxHp, moveToTent, onlinePlayers } from './players.js';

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
  sim.watched = new Set();
  sim.endings[which] = true;
  sim.ending = which;
  sim.paused = true;
  sim.wantSave = true;
  sim.touch('trophies');
}

// Somebody has seen enough. The trip goes on when everybody has.
export function leaveEnding(sim, p) {
  if (!sim.ending) return false;
  sim.watched.add(p.index);
  endIfWatched(sim);
  return true;
}

export function endIfWatched(sim) {
  if (!sim.ending || onlinePlayers(sim).some((o) => !sim.watched.has(o.index))) return;
  sim.ending = null;
  sim.paused = false;
  sim.touch('trophies');
  sim.after(0, 'backToCamp', {});
}

// The next morning everybody crawls out of their tent, as if nothing had happened.
export function backToCamp(sim) {
  for (const p of onlinePlayers(sim)) {
    sim.dropCarried(p);
    if (p.state !== 'up') getUp(sim, p, maxHp(sim));
    moveToTent(sim, p);
  }
  sim.minutes = nextMorning(sim.minutes);
  sim.lastAged = sim.minutes;
}
