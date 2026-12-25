import { BOSSES } from '../../data/bosses.js';

const pool = Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0, r: 0, part: '' }));
const out = [];

// The creature's hit spheres in the world. Reuses its objects, so read them at once.
export function bossSpheres(boss) {
  const { spheres } = BOSSES[boss.type];
  const fx = -Math.sin(boss.yaw);
  const fz = -Math.cos(boss.yaw);
  out.length = 0;
  for (let i = 0; i < spheres.length; i++) {
    const [up, forward, side, r, part] = spheres[i];
    const s = pool[i];
    s.x = boss.x + fx * forward - fz * side;
    s.y = boss.y + up * boss.stance;
    s.z = boss.z + fz * forward + fx * side;
    s.r = r;
    s.part = part;
    out.push(s);
  }
  return out;
}
