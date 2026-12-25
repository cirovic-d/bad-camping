import { shade } from '../palette.js';
import { shelf, bulbs, vein, patch } from './growth.js';

// Old Lucky, facing +z: a hare the size of a car, hung with other hares' luck.

const FUR = '#a08a70';
const PALE = '#d8c9ac';
const STRINGS = [[0.62, 1.66, 0.62, 0.62], [0.32, 1.5, 0.98, 0.78], [-0.06, 1.44, 1.06, 0.92], [-0.42, 1.52, 0.94, 0.7], [-0.66, 1.68, 0.56, 0.84]];

const strung = Object.fromEntries(STRINGS.map(([x, y, z], i) => [`s${i}`, ['chest', [x, y, z]]]));

export const lucky = {
  seed: 113,
  bones: {
    root: [null, [0, 0, 0]], body: ['root', [0, 0.95, -0.55]], chest: ['body', [0, 1.1, 0.2]], head: ['chest', [0, 1.72, 0.72]], jaw: ['head', [0, 1.68, 0.95]],
    eyeL: ['head', [0.36, 2.08, 1.02]], eyeR: ['head', [-0.37, 2.02, 1.04]],
    earL: ['head', [0.2, 2.35, 0.62]], earL2: ['earL', [0.36, 2.98, 0.42]], earR: ['head', [-0.2, 2.35, 0.62]], earR2: ['earR', [-0.34, 3.1, 0.42]], tail: ['body', [0, 1.05, -1.4]],
    legFL: ['chest', [0.5, 1.05, 0.42]], legFL2: ['legFL', [0.55, 0.52, 0.62]], legFR: ['chest', [-0.5, 1.05, 0.42]], legFR2: ['legFR', [-0.55, 0.52, 0.62]],
    legBL: ['body', [0.72, 0.95, -0.7]], legBL2: ['legBL', [0.86, 0.3, -1.05]], legBR: ['body', [-0.72, 0.95, -0.7]], legBR2: ['legBR', [-0.86, 0.3, -1.05]],
    e0: ['earL2', [0.7, 3.12, 0.44]], ...strung,
  },
  limbs: {
    earL2: { tip: [0.4, 0.12, 0.05], stiff: 90, drag: 6, limit: 0.7 }, earR2: { tip: [-0.05, 0.6, -0.1], stiff: 120, drag: 6, limit: 0.6 }, tail: { tip: [0, 0.1, -0.3], stiff: 140, drag: 7, limit: 0.5 },
    e0: { tip: [0, -0.5, 0], stiff: 14, drag: 1.6, limit: 1.4 },
    ...Object.fromEntries(STRINGS.map(([, , , l], i) => [`s${i}`, { tip: [0, -l, 0.04], stiff: 16, drag: 1.7, limit: 1.3 }])),
  },
  draw(m, b) {
    body(m, b);
    legs(m, b);
    head(m, b);
    ears(m, b);
    luck(m, b);
    // It started on his back.
    m.bone(b.body);
    for (const [p, out, r] of [[[0.42, 1.86, -0.62], [0.6, 0.5, -0.2], 0.34], [[0.16, 2.02, -0.36], [0.4, 0.6, 0.3], 0.24], [[-0.36, 1.92, -0.8], [-0.7, 0.5, -0.4], 0.3], [[0.6, 1.62, -0.92], [0.9, 0.3, -0.5], 0.22], [[-0.62, 1.66, -0.36], [-1, 0.4, 0.1], 0.2]]) shelf(m, p, out, r);
    bulbs(m, [-0.06, 1.98, -0.68], 6, 0.13);
    vein(m, [[0.2, 2.06, -0.2], [0.42, 1.92, 0.05], [0.66, 1.6, 0.1], [0.78, 1.28, 0.02]], 0.035);
    vein(m, [[-0.3, 2.02, -0.3], [-0.55, 1.8, -0.02], [-0.72, 1.42, 0.12]], 0.03);
  },
};

function body(m, b) {
  m.color(FUR, 0.1).loft([
    { p: [0, 0.98, -1.42], r: [0.3, 0.32], bone: [b.body, 0, 0] }, { p: [0, 1.05, -1.18], r: [0.74, 0.7], bone: [b.body, 0, 0] }, { p: [0, 1.1, -0.72], r: [0.98, 0.92], bone: [b.body, 0, 0] }, { p: [0, 1.14, -0.2], r: [0.98, 0.9], bone: [b.body, 0, 0] },
    { p: [0, 1.16, 0.2], r: [0.82, 0.76], bone: [b.body, b.chest, 0.6] }, { p: [0, 1.28, 0.55], r: [0.62, 0.6], bone: [b.chest, 0, 0] }, { p: [0, 1.58, 0.72], r: [0.46, 0.46], bone: [b.chest, b.head, 0.4] },
  ], { sides: 11, rough: 0.055, profile: [1, 1, 1.02, 1, 0.98, 0.93, 0.92, 0.93, 0.98, 1, 1.02] });
  // Tufts that never lie flat.
  m.bone(b.body).color(shade(FUR, 0.82), 0.1);
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.34;
    const z = -0.9 + (i % 3) * 0.42;
    m.at([Math.sin(a) * 0.86, 1.14 + Math.cos(a) * 0.82, z], [-0.75, 0, -a], 1, () => m.loft([{ p: [0, -0.05, 0], r: [0.13, 0.07] }, { p: [0.02, 0.24, 0], r: 0.012 }], { sides: 4, rough: 0.15 }));
  }
  m.bone(b.chest).color(PALE, 0.1).blob([0, 1.24, 0.7], [0.5, 0.52, 0.36], { detail: 1, lump: 0.1 });
  // The soft place: skin so thin that the light comes through.
  m.color('growthTeal', 0.12).emit(0.55).blob([0, 0.86, 0.3], [0.56, 0.44, 0.56], { detail: 1, lump: 0.08 });
  m.color('glowTeal', 0.1).emit(1.5).blob([0.05, 0.82, 0.58], [0.34, 0.28, 0.34], { detail: 1, lump: 0.1 }).emit(0);
  for (const [x, y, z] of [[0.3, 0.98, 0.78], [-0.26, 0.92, 0.84], [0.02, 0.6, 0.82]]) vein(m, [[x * 0.4, 0.84, 0.88], [x, y, z], [x * 1.7, y + 0.12, z - 0.24]], 0.03);
  m.bone(b.tail).color(PALE, 0.1).blob([0, 1.1, -1.6], [0.3, 0.3, 0.27], { detail: 1, lump: 0.22 });
}

function legs(m, b) {
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    // Forelegs with the claws of something that digs.
    m.color(FUR, 0.09).loft([
      { p: [0.38 * s, 1.22, 0.38], r: 0.24, bone: [b[`legF${n}`], 0, 0] }, { p: [0.52 * s, 1.0, 0.44], r: 0.235, bone: [b[`legF${n}`], 0, 0] }, { p: [0.55 * s, 0.52, 0.62], r: 0.165, bone: [b[`legF${n}`], b[`legF${n}2`], 0.5] }, { p: [0.54 * s, 0.2, 0.68], r: 0.15, bone: [b[`legF${n}2`], 0, 0] },
    ], { sides: 7, rough: 0.07, ref: [0, 0, 1] });
    m.bone(b[`legF${n}2`]).color(shade(FUR, 0.8), 0.09).loft([{ p: [0.54 * s, 0.16, 0.5], r: [0.17, 0.12] }, { p: [0.54 * s, 0.13, 0.78], r: [0.22, 0.13] }, { p: [0.54 * s, 0.1, 0.98], r: [0.17, 0.08] }], { sides: 7, rough: 0.07 });
    m.color('claw', 0.08);
    for (const t of [-1, 0, 1]) m.stick([[(0.54 + t * 0.11) * s, 0.12, 0.98], [(0.54 + t * 0.14) * s, 0.13, 1.16], [(0.54 + t * 0.15) * s, 0.02, 1.3]], 0.045, 0.01, { sides: 4 });
    // Haunches like two sofas.
    m.bone(b[`legB${n}`]).color(FUR, 0.09).blob([0.72 * s, 0.88, -0.62], [0.42, 0.7, 0.7], { detail: 1, lump: 0.07 });
    if (s > 0) patch(m, [1.02, 1.0, -0.6], [0.14, 0.26, 0.24]);
    m.bone(b[`legB${n}2`]).color(FUR, 0.09).loft([{ p: [0.86 * s, 0.34, -1.16], r: [0.2, 0.2] }, { p: [0.88 * s, 0.17, -0.7], r: [0.23, 0.17] }, { p: [0.9 * s, 0.13, -0.05], r: [0.25, 0.13] }, { p: [0.9 * s, 0.1, 0.32], r: [0.18, 0.08] }], { sides: 7, rough: 0.06 });
    m.color('claw', 0.08);
    for (const t of [-1, 0, 1]) m.stick([[(0.9 + t * 0.11) * s, 0.1, 0.32], [(0.9 + t * 0.13) * s, 0.04, 0.5]], 0.04, 0.012, { sides: 4 });
  }
}

function head(m, b) {
  m.bone(b.head).color(FUR, 0.09).loft([
    { p: [0, 1.86, 0.42], r: [0.36, 0.38] }, { p: [0, 1.98, 0.74], r: [0.5, 0.5] }, { p: [0, 1.95, 1.05], r: [0.45, 0.42] }, { p: [0, 1.86, 1.36], r: [0.32, 0.27] }, { p: [0, 1.82, 1.58], r: [0.18, 0.15] },
  ], { sides: 9, rough: 0.05 });
  // Cheeks, a split lip, and teeth that did not stop growing.
  for (const s of [1, -1]) m.color(PALE, 0.08).blob([0.15 * s, 1.7, 1.46], [0.19, 0.17, 0.2], { detail: 1, lump: 0.1 });
  m.color('#c58f86', 0.06).blob([0, 1.86, 1.68], [0.095, 0.07, 0.07], { detail: 0 });
  m.color('tooth', 0.08).loft([{ p: [0.075, 1.68, 1.58], r: [0.07, 0.035] }, { p: [0.085, 1.4, 1.6], r: [0.066, 0.03] }, { p: [0.12, 1.16, 1.52], r: [0.05, 0.016] }], { sides: 5, rough: 0.06, ref: [1, 0, 0] });
  m.loft([{ p: [-0.075, 1.68, 1.58], r: [0.07, 0.035] }, { p: [-0.07, 1.46, 1.61], r: [0.066, 0.03] }, { p: [-0.09, 1.33, 1.58], r: [0.056, 0.02] }], { sides: 5, rough: 0.06, ref: [1, 0, 0] });
  m.bone(b.jaw).color(shade(FUR, 0.86), 0.09).loft([{ p: [0, 1.66, 0.8], r: [0.3, 0.12] }, { p: [0, 1.6, 1.12], r: [0.27, 0.12] }, { p: [0, 1.6, 1.42], r: [0.13, 0.08] }], { sides: 7, rough: 0.07 });
  m.color('gums', 0.05).box([0, 1.68, 1.18], [0.3, 0.04, 0.42], { rough: 0.04 }).color('tooth', 0.06);
  for (const s of [1, -1]) m.stick([[0.06 * s, 1.65, 1.42], [0.07 * s, 1.8, 1.5]], 0.045, 0.02, { sides: 4 });
  m.bone(b.head).color('ink', 0.02);
  for (const s of [1, -1]) for (const t of [0, 1, 2]) m.stick([[0.24 * s, 1.76 + t * 0.04, 1.46], [0.62 * s, 1.68 + t * 0.12, 1.5], [0.86 * s, 1.54 + t * 0.2, 1.4]], 0.011, 0.004, { sides: 3 });
  // One eye has seen everything. The other one sees something else.
  m.color(shade(FUR, 0.7), 0.06).blob([0.34, 2.08, 0.98], [0.2, 0.22, 0.2], { detail: 1, lump: 0.05 }).blob([-0.35, 2.02, 1.0], [0.24, 0.25, 0.2], { detail: 1, lump: 0.05 });
  m.bone(b.eyeL).eye([0.41, 2.09, 1.05], 0.17, [0.75, 0.15, 0.7], { look: [-0.2, 0], size: 0.3, white: '#e9d9a6' });
  m.bone(b.eyeR).eye([-0.42, 2.03, 1.07], 0.215, [-0.72, 0.1, 0.72], { look: [0.1, 0.1], size: 0.2, white: '#a9f0df', glow: 0.8, pupil: 'growthDark' });
  m.bone(b.head);
  shelf(m, [-0.42, 2.26, 0.72], [-1, 0.5, 0.2], 0.2);
  bulbs(m, [-0.24, 2.38, 0.88], 3, 0.09, { up: [-0.4, 0.9, 0.2] });
}

function ears(m, b) {
  const ear = (rings) => m.color(FUR, 0.09).loft(rings.map(([p, r, bone]) => ({ p, r: [r, r * 0.34], bone })), { sides: 7, rough: 0.05, ref: [0, 0, 1] });
  ear([[[-0.18, 2.3, 0.64], 0.13, [b.earR, 0, 0]], [[-0.25, 2.66, 0.55], 0.2, [b.earR, 0, 0]], [[-0.34, 3.1, 0.42], 0.21, [b.earR, b.earR2, 0.5]], [[-0.39, 3.5, 0.33], 0.15, [b.earR2, 0, 0]], [[-0.41, 3.76, 0.28], 0.035, [b.earR2, 0, 0]]]);
  m.bone(b.earR).color('#c08a80', 0.07).sheet([[-0.32, 2.5, 0.68], [-0.14, 2.5, 0.68], [-0.2, 3.06, 0.53], [-0.44, 3.06, 0.53]]);
  m.bone(b.earR2).sheet([[-0.44, 3.08, 0.525], [-0.21, 3.08, 0.525], [-0.31, 3.5, 0.42], [-0.45, 3.48, 0.42]]);
  ear([[[0.18, 2.3, 0.64], 0.13, [b.earL, 0, 0]], [[0.25, 2.64, 0.54], 0.19, [b.earL, 0, 0]], [[0.36, 2.98, 0.42], 0.19, [b.earL, b.earL2, 0.5]], [[0.58, 3.12, 0.42], 0.16, [b.earL2, 0, 0]], [[0.82, 3.02, 0.48], 0.11, [b.earL2, 0, 0]], [[0.98, 2.84, 0.52], 0.02, [b.earL2, 0, 0]]]);
  m.bone(b.earL).color('#c08a80', 0.07).sheet([[0.14, 2.48, 0.68], [0.33, 2.48, 0.67], [0.45, 2.92, 0.55], [0.22, 2.92, 0.55]]);
}

// A foot on a string: fur, a tin cap, a knot.
function foot(m, [x, y, z], s, fur, yaw) {
  m.at([x, y, z], [0.15, yaw, 0.1], s, () => {
    m.color(fur, 0.1).loft([{ p: [0, 0, 0], r: 0.1 }, { p: [0, -0.18, 0.01], r: [0.12, 0.1] }, { p: [0, -0.36, 0.05], r: [0.13, 0.11] }, { p: [0, -0.44, 0.13], r: [0.08, 0.05] }], { sides: 6, rough: 0.09, ref: [0, 0, 1] });
    m.color('claw', 0.05);
    for (const t of [-1, 0, 1]) m.stick([[t * 0.06, -0.42, 0.15], [t * 0.07, -0.47, 0.23]], 0.016, 0.004, { sides: 3 });
    m.color('brass', 0.08).loft([{ p: [0, 0.05, 0], r: 0.075 }, { p: [0, -0.05, 0], r: 0.118 }], { sides: 6, rough: 0.04, ref: [0, 0, 1] });
  });
}

function luck(m, b) {
  // The rope round his neck.
  m.bone(b.chest).color('#8c3a34', 0.1).loft(STRINGS.map(([x, y, z]) => ({ p: [x, y, z], r: 0.045 })), { sides: 5, rough: 0.12 });
  m.stick([[0.62, 1.66, 0.62], [0.4, 2.02, 0.3], [0, 2.1, 0.22], [-0.42, 2.04, 0.28], [-0.66, 1.68, 0.56]], 0.045, 0.045, { rough: 0.12 });
  const furs = ['#8f7f70', '#e8dfcc', '#b99d7e', '#5f5148', '#c8b08a', '#a48f7c', '#d9c3a0'];
  let k = 0;
  STRINGS.forEach(([x, y, z, l], i) => {
    m.bone(b[`s${i}`]).color('#a5493f', 0.1).stick([[x, y, z], [x, y - l + 0.1, z + 0.03]], 0.016, 0.014, { sides: 3 });
    const n = l > 0.8 ? 3 : 2;
    for (let j = 0; j < n; j++) foot(m, [x + (j % 2 ? 0.08 : -0.05), y - 0.14 - ((l - 0.2) / n) * j, z + 0.05 + (j % 2) * 0.05], 0.58 + ((k * 7) % 5) * 0.06, furs[k++ % 7], k * 1.7);
  });
  m.bone(b.e0).color('#a5493f', 0.1).stick([[0.7, 3.06, 0.46], [0.7, 2.66, 0.46]], 0.016, 0.014, { sides: 3 });
  foot(m, [0.7, 2.72, 0.46], 0.6, '#e8dfcc', 0.6);
}
