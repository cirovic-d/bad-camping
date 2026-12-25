import { DIFFICULTY } from '../../data/difficulty.js';
import { dirX, dirZ } from '../math.js';
import { hurtPlayer } from '../players.js';

// A bite or a ram: hits the first player just in front of the animal.
export function strike(sim, a, attack, by) {
  const x = a.x + dirX(a.yaw) * attack.reach * 0.55;
  const z = a.z + dirZ(a.yaw) * attack.reach * 0.55;
  for (const p of sim.playerList) {
    if (!p.online || (p.state !== 'up' && p.state !== 'down')) continue;
    if (Math.hypot(p.body.x - x, p.body.z - z) > attack.reach * 0.75 || Math.abs(p.body.y - a.y) > 1.3) continue;
    hurtPlayer(sim, p, attack.damage * DIFFICULTY[sim.difficulty].damage, { by, x: a.x, z: a.z, knock: attack.knock, lift: attack.knock > 5 ? 3 : 0 });
    sim.event('bite', { id: a.id, p: p.index });
    return true;
  }
  return false;
}
