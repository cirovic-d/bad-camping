import { loadPhysics } from '../../src/sim/physics.js';
import { playTrip } from '../lib/trip.mjs';

// Two average campers play the whole game at the pace of people: they walk about until they
// see an animal, listen to the stories, need minutes to work them out and are wrong three
// times in ten. When do they buy what, and how long does the game last?

export const title = 'Economy';

const GAMES = 8;
const HOURS = [4, 6];
const SNIPER = [3, 4.5]; // trophies on the post, on average, when it is bought

export const parts = () => Array.from({ length: GAMES }, (_, i) => i + 1);

export async function run(seed) {
  await loadPhysics();
  const { sim, team, finished, seconds } = playTrip({ players: 2, seed, human: true, hours: 9 });
  const first = (id) => team.purchases.find((p) => p.id === id) ?? null;
  const last = team.campers.length;
  return {
    seed, finished, hours: seconds / 3600, days: sim.day,
    pistol: first('pistol'), sniper: first('sniper'), last,
    purchases: team.purchases.filter((p) => !p.id.startsWith('ammo')).map((p) => `${p.id} d${p.day}/${p.trophies}`),
    ammo: team.purchases.filter((p) => p.id.startsWith('ammo')).length,
    earned: sim.stats.earned, wipes: sim.stats.wipes ?? 0,
    trophies: team.milestones.map((m) => `${m.hours.toFixed(1)} h $${Math.round(m.earned)}`),
  };
}

const mean = (list) => list.reduce((a, n) => a + n, 0) / Math.max(1, list.length);

export function judge(games) {
  const problems = [];
  for (const g of games) if (!g.finished) problems.push(`game ${g.seed} did not end within 9 hours`);
  const dayOne = games.filter((g) => g.pistol?.day === 1).length;
  if (dayOne < games.length) problems.push(`the pistol came later than day 1 in ${games.length - dayOne} games`);
  const bought = games.filter((g) => g.sniper);
  const trophies = mean(bought.map((g) => g.sniper.trophies));
  if (bought.length < games.length * 0.75) problems.push(`the sniper was bought in only ${bought.length} games`);
  if (trophies < SNIPER[0] || trophies > SNIPER[1]) problems.push('the sniper does not come around the fourth trophy');
  const hours = games.map((g) => g.hours).sort((a, b) => a - b);
  const average = mean(hours);
  if (average < HOURS[0] || average > HOURS[1]) problems.push('the game does not last 4 to 6 hours');
  return {
    pass: !problems.length,
    value: `pistol on day 1 in ${dayOne} of ${games.length} games; sniper with ${trophies.toFixed(1)} trophies hung; whole game ${average.toFixed(1)} h (${hours[0].toFixed(1)} to ${hours.at(-1).toFixed(1)})`,
    problems,
    details: games.map((g) => `game ${g.seed}: ${g.hours.toFixed(2)} h, ${g.days} days, earned $${Math.round(g.earned)}, ${g.wipes} lost nights, ${g.ammo} boxes of ammo; trophies at ${g.trophies.join(', ')}; ${g.purchases.join(', ')}`),
  };
}
