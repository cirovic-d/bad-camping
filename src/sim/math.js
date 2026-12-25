export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Shortest signed difference from angle a to angle b.
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function turnToward(angle, target, maxStep) {
  const d = angleDelta(angle, target);
  return angle + clamp(d, -maxStep, maxStep);
}

export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// Yaw 0 looks along -z, like a three.js camera. Positive yaw turns left.
export const yawTo = (fromX, fromZ, toX, toZ) => Math.atan2(fromX - toX, fromZ - toZ);
export const dirX = (yaw) => -Math.sin(yaw);
export const dirZ = (yaw) => -Math.cos(yaw);

// Distance from a point to a segment, on the ground plane.
export function segmentDistance(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
