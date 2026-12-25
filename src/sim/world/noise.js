import { hash01 } from '../rng.js';

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

function corner(ix, iz, dx, dz, seed) {
  const a = hash01(ix, iz, seed) * Math.PI * 2;
  return Math.cos(a) * dx + Math.sin(a) * dz;
}

// Gradient noise, roughly -1..1.
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fade(fx);
  const v = fade(fz);
  const a = corner(ix, iz, fx, fz, seed);
  const b = corner(ix + 1, iz, fx - 1, fz, seed);
  const c = corner(ix, iz + 1, fx, fz - 1, seed);
  const d = corner(ix + 1, iz + 1, fx - 1, fz - 1, seed);
  return 1.5 * (a + (b - a) * u + (c - a + (a - b - c + d) * u) * v);
}
