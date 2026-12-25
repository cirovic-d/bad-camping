import { angleDelta, yawTo } from './math.js';
import { raycastWorld } from './world/raycast.js';

// Whether anybody would notice something that appears or vanishes at a point.

const EYES = 1.6; // metres above the feet
const WIDE = 1.2; // radians to each side of where they look
const FARTHEST = 135; // metres at which the haze has swallowed everything
const COVER = 1.5; // something this close to the point may still hide only half of it

function sees(sim, p, x, y, z) {
  const dx = x - p.body.x;
  const dy = y - p.body.y - EYES;
  const dz = z - p.body.z;
  const flat = Math.hypot(dx, dz);
  if (flat > FARTHEST || (flat > 1 && Math.abs(angleDelta(p.yaw, yawTo(p.body.x, p.body.z, x, z))) > WIDE)) return false;
  const d = Math.hypot(flat, dy);
  const wall = raycastWorld(sim.world, p.body.x, p.body.y + EYES, p.body.z, dx / d, dy / d, dz / d, d);
  return !wall.hit || wall.t > d - COVER;
}

// close: people turn round quickly, so nearer than this it counts as seen wherever they look.
export function inSight(sim, x, y, z, close) {
  return sim.playerList.some((p) => p.online && (Math.hypot(p.body.x - x, p.body.z - z) < close || sees(sim, p, x, y, z)));
}
