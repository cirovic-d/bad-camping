import { shade } from '../palette.js';
import { drawLeg } from '../rig.js';
import { shelf, bulbs, vein } from './growth.js';

// The Crown, facing +z. A stag that has carried its antlers for so long that they took root.

const HIDE = '#7d6a55';
const DARK = '#54483c';
const BONE = '#d9cdb0';

// One antler, as a list of branches: points and how thick they start. The left one; the
// right one is the same tree in another year.
const BEAMS = [
  [[[0.14, 3.2, 1.0], [0.42, 3.62, 0.86], [0.86, 4.0, 0.72], [1.2, 4.55, 0.62], [1.3, 5.2, 0.5]], 0.13],
  [[[0.42, 3.62, 0.86], [0.62, 3.78, 1.24], [0.7, 4.2, 1.5]], 0.075],
  [[[0.86, 4.0, 0.72], [1.35, 4.14, 0.95], [1.72, 4.5, 1.05], [1.86, 4.95, 1.0]], 0.085],
  [[[0.86, 4.0, 0.72], [0.8, 4.6, 0.5], [0.62, 5.1, 0.4]], 0.075],
  [[[1.2, 4.55, 0.62], [1.62, 4.95, 0.45], [1.85, 5.4, 0.3]], 0.065],
  [[[1.35, 4.14, 0.95], [1.75, 4.1, 0.7], [2.1, 4.32, 0.55]], 0.055],
  [[[1.3, 5.2, 0.5], [1.05, 5.62, 0.42]], 0.045],
  [[[1.72, 4.5, 1.05], [1.6, 4.95, 1.3]], 0.045],
];
const LEAVES = [[1.02, 5.6, 0.42, 0.34], [1.34, 5.3, 0.48, 0.42], [1.86, 5.42, 0.3, 0.38], [1.88, 5.0, 1.0, 0.4], [0.62, 5.16, 0.4, 0.34], [2.12, 4.38, 0.54, 0.32], [1.58, 5.0, 1.32, 0.3], [0.7, 4.26, 1.52, 0.26], [1.45, 4.62, 0.75, 0.3]];

export const crown = {
  seed: 151,
  bones: {
    root: [null, [0, 0, 0]], body: ['root', [0, 1.7, -0.7]], chest: ['body', [0, 1.75, 0.2]], neck: ['chest', [0, 2.0, 0.5]], head: ['neck', [0, 2.86, 0.98]], jaw: ['head', [0, 2.78, 1.12]], eyeL: ['head', [0.2, 2.98, 1.24]], eyeR: ['head', [-0.2, 2.98, 1.24]],
    legFL: ['chest', [0.34, 1.62, 0.35]], legFL2: ['legFL', [0.36, 0.86, 0.36]], legFR: ['chest', [-0.34, 1.62, 0.35]], legFR2: ['legFR', [-0.36, 0.86, 0.36]],
    legBL: ['body', [0.38, 1.6, -0.95]], legBL2: ['legBL', [0.42, 0.92, -1.2]], legBR: ['body', [-0.38, 1.6, -0.95]], legBR2: ['legBR', [-0.42, 0.92, -1.2]],
    tail: ['body', [0, 2.05, -1.3]], mossA: ['head', [0.95, 4.08, 0.8]], mossB: ['head', [-1.4, 4.2, 0.95]], mossC: ['head', [1.7, 4.12, 0.72]], beard: ['neck', [0, 2.3, 1.02]], cloak: ['body', [0, 1.5, -0.2]],
  },
  limbs: {
    tail: { tip: [0, -0.3, -0.12], stiff: 60, drag: 5 }, mossA: { tip: [0, -0.8, 0], stiff: 10, drag: 1.8, limit: 1.2 }, mossB: { tip: [0, -1.0, 0], stiff: 9, drag: 1.7, limit: 1.2 }, mossC: { tip: [0, -0.62, 0], stiff: 12, drag: 1.8, limit: 1.2 },
    beard: { tip: [0, -0.6, 0.05], stiff: 26, drag: 3, limit: 0.8 },
  },
  draw(m, b) {
    body(m, b);
    legs(m, b);
    neck(m, b);
    skull(m, b);
    antlers(m, b);
  },
};

function body(m, b) {
  m.color(HIDE, 0.1).loft([
    { p: [0, 1.82, -1.32], r: [0.26, 0.3], bone: [b.body, 0, 0] }, { p: [0, 1.76, -1.1], r: [0.44, 0.5], bone: [b.body, 0, 0] }, { p: [0, 1.7, -0.6], r: [0.5, 0.56], bone: [b.body, 0, 0] }, { p: [0, 1.66, -0.1], r: [0.54, 0.62], bone: [b.body, b.chest, 0.5] },
    { p: [0, 1.76, 0.36], r: [0.46, 0.6], bone: [b.chest, 0, 0] }, { p: [0, 1.95, 0.66], r: [0.32, 0.44], bone: [b.chest, b.neck, 0.3] },
  ], { sides: 9, rough: 0.055 });
  // Ribs under a thin coat, and moss where a back should be.
  m.bone(b.body).color(shade(HIDE, 1.2), 0.08);
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) m.stick([[0.44 * s, 1.95, -0.2 - i * 0.2], [0.55 * s, 1.62, -0.16 - i * 0.2], [0.36 * s, 1.24, -0.1 - i * 0.19]], 0.035, 0.025, { sides: 4 });
  m.color('moss', 0.14);
  for (const [x, y, z, r] of [[0.1, 2.22, -0.5, 0.34], [-0.16, 2.24, -0.05, 0.36], [0.02, 2.2, -0.95, 0.3], [0.22, 2.24, 0.24, 0.26]]) m.blob([x, y, z], [r * 1.1, r * 0.4, r * 1.2], { detail: 1, lump: 0.2 });
  m.color('fern', 0.12);
  for (let i = 0; i < 9; i++) m.at([((i * 0.37) % 0.5) - 0.25, 2.3, -1.0 + i * 0.15], [(i % 3 - 1) * 0.5, i * 1.3, 0], 1, () => m.sheet([[0, 0, 0], [0.07, 0.17, 0.02], [0, 0.4, 0.1], [-0.07, 0.17, 0.02]]));
  bulbs(m, [-0.14, 2.32, -0.32], 5, 0.08);
  for (const [p, out, r] of [[[0.5, 1.95, -0.86], [1, 0.3, -0.2], 0.2], [[-0.52, 1.8, -0.4], [-1, 0.2, 0], 0.22], [[0.54, 1.72, -0.62], [1, 0.1, 0.1], 0.15]]) shelf(m, p, out, r);
  // Rags of bark and hide along the belly.
  m.color(DARK, 0.1).bone(b.cloak);
  for (let i = 0; i < 7; i++) {
    const z = -1.0 + i * 0.22;
    const s = i % 2 ? 1 : -1;
    m.sheet([[0.36 * s, 1.36, z - 0.1], [0.36 * s, 1.36, z + 0.12], [0.33 * s, 0.98 + (i % 3) * 0.09, z + 0.04]]);
  }
  m.bone(b.tail).color(shade(HIDE, 0.8), 0.1).loft([{ p: [0, 2.05, -1.28], r: 0.1 }, { p: [0, 1.86, -1.42], r: 0.11 }, { p: [0, 1.64, -1.44], r: 0.02 }], { sides: 5, rough: 0.15 });
}

function legs(m, b) {
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    drawLeg(m, b, `legF${n}`, { hip: [0.34 * s, 1.55, 0.36], knee: [0.36 * s, 0.86, 0.36], foot: [0.36 * s, 0.16, 0.42], r: [0.21, 0.1, 0.075], color: HIDE, low: DARK });
    m.color('hoof', 0.06).loft([{ p: [0.36 * s, 0.2, 0.43], r: [0.085, 0.09] }, { p: [0.36 * s, 0.0, 0.5], r: [0.12, 0.15] }], { sides: 6, rough: 0.05, ref: [0, 0, 1] });
    drawLeg(m, b, `legB${n}`, { hip: [0.38 * s, 1.55, -0.92], knee: [0.42 * s, 0.92, -1.2], foot: [0.4 * s, 0.16, -1.02], r: [0.29, 0.11, 0.078], color: HIDE, low: DARK });
    m.color('hoof', 0.06).loft([{ p: [0.4 * s, 0.2, -1.0], r: [0.085, 0.09] }, { p: [0.4 * s, 0.0, -0.94], r: [0.12, 0.15] }], { sides: 6, rough: 0.05, ref: [0, 0, 1] });
    // Roots have climbed up from the ground.
    m.bone(b[`legF${n}2`]).color('bark', 0.1).stick([[0.44 * s, 0.05, 0.5], [0.3 * s, 0.4, 0.5], [0.45 * s, 0.7, 0.42]], 0.035, 0.02, { sides: 4 });
    m.bone(b[`legB${n}2`]).stick([[0.3 * s, 0.05, -0.9], [0.5 * s, 0.4, -1.02], [0.38 * s, 0.76, -1.24]], 0.035, 0.02, { sides: 4 });
  }
}

function neck(m, b) {
  m.color(HIDE, 0.09).loft([
    { p: [0, 1.96, 0.5], r: [0.35, 0.44], bone: [b.chest, b.neck, 0.5] }, { p: [0, 2.3, 0.74], r: [0.29, 0.34], bone: [b.neck, 0, 0] }, { p: [0, 2.66, 0.94], r: [0.23, 0.26], bone: [b.neck, 0, 0] }, { p: [0, 2.92, 1.06], r: [0.2, 0.22], bone: [b.neck, b.head, 0.7] },
  ], { sides: 8, rough: 0.06 });
  // The neck split open under the weight. Something else holds it together now.
  m.bone(b.neck).color('growthDark', 0.08).loft([{ p: [0, 2.08, 0.96], r: [0.13, 0.05] }, { p: [0.02, 2.34, 1.08], r: [0.2, 0.06] }, { p: [0, 2.62, 1.18], r: [0.13, 0.05] }], { sides: 6, rough: 0.14, ref: [1, 0, 0] });
  m.color('glowTeal', 0.1).emit(1.5).loft([{ p: [0, 2.13, 1.02], r: [0.07, 0.05] }, { p: [0.02, 2.34, 1.13], r: [0.13, 0.06] }, { p: [0, 2.57, 1.21], r: [0.07, 0.05] }], { sides: 6, rough: 0.14, ref: [1, 0, 0] }).emit(0);
  for (const s of [1, -1]) {
    vein(m, [[0.1 * s, 2.3, 1.08], [0.28 * s, 2.34, 0.92], [0.33 * s, 2.2, 0.7]], 0.028);
    vein(m, [[0.08 * s, 2.5, 1.16], [0.24 * s, 2.6, 1.02], [0.26 * s, 2.56, 0.82]], 0.024);
    shelf(m, [0.27 * s, 2.42, 0.72], [s, 0.2, -0.2], 0.17);
  }
  m.bone(b.beard).color('#8f9a78', 0.12);
  for (const [x, l] of [[-0.12, 0.5], [0, 0.72], [0.11, 0.42]]) m.loft([{ p: [x, 2.3, 0.98], r: [0.07, 0.03] }, { p: [x * 1.1, 2.3 - l * 0.5, 1.02], r: [0.055, 0.025] }, { p: [x * 0.8, 2.3 - l, 1.0], r: 0.008 }], { sides: 4, rough: 0.2, ref: [1, 0, 0] });
}

function skull(m, b) {
  // Half of the face has gone. The other half has not noticed.
  m.bone(b.head).color(BONE, 0.07).loft([
    { p: [0, 2.96, 0.92], r: [0.2, 0.22] }, { p: [0, 2.99, 1.14], r: [0.215, 0.21] }, { p: [0, 2.9, 1.42], r: [0.15, 0.15] }, { p: [0, 2.8, 1.72], r: [0.1, 0.1] }, { p: [0, 2.74, 1.94], r: [0.085, 0.07] },
  ], { sides: 8, rough: 0.05 });
  m.color(HIDE, 0.09).loft([{ p: [0, 3.1, 0.86], r: [0.17, 0.14] }, { p: [0.02, 3.15, 1.1], r: [0.18, 0.1] }, { p: [0.05, 3.05, 1.36], r: [0.11, 0.07] }, { p: [0.06, 2.96, 1.55], r: [0.03, 0.02] }], { sides: 7, rough: 0.09 });
  for (const s of [1, -1]) {
    m.color('ink', 0.02).blob([0.17 * s, 2.99, 1.22], [0.09, 0.1, 0.11], { detail: 1, lump: 0.04 });
    m.color(HIDE, 0.08).at([0.2 * s, 3.08, 0.92], [0.1, 0.5 * s, -1.0 * s], 1, () => m.loft([{ p: [0, 0, 0], r: [0.06, 0.05] }, { p: [0, 0.2, 0], r: [0.12, 0.035] }, { p: [0, 0.46, 0.02], r: 0.012 }], { sides: 5, rough: 0.07, ref: [0, 0, 1] }));
    m.color('ink', 0.02).blob([0.05 * s, 2.8, 1.96], [0.03, 0.022, 0.03], { detail: 0 });
  }
  m.bone(b.eyeL).color('glowTeal', 0.05).emit(2).blob([0.215, 2.99, 1.25], 0.052, { detail: 1 }).emit(0);
  m.bone(b.eyeR).color('glowTeal', 0.05).emit(2).blob([-0.215, 2.99, 1.25], 0.038, { detail: 1 }).emit(0);
  m.bone(b.jaw).color(shade(BONE, 0.9), 0.07).loft([{ p: [0, 2.76, 1.12], r: [0.13, 0.06] }, { p: [0, 2.7, 1.5], r: [0.085, 0.045] }, { p: [0, 2.67, 1.88], r: [0.06, 0.035] }], { sides: 6, rough: 0.05 });
  m.color('tooth', 0.06);
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) m.box([0.05 * s, 2.735, 1.42 + i * 0.11], [0.03, 0.05, 0.07], { rough: 0.05 });
}

function antlers(m, b) {
  m.bone(b.head);
  for (const s of [1, -1]) {
    const w = s > 0 ? 1 : 0.94;
    const turn = ([x, y, z], i) => [x * s * w, y + (s < 0 ? Math.sin(i * 2.1 + x) * 0.12 - 0.05 * x : 0), z + (s < 0 ? 0.1 * x : 0)];
    BEAMS.forEach(([points, r], i) => m.color(i ? 'bark' : 'barkDark', 0.1).stick(points.map(turn), r, r * 0.42, { sides: i ? 5 : 7, rough: 0.1 }));
    // Burr at the root of each beam.
    m.color('bark', 0.12).loft([{ p: [0.13 * s, 3.14, 1.0], r: 0.13 }, { p: [0.17 * s, 3.24, 0.98], r: 0.17 }, { p: [0.22 * s, 3.32, 0.96], r: 0.12 }], { sides: 7, rough: 0.15 });
    LEAVES.forEach((l, i) => {
      if (s < 0 && i % 4 === 3) return; // the wind has had some
      const [x, y, z] = turn(l, i);
      m.color(['maple', 'mapleGold', 'mapleRed', 'birchGold'][(i + (s > 0 ? 0 : 1)) % 4], 0.14).blob([x, y, z], [l[3], l[3] * 0.72, l[3] * 0.9], { detail: 1, lump: 0.24 });
    });
  }
  // A nest. Somebody still lives there.
  m.color('#8a7048', 0.14).loft([{ p: [0.86, 4.04, 0.76], r: 0.16 }, { p: [0.86, 4.14, 0.76], r: 0.25 }, { p: [0.86, 4.12, 0.76], r: 0.17 }], { sides: 8, rough: 0.15, ref: [0, 0, 1] });
  m.color('#cfe0dc', 0.05).blob([0.82, 4.16, 0.72], [0.06, 0.075, 0.06], { detail: 0 }).blob([0.91, 4.16, 0.8], [0.06, 0.075, 0.06], { detail: 0 });
  for (const [x, y, z] of [[1.3, 4.36, 0.98], [-0.72, 4.3, 0.62], [-1.5, 4.5, 1.2]]) bulbs(m, [x, y, z], 3, 0.09);
  m.color('#9aa585', 0.12);
  const moss = (bone, [x, y, z], l) => {
    m.bone(bone);
    for (const [dx, k] of [[-0.09, 0.8], [0.02, 1], [0.12, 0.65]]) m.sheet([[x + dx - 0.05, y, z], [x + dx + 0.05, y, z], [x + dx + 0.035, y - l * k * 0.6, z + 0.03], [x + dx, y - l * k, z], [x + dx - 0.035, y - l * k * 0.6, z - 0.03]]);
  };
  moss(b.mossA, [0.95, 4.08, 0.8], 0.85);
  moss(b.mossB, [-1.4, 4.2, 0.95], 1.1);
  moss(b.mossC, [1.7, 4.12, 0.72], 0.7);
}
