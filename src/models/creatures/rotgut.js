import { shade } from '../palette.js';
import { shelf, bulbs, vein } from './growth.js';

// Rotgut, facing +z. A bear that ate everything, then the thing that fell, then the rest.
// He walks upright because the belly will not let him do anything else.

const FUR = '#5d4a3b';
const DARK = '#46382e';
const MUZZLE = '#a98a66';

export const rotgut = {
  seed: 171,
  bones: {
    root: [null, [0, 0, 0]], hips: ['root', [0, 0.95, -0.2]], chest: ['hips', [0, 1.75, -0.1]], neck: ['chest', [0, 2.4, 0.2]], head: ['neck', [0, 2.5, 0.55]], jaw: ['head', [0, 2.42, 0.72]], belly: ['hips', [0, 1.15, 0.3]],
    armL: ['chest', [0.86, 2.12, 0.05]], armL2: ['armL', [1.3, 1.35, 0.05]], handL: ['armL2', [1.36, 0.72, 0.36]], armR: ['chest', [-0.86, 2.12, 0.05]], armR2: ['armR', [-1.3, 1.35, 0.05]], handR: ['armR2', [-1.36, 0.72, 0.36]],
    legL: ['hips', [0.5, 0.88, -0.2]], legL2: ['legL', [0.62, 0.46, 0.06]], legR: ['hips', [-0.5, 0.88, -0.2]], legR2: ['legR', [-0.62, 0.46, 0.06]],
    drool: ['jaw', [0.06, 2.4, 1.16]], pin: ['chest', [0.42, 2.0, 0.92]],
  },
  limbs: { drool: { tip: [0, -0.4, 0], stiff: 20, drag: 2, limit: 1 }, pin: { tip: [0, -0.3, 0], stiff: 24, drag: 2, limit: 1 } },
  draw(m, b) {
    trunk(m, b);
    limbs(m, b);
    head(m, b);
  },
};

function trunk(m, b) {
  // Open at the front: fur, then a ragged edge, then what shines.
  m.color(FUR, 0.1).loft([
    { p: [0, 0.6, -0.3], r: [0.72, 0.56], bone: [b.hips, 0, 0] }, { p: [0, 0.98, -0.22], r: [1.05, 0.9], bone: [b.hips, 0, 0] }, { p: [0, 1.4, -0.16], r: [1.18, 1.0], bone: [b.hips, b.chest, 0.3] }, { p: [0, 1.85, -0.14], r: [1.12, 0.9], bone: [b.chest, 0, 0] },
    { p: [0, 2.22, -0.08], r: [0.92, 0.7], bone: [b.chest, 0, 0] }, { p: [0, 2.48, 0.08], r: [0.54, 0.46], bone: [b.chest, b.neck, 0.5] }, { p: [0, 2.58, 0.24], r: [0.3, 0.3], bone: [b.neck, 0, 0] },
  ], { sides: 12, rough: 0.055, ref: [0, 0, 1] });
  m.color(shade(FUR, 0.82), 0.12);
  for (let i = 0; i < 16; i++) {
    const a = 1.2 + (i / 15) * 3.9;
    const y = 1.1 + (i % 4) * 0.36;
    const r = 1.12 - Math.abs(y - 1.4) * 0.28;
    m.bone(y > 1.5 ? b.chest : b.hips).at([Math.sin(a) * r, y, -0.16 + Math.cos(a) * r * 0.86], [2.5, a, 0], 1, () => m.loft([{ p: [0, -0.02, 0], r: [0.16, 0.06] }, { p: [0, 0.3, 0.07], r: 0.015 }], { sides: 4, rough: 0.14, ref: [0, 0, 1] }));
  }
  // The belly wall. It shines through, and things press against it from inside.
  m.bone(b.belly).color('#4f8f6a', 0.08).emit(0.5).blob([0, 1.14, 0.46], [0.82, 0.72, 0.62], { detail: 2, lump: 0.035 });
  m.color('glowTeal', 0.08).emit(1.35).blob([0.02, 1.06, 0.66], [0.56, 0.46, 0.5], { detail: 2, lump: 0.05 }).emit(0);
  m.color('#24473c', 0.05);
  // A lantern, a boot, a fork, somebody's antler.
  m.at([-0.24, 1.14, 1.115], [-0.05, -0.32, 0.3], 1, () => m.box([0, 0, 0], [0.15, 0.2, 0.05]).box([0, 0.13, 0], [0.1, 0.05, 0.05]).stick([[-0.06, 0.16, 0], [0, 0.24, 0], [0.06, 0.16, 0]], 0.012, 0.012, { sides: 3 }));
  m.at([0.26, 0.98, 1.1], [0.1, 0.36, -0.5], 1, () => m.box([0, 0.06, 0], [0.12, 0.2, 0.05]).box([0.07, -0.06, 0], [0.24, 0.09, 0.05]));
  m.at([0.06, 1.33, 1.08], [-0.35, 0, 1.0], 1, () => m.box([0, 0, 0], [0.03, 0.26, 0.03]).box([0, 0.15, 0], [0.09, 0.03, 0.03]).box([-0.03, 0.2, 0], [0.018, 0.09, 0.03]).box([0.03, 0.2, 0], [0.018, 0.09, 0.03]));
  // Where the fur gave way, and the stitches somebody tried.
  m.bone(b.hips).color(DARK, 0.12);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * 6.283;
    const x = Math.cos(a);
    const y = Math.sin(a);
    const z = 0.7 - Math.abs(x) * 0.2 - Math.max(0, y) * 0.12;
    m.at([x * 0.84, 1.16 + y * 0.72, z], [0, x * 0.7, a - 1.57], 1, () => m.loft([{ p: [0, 0.14, -0.08], r: [0.2, 0.08] }, { p: [0, -0.02, 0.03], r: [0.12, 0.05] }, { p: [0.02, -0.2 - (i % 3) * 0.05, 0.05], r: 0.015 }], { sides: 4, rough: 0.16, ref: [0, 0, 1] }));
  }
  m.color('#cfc3a2', 0.05);
  for (const [x, y, r] of [[-0.62, 1.62, 0.6], [-0.42, 1.74, 0.35], [0.5, 1.7, -0.45]]) m.at([x, y, 0.72 - Math.abs(x) * 0.25], [0, x * 0.6, r], 1, () => m.box([0, 0, 0.02], [0.035, 0.32, 0.03], { rough: 0.1 }));
  m.bone(b.chest);
  for (const [p, out, r] of [[[0.72, 2.1, -0.5], [0.8, 0.4, -0.8], 0.32], [[0.4, 2.26, -0.58], [0.3, 0.5, -1], 0.24], [[-0.86, 1.8, -0.5], [-0.9, 0.2, -0.6], 0.28]]) shelf(m, p, out, r);
  bulbs(m, [-0.42, 2.36, -0.32], 5, 0.12);
  vein(m, [[-0.55, 1.62, 0.72], [-0.7, 1.95, 0.55], [-0.52, 2.22, 0.42]], 0.035);
  vein(m, [[0.6, 1.5, 0.74], [0.86, 1.78, 0.5], [0.78, 2.08, 0.34]], 0.035);
  // A camping mug on a safety pin, worn like a medal.
  m.bone(b.pin).color('metal', 0.05).stick([[0.42, 2.02, 0.74], [0.42, 1.86, 0.84]], 0.014, 0.014, { sides: 3 }).color('#c8503f', 0.07).drum([0.42, 1.66, 0.86], 0.075, 0.085, 0.17, { sides: 7 }).stick([[0.5, 1.8, 0.86], [0.57, 1.75, 0.86], [0.5, 1.69, 0.86]], 0.014, 0.014, { sides: 3 });
}

function limbs(m, b) {
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const [up, low, hand, leg, leg2] = [b[`arm${n}`], b[`arm${n}2`], b[`hand${n}`], b[`leg${n}`], b[`leg${n}2`]];
    m.color(FUR, 0.1).loft([
      { p: [0.55 * s, 2.14, 0], r: 0.4, bone: [b.chest, up, 0.5] }, { p: [0.92 * s, 2.06, 0.02], r: 0.42, bone: [up, 0, 0] }, { p: [1.14 * s, 1.72, 0.03], r: 0.33, bone: [up, 0, 0] }, { p: [1.3 * s, 1.35, 0.05], r: 0.27, bone: [up, low, 0.5] }, { p: [1.36 * s, 1.0, 0.2], r: 0.28, bone: [low, 0, 0] }, { p: [1.36 * s, 0.72, 0.34], r: 0.25, bone: [low, hand, 0.6] },
    ], { sides: 8, rough: 0.07, ref: [0, 0, 1] });
    m.bone(hand).color(DARK, 0.09).blob([1.36 * s, 0.6, 0.42], [0.3, 0.26, 0.32], { detail: 1, lump: 0.08 }).color('#8a6a5a', 0.06).blob([1.33 * s, 0.5, 0.5], [0.2, 0.16, 0.22], { detail: 0 });
    m.color('claw', 0.07);
    for (const t of [-1.5, -0.5, 0.5, 1.5]) m.stick([[(1.36 + t * 0.13) * s, 0.55, 0.64], [(1.36 + t * 0.16) * s, 0.48, 0.86], [(1.36 + t * 0.17) * s, 0.28, 0.96]], 0.055, 0.012, { sides: 5 });
    m.color(DARK, 0.1).loft([{ p: [0.4 * s, 0.95, -0.24], r: 0.46, bone: [leg, 0, 0] }, { p: [0.58 * s, 0.7, -0.1], r: 0.43, bone: [leg, 0, 0] }, { p: [0.64 * s, 0.42, 0.04], r: 0.32, bone: [leg, leg2, 0.5] }, { p: [0.64 * s, 0.16, 0.02], r: 0.27, bone: [leg2, 0, 0] }], { sides: 8, rough: 0.07, ref: [0, 0, 1] });
    m.bone(leg2).loft([{ p: [0.64 * s, 0.14, -0.22], r: [0.24, 0.14] }, { p: [0.66 * s, 0.14, 0.14], r: [0.3, 0.15] }, { p: [0.68 * s, 0.1, 0.44], r: [0.24, 0.1] }], { sides: 7, rough: 0.06 });
    m.color('claw', 0.07);
    for (const t of [-1, 0, 1]) m.stick([[(0.68 + t * 0.14) * s, 0.1, 0.46], [(0.68 + t * 0.17) * s, 0.04, 0.68]], 0.045, 0.012, { sides: 4 });
  }
}

function head(m, b) {
  // Far too small for the rest of him.
  m.bone(b.head).color(FUR, 0.08).loft([{ p: [0, 2.52, 0.36], r: [0.24, 0.24] }, { p: [0, 2.6, 0.58], r: [0.32, 0.3] }, { p: [0, 2.58, 0.8], r: [0.27, 0.24] }], { sides: 8, rough: 0.06 });
  m.color(MUZZLE, 0.07).loft([{ p: [0, 2.52, 0.78], r: [0.19, 0.14] }, { p: [0, 2.49, 1.02], r: [0.15, 0.1] }, { p: [0, 2.49, 1.16], r: [0.1, 0.07] }], { sides: 7, rough: 0.05 });
  m.color('nose', 0.04).blob([0, 2.55, 1.18], [0.08, 0.055, 0.05], { detail: 0 });
  m.color('tooth', 0.08);
  for (const s of [1, -1]) {
    m.stick([[0.09 * s, 2.42, 1.06], [0.1 * s, 2.27, 1.1]], 0.03, 0.008, { sides: 4 });
    m.color(FUR, 0.08).blob([0.27 * s, 2.82, 0.52], [0.12, 0.12, 0.07], { detail: 1, lump: 0.08 }).color('skinPink', 0.06).disc([0.27 * s, 2.82, 0.595], 0.065, [0.1 * s, 0.1, 1], 6).color('tooth', 0.08);
  }
  // Small, close together, and very worried about dinner.
  m.eye([0.105, 2.66, 0.845], 0.062, [0.25, 0.1, 1], { look: [-0.4, 0.1], size: 0.42 }).eye([-0.1, 2.67, 0.85], 0.052, [-0.25, 0.1, 1], { look: [0.5, -0.1], size: 0.46 });
  m.color(shade(FUR, 0.7), 0.08).at([0.12, 2.755, 0.86], [0, 0.1, 0.45], 1, () => m.box([0, 0, 0], [0.15, 0.04, 0.06], { rough: 0.12 })).at([-0.12, 2.75, 0.86], [0, -0.1, -0.35], 1, () => m.box([0, 0, 0], [0.15, 0.04, 0.06], { rough: 0.12 }));
  m.bone(b.jaw).color(shade(MUZZLE, 0.85), 0.07).loft([{ p: [0, 2.4, 0.62], r: [0.18, 0.08] }, { p: [0, 2.38, 0.9], r: [0.15, 0.07] }, { p: [0, 2.4, 1.1], r: [0.09, 0.045] }], { sides: 7, rough: 0.06 });
  m.color('#5c2a30', 0.05).box([0, 2.45, 0.92], [0.19, 0.02, 0.32]).color('tooth', 0.08);
  for (const s of [1, -1]) m.stick([[0.07 * s, 2.42, 1.08], [0.075 * s, 2.53, 1.11]], 0.022, 0.008, { sides: 4 });
  m.bone(b.drool).color('#bfe8d2', 0.05).emit(0.2).stick([[0.06, 2.42, 1.14], [0.065, 2.22, 1.15], [0.06, 2.02, 1.14]], 0.02, 0.008, { sides: 4 }).blob([0.06, 2.0, 1.14], 0.032, { detail: 0 }).emit(0);
}

// The trunk he holds over his head before it comes flying.
export function drawLog(m) {
  m.color('bark', 0.1).loft([{ p: [-1.7, 0, 0], r: 0.31 }, { p: [-0.6, 0.02, 0.02], r: 0.34 }, { p: [0.6, 0, 0], r: 0.32 }, { p: [1.7, 0.02, 0], r: 0.27 }], { sides: 9, rough: 0.07 });
  m.color('woodLight', 0.05).disc([-1.72, 0, 0], 0.28, [-1, 0, 0], 9).disc([1.72, 0.02, 0], 0.24, [1, 0, 0], 9);
  m.color('bark', 0.1).stick([[0.7, 0.2, 0], [0.95, 0.66, 0.12]], 0.09, 0.05).stick([[-0.9, -0.1, 0.2], [-1.1, -0.2, 0.62]], 0.07, 0.04);
  m.color('moss', 0.14).blob([-0.4, 0.29, 0], [0.42, 0.09, 0.2], { detail: 1, lump: 0.2 });
}
