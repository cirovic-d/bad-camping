import { drawLeg } from '../rig.js';
import { shade } from '../palette.js';

// Rabbit and frog. Models face +z and stand on y = 0. `limbs` swing by themselves: a little
// while the animal lives, a lot once it does not.

const FUR = ['#b99d7e', '#a48f7c', '#c8b08a', '#8f7f70'];

export const rabbit = {
  seed: 21,
  bones: {
    root: [null, [0, 0, 0]], body: ['root', [0, 0.15, -0.06]], chest: ['body', [0, 0.16, 0.05]], head: ['chest', [0, 0.25, 0.13]], earL: ['head', [0.035, 0.36, 0.13]], earR: ['head', [-0.035, 0.36, 0.13]],
    earL2: ['earL', [0.055, 0.49, 0.09]], tail: ['body', [0, 0.17, -0.2]],
    legFL: ['chest', [0.055, 0.13, 0.11]], legFL2: ['legFL', [0.058, 0.07, 0.13]], legFR: ['chest', [-0.055, 0.13, 0.11]], legFR2: ['legFR', [-0.058, 0.07, 0.13]],
    legBL: ['body', [0.085, 0.13, -0.09]], legBL2: ['legBL', [0.1, 0.045, -0.15]], legBR: ['body', [-0.085, 0.13, -0.09]], legBR2: ['legBR', [-0.1, 0.045, -0.15]],
  },
  limbs: {
    earL: { tip: [0.02, 0.13, -0.04], stiff: 190, drag: 9 }, earR: { tip: [-0.02, 0.22, -0.05], stiff: 170, drag: 8 }, tail: { tip: [0, 0.03, -0.05], stiff: 200, drag: 8 },
    head: { tip: [0, 0.06, 0.12], dead: true, limit: 0.9 },
    legFL: { tip: [0, -0.12, 0.03], dead: true, limit: 1.3 }, legFR: { tip: [0, -0.12, 0.03], dead: true, limit: 1.3 }, legBL: { tip: [0.01, -0.1, 0.05], dead: true, limit: 1.4 }, legBR: { tip: [-0.01, -0.1, 0.05], dead: true, limit: 1.4 },
  },
  draw(m, b, look) {
    const fur = FUR[look % 4];
    m.color(fur, 0.09).loft([
      { p: [0, 0.16, -0.21], r: 0.05, bone: [b.body, 0, 0] }, { p: [0, 0.175, -0.15], r: [0.115, 0.115], bone: [b.body, 0, 0] }, { p: [0, 0.185, -0.05], r: [0.125, 0.128], bone: [b.body, 0, 0] },
      { p: [0, 0.18, 0.05], r: [0.1, 0.105], bone: [b.body, b.chest, 0.6] }, { p: [0, 0.2, 0.12], r: [0.07, 0.08], bone: [b.chest, 0, 0] }, { p: [0, 0.25, 0.15], r: 0.05, bone: [b.chest, b.head, 0.5] },
    ], { sides: 8, rough: 0.07, profile: [1, 1, 1, 1, 0.94, 0.9, 0.9, 0.94] });
    m.bone(b.body).color('white', 0.06).blob([0, 0.075, -0.04], [0.085, 0.045, 0.12], { detail: 0 });
    m.bone(b.tail).color('white', 0.08).blob([0, 0.185, -0.235], [0.045, 0.045, 0.04], { detail: 1, lump: 0.2 });
    // Head: long face, cheeks, two very serious teeth.
    m.bone(b.head).color(fur, 0.08).loft([{ p: [0, 0.29, 0.08], r: [0.05, 0.05] }, { p: [0, 0.31, 0.135], r: [0.073, 0.072] }, { p: [0, 0.295, 0.205], r: [0.055, 0.053] }, { p: [0, 0.28, 0.25], r: [0.032, 0.03] }], { sides: 8, rough: 0.05 });
    m.color('white', 0.05).blob([0.022, 0.265, 0.24], [0.026, 0.022, 0.026], { detail: 0 }).blob([-0.022, 0.265, 0.24], [0.026, 0.022, 0.026], { detail: 0 });
    m.color('skinPink', 0.04).blob([0, 0.288, 0.265], [0.014, 0.01, 0.01], { detail: 0 });
    m.color('tooth', 0.03).box([0.0085, 0.232, 0.255], [0.015, 0.034, 0.008], { rough: 0.02 }).box([-0.0085, 0.229, 0.255], [0.015, 0.04, 0.008], { rough: 0.02 });
    for (const s of [1, -1]) m.eye([0.058 * s, 0.325, 0.165], 0.029, [0.85 * s, 0.25, 0.5], { look: [s > 0 ? 0.3 : -0.5, 0.15], size: 0.36, lid: s > 0 ? null : fur, shut: fur });
    // One proud ear, one that gave up.
    const ear = (points, r) => {
      m.color(fur, 0.07).loft(points.map((p, i) => ({ p: p.slice(0, 3), r: [r[i], r[i] * 0.42], bone: p[3] })), { sides: 6, rough: 0.05, ref: [0, 0, 1] });
    };
    ear([[-0.035, 0.35, 0.13, [b.earR, 0, 0]], [-0.045, 0.43, 0.11, [b.earR, 0, 0]], [-0.05, 0.52, 0.085, [b.earR, 0, 0]], [-0.052, 0.59, 0.07, [b.earR, 0, 0]]], [0.022, 0.034, 0.032, 0.008]);
    m.bone(b.earR).color('skinPink', 0.05).sheet([[-0.052, 0.39, 0.135], [-0.028, 0.39, 0.135], [-0.024, 0.5, 0.108], [-0.05, 0.565, 0.088], [-0.066, 0.5, 0.106]]);
    ear([[0.035, 0.35, 0.13, [b.earL, 0, 0]], [0.047, 0.43, 0.11, [b.earL, 0, 0]], [0.056, 0.49, 0.092, [b.earL, b.earL2, 0.5]], [0.1, 0.475, 0.11, [b.earL2, 0, 0]], [0.13, 0.41, 0.12, [b.earL2, 0, 0]]], [0.022, 0.033, 0.03, 0.026, 0.006]);
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      drawLeg(m, b, `legF${n}`, { hip: [0.055 * s, 0.14, 0.1], knee: [0.058 * s, 0.07, 0.13], foot: [0.056 * s, 0.018, 0.13], r: [0.034, 0.022, 0.02], color: fur });
      m.color('white', 0.05).blob([0.056 * s, 0.014, 0.148], [0.022, 0.015, 0.032], { detail: 0 });
      m.bone(b[`legB${n}`]).color(fur, 0.08).blob([0.085 * s, 0.12, -0.09], [0.05, 0.088, 0.088], { lump: 0.06 });
      m.bone(b[`legB${n}2`]).loft([{ p: [0.1 * s, 0.05, -0.16], r: [0.026, 0.024] }, { p: [0.1 * s, 0.026, -0.06], r: [0.03, 0.021] }, { p: [0.1 * s, 0.018, 0.03], r: [0.03, 0.016], c: 'white' }], { sides: 6 });
    }
  },
};

const SKIN = ['#7f9a4c', '#6b8a52', '#96a04a', '#5f8f5f'];

export const frog = {
  seed: 33,
  bones: {
    root: [null, [0, 0, 0]], body: ['root', [0, 0.07, -0.03]], chest: ['body', [0, 0.08, 0.03]], head: ['chest', [0, 0.1, 0.06]], jaw: ['head', [0, 0.085, 0.06]],
    legFL: ['chest', [0.07, 0.07, 0.06]], legFL2: ['legFL', [0.1, 0.035, 0.08]], legFR: ['chest', [-0.07, 0.07, 0.06]], legFR2: ['legFR', [-0.1, 0.035, 0.08]],
    legBL: ['body', [0.06, 0.06, -0.09]], legBL2: ['legBL', [0.13, 0.08, -0.02]], legBR: ['body', [-0.06, 0.06, -0.09]], legBR2: ['legBR', [-0.13, 0.08, -0.02]],
  },
  limbs: {
    legFL: { tip: [0.04, -0.06, 0.03], dead: true, limit: 1.4 }, legFR: { tip: [-0.04, -0.06, 0.03], dead: true, limit: 1.4 }, legBL: { tip: [0.08, -0.03, 0.06], dead: true, limit: 1.6 }, legBR: { tip: [-0.08, -0.03, 0.06], dead: true, limit: 1.6 },
    legBL2: { tip: [-0.01, -0.07, -0.1], dead: true, limit: 1.6 }, legBR2: { tip: [0.01, -0.07, -0.1], dead: true, limit: 1.6 }, jaw: { tip: [0, -0.01, 0.08], dead: true, limit: 0.5 },
  },
  draw(m, b, look) {
    const skin = SKIN[look % 4];
    m.color(skin, 0.09).loft([
      { p: [0, 0.055, -0.14], r: [0.03, 0.022], bone: [b.body, 0, 0] }, { p: [0, 0.07, -0.09], r: [0.075, 0.05], bone: [b.body, 0, 0] }, { p: [0, 0.085, -0.01], r: [0.1, 0.066], bone: [b.body, b.chest, 0.4] }, { p: [0, 0.095, 0.05], r: [0.096, 0.056], bone: [b.chest, 0, 0] },
    ], { sides: 8, rough: 0.06 });
    // A head that is mostly mouth.
    m.bone(b.head).loft([{ p: [0, 0.115, 0.02], r: [0.096, 0.04] }, { p: [0, 0.122, 0.08], r: [0.105, 0.036] }, { p: [0, 0.113, 0.135], r: [0.07, 0.024] }, { p: [0, 0.106, 0.158], r: [0.03, 0.012] }], { sides: 8, rough: 0.05 });
    m.bone(b.jaw).color('#d9d59a', 0.06).loft([{ p: [0, 0.082, 0.02], r: [0.09, 0.028] }, { p: [0, 0.079, 0.085], r: [0.1, 0.024] }, { p: [0, 0.085, 0.148], r: [0.05, 0.012] }], { sides: 8, rough: 0.05 });
    // Only the lining of the mouth, so it stays behind the lips.
    m.color('#8c4a48', 0.04).loft([{ p: [0, 0.096, 0.02], r: [0.084, 0.014] }, { p: [0, 0.094, 0.085], r: [0.09, 0.014] }, { p: [0, 0.095, 0.136], r: [0.048, 0.008] }], { sides: 8, rough: 0.03 });
    // Two eyes that were not made for the same frog.
    m.bone(b.head);
    m.color(skin, 0.06).blob([0.056, 0.148, 0.062], [0.036, 0.034, 0.034], { detail: 0 }).blob([-0.056, 0.142, 0.064], [0.026, 0.026, 0.026], { detail: 0 });
    m.eye([0.064, 0.166, 0.076], 0.034, [0.5, 0.5, 0.7], { look: [0.6, 0.3], size: 0.34, white: '#f2edc6', shut: skin }).eye([-0.062, 0.156, 0.078], 0.023, [-0.6, 0.4, 0.7], { look: [0.4, -0.5], size: 0.4, white: '#f2edc6', shut: skin });
    m.color('ink', 0).disc([0.012, 0.126, 0.158], 0.005, [0.2, 0.3, 1], 5).disc([-0.012, 0.126, 0.158], 0.005, [-0.2, 0.3, 1], 5);
    m.color(shade(skin, 0.68), 0.06).bone(b.body);
    for (const [x, y, z, r] of [[0.03, 0.14, -0.04, 0.02], [-0.035, 0.143, -0.01, 0.017], [0.0, 0.128, -0.085, 0.018], [0.06, 0.128, -0.02, 0.012]]) m.blob([x, y, z], [r, r * 0.4, r], { detail: 0 });
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      drawLeg(m, b, `legF${n}`, { hip: [0.072 * s, 0.075, 0.055], knee: [0.105 * s, 0.045, 0.07], foot: [0.1 * s, 0.01, 0.1], r: [0.022, 0.015, 0.012], color: skin });
      for (const t of [-0.6, 0, 0.6]) m.stick([[0.1 * s, 0.008, 0.1], [(0.1 + t * 0.04) * s, 0.006, 0.135]], 0.007, 0.005, { sides: 4 });
      m.bone(b[`legB${n}`]).color(skin, 0.08).loft([{ p: [0.05 * s, 0.065, -0.1], r: 0.036 }, { p: [0.1 * s, 0.08, -0.06], r: 0.034 }, { p: [0.135 * s, 0.08, -0.015], r: 0.018 }], { sides: 6 });
      m.bone(b[`legB${n}2`]).loft([{ p: [0.135 * s, 0.08, -0.015], r: 0.019 }, { p: [0.125 * s, 0.03, -0.09], r: 0.017 }, { p: [0.12 * s, 0.012, -0.12], r: 0.013 }], { sides: 5 });
      m.loft([{ p: [0.12 * s, 0.012, -0.125], r: [0.014, 0.01] }, { p: [0.14 * s, 0.009, -0.04], r: [0.018, 0.008] }], { sides: 5 });
      for (const t of [-0.7, 0, 0.7]) m.stick([[0.14 * s, 0.008, -0.045], [(0.145 + t * 0.045) * s, 0.005, 0.0]], 0.008, 0.006, { sides: 4 });
    }
  },
};
