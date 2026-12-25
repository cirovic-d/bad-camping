import { Sim } from '../../src/sim/sim.js';
import { Team } from '../bots/team.mjs';
import { Camper } from '../bots/camper.mjs';

// A whole game played by test campers, from the first morning to the last ending.

const NAMES = ['Ana', 'Bora', 'Ceca', 'Dule'];
const bothEndings = (sim) => sim.endings.first && sim.endings.secret;

// done: (sim, team) => true when there is nothing left to see. watch: called after every tick.
export function playTrip({ players = 1, difficulty = 'normal', seed = 1, human = false, secretFirst = false, care = 0.7, hours = 12, done = bothEndings, watch = null }) {
  const sim = new Sim({ seed: seed * 977 + players, difficulty });
  const team = new Team(sim, { human, secretFirst });
  for (let i = 0; i < players; i++) {
    const p = sim.join({ id: `bot${i}`, name: NAMES[i] });
    team.campers.push(new Camper(sim, p, team, { seed: seed * 10 + i, care, human }));
  }
  const limit = hours * 3600 * 30;
  const start = sim.tick;
  const bosses = [];
  while (sim.tick - start < limit && !done(sim, team)) {
    for (const c of team.campers) c.step();
    if (sim.ending) for (const c of team.campers) c.say({ c: 'endingOver' });
    sim.step();
    for (const e of sim.drainEvents()) record(sim, team, e, bosses);
    watch?.(sim, team);
  }
  return { sim, team, bosses, finished: !!done(sim, team), seconds: (sim.tick - start) / 30, minutes: sim.minutes };
}

function record(sim, team, e, bosses) {
  if (e.type === 'bossUp') bosses.push({ type: e.data.type, from: sim.tick, won: false });
  if (e.type === 'trophy') team.milestones.push({ trophies: e.data.n, hours: sim.tick / 108000, earned: sim.stats.earned });
  if (e.type === 'bossDown' || e.type === 'trophy' || e.type === 'legend' || e.type === 'page') team.note(`${e.type} ${e.data.id ?? e.data.type ?? ''}`);
  if (e.type !== 'wipeWake') return;
  team.note('everybody down, next morning');
  const last = bosses.at(-1);
  if (!last || last.to) return;
  last.to = sim.tick;
  team.lost[last.type] = (team.lost[last.type] ?? 0) + 1;
}
