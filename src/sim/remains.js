import { SPOIL_AFTER } from './harvest.js';
import { inSight } from './sight.js';
import { spawnCarcass } from './things.js';

// From the second morning on, a torn body now and then lies beside one of the paths that
// everybody uses. Nobody says a word about it.

const SPOTS = [[23.5, -17.5], [-23.5, -19.5], [46, 2.5], [-30, 35], [2, 66], [-46, -38], [66, 3], [-48, 50]];
const AGAIN = 0.35; // chance of another one on every later morning
const NEAR = 12; // metres within which somebody would hear it being put there

export function leaveRemains(sim) {
  if (sim.day < 2 || [...sim.things.values()].some((t) => t.torn)) return;
  const first = !sim.remains;
  if (!first && !sim.rng.chance(AGAIN)) return;
  const free = SPOTS.filter(([x, z]) => !inSight(sim, x, sim.world.height(x, z) + 0.4, z, NEAR));
  if (!free.length) return;
  const [x, z] = first ? free[0] : sim.rng.pick(free);
  const body = spawnCarcass(sim, {
    type: first || sim.rng.chance(0.6) ? 'deer' : 'boar', x, z, y: sim.world.height(x, z) - 0.5, yaw: sim.rng.range(-3.14, 3.14), size: 1, look: sim.rng.int(0, 3), vx: 0, vy: 0, vz: 0, spin: 0.4,
  });
  Object.assign(body, { torn: true, age: SPOIL_AFTER });
  sim.remains = true;
}
