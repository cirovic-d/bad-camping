import { TRAILS } from '../../data/map.js';
import { segmentDistance, smoothstep } from '../math.js';

const segments = [];
for (const trail of TRAILS) {
  for (let i = 1; i < trail.pts.length; i++) {
    const [ax, az] = trail.pts[i - 1];
    const [bx, bz] = trail.pts[i];
    segments.push({ ax, az, bx, bz, w: trail.w, road: !!trail.road });
  }
}

// 1 in the middle of a trail, fading to 0 just outside it.
export function trailAt(x, z) {
  let best = 0;
  for (const s of segments) {
    if (Math.abs(x - (s.ax + s.bx) / 2) > 32 || Math.abs(z - (s.az + s.bz) / 2) > 32) continue;
    const d = segmentDistance(x, z, s.ax, s.az, s.bx, s.bz);
    const t = smoothstep(s.w * 1.7, s.w * 0.6, d);
    if (t > best) best = t;
  }
  return best;
}

// Distance to the nearest trail edge, for keeping trees off the paths.
export function trailDistance(x, z) {
  let best = 1e9;
  for (const s of segments) {
    const d = segmentDistance(x, z, s.ax, s.az, s.bx, s.bz) - s.w;
    if (d < best) best = d;
  }
  return best;
}
