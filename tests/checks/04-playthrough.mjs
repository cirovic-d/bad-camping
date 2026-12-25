import { loadPhysics } from '../../src/sim/physics.js';
import { playTrip } from '../lib/trip.mjs';

// The whole game from the first morning to both endings, played by campers who only use the
// inputs and commands a person has, for every group size and difficulty. Those on Normal see
// the secret ending first, with whatever trophies they have by then, and must still be able to
// finish everything else.

export const title = 'Full playthrough';

const SIZES = [4, 2, 1];
const DIFFICULTIES = ['hard', 'normal', 'relaxed'];
const LIMIT = 16; // hours of play after which a game counts as stuck

export const parts = () => SIZES.flatMap((players) => DIFFICULTIES.map((difficulty) => ({ players, difficulty })));

export async function run({ players, difficulty }) {
  await loadPhysics();
  const secretFirst = difficulty === 'normal';
  const { sim, bosses, finished, seconds } = playTrip({ players, difficulty, secretFirst, seed: 1, human: true, care: 0.7, hours: LIMIT });
  return {
    players, difficulty, finished, hours: seconds / 3600, days: sim.day,
    first: !!sim.endings.first, secret: !!sim.endings.secret,
    trophies: Object.values(sim.trophies).filter(Boolean).length,
    fights: bosses.length, lost: bosses.filter((b) => b.to).length,
  };
}

export function judge(games) {
  const good = games.filter((g) => g.first && g.secret && g.trophies === 5);
  const hours = games.map((g) => g.hours).sort((a, b) => a - b);
  const name = (g) => `${g.players} on ${g.difficulty}`;
  return {
    pass: good.length === games.length,
    value: `${good.length} of ${games.length} groups saw both endings (1, 2 and 4 players, every difficulty), after ${hours[0].toFixed(1)} to ${hours.at(-1).toFixed(1)} h`,
    problems: games.filter((g) => !good.includes(g)).map((g) => `${name(g)}: ${g.trophies} trophies, first ending ${g.first}, last ending ${g.secret}, stopped after ${g.hours.toFixed(1)} h`),
    details: games.map((g) => `${name(g)}: ${g.hours.toFixed(1)} h, ${g.days} days, ${g.fights} creatures met, ${g.lost} fights lost`),
  };
}
