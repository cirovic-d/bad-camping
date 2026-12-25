import { tell } from './stories.js';
import { spawnItem } from './things.js';
import { treeLands } from './bosses/rotgut.js';
import { takeOffGlove, reveal } from './finale.js';
import { backToCamp, startEnding } from './endings.js';

// Things that happen a moment after something else. Names instead of functions, so that a
// game saved in between still knows what was about to happen.
const JOBS = {
  story: (sim, d) => tell(sim, d.id),
  putBack: (sim, d) => spawnItem(sim, d.stack, d.x, d.y, d.z, { vy: 1, spin: 3 }),
  treeLands: (sim, d) => treeLands(sim, d),
  glove: (sim) => takeOffGlove(sim),
  reveal: (sim) => reveal(sim),
  ending: (sim, d) => startEnding(sim, d.which),
  backToCamp: (sim) => backToCamp(sim),
};

export function runLater(sim) {
  if (!sim.later.length) return;
  const due = sim.later.filter((j) => j.at <= sim.tick);
  if (!due.length) return;
  sim.later = sim.later.filter((j) => j.at > sim.tick);
  for (const job of due) JOBS[job.what](sim, job.data);
}
