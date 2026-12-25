import { loadPhysics } from '../../src/sim/physics.js';
import { RIDDLE_IDS } from '../../src/data/riddles.js';
import { playTrip } from '../lib/trip.mjs';

// A camper turns every single thing it finds into money for ten days, then starts to listen.
// Can it still solve all five stories?

export const title = 'No dead ends';

const DAYS = 10;
const LIMIT = 20; // hours

export const parts = () => [21, 22, 23];

export async function run(seed) {
  await loadPhysics();
  let sold = 0;
  let laid = 0;
  const { sim, seconds } = playTrip({
    players: 1, seed, hours: LIMIT, human: true, care: 0.8,
    done: (s) => s.day > DAYS && RIDDLE_IDS.every((id) => s.riddles[id].done),
    watch: (s, team) => {
      team.greedy = s.day <= DAYS;
      if (!team.greedy) return;
      sold = s.stats.sold ?? 0;
      laid = Object.values(s.riddles).filter((r) => r.done).length;
    },
  });
  return { seed, sold, laid, solved: RIDDLE_IDS.filter((id) => sim.riddles[id].done), days: sim.day, hours: seconds / 3600 };
}

export function judge(games) {
  const good = games.filter((g) => g.solved.length === RIDDLE_IDS.length && g.laid === 0 && g.sold > 50);
  return {
    pass: good.length === games.length,
    value: `after ${DAYS} days of selling everything (${games.map((g) => g.sold).join(', ')} things) ${good.length} of ${games.length} campers still solved all ${RIDDLE_IDS.length} riddles, by day ${games.map((g) => g.days).join(', ')}`,
    problems: games.filter((g) => !good.includes(g)).map((g) => `game ${g.seed}: sold ${g.sold}, solved ${g.solved.join(', ') || 'none'} after ${g.hours.toFixed(1)} h`),
  };
}
