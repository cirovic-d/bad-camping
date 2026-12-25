import { ANIMALS } from '../../data/animals.js';
import { angleDelta, yawTo } from '../math.js';
import { forestDensity } from '../world/scatter.js';
import { BRAINS } from './brains.js';

// Tells every animal in earshot. What it does about it is up to its brain.
export function onAnimalNoise(sim, x, z, radius, kind, by) {
  for (const a of sim.animals.values()) {
    if (a.gone) continue;
    const reach = radius * ANIMALS[a.type].hear;
    const dx = a.x - x;
    const dz = a.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 > reach * reach) continue;
    BRAINS[ANIMALS[a.type].brain].heard?.(sim, a, x, z, Math.sqrt(d2), kind, by);
  }
}

// 0 when the animal cannot see the player, otherwise how sure it is (0..1).
export function notices(sim, a, p) {
  const def = ANIMALS[a.type];
  const d = Math.hypot(p.body.x - a.x, p.body.z - a.z);
  let reach = def.see;
  if (d > reach * 1.6) return 0;
  if (p.body.crouch || p.state === 'down') reach *= 0.5;
  if (sim.isDark() && def.active !== 'night') reach *= 0.7;
  if (p.lantern && sim.isDark()) reach *= 1.45;
  const facing = Math.abs(angleDelta(a.yaw, yawTo(a.x, a.z, p.body.x, p.body.z)));
  if (facing > 2.0) reach *= 0.35;
  else if (facing > 1.2) reach *= 0.75;
  if (d > 5) reach *= 1 - 0.3 * forestDensity(p.body.x, p.body.z);
  return d < reach ? 1 - (d / reach) * 0.7 : 0;
}

// The player the animal is most aware of, or null.
export function spotPlayer(sim, a) {
  let best = null;
  let bestScore = 0;
  for (const p of sim.playerList) {
    if (!p.online || p.state === 'dead' || p.state === 'bed' || p.state === 'inside') continue;
    const score = notices(sim, a, p);
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}
