import { loadPhysics } from '../../src/sim/physics.js';
import { duel, bossNames } from '../lib/duel.mjs';

// A deliberately mediocre camper reacts in 350 ms and misses 40 percent of its shots. How often
// does it beat a creature on the first try, averaged over creatures and party sizes?

export const title = 'Creature balance';

const FIGHTS = { relaxed: 8, normal: 24, hard: 16 };
const SIZES = [1, 2, 3, 4];
const WANTED = { relaxed: [80, 100], normal: [60, 80], hard: [30, 55] };
const FLOOR = 45; // no single case on Normal below this

export const parts = () => bossNames.flatMap((type) => Object.keys(FIGHTS).map((difficulty) => ({ type, difficulty })));

export async function run({ type, difficulty }) {
  await loadPhysics();
  const n = FIGHTS[difficulty];
  return SIZES.map((players) => {
    const fights = Array.from({ length: n }, (_, i) => duel({ type, players, difficulty, seed: i + 1, care: (i + 0.5) / n }));
    const shots = fights.reduce((a, f) => a + f.shots, 0);
    return {
      type, difficulty, players,
      won: (fights.filter((f) => f.won).length / n) * 100,
      seconds: fights.map((f) => f.seconds).sort((a, b) => a - b)[n >> 1],
      missed: (fights.reduce((a, f) => a + f.missed, 0) / Math.max(1, shots)) * 100,
    };
  });
}

const mean = (list) => list.reduce((a, n) => a + n, 0) / list.length;

export function judge(results) {
  const cases = results.flat();
  const problems = [];
  const values = [];
  for (const difficulty in WANTED) {
    const own = cases.filter((c) => c.difficulty === difficulty);
    const won = mean(own.map((c) => c.won));
    const [low, high] = WANTED[difficulty];
    // "over 80 percent" on Relaxed means more than 80, not exactly 80.
    if (won < low || won > high || (difficulty === 'relaxed' && won <= low)) problems.push(`${difficulty} ${won.toFixed(1)}%`);
    values.push(`${difficulty} ${won.toFixed(1)}%`);
  }
  const normal = cases.filter((c) => c.difficulty === 'normal').sort((a, b) => a.won - b.won);
  if (normal[0].won < FLOOR) problems.push(`${normal[0].type} with ${normal[0].players} only ${normal[0].won.toFixed(0)}%`);
  const missed = mean(cases.map((c) => c.missed));
  const minutes = normal.map((c) => c.seconds / 60).sort((a, b) => a - b);
  return {
    pass: !problems.length,
    value: `${values.join(', ')}; lowest Normal case ${normal[0].type} x${normal[0].players} ${normal[0].won.toFixed(0)}%; bot misses ${missed.toFixed(0)}%; fights ${minutes[0].toFixed(1)} to ${minutes.at(-1).toFixed(1)} min`,
    problems,
    details: cases.map((c) => `${c.difficulty} ${c.type} x${c.players}: ${c.won.toFixed(0)}% in ${c.seconds}s`),
  };
}
