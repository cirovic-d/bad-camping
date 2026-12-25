import { shade } from '../palette.js';
import { shelf, vein } from './growth.js';

// Mother Croak, facing +z. As wide as a van, and she looks at everybody at once.

const SKIN = '#6f8a4c';
const DARK = '#4f6a40';
const BELLY = '#d8cf98';

// The small eyes: place, size, direction, which bone rolls them.
const MANY = [
  [[0.62, 2.62, 0.62], 0.17, [0.5, 0.6, 0.6], 'e0'], [[-0.32, 2.72, 0.5], 0.13, [-0.1, 0.8, 0.6], 'e1'], [[0.18, 2.66, 0.86], 0.1, [0.1, 0.6, 0.8], 'e2'],
  [[-1.16, 2.24, 0.34], 0.15, [-0.9, 0.5, 0.2], 'e1'], [[1.24, 2.1, 0.18], 0.12, [0.9, 0.5, 0], 'e2'], [[-0.72, 2.5, -0.1], 0.11, [-0.4, 0.9, -0.1], 'e0'],
];

export const croak = {
  seed: 131,
  bones: {
    root: [null, [0, 0, 0]], body: ['root', [0, 0.9, -0.5]], chest: ['body', [0, 1.2, 0.1]], head: ['chest', [0, 1.85, 0.35]], jaw: ['head', [0, 1.62, 0.3]], sac: ['chest', [0, 1.05, 1.05]],
    eyeL: ['head', [0.95, 2.62, 0.78]], eyeR: ['head', [-0.95, 2.52, 0.82]], lidL: ['head', [0.95, 2.62, 0.78]], lidR: ['head', [-0.95, 2.52, 0.82]],
    e0: ['head', [0.62, 2.62, 0.62]], e1: ['head', [-0.32, 2.72, 0.5]], e2: ['head', [0.18, 2.66, 0.86]],
    legFL: ['chest', [1.2, 1.1, 0.55]], legFL2: ['legFL', [1.72, 0.72, 0.85]], legFR: ['chest', [-1.2, 1.1, 0.55]], legFR2: ['legFR', [-1.72, 0.72, 0.85]],
    legBL: ['body', [1.0, 0.8, -1.1]], legBL2: ['legBL', [1.95, 0.95, -0.35]], legBR: ['body', [-1.0, 0.8, -1.1]], legBR2: ['legBR', [-1.95, 0.95, -0.35]],
  },
  limbs: {},
  draw(m, b) {
    body(m, b);
    head(m, b);
    legs(m, b);
    brood(m, b);
  },
};

function body(m, b) {
  m.color(SKIN, 0.1).loft([
    { p: [0, 0.78, -2.0], r: [0.55, 0.4], bone: [b.body, 0, 0] }, { p: [0, 1.0, -1.6], r: [1.15, 0.85], bone: [b.body, 0, 0] }, { p: [0, 1.22, -0.85], r: [1.55, 1.12], bone: [b.body, 0, 0] }, { p: [0, 1.32, -0.05], r: [1.62, 1.12], bone: [b.body, b.chest, 0.6] }, { p: [0, 1.42, 0.55], r: [1.42, 0.92], bone: [b.chest, 0, 0] },
  ], { sides: 12, rough: 0.05, profile: [1, 1, 1.02, 1, 0.96, 0.9, 0.82, 0.86, 0.82, 0.9, 0.96, 1] });
  m.bone(b.chest).color(BELLY, 0.09).blob([0, 0.95, 0.42], [1.22, 0.72, 0.86], { detail: 1, lump: 0.06 });
  // Warts.
  m.bone(b.body);
  for (let i = 0; i < 18; i++) {
    const a = -1.25 + ((i * 0.618) % 1) * 2.5;
    const z = -1.5 + ((i * 0.37) % 1) * 1.5;
    const r = 0.08 + ((i * 0.77) % 1) * 0.1;
    const wide = 1.5 - Math.abs(z + 0.5) * 0.45;
    m.color(i % 3 ? DARK : shade(SKIN, 1.12), 0.1).blob([Math.sin(a) * wide, 1.18 + Math.cos(a) * 1.02 * (1 - Math.abs(z + 0.5) * 0.22), z], [r, r * 0.62, r], { detail: 0 });
  }
}

// Things grow in pits on her back. Some of them look out.
function brood(m, b) {
  m.bone(b.body);
  const pits = [[0.12, -0.7, 0.2], [0.58, -0.98, 0.17], [-0.42, -0.92, 0.19], [0.02, -1.3, 0.17], [0.52, -0.46, 0.15], [-0.82, -0.55, 0.16], [-0.5, -1.42, 0.13], [0.95, -0.7, 0.13], [-0.1, -0.28, 0.13]];
  pits.forEach(([x, z, r], i) => {
    const y = 2.3 - x * x * 0.42 - (z + 0.4) ** 2 * 0.42;
    const tilt = [z * 0.35 + 0.1, 0, -x * 0.7];
    m.at([x, y, z], tilt, 1, () => {
      m.color('growthDark', 0.1).loft([{ p: [0, -0.06, 0], r: r * 1.35 }, { p: [0, 0.07, 0], r: r * 1.15 }, { p: [0, 0.03, 0], r: r * 0.92 }], { sides: 7, rough: 0.1, ref: [0, 0, 1], cap: false });
      m.color('glowTeal', 0.08).emit(0.75).blob([0, 0.03, 0], [r * 0.95, r * 0.75, r * 0.95], { detail: 0 }).emit(0);
      if (i % 2 === 0) m.color('ink', 0).disc([0.02, 0.03 + r * 0.76, 0.03], r * 0.32, [0.1, 1, 0.15], 6);
    });
  });
  for (const [p, out, r] of [[[1.22, 1.68, -0.9], [0.9, 0.3, -0.4], 0.36], [[0.98, 1.66, -1.2], [0.7, 0.5, -0.6], 0.28], [[-1.42, 1.55, -0.3], [-1, 0.2, 0], 0.32], [[-1.28, 1.86, -0.62], [-0.8, 0.4, -0.3], 0.22]]) shelf(m, p, out, r);
}

function head(m, b) {
  m.bone(b.head).color(SKIN, 0.09).loft([
    { p: [0, 1.9, -0.05], r: [1.42, 0.5] }, { p: [0, 2.05, 0.45], r: [1.52, 0.52] }, { p: [0, 1.98, 1.0], r: [1.34, 0.42] }, { p: [0, 1.84, 1.5], r: [0.88, 0.27] }, { p: [0, 1.76, 1.76], r: [0.38, 0.12] },
  ], { sides: 11, rough: 0.045 });
  m.color('ink', 0).disc([0.14, 1.93, 1.74], 0.045, [0.25, 0.5, 1], 5).disc([-0.14, 1.93, 1.74], 0.045, [-0.25, 0.5, 1], 5);
  // The roof of the mouth, and small teeth no frog should have.
  m.color('#6d2f3a', 0.07).loft([{ p: [0, 1.66, 0.1], r: [1.24, 0.05] }, { p: [0, 1.66, 0.95], r: [1.18, 0.05] }, { p: [0, 1.66, 1.5], r: [0.7, 0.04] }], { sides: 8, rough: 0.03 });
  m.color('tooth', 0.1);
  for (let i = 0; i < 15; i++) {
    const a = (i / 14 - 0.5) * 2.5;
    const long = 0.09 + ((i * 0.61) % 1) * 0.1;
    m.at([Math.sin(a) * 1.16, 1.62, 0.5 + Math.cos(a) * 1.1], [0, a, 0.1 * (i % 3 - 1)], 1, () => m.box([0, -long / 2, 0], [0.1, long, 0.05], { rough: 0.12, taper: 0.7 }));
  }
  m.bone(b.jaw).color(BELLY, 0.08).loft([{ p: [0, 1.38, 0.05], r: [1.36, 0.27] }, { p: [0, 1.36, 0.75], r: [1.45, 0.26] }, { p: [0, 1.44, 1.35], r: [0.95, 0.17] }, { p: [0, 1.52, 1.7], r: [0.4, 0.08] }], { sides: 11, rough: 0.045 });
  m.color('#8c4048', 0.07).loft([{ p: [0, 1.6, 0.15], r: [1.18, 0.05] }, { p: [0, 1.6, 0.95], r: [1.12, 0.05] }, { p: [0, 1.6, 1.45], r: [0.66, 0.04] }], { sides: 8, rough: 0.04 });
  m.color(shade(SKIN, 0.9), 0.07).loft([{ p: [1.36, 1.6, 0.3], r: 0.07 }, { p: [1.06, 1.61, 1.02], r: 0.075 }, { p: [0.5, 1.62, 1.56], r: 0.065 }, { p: [0, 1.62, 1.74], r: 0.06 }, { p: [-0.5, 1.62, 1.56], r: 0.065 }, { p: [-1.06, 1.61, 1.02], r: 0.075 }, { p: [-1.36, 1.6, 0.3], r: 0.07 }], { sides: 5, rough: 0.08, ref: [0, 1, 0] });
  // Two main eyes on two hills, one of them lazier than the other.
  m.bone(b.head).color(SKIN, 0.08).blob([0.93, 2.42, 0.66], [0.42, 0.42, 0.42], { detail: 1, lump: 0.05 }).blob([-0.93, 2.34, 0.7], [0.36, 0.38, 0.36], { detail: 1, lump: 0.05 });
  m.bone(b.eyeL).eye([0.99, 2.62, 0.86], 0.35, [0.35, 0.2, 0.9], { look: [0, 0], size: 0.26, white: '#e8d98a' });
  m.color('ink', 0).disc([1.12, 2.695, 1.205], 0.18, [0.35, 0.2, 0.9], 4);
  m.bone(b.eyeR).eye([-0.98, 2.52, 0.88], 0.28, [-0.4, 0.15, 0.9], { look: [0, 0], size: 0.3, white: '#e8d98a' });
  m.bone(b.lidL).color(shade(SKIN, 0.86), 0.06).at([0.99, 2.62, 0.86], [-0.5, 0.35, 0], 1, () => m.lid(0.385));
  m.bone(b.lidR).at([-0.98, 2.52, 0.88], [-0.15, -0.4, 0], 1, () => m.lid(0.31));
  for (const [p, r, dir, bone] of MANY) {
    m.bone(b.head).color(shade(SKIN, 0.9), 0.08).blob([p[0], p[1] - r * 0.5, p[2] - r * 0.2], r * 1.12, { detail: 0 });
    m.bone(b[bone]).eye(p, r, dir, { look: [0, 0], size: 0.4, white: '#d9f0c0', glow: 0.25, pupil: 'growthDark' });
  }
  m.bone(b.head);
  vein(m, [[0.4, 2.5, 0.3], [0.1, 2.56, 0.1], [-0.4, 2.46, 0.0], [-0.8, 2.3, -0.1]], 0.035);
}

function legs(m, b) {
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const [f, f2, h, h2] = [b[`legF${n}`], b[`legF${n}2`], b[`legB${n}`], b[`legB${n}2`]];
    m.color(SKIN, 0.09).loft([{ p: [0.95 * s, 1.2, 0.5], r: 0.34, bone: [f, 0, 0] }, { p: [1.4 * s, 1.02, 0.62], r: 0.31, bone: [f, 0, 0] }, { p: [1.72 * s, 0.7, 0.85], r: 0.23, bone: [f, f2, 0.5] }, { p: [1.62 * s, 0.3, 1.1], r: 0.18, bone: [f2, 0, 0] }, { p: [1.56 * s, 0.1, 1.2], r: 0.17, bone: [f2, 0, 0] }], { sides: 7, rough: 0.06, ref: [0, 0, 1] });
    m.bone(f2).color(DARK, 0.09);
    for (const [dx, dz] of [[-0.42, 0.42], [-0.12, 0.62], [0.24, 0.56], [0.48, 0.28]]) m.stick([[1.56 * s, 0.09, 1.2], [(1.56 + dx) * s, 0.07, 1.2 + dz]], 0.1, 0.06, { sides: 5 }).blob([(1.56 + dx * 1.1) * s, 0.07, 1.2 + dz * 1.1], [0.11, 0.06, 0.11], { detail: 0 });
    m.color(SKIN, 0.09).loft([{ p: [0.7 * s, 0.85, -1.2], r: 0.5, bone: [h, 0, 0] }, { p: [1.4 * s, 1.0, -0.9], r: 0.5, bone: [h, 0, 0] }, { p: [1.92 * s, 0.98, -0.4], r: 0.31, bone: [h, h2, 0.5] }], { sides: 8, rough: 0.06, ref: [0, 1, 0] });
    m.bone(h2).loft([{ p: [1.95 * s, 0.95, -0.38], r: 0.3 }, { p: [1.86 * s, 0.5, -0.95], r: 0.24 }, { p: [1.78 * s, 0.2, -1.4], r: 0.19 }], { sides: 7, rough: 0.06, ref: [0, 0, 1] });
    m.color(DARK, 0.09).loft([{ p: [1.78 * s, 0.17, -1.48], r: [0.22, 0.15] }, { p: [1.95 * s, 0.11, -0.7], r: [0.26, 0.1] }, { p: [2.05 * s, 0.08, -0.2], r: [0.24, 0.07] }], { sides: 6, rough: 0.06 });
    for (const dx of [-0.34, 0, 0.34]) m.stick([[(2.04 + dx * 0.4) * s, 0.07, -0.25], [(2.08 + dx) * s, 0.06, 0.32]], 0.1, 0.055, { sides: 5 }).blob([(2.08 + dx * 1.05) * s, 0.06, 0.36], [0.11, 0.055, 0.11], { detail: 0 });
    for (const [x, y, z, r] of [[1.5, 1.36, -0.95, 0.12], [1.2, 1.42, -1.1, 0.1], [1.75, 1.2, -0.62, 0.09]]) m.bone(h).color(DARK, 0.1).blob([x * s, y, z], [r, r * 0.6, r], { detail: 0 });
  }
}

// Her throat, drawn on its own because one can see through it. Centre at the origin.
export function drawSac(m) {
  m.color('#7fd6bf', 0.08).emit(0.32).blob([0, 0, 0], [0.98, 0.74, 0.86], { detail: 2, lump: 0.05 });
}

// What is in there. Nobody asks how long it has been there.
export function drawSacInside(m) {
  m.color('glowTeal', 0.1).emit(0.9).blob([0, -0.2, -0.1], [0.5, 0.26, 0.42], { detail: 1, lump: 0.14 }).emit(0);
  m.color('#3a4a3a', 0.06).at([0.34, 0.02, 0.26], [0.4, 0.5, 0.7], 1, () => m.box([0, 0, 0], [0.16, 0.1, 0.36], { rough: 0.05 }).box([0, 0.12, -0.11], [0.15, 0.18, 0.14], { rough: 0.05 }));
  m.at([-0.32, 0.1, 0.24], [0.2, 0, -0.5], 1, () => m.drum([0, 0, 0], 0.12, 0.12, 0.24, { sides: 7 }).stick([[-0.1, 0.24, 0], [0, 0.36, 0], [0.1, 0.24, 0]], 0.014, 0.014, { sides: 3 }));
  m.at([0.02, 0.22, 0.34], [1.2, 0.3, 0.2], 1, () => m.stick([[-0.3, 0, 0], [0.3, 0, 0]], 0.035, 0.035).blob([-0.32, 0.03, 0], 0.06, { detail: 0 }).blob([-0.32, -0.04, 0], 0.06, { detail: 0 }).blob([0.32, 0.03, 0], 0.06, { detail: 0 }).blob([0.32, -0.04, 0], 0.06, { detail: 0 }));
}

// One metre of tongue along +z, stretched by the pose. The tip is its own piece.
export function drawTongue(m) {
  m.color('#c0627a', 0.09).loft([{ p: [0, 0, 0], r: [0.2, 0.09] }, { p: [0, 0, 0.35], r: [0.15, 0.08] }, { p: [0, 0, 0.7], r: [0.13, 0.075] }, { p: [0, 0, 1], r: [0.15, 0.085] }], { sides: 6, rough: 0.05 });
}

export function drawTongueTip(m) {
  m.color('#d3718a', 0.09).blob([0, 0, 0.12], [0.34, 0.2, 0.36], { detail: 1, lump: 0.12 }).color('glowTeal', 0.1).emit(0.8).blob([0.12, 0.1, 0.28], 0.07, { detail: 0 }).blob([-0.14, 0.12, 0.12], 0.05, { detail: 0 }).emit(0);
}
