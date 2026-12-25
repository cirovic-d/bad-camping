import { onAnimalNoise } from './animals/senses.js';
import { bossHears } from './bosses/index.js';

export const NOISE = { crouch: 3, walk: 8, sprint: 18, voice: 25, land: 9, harvest: 6 };

// Something made a sound that carries `radius` metres. kind: step, shot, voice, thing, animal.
export function makeNoise(sim, x, z, radius, kind, by = null) {
  if (radius <= 0) return;
  const heard = sim.weather === 'rain' && kind !== 'shot' ? radius * 0.7 : radius;
  if (kind === 'shot') sim.lastShot = sim.minutes;
  onAnimalNoise(sim, x, z, heard, kind, by);
  bossHears(sim, x, z, heard, kind, by);
}
