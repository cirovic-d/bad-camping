import { BOSSES } from '../../data/bosses.js';

const pool = Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0, r: 0, part: '' }));
const out = [];

// Where nobody can stand while it is there. Used by the host and by every guest.
export function takeRoom(beast, boss) {
  beast.on = !!boss && !boss.hidden;
  if (!beast.on) return;
  beast.x = boss.x;
  beast.z = boss.z;
  beast.r = BOSSES[boss.type].radius * 0.85;
  beast.y0 = boss.y;
  beast.y1 = boss.y + 2.6;
}

// The creature's hit spheres in the world. Reuses its objects, so read them at once. With big
// heads the weak spot grows too, or it would vanish behind the head of those who wear it there.
export function bossSpheres(boss, heads = 1) {
  const { spheres } = BOSSES[boss.type];
  const fx = -Math.sin(boss.yaw);
  const fz = -Math.cos(boss.yaw);
  out.length = 0;
  for (let i = 0; i < spheres.length; i++) {
    const [up, forward, side, r, part] = spheres[i];
    const s = pool[i];
    s.x = boss.x + fx * forward - fz * side;
    const grow = part === 'body' ? 1 : heads;
    s.y = boss.y + up * boss.stance + r * (grow - 1) * 0.5;
    s.z = boss.z + fz * forward + fx * side;
    s.r = r * grow;
    s.part = part;
    out.push(s);
  }
  return out;
}
