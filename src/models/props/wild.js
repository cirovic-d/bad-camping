import { mix, shade } from '../palette.js';

// Landmarks that the forest made itself, or that people left long ago.

const TAU = Math.PI * 2;

export function giantstump(m) {
  const profile = [1.12, 0.98, 1.06, 0.95, 1.1, 0.97, 1.05, 0.94, 1.12, 0.96, 1.04, 0.98, 1.08];
  m.color('bark', 0.1).loft([{ p: [0, -0.3, 0], r: 2.35, c: 'barkDark' }, { p: [0, 0.18, 0], r: 1.98, c: 'barkDark' }, { p: [0.02, 0.6, 0], r: 1.78 }, { p: [0, 0.91, 0], r: 1.72 }], { sides: 13, rough: 0.03, profile, ref: [0, 0, 1], cap: false });
  // Growth rings, a crack, and a dent worn into the middle.
  const ring = (r, y) => Array.from({ length: 13 }, (_, i) => [Math.cos((i / 13) * TAU) * r * (1 + (profile[i] - 1) * 0.9), y, Math.sin((i / 13) * TAU) * r * (1 + (profile[i] - 1) * 0.9)]);
  const radii = [1.73, 1.5, 1.22, 0.92, 0.6, 0.3];
  radii.slice(1).forEach((r, i) => {
    m.color(i % 2 ? 'wood' : 'woodLight', 0.05).shell([ring(radii[i], 0.915 - (i > 2 ? 0.02 : 0)), ring(r, 0.915 - (i > 1 ? 0.02 : 0))].reverse(), { cap: [false, false] });
  });
  m.color('woodDark', 0.05).disc([0, 0.9, 0], 0.33, [0, 1, 0], 9);
  m.color('barkDark', 0.04).sheet([[0.1, 0.905, 0.1], [0.9, 0.925, 0.52], [1.66, 0.925, 0.86], [0.88, 0.925, 0.6]].reverse());
  for (const [a, r] of [[0.4, 2.7], [1.7, 2.9], [2.9, 2.6], [4.1, 3.0], [5.3, 2.7]]) {
    m.color('barkDark', 0.1).stick([[Math.cos(a) * 1.5, 0.42, Math.sin(a) * 1.5], [Math.cos(a) * 2.2, 0.16, Math.sin(a) * 2.2], [Math.cos(a + 0.1) * r, -0.12, Math.sin(a + 0.1) * r]], 0.32, 0.1, { sides: 6, rough: 0.09 });
    m.color('moss', 0.12).blob([Math.cos(a) * 1.75, 0.42, Math.sin(a) * 1.75], [0.3, 0.12, 0.3], { detail: 0 });
  }
  for (const [a, y, s] of [[0.9, 0.5, 1], [1.0, 0.66, 0.7], [3.6, 0.45, 0.9], [5.0, 0.6, 0.8]]) m.color('#cf9a62', 0.08).at([Math.cos(a) * 1.82, y, Math.sin(a) * 1.82], [0, -a, 0], s, () => m.loft([{ p: [0, 0, 0], r: [0.24, 0.24] }, { p: [0, 0.07, 0], r: [0.17, 0.17], c: '#e3bf8b' }], { sides: 7, ref: [0, 0, 1] }));
}

export function smallstump(m) {
  m.color('bark', 0.1).loft([{ p: [0, -0.15, 0], r: 0.56, c: 'barkDark' }, { p: [0, 0.12, 0], r: 0.44 }, { p: [0.02, 0.49, 0], r: 0.4 }], { sides: 9, rough: 0.08, ref: [0, 0, 1], cap: false });
  m.color('woodLight', 0.06).disc([0.02, 0.49, 0], 0.395, [0.06, 1, 0.03], 9);
  m.color('wood', 0.05).disc([0.03, 0.5, 0.01], 0.2, [0.06, 1, 0.03], 7);
  m.color('moss', 0.1).blob([-0.33, 0.2, 0.22], [0.15, 0.13, 0.13], { detail: 0 });
}

export function logpile(m) {
  const rows = [[-0.55, 0], [0, 0], [0.55, 0], [-0.28, 1], [0.28, 1]];
  rows.forEach(([z, row], i) => {
    const y = 0.28 + row * 0.47;
    const long = 1.85 + m.r(0.15);
    m.color(['bark', 'barkGrey', 'barkRed'][i % 3], 0.1).loft([{ p: [-long, y, z], r: 0.29 }, { p: [0, y + 0.01, z + m.r(0.02)], r: 0.275 }, { p: [long, y, z], r: 0.26 }], { sides: 9, rough: 0.05, cap: false });
    for (const s of [-1, 1]) m.color('woodLight', 0.06).disc([long * s, y, z], s > 0 ? 0.255 : 0.285, [s, 0, 0], 9).color('wood', 0.05).disc([(long + 0.008) * s, y, z], 0.13, [s, 0, 0], 7);
  });
  m.color('moss', 0.1).blob([0.4, 0.98, 0.1], [0.5, 0.08, 0.2], { detail: 0 }).blob([-0.9, 0.52, 0.62], [0.35, 0.1, 0.12], { detail: 0 });
}

// The tree everybody remembers: an oak that holds its arms out over the whole clearing.
export function hangingoak(m) {
  const profile = [1.1, 0.94, 1.06, 0.92, 1.12, 0.95, 1.05, 0.93, 1.09, 0.97];
  m.color('barkDark', 0.1).loft([
    { p: [0, -0.4, 0], r: 2.0 }, { p: [0.05, 0.5, 0], r: 1.4 }, { p: [0.0, 2.2, 0.1], r: 1.1 }, { p: [-0.2, 4.2, 0.0], r: 1.05 }, { p: [0.05, 5.8, -0.1], r: 0.9 },
  ], { sides: 10, rough: 0.05, profile, ref: [0, 0, 1] });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    m.stick([[Math.cos(a) * 1.0, 0.5, Math.sin(a) * 1.0], [Math.cos(a) * 2.0, 0.12, Math.sin(a) * 2.0], [Math.cos(a + 0.15) * 3.1, -0.25, Math.sin(a + 0.15) * 3.1]], 0.42, 0.12, { sides: 6, rough: 0.08 });
  }
  const arms = [[0.15, 7.6, 6.2, 0.62], [1.35, 6.2, 7.6, 0.5], [2.5, 7.9, 6.0, 0.58], [3.6, 6.6, 7.0, 0.52], [4.75, 7.2, 6.8, 0.55], [5.6, 5.4, 8.4, 0.45]];
  arms.forEach(([a, reach, high, r], i) => {
    const at = (t, up, turn = 0) => [Math.cos(a + turn) * reach * t, up, Math.sin(a + turn) * reach * t];
    m.color('barkDark', 0.1).stick([[0, 4.6 + (i % 3) * 0.5, 0], at(0.35, high - 0.7), at(0.72, high - 0.2, 0.06), at(1, high + 0.7, 0.1)], r, 0.13, { sides: 7, rough: 0.07 });
    m.stick([at(0.6, high - 0.3, 0.04), at(0.8, high + 0.9, 0.35), at(0.95, high + 1.5, 0.45)], 0.2, 0.07, { sides: 5 });
    crown(m, at(1.0, high + 1.5, 0.1), 2.3, i);
    crown(m, at(0.8, high + 2.2, 0.42), 1.9, i + 7);
    // Moss beards hang from the big arms.
    m.wind((x, y) => Math.max(0, Math.min(1, (high - y) * 0.3)));
    for (const t of [0.45, 0.62, 0.86]) {
      const [x, y, z] = at(t, high - 0.4, 0.05);
      const long = 1.1 + ((i * 3 + t * 10) % 3) * 0.45;
      m.color('#9aa36b', 0.1).sheet([[x - 0.28, y, z], [x + 0.28, y, z + 0.08], [x + 0.18, y - long * 0.6, z], [x + 0.05, y - long, z + 0.05], [x - 0.12, y - long * 0.75, z]]);
    }
    m.wind(0);
  });
  crown(m, [0.2, 10.0, 0], 3.1, 20);
  crown(m, [-1.8, 9.2, 1.6], 2.4, 21);
  // A swing somebody made, a long time ago.
  const [sx, , sz] = [Math.cos(1.35) * 4.0, 0, Math.sin(1.35) * 4.0];
  m.color('tan', 0.04).stick([[sx - 0.3, 6.9, sz], [sx - 0.3, 0.75, sz]], 0.02, 0.02, { sides: 4 }).stick([[sx + 0.3, 6.9, sz], [sx + 0.34, 0.6, sz]], 0.02, 0.02, { sides: 4 });
  m.color('woodGrey', 0.06).at([sx, 0.66, sz], [0, 0, -0.22], 1, () => m.box([0, 0, 0], [0.8, 0.05, 0.26], { rough: 0.02 }));
}

function crown(m, [x, y, z], r, i) {
  const tone = ['oak', 'oakDark', '#95a052'][i % 3];
  m.wind(0.16).color(tone, 0.1).blob([x, y, z], [r, r * 0.68, r], { detail: 1, lump: 0.13, shadeY: 0.42, top: mix(tone, '#c9c96a', 0.35) }).wind(0);
}

// The altar lies in the reeds. Three leaning stones look at it.
export function altar(m) {
  m.color('rockDark', 0.09).shell([
    [[-0.72, 0.0, -0.4], [0.7, 0.0, -0.42], [0.66, 0.0, 0.42], [-0.7, 0.0, 0.4]], [[-0.62, 0.5, -0.34], [0.6, 0.52, -0.36], [0.6, 0.5, 0.36], [-0.6, 0.5, 0.34]],
  ]);
  m.color('rock', 0.07).shell([
    [[-0.96, 0.52, -0.6], [0.94, 0.5, -0.62], [0.98, 0.52, 0.6], [-0.92, 0.5, 0.62]], [[-1.0, 0.68, -0.64], [0.98, 0.7, -0.66], [1.02, 0.68, 0.62], [-0.97, 0.68, 0.66]], [[-0.88, 0.85, -0.54], [0.88, 0.86, -0.55], [0.9, 0.85, 0.52], [-0.86, 0.85, 0.55]],
  ]);
  m.color(shade('rock', 0.7), 0.04).disc([0, 0.862, 0], 0.36, [0, 1, 0], 9);
  m.color('moss', 0.12).blob([-0.75, 0.8, 0.45], [0.35, 0.1, 0.22], { detail: 0 }).blob([0.8, 0.62, -0.5], [0.2, 0.16, 0.2], { detail: 0 });
  standing(m, [-2.1, -1.0], 0.42, 3.0, 0.12, 0.4);
  standing(m, [0.2, -2.2], 0.45, 3.7, -0.07, 1.1);
  standing(m, [2.3, -0.8], 0.4, 2.6, -0.16, 2.2);
}

function standing(m, [x, z], r, h, lean, yaw) {
  m.at([x, 0, z], [0, yaw, lean], 1, () => {
    m.color('rock', 0.08).loft([{ p: [0, -0.5, 0], r: [r * 1.15, r * 0.85] }, { p: [0, h * 0.35, 0], r: [r * 1.05, r * 0.7] }, { p: [0.04, h * 0.75, 0], r: [r * 0.86, r * 0.6] }, { p: [0.08, h, 0], r: [r * 0.4, r * 0.3] }], { sides: 7, rough: 0.09, ref: [0, 0, 1] });
    m.color('moss', 0.12).blob([0, h * 0.12, r * 0.6], [r * 0.9, h * 0.1, r * 0.4], { detail: 0 });
    // A scratched spiral, old and shallow.
    m.color(shade('rock', 0.62), 0.03);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.85;
      const k = 0.05 + i * 0.022;
      m.box([Math.cos(a) * k, h * 0.55 + Math.sin(a) * k, r * 0.7], [0.075, 0.03, 0.05], { rough: 0.05 });
    }
  });
}

export function slab(m) {
  m.color('rock', 0.08).loft([{ p: [0, -0.2, 0], r: 0.95 }, { p: [0, 0.14, 0], r: 0.98 }, { p: [0.02, 0.33, 0], r: 0.84 }], { sides: 9, rough: 0.07, ref: [0, 0, 1] });
  m.color(shade('rock', 0.78), 0.05).disc([0, 0.337, 0], 0.42, [0, 1, 0], 8);
  m.color('moss', 0.12).blob([0.6, 0.26, 0.45], [0.26, 0.09, 0.2], { detail: 0 }).blob([-0.72, 0.18, -0.2], [0.18, 0.13, 0.24], { detail: 0 });
}

export function cairn(m) {
  let y = -0.1;
  [[0.62, 0.34], [0.5, 0.28], [0.42, 0.26], [0.32, 0.22], [0.24, 0.19], [0.15, 0.16]].forEach(([r, h], i) => {
    m.color(i % 2 ? 'rock' : 'rockCool', 0.09).blob([m.r(0.05), y + h * 0.5, m.r(0.05)], [r, h * 0.62, r * 0.88], { lump: 0.08 });
    y += h * 0.98;
  });
}

export function deadtree(m) {
  m.color('dead', 0.09).loft([{ p: [0, -0.3, 0], r: 0.6 }, { p: [0.05, 0.6, 0], r: 0.4 }, { p: [-0.1, 2.8, 0.1], r: 0.3 }, { p: [0.15, 5.0, 0], r: 0.19 }, { p: [0.05, 7.0, 0.1], r: 0.04 }], { sides: 8, rough: 0.08, ref: [0, 0, 1] });
  for (const [y, a, l, up] of [[2.6, 0.4, 2.0, 1.2], [3.4, 2.6, 1.7, 0.9], [4.2, 4.4, 1.5, 1.2], [5.0, 1.4, 1.2, 0.8]]) {
    m.stick([[0, y, 0], [Math.cos(a) * l * 0.55, y + up * 0.35, Math.sin(a) * l * 0.55], [Math.cos(a + 0.2) * l, y + up, Math.sin(a + 0.2) * l]], 0.13, 0.03, { sides: 5, rough: 0.08 });
    m.stick([[Math.cos(a) * l * 0.55, y + up * 0.35, Math.sin(a) * l * 0.55], [Math.cos(a - 0.4) * l * 0.95, y + up * 0.4, Math.sin(a - 0.4) * l * 0.95]], 0.06, 0.02, { sides: 4 });
  }
}

export function watchtower(m) {
  const top = 6.4;
  m.color('woodGrey', 0.08);
  for (const [x, z] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) m.stick([[x * 1.06, -0.4, z * 1.06], [x, top, z], [x * 0.96, top + 2.7, z * 0.96]], 0.17, 0.12, { sides: 7, rough: 0.05 });
  m.color('woodDark', 0.08);
  for (const y of [0.4, 3.2]) {
    for (const s of [-1, 1]) {
      m.stick([[-1.95, y, 1.95 * s], [1.93, y + 2.7, 1.93 * s]], 0.06, 0.06, { sides: 5 });
      m.stick([[1.95 * s, y + 2.7, -1.93], [1.93 * s, y, 1.93]], 0.06, 0.06, { sides: 5 });
    }
  }
  for (let i = 0; i < 11; i++) m.color(i % 3 ? 'woodGrey' : 'plank', 0.07).box([-2.0 + i * 0.4, top - 0.06, 0], [0.385, 0.12, 4.45], { rough: 0.006 });
  m.color('woodDark', 0.07).box([0, top - 0.24, -1.9], [4.4, 0.2, 0.16]).box([0, top - 0.24, 1.9], [4.4, 0.2, 0.16]);
  // Rail, open where the steps arrive.
  m.color('woodGrey', 0.08);
  for (const y of [top + 0.5, top + 0.96]) {
    m.box([0, y, -2.15], [4.4, 0.1, 0.08]).box([-2.15, y, 0], [0.08, 0.1, 4.4]).box([2.15, y, 0], [0.08, 0.1, 4.4]).box([0.5, y, 2.15], [3.4, 0.1, 0.08]);
  }
  roofOfTower(m, top);
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const y = ((i + 1) / steps) * top;
    m.color(i % 2 ? 'plank' : 'woodGrey', 0.09).box([-1.75, y - 0.05, 2.45 + (steps - 1 - i) * 0.44], [1.0, 0.1, 0.46], { rough: 0.02 });
  }
  m.color('woodDark', 0.07);
  for (const x of [-2.26, -1.24]) m.stick([[x, 0.05, 9.4], [x, top - 0.1, 2.3]], 0.075, 0.075, { sides: 5 }).stick([[x, 1.0, 9.4], [x, top + 0.95, 2.3]], 0.045, 0.045, { sides: 5 });
  for (const i of [0, 5, 10]) for (const x of [-2.26, -1.24]) m.stick([[x, (steps - i) / steps * top - 6.6 + 0.1, 2.45 + i * 0.44], [x, ((steps - i) / steps) * top + 0.9, 2.45 + i * 0.44]], 0.05, 0.045, { sides: 5 });
}

function roofOfTower(m, top) {
  const y = top + 2.55;
  for (const [a, b] of [[[-2.7, -2.7], [2.7, -2.7]], [[2.7, -2.7], [2.7, 2.7]], [[2.7, 2.7], [-2.7, 2.7]], [[-2.7, 2.7], [-2.7, -2.7]]]) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const [x0, z0] = p(i / n);
      const [x1, z1] = p((i + 1) / n);
      const drop = m.r(0.06);
      m.color(i % 3 ? '#7a6854' : mix('#7a6854', 'moss', 0.4), 0.07).sheet([[x0, y + drop, z0], [x1, y + drop, z1], [x1 * 0.05, y + 1.7, z1 * 0.05], [x0 * 0.05, y + 1.7, z0 * 0.05]].reverse(), undefined, '#4c3d31');
    }
  }
  m.color('woodDark', 0.05).stick([[0, y + 1.55, 0], [0, y + 2.2, 0]], 0.07, 0.04, { sides: 5 });
  m.color('red', 0.06).wind((x) => Math.max(0, x) * 0.6).sheet([[0, y + 2.2, 0], [0.8, y + 2.08, 0.05], [0.72, y + 1.95, 0], [0, y + 1.85, 0]]).wind(0);
}

const stone = (h, w, lean) => (m) => {
  m.at([0, 0, 0], [lean, 0, lean * 0.6], 1, () => {
    m.color('rock', 0.08).loft([{ p: [0, -0.6, 0], r: [w * 1.08, 0.42] }, { p: [0, h * 0.3, 0], r: [w * 1.02, 0.38] }, { p: [0.03, h * 0.72, 0.02], r: [w * 0.92, 0.33] }, { p: [0.06, h, 0], r: [w * 0.62, 0.22] }], { sides: 8, rough: 0.07, ref: [0, 0, 1] });
    m.color('moss', 0.12).blob([-w * 0.4, h * 0.1, 0.3], [w * 0.5, h * 0.08, 0.14], { detail: 0 }).blob([0.05, h * 0.98, 0], [w * 0.5, 0.09, 0.2], { detail: 0 });
    m.color(shade('rock', 0.66), 0.03);
    for (let i = 0; i < 3; i++) m.box([0, h * (0.42 + i * 0.1), 0.35], [w * (0.8 - i * 0.2), 0.035, 0.06], { rough: 0.06 });
  });
};
export const menhir = stone(3.0, 0.62, 0.05);
export const menhirtall = stone(4.0, 0.7, -0.04);
export function menhirfallen(m) {
  m.color('rock', 0.08).loft([{ p: [0, 0.22, -1.7], r: [0.6, 0.36] }, { p: [0, 0.26, -0.5], r: [0.66, 0.38] }, { p: [0, 0.24, 0.8], r: [0.58, 0.34] }, { p: [0, 0.18, 1.65], r: [0.36, 0.22] }], { sides: 8, rough: 0.07 });
  m.color('moss', 0.12).blob([0.1, 0.56, -0.4], [0.45, 0.09, 0.7], { detail: 0 });
}

export function boulder(m) {
  m.color('rock', 0.08).blob([0, 0.42, 0], [1.05, 0.82, 0.98], { lump: 0.13, shadeY: 0.3 });
  m.color('rockCool', 0.08).blob([0.78, 0.12, 0.5], [0.42, 0.34, 0.4], { lump: 0.12, detail: 0 });
  m.color('moss', 0.12).blob([-0.2, 1.1, 0.1], [0.55, 0.14, 0.45], { detail: 0 });
}

export function fallenlog(m) {
  m.color('bark', 0.1).loft([{ p: [-2.4, 0.2, 0.02], r: 0.36 }, { p: [-1, 0.26, 0], r: 0.35 }, { p: [0.8, 0.25, 0.03], r: 0.32 }, { p: [2.3, 0.18, 0], r: 0.27 }], { sides: 9, rough: 0.07, cap: false });
  m.color('ink', 0.05).disc([-2.41, 0.2, 0.02], 0.3, [-1, 0, 0], 8);
  m.color('wood', 0.07).disc([2.31, 0.18, 0], 0.26, [1, 0, 0], 8);
  m.color('barkDark', 0.09).stick([[-0.6, 0.45, 0.1], [-0.5, 0.85, 0.3], [-0.62, 1.05, 0.42]], 0.09, 0.03, { sides: 5 }).stick([[1.2, 0.42, -0.1], [1.32, 0.72, -0.35]], 0.07, 0.03, { sides: 5 });
  m.color('moss', 0.12).blob([-1.3, 0.55, 0], [0.7, 0.1, 0.26], { detail: 0 }).blob([0.5, 0.52, 0.06], [0.45, 0.09, 0.2], { detail: 0 });
  for (const [x, s] of [[-0.1, 1], [0.12, 0.7], [1.6, 0.8]]) m.color('#cf9a62', 0.08).at([x, 0.3, 0.33], [1.2, 0, 0], s, () => m.loft([{ p: [0, 0, 0], r: 0.13 }, { p: [0, 0.05, 0], r: 0.09, c: '#e3bf8b' }], { sides: 6, ref: [0, 0, 1] }));
}
