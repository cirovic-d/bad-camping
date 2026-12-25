import { mix, shade } from '../palette.js';

// What fell with the meteor and grew: shelves, bulbs, threads and eyes where there should
// be none. Shared by everything that slept in the forest for too long.

// A shelf fungus on a surface. `out` is the direction it grows in (sideways), y is up.
export function shelf(m, [x, y, z], out, r, { color = 'growthTeal', rim = 'glowTeal', glow = 0.7 } = {}) {
  const yaw = Math.atan2(out[0], out[2]);
  m.at([x, y, z], [m.r(0.18) - (out[1] ?? 0), yaw, m.r(0.15)], 1, () => {
    const n = 6;
    const edge = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n - 0.5) * 3.0;
      const far = r * (1 + m.r(0.12));
      return [Math.sin(a) * far, r * 0.06 + m.r(r * 0.06), Math.cos(a) * far * 0.9];
    });
    m.emit(0);
    for (let i = 0; i < n; i++) m.color(color, 0.12).sheet([[0, r * 0.3, -r * 0.15], edge[i], edge[i + 1]]);
    m.emit(glow);
    for (let i = 0; i < n; i++) m.color(rim, 0.08).sheet([edge[i], [edge[i][0] * 0.92, edge[i][1] - r * 0.13, edge[i][2] * 0.92], [edge[i + 1][0] * 0.92, edge[i + 1][1] - r * 0.13, edge[i + 1][2] * 0.92], edge[i + 1]]);
    m.emit(glow * 0.35);
    for (let i = 0; i < n; i++) m.color(shade(color, 0.8), 0.1).sheet([[0, -r * 0.22, -r * 0.1], [edge[i + 1][0] * 0.92, edge[i + 1][1] - r * 0.13, edge[i + 1][2] * 0.92], [edge[i][0] * 0.92, edge[i][1] - r * 0.13, edge[i][2] * 0.92]]);
    m.emit(0);
  });
}

// Little lamps on stalks.
export function bulbs(m, [x, y, z], n, size, { up = [0, 1, 0], color = 'glowTeal', spread = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const far = size * spread * Math.sqrt(i + 0.3);
    const long = size * (1.6 + m.r(0.8));
    const p = [x + Math.cos(a) * far, y, z + Math.sin(a) * far];
    const q = [p[0] + up[0] * long + m.r(size * 0.5), p[1] + up[1] * long, p[2] + up[2] * long + m.r(size * 0.5)];
    m.color('growthPurple', 0.1).emit(0.1).stick([p, q], size * 0.16, size * 0.12, { sides: 4 });
    m.color(color, 0.1).emit(1.3).blob(q, size * (0.36 + m.r(0.1)), { detail: 0 });
  }
  m.emit(0);
}

// A glowing thread under the skin.
export function vein(m, points, r = 0.03, color = 'glowTeal', glow = 0.9) {
  m.color(color, 0.08).emit(glow).stick(points, r, r * 0.45, { sides: 4, rough: 0.2 }).emit(0);
}

// A patch of sick skin between the hair.
export function patch(m, p, size, color = 'growthPurple', glow = 0.12) {
  m.color(color, 0.12).emit(glow).blob(p, size, { detail: 1, lump: 0.16 }).emit(0);
}

export const dirty = (c, k = 0.25) => mix(c, '#5a5044', k);
