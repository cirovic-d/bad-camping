import { shade } from '../palette.js';
import { shelf, bulbs } from './growth.js';

// The Quiet, facing +z. A cloak of feathers with two eyes in it. Somebody once tied its beak
// shut, which is why nobody ever hears it coming.

const FEATHER = '#8a7760';
const DARK = '#5a4c42';
const PALE = '#cdbfa2';
const FACE = '#e3d6b8';

export const quiet = {
  seed: 193,
  bones: {
    root: [null, [0, 0, 0]], body: ['root', [0, 1.2, 0]], chest: ['body', [0, 1.55, 0]], head: ['chest', [0, 1.95, 0.05]], eyeL: ['head', [0.34, 2.18, 0.66]], eyeR: ['head', [-0.34, 2.18, 0.66]],
    lidL: ['head', [0.34, 2.18, 0.66]], lidR: ['head', [-0.34, 2.18, 0.66]], beak: ['head', [0, 2.0, 0.78]], thread: ['head', [0, 1.94, 0.86]], tuftL: ['head', [0.36, 2.6, 0.2]], tuftR: ['head', [-0.36, 2.6, 0.2]],
    wingL: ['chest', [0.62, 1.72, -0.05]], wingL2: ['wingL', [1.75, 1.78, -0.15]], wingL3: ['wingL2', [2.75, 1.74, -0.25]], wingR: ['chest', [-0.62, 1.72, -0.05]], wingR2: ['wingR', [-1.75, 1.78, -0.15]], wingR3: ['wingR2', [-2.75, 1.74, -0.25]],
    legL: ['body', [0.3, 0.86, 0.05]], legL2: ['legL', [0.32, 0.42, 0.12]], legR: ['body', [-0.3, 0.86, 0.05]], legR2: ['legR', [-0.32, 0.42, 0.12]], tail: ['body', [0, 0.86, -0.6]], hem: ['body', [0, 0.95, 0.45]],
  },
  limbs: { tuftL: { tip: [0.12, 0.4, -0.12], stiff: 150, drag: 6, limit: 0.6 }, tuftR: { tip: [-0.12, 0.4, -0.12], stiff: 150, drag: 6, limit: 0.6 }, hem: { tip: [0, -0.5, 0.1], stiff: 34, drag: 4, limit: 0.6 } },
  draw(m, b) {
    body(m, b);
    head(m, b);
    wings(m, b);
    legs(m, b);
  },
};

// One feather, lying down along -y, seen from +z.
function feather(m, x, y, z, long, wide, yaw, lift, roll = 0) {
  m.at([x, y, z], [lift, yaw, roll], 1, () => m.sheet([[-wide * 0.35, 0, 0], [wide * 0.35, 0, 0], [wide * 0.5, -long * 0.55, 0.035], [0, -long, 0.01], [-wide * 0.5, -long * 0.55, 0.035]]));
}

function body(m, b) {
  m.color(DARK, 0.08).loft([
    { p: [0, 0.72, -0.05], r: [0.42, 0.42], bone: [b.body, 0, 0] }, { p: [0, 1.05, -0.02], r: [0.74, 0.7], bone: [b.body, 0, 0] }, { p: [0, 1.45, 0], r: [0.82, 0.74], bone: [b.body, b.chest, 0.5] }, { p: [0, 1.8, 0], r: [0.68, 0.6], bone: [b.chest, 0, 0] }, { p: [0, 2.0, 0.02], r: [0.46, 0.44], bone: [b.chest, 0, 0] },
  ], { sides: 10, rough: 0.05, ref: [0, 0, 1] });
  // Row over row, like shingles on a roof that nobody keeps.
  const rows = [[1.98, 0.5, 0.48, 0.5, 13, b.chest], [1.78, 0.68, 0.62, 0.56, 15, b.chest], [1.54, 0.8, 0.72, 0.6, 17, b.chest], [1.28, 0.8, 0.74, 0.62, 17, b.body], [1.04, 0.72, 0.68, 0.62, 15, b.body]];
  rows.forEach(([y, rx, rz, long, n, bone], j) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * 6.283;
      const front = Math.cos(a) > 0.45;
      const c = front ? (i + j) % 3 ? PALE : shade(PALE, 0.86) : (i + j) % 4 ? FEATHER : DARK;
      m.bone(j === 4 && front ? b.hem : bone).color(c, 0.12);
      feather(m, Math.sin(a) * rx, y, Math.cos(a) * rz, long * (0.92 + ((i * 0.37) % 1) * 0.2), 0.34, a, -0.2 - m.r(0.08), m.r(0.12));
    }
  });
  m.bone(b.tail).color(FEATHER, 0.12);
  for (let i = -2; i <= 2; i++) feather(m, i * 0.13, 0.98, -0.62, 0.95, 0.3, Math.PI + i * 0.16, 0.42, i * 0.12);
  m.bone(b.chest);
  for (const [p, out, r] of [[[-0.36, 1.9, -0.5], [-0.5, 0.4, -1], 0.26], [[-0.1, 1.7, -0.66], [-0.1, 0.3, -1], 0.2], [[0.5, 1.86, -0.38], [0.8, 0.3, -0.7], 0.2]]) shelf(m, p, out, r);
  bulbs(m, [0.12, 1.98, -0.42], 5, 0.09, { up: [0, 0.9, -0.4] });
}

function head(m, b) {
  m.bone(b.head).color(FEATHER, 0.1).loft([{ p: [0, 1.86, 0.02], r: [0.56, 0.5] }, { p: [0, 2.12, 0.04], r: [0.8, 0.64] }, { p: [0, 2.38, 0.03], r: [0.76, 0.6] }, { p: [0, 2.62, 0], r: [0.5, 0.42] }, { p: [0, 2.72, -0.03], r: [0.2, 0.18] }], { sides: 11, rough: 0.05, ref: [0, 0, 1] });
  m.color(shade(FEATHER, 0.86), 0.12);
  for (let i = 0; i < 11; i++) {
    const a = 1.2 + (i / 10) * 3.9;
    feather(m, Math.sin(a) * 0.7, 2.44, Math.cos(a) * 0.56, 0.5, 0.3, a, -0.22, 0);
  }
  // Two plates of short pale feathers around each eye, like dishes for sound.
  for (const s of [1, -1]) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      const c = (i + (s > 0 ? 0 : 1)) % 2 ? FACE : shade(FACE, 0.9);
      const at = (ang, k, z) => [0.34 * s + Math.cos(ang) * k * (Math.cos(ang) * s < 0 ? 0.86 : 1), 2.17 + Math.sin(ang) * k * 1.06, z - Math.max(0, Math.cos(ang) * s) * k * 0.32];
      const d = 0.449 / 2;
      m.color(c, 0.06).sheet([at(a - d, 0.24, 0.6), at(a + d, 0.24, 0.6), at(a + d, 0.47, 0.64), at(a, 0.56, 0.6), at(a - d, 0.47, 0.64)]);
      m.color(DARK, 0.08).sheet([at(a - d, 0.44, 0.61), at(a + d, 0.44, 0.61), at(a, 0.62, 0.5)]);
    }
  }
  const eye = (bone, x, r, pupil) => {
    m.bone(bone).color('#ffcf5a', 0.03).emit(1.7).blob([x, 2.18, 0.6], [r, r, r * 0.55], { detail: 2, lump: 0.01 });
    m.emit(0.9).color('#e88a2c', 0.02).disc([x * 1.02, 2.18, 0.6 + r * 0.55], r * 0.72, [x * 0.25, 0, 1], 12);
    m.emit(0).color('ink', 0).disc([x * 1.03, 2.18, 0.6 + r * 0.58], r * pupil, [x * 0.25, 0, 1], 10);
    m.color('white', 0).emit(1).disc([x * 1.03 - r * 0.2, 2.18 + r * 0.28, 0.6 + r * 0.61], r * 0.12, [x * 0.25, 0, 1], 6).emit(0);
  };
  eye(b.eyeL, 0.34, 0.3, 0.5);
  eye(b.eyeR, -0.34, 0.27, 0.34);
  m.color(shade(FEATHER, 0.72), 0.06);
  m.bone(b.lidL).at([0.34, 2.18, 0.62], [-1.35, 0.1, 0], [1, 1, 0.8], () => m.lid(0.36));
  m.bone(b.lidR).at([-0.34, 2.18, 0.62], [-1.35, -0.1, 0], [1, 1, 0.8], () => m.lid(0.33));
  m.bone(b.beak).color('#4f463c', 0.06).loft([{ p: [0, 2.08, 0.62], r: [0.12, 0.09] }, { p: [0, 1.99, 0.84], r: [0.1, 0.08] }, { p: [0, 1.84, 0.94], r: [0.055, 0.045] }, { p: [0, 1.72, 0.9], r: 0.012 }], { sides: 6, rough: 0.05, ref: [1, 0, 0] });
  m.bone(b.thread).color('#a83f38', 0.08);
  for (const [y, z, r] of [[1.95, 0.84, 0.125], [1.89, 0.87, 0.108], [1.83, 0.89, 0.09]]) m.loft([{ p: [r, y, z], r: 0.018 }, { p: [0, y - 0.02, z + r], r: 0.018 }, { p: [-r, y, z], r: 0.018 }, { p: [0, y + 0.02, z - r], r: 0.018 }, { p: [r, y, z], r: 0.018 }], { sides: 4, rough: 0.1, ref: [0, 1, 0] });
  m.stick([[0.05, 1.9, 0.98], [0.15, 1.72, 1.02], [0.12, 1.56, 1.0]], 0.014, 0.008, { sides: 3 }).stick([[0.03, 1.9, 0.98], [-0.06, 1.76, 1.03], [-0.03, 1.66, 1.02]], 0.014, 0.008, { sides: 3 });
  for (const [bone, s] of [[b.tuftL, 1], [b.tuftR, -1]]) {
    m.bone(bone).color(DARK, 0.1).loft([{ p: [0.32 * s, 2.52, 0.18], r: [0.15, 0.08] }, { p: [0.43 * s, 2.78, 0.1], r: [0.1, 0.055] }, { p: [0.52 * s, 3.06 + (s < 0 ? -0.12 : 0), 0.02], r: 0.012 }], { sides: 5, rough: 0.12, ref: [0, 0, 1] });
  }
}

// Wings lie stretched to the sides in the resting pose. The poses fold them.
function wings(m, b) {
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    const [w1, w2, w3] = [b[`wing${n}`], b[`wing${n}2`], b[`wing${n}3`]];
    m.color(DARK, 0.08).loft([
      { p: [0.45 * s, 1.72, -0.02], r: [0.2, 0.17], bone: [w1, 0, 0] }, { p: [1.1 * s, 1.8, -0.06], r: [0.17, 0.12], bone: [w1, 0, 0] }, { p: [1.75 * s, 1.8, -0.15], r: [0.13, 0.1], bone: [w1, w2, 0.5] }, { p: [2.3 * s, 1.8, -0.2], r: [0.1, 0.08], bone: [w2, 0, 0] }, { p: [2.75 * s, 1.76, -0.25], r: [0.08, 0.06], bone: [w2, w3, 0.5] }, { p: [3.35 * s, 1.7, -0.32], r: 0.025, bone: [w3, 0, 0] },
    ], { sides: 6, rough: 0.06, ref: [0, 1, 0] });
    // Long feathers hang from the arm: outer ones longest, two layers.
    const plume = (bone, x, long, wide, layer, c, tilt) => {
      m.bone(bone).color(c, 0.12);
      const y = 1.78 - layer * 0.05;
      const z = -0.05 - Math.abs(x) * 0.08 + layer * 0.035;
      const dx = tilt * long;
      m.sheet([[x - wide * 0.4, y, z], [x + wide * 0.4, y, z], [x + wide * 0.5 + dx * 0.55, y - long * 0.6, z - 0.04], [x + dx, y - long, z - 0.1], [x - wide * 0.5 + dx * 0.55, y - long * 0.6, z - 0.04]]);
    };
    for (let i = 0; i < 15; i++) {
      const x = 0.62 + i * 0.19;
      const bone = x < 1.75 ? w1 : x < 2.72 ? w2 : w3;
      const t = i / 14;
      plume(bone, x * s, 1.0 + Math.sin(t * 2.4) * 0.62, 0.3, 0, i % 3 ? FEATHER : DARK, s * (0.05 + t * t * 0.95));
    }
    for (let i = 0; i < 12; i++) {
      const x = 0.66 + i * 0.22;
      const bone = x < 1.75 ? w1 : x < 2.72 ? w2 : w3;
      plume(bone, x * s, 0.62 + (i % 3) * 0.05, 0.3, 1, i % 2 ? shade(FEATHER, 1.14) : PALE, s * (0.04 + (i / 11) * 0.4));
    }
    m.bone(w3).color('claw', 0.06).stick([[2.76 * s, 1.76, -0.25], [2.84 * s, 1.95, -0.18], [2.97 * s, 1.99, -0.1]], 0.045, 0.01, { sides: 4 });
  }
}

function legs(m, b) {
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    m.color(DARK, 0.1).loft([{ p: [0.26 * s, 0.95, 0.03], r: 0.24, bone: [b[`leg${n}`], 0, 0] }, { p: [0.3 * s, 0.62, 0.09], r: 0.16, bone: [b[`leg${n}`], 0, 0] }, { p: [0.32 * s, 0.42, 0.12], r: 0.075, bone: [b[`leg${n}`], b[`leg${n}2`], 0.5] }, { p: [0.32 * s, 0.1, 0.08], r: 0.06, bone: [b[`leg${n}2`], 0, 0], c: '#a08a5a' }], { sides: 6, rough: 0.08, ref: [0, 0, 1] });
    m.bone(b[`leg${n}2`]).color('#a08a5a', 0.08);
    for (const [dx, dz] of [[-0.24, 0.34], [0, 0.44], [0.24, 0.34], [0, -0.28]]) {
      m.stick([[0.32 * s, 0.1, 0.08], [0.32 * s + dx * 0.8, 0.1, 0.08 + dz * 0.8]], 0.07, 0.05, { sides: 5 });
      m.color('#3b342c', 0.05).stick([[0.32 * s + dx * 0.8, 0.12, 0.08 + dz * 0.8], [0.32 * s + dx * 1.05, 0.12, 0.08 + dz * 1.05], [0.32 * s + dx * 1.15, -0.02, 0.08 + dz * 1.15]], 0.045, 0.008, { sides: 4 }).color('#a08a5a', 0.08);
    }
  }
}
