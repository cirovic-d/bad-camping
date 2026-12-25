import { DT } from '../config.js';
import { isNightAt, nextMorning } from './clock.js';
import { isAlive, bedSide } from './players.js';
import { nextCall } from './bait.js';

const FADE = 2.2; // seconds of darkness before the time jumps
const EARLY = 60; // minutes before a creature's hour

export function lieDown(sim, p, index) {
  if (p.state !== 'up' || p.carry) return false;
  if (!isNightAt(sim.minutes)) {
    sim.event('notice', { key: 'notNight' }, p);
    return false;
  }
  if (sim.boss) return false;
  p.state = 'bed';
  p.bed = index;
  p.hold = null;
  const tent = sim.world.tents[index];
  Object.assign(p.body, { x: tent.x, z: tent.z, y: tent.y + 0.1, vx: 0, vy: 0, vz: 0 });
  sim.event('bed', { p: p.index });
  return true;
}

export function leaveBed(sim, p) {
  if (p.state !== 'bed') return;
  const spot = bedSide(sim, p.bed ?? p.index);
  Object.assign(p.body, { x: spot.x, y: spot.y, z: spot.z });
  p.state = 'up';
  p.yaw = spot.yaw;
  p.warp = (p.warp ?? 0) + 1;
  sim.event('stand', { p: p.index });
}

// Where a night's sleep ends: the morning, or an hour before something comes for its bait.
export function wakeTime(sim) {
  const morning = nextMorning(sim.minutes);
  const call = nextCall(sim);
  if (!call) return { at: morning, early: false };
  const at = sim.minutes + call.wait - EARLY;
  if (at >= morning) return { at: morning, early: false };
  return { at: Math.max(at, sim.minutes), early: true };
}

const sleepers = (sim) => sim.playerList.filter((p) => isAlive(p));

export function stepSleep(sim) {
  const living = sleepers(sim);
  const ready = living.length > 0 && living.every((p) => p.state === 'bed') && isNightAt(sim.minutes);
  if (!ready) {
    sim.sleepT = 0;
    return;
  }
  if (sim.sleepT === 0) sim.event('fallAsleep', {});
  sim.sleepT += DT;
  if (sim.sleepT < FADE) return;
  sim.sleepT = 0;
  const wake = wakeTime(sim);
  const blocked = wake.early && wake.at <= sim.minutes + 0.01;
  sim.minutes = Math.max(sim.minutes, wake.at);
  sim.lastAged = Math.min(sim.lastAged, sim.minutes);
  for (const p of living) leaveBed(sim, p);
  sim.event('wake', { early: wake.early });
  if (wake.early) sim.event('notice', { key: 'cantSleep' });
  if (!blocked) sim.addStat('slept', 1);
  sim.touch('time');
}
