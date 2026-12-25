import { clumsyHand } from '../camper/body.js';
import { drawLeg } from '../rig.js';
import { mix, shade } from '../palette.js';

// Deer, boar, and the two strangers who go about on hooves.

const hoofedBones = ({ hip, chest, neck, neck2, head, jaw, ears, tail, front, back }) => ({
  root: [null, [0, 0, 0]], body: ['root', hip], chest: ['body', chest], neck: ['chest', neck], ...(neck2 ? { neck2: ['neck', neck2] } : {}), head: [neck2 ? 'neck2' : 'neck', head], jaw: ['head', jaw],
  earL: ['head', ears], earR: ['head', [-ears[0], ears[1], ears[2]]], tail: ['body', tail],
  ...Object.fromEntries([['F', front, 'chest'], ['B', back, 'body']].flatMap(([k, [h, n], parent]) => [['L', 1], ['R', -1]].flatMap(([side, s]) => [
    [`leg${k}${side}`, [parent, [h[0] * s, h[1], h[2]]]], [`leg${k}${side}2`, [`leg${k}${side}`, [n[0] * s, n[1], n[2]]]],
  ]))),
});

const legLimbs = (h) => Object.fromEntries(['FL', 'FR', 'BL', 'BR'].flatMap((n) => [[`leg${n}`, { tip: [0, -h * 0.5, 0], dead: true, limit: 1.2 }], [`leg${n}2`, { tip: [0, -h * 0.5, 0], dead: true, limit: 1.0 }]]));

function hooves(m, b, { front, back, feet, r, color, low, hoof = 'hoof' }) {
  for (const [k, [h, n], f] of [['F', front, feet[0]], ['B', back, feet[1]]]) for (const [side, s] of [['L', 1], ['R', -1]]) {
    const at = ([x, y, z]) => [x * s, y, z];
    drawLeg(m, b, `leg${k}${side}`, { hip: at(h), knee: at(n), foot: at(f), r: k === 'F' ? r : [r[0] * 1.35, r[1] * 1.1, r[2]], color, low });
    m.color(hoof, 0.05).loft([{ p: [f[0] * s, f[1] + 0.02, f[2]], r: r[2] * 1.05 }, { p: [f[0] * s, 0, f[2] + r[2] * 0.4], r: r[2] * 1.5 }], { sides: 6, ref: [0, 0, 1] });
  }
}

const HIDES = ['#a9774b', '#9a6a45', '#b5875a', '#8f6547'];
const deerFrame = {
  front: [[0.17, 0.92, 0.36], [0.16, 0.48, 0.34]], back: [[0.17, 0.96, -0.44], [0.18, 0.52, -0.56]], feet: [[0.155, 0.05, 0.36], [0.17, 0.05, -0.47]],
};

export const deer = {
  seed: 17,
  bones: hoofedBones({ hip: [0, 1.0, -0.36], chest: [0, 1.02, 0.2], neck: [0, 1.14, 0.42], neck2: [0, 1.42, 0.56], head: [0, 1.68, 0.64], jaw: [0, 1.62, 0.74], ears: [0.09, 1.76, 0.62], tail: [0, 1.08, -0.64], front: deerFrame.front, back: deerFrame.back }),
  limbs: { earL: { tip: [0.15, 0.06, -0.02], stiff: 260, drag: 9 }, earR: { tip: [-0.15, 0.06, -0.02], stiff: 220, drag: 8 }, tail: { tip: [0, -0.1, -0.08], stiff: 220, drag: 8 }, neck: { tip: [0, 0.28, 0.14], dead: true, limit: 1.0 }, neck2: { tip: [0, 0.26, 0.08], dead: true, limit: 0.8 }, head: { tip: [0, -0.02, 0.26], dead: true, limit: 0.7 }, ...legLimbs(0.9) },
  draw(m, b, look) {
    const hide = HIDES[look % 4];
    const pale = '#e4cfa8';
    barrel(m, b, hide, 1);
    m.bone(b.body).color('white', 0.05).blob([0, 1.06, -0.64], [0.13, 0.16, 0.07], { detail: 1, lump: 0.1 });
    m.bone(b.tail).color('white', 0.05).loft([{ p: [0, 1.1, -0.66], r: 0.045 }, { p: [0, 0.98, -0.75], r: 0.05 }, { p: [0, 0.9, -0.77], r: 0.012 }], { sides: 6, rough: 0.1 });
    m.color('#ecdcb8', 0.05).bone(b.body);
    for (const [x, y, z] of [[0.2, 1.17, -0.42], [0.225, 1.06, -0.28], [0.2, 1.2, -0.18], [-0.2, 1.17, -0.42], [-0.225, 1.06, -0.28], [-0.2, 1.2, -0.18], [0.21, 1.1, -0.05], [-0.21, 1.1, -0.05]]) m.disc([x * 1.06, y, z], 0.032, [x, 0.12, 0], 5);
    m.color(hide, 0.08).loft([{ p: [0, 1.08, 0.34], r: [0.17, 0.21], bone: [b.chest, 0, 0] }, { p: [0, 1.24, 0.47], r: [0.115, 0.15], bone: [b.neck, 0, 0] }, { p: [0, 1.42, 0.56], r: [0.088, 0.115], bone: [b.neck, b.neck2, 0.5] }, { p: [0, 1.58, 0.61], r: [0.076, 0.095], bone: [b.neck2, 0, 0] }, { p: [0, 1.68, 0.63], r: 0.075, bone: [b.neck2, b.head, 0.7] }], { sides: 8, rough: 0.05, ref: [0, 0, 1] });
    m.bone(b.neck).color(pale, 0.05).blob([0, 1.28, 0.6], [0.075, 0.15, 0.06], { detail: 0 });
    deerHead(m, b, hide, pale);
    antlers(m, b);
    hooves(m, b, { ...deerFrame, r: [0.105, 0.05, 0.036], color: hide, low: shade(hide, 0.75) });
  },
};

function barrel(m, b, hide, k) {
  m.color(hide, 0.08).loft([
    { p: [0, 1.03, -0.68], r: [0.09 * k, 0.1 * k], bone: [b.body, 0, 0] }, { p: [0, 1.03, -0.5], r: [0.21 * k, 0.24 * k], bone: [b.body, 0, 0] }, { p: [0, 1.0, -0.2], r: [0.215 * k, 0.24 * k], bone: [b.body, b.chest, 0.2] },
    { p: [0, 0.99, 0.12], r: [0.21 * k, 0.25 * k], bone: [b.chest, b.body, 0.2] }, { p: [0, 1.03, 0.34], r: [0.2 * k, 0.25 * k], bone: [b.chest, 0, 0] }, { p: [0, 1.06, 0.48], r: [0.12 * k, 0.15 * k], bone: [b.chest, 0, 0] },
  ], { sides: 9, rough: 0.05 });
  m.bone(b.chest).color(mix(hide, 'fat', 0.6), 0.05).blob([0, 0.8, 0.0], [0.13 * k, 0.05, 0.34], { detail: 0 });
}

function deerHead(m, b, hide, pale) {
  m.bone(b.head).color(hide, 0.07).loft([{ p: [0, 1.72, 0.55], r: [0.07, 0.07] }, { p: [0, 1.735, 0.65], r: [0.098, 0.09] }, { p: [0, 1.7, 0.78], r: [0.07, 0.066] }, { p: [0, 1.655, 0.92], r: [0.05, 0.047] }, { p: [0, 1.64, 0.99], r: [0.036, 0.032], c: pale }], { sides: 8, rough: 0.05 });
  m.color('nose', 0.03).blob([0, 1.665, 1.005], [0.036, 0.024, 0.02], { detail: 0 });
  m.bone(b.jaw).color(pale, 0.05).loft([{ p: [0, 1.65, 0.7], r: [0.05, 0.03] }, { p: [0, 1.605, 0.88], r: [0.034, 0.02] }, { p: [0, 1.605, 0.96], r: [0.024, 0.014] }], { sides: 6 });
  // One eye looks for wolves, the other for a way out of this conversation.
  m.bone(b.head).eye([0.082, 1.765, 0.7], 0.043, [0.9, 0.25, 0.4], { look: [0.7, 0.55], size: 0.33, shut: hide }).eye([-0.082, 1.765, 0.7], 0.043, [-0.9, 0.25, 0.4], { look: [0.5, -0.65], size: 0.33, shut: hide });
  for (const s of [1, -1]) {
    m.bone(b[s > 0 ? 'earL' : 'earR']).color(hide, 0.06).loft([{ p: [0.075 * s, 1.775, 0.62], r: [0.03, 0.02] }, { p: [0.15 * s, 1.81, 0.61], r: [0.052, 0.018] }, { p: [0.25 * s, 1.83, 0.59], r: [0.008, 0.006] }], { sides: 6 });
    m.color('skinPink', 0.05).sheet([[0.1 * s, 1.775, 0.638], [0.14 * s, 1.845, 0.632], [0.225 * s, 1.83, 0.612], [0.15 * s, 1.775, 0.634]]);
  }
}

function antlers(m, b) {
  m.bone(b.head).color('#c4a881', 0.07);
  m.stick([[0.045, 1.8, 0.62], [0.13, 1.98, 0.52], [0.26, 2.14, 0.52], [0.24, 2.34, 0.62]], 0.026, 0.007, { sides: 6 });
  m.stick([[0.1, 1.92, 0.55], [0.14, 2.02, 0.7]], 0.016, 0.004).stick([[0.2, 2.07, 0.52], [0.34, 2.16, 0.6], [0.36, 2.28, 0.62]], 0.017, 0.004).stick([[0.26, 2.17, 0.53], [0.3, 2.34, 0.46]], 0.014, 0.004);
  // The other one met a tree.
  m.stick([[-0.045, 1.8, 0.62], [-0.12, 1.96, 0.54], [-0.17, 2.02, 0.53]], 0.026, 0.02, { sides: 6 }).stick([[-0.09, 1.9, 0.56], [-0.12, 1.98, 0.68]], 0.016, 0.004);
  m.color('#efe0c0', 0.05).disc([-0.172, 2.023, 0.53], 0.021, [-0.6, 0.6, 0], 5);
}

const BRISTLE = ['#6b5648', '#5a4a42', '#7a6450', '#4f423c'];
const boarFrame = { front: [[0.17, 0.46, 0.22], [0.165, 0.23, 0.21]], back: [[0.16, 0.48, -0.34], [0.17, 0.26, -0.41]], feet: [[0.155, 0.03, 0.23], [0.155, 0.03, -0.35]] };

export const boar = {
  seed: 23,
  bones: hoofedBones({ hip: [0, 0.58, -0.28], chest: [0, 0.6, 0.1], neck: [0, 0.6, 0.26], head: [0, 0.56, 0.36], jaw: [0, 0.42, 0.55], ears: [0.16, 0.74, 0.42], tail: [0, 0.66, -0.52], front: boarFrame.front, back: boarFrame.back }),
  limbs: { earL: { tip: [0.13, 0.2, -0.02], stiff: 280, drag: 10 }, earR: { tip: [-0.13, 0.2, -0.02], stiff: 240, drag: 9 }, tail: { tip: [0.02, -0.12, -0.06], stiff: 160, drag: 5 }, head: { tip: [0, -0.04, 0.3], dead: true, limit: 0.5 }, ...legLimbs(0.45) },
  draw(m, b, look) {
    const fur = BRISTLE[look % 4];
    // All head. The rest is there to carry it.
    m.color(fur, 0.1).loft([
      { p: [0, 0.58, -0.56], r: [0.1, 0.12], bone: [b.body, 0, 0] }, { p: [0, 0.57, -0.4], r: [0.2, 0.23], bone: [b.body, 0, 0] }, { p: [0, 0.58, -0.12], r: [0.235, 0.26], bone: [b.body, b.chest, 0.3] }, { p: [0, 0.62, 0.14], r: [0.26, 0.31], bone: [b.chest, 0, 0] }, { p: [0, 0.62, 0.32], r: [0.24, 0.29], bone: [b.chest, b.head, 0.6] },
    ], { sides: 9, rough: 0.07 });
    m.bone(b.head).loft([{ p: [0, 0.62, 0.26], r: [0.25, 0.28] }, { p: [0, 0.6, 0.46], r: [0.25, 0.26] }, { p: [0, 0.54, 0.68], r: [0.17, 0.17] }, { p: [0, 0.47, 0.86], r: [0.115, 0.105] }, { p: [0, 0.46, 0.93], r: [0.12, 0.105], c: '#c08a7c' }], { sides: 9, rough: 0.06 });
    m.color('#c08a7c', 0.04).disc([0, 0.46, 0.934], 0.09, [0, 0.05, 1], 8);
    m.color('nose', 0.02).disc([0.04, 0.47, 0.94], 0.024, [0, 0, 1], 6).disc([-0.04, 0.462, 0.94], 0.028, [0, 0, 1], 6);
    m.bone(b.jaw).color(shade(fur, 0.85), 0.07).loft([{ p: [0, 0.42, 0.46], r: [0.17, 0.08] }, { p: [0, 0.35, 0.68], r: [0.1, 0.05] }, { p: [0, 0.35, 0.84], r: [0.066, 0.03] }], { sides: 7 });
    m.color('tooth', 0.04);
    for (const s of [1, -1]) m.stick([[0.085 * s, 0.36, 0.74], [0.17 * s, 0.4, 0.8], [0.2 * s, 0.52, 0.82], [0.17 * s, 0.6, 0.8]], 0.026, 0.004, { sides: 5 });
    m.bone(b.head);
    for (const s of [1, -1]) {
      m.eye([0.14 * s, 0.7, 0.58], 0.034, [0.6 * s, 0.4, 0.75], { look: [-0.5 * s, 0.2], size: 0.38, lid: shade(fur, 0.8), shut: shade(fur, 0.8) });
      m.bone(b[s > 0 ? 'earL' : 'earR']).color(fur, 0.07).shell([[[0.09 * s, 0.81, 0.45], [0.225 * s, 0.67, 0.44], [0.15 * s, 0.76, 0.33]], [[0.285 * s, 0.945, 0.41], [0.3 * s, 0.935, 0.41], [0.29 * s, 0.94, 0.39]]]);
      m.bone(b.head);
    }
    for (let i = 0; i < 9; i++) m.bone(i < 4 ? b.body : i < 7 ? b.chest : b.head).color(shade(fur, 0.62), 0.08).stick([[0, 0.8 + Math.sin(i * 0.36) * 0.1, -0.36 + i * 0.095], [m.r(0.02), 0.96 + Math.sin(i * 0.36) * 0.12 + (i % 2) * 0.03, -0.46 + i * 0.095]], 0.045, 0.005, { sides: 4 });
    m.bone(b.tail).color(fur, 0.06).stick([[0, 0.66, -0.54], [0.03, 0.6, -0.62], [-0.02, 0.54, -0.6]], 0.02, 0.012, { sides: 5 }).color(shade(fur, 0.6), 0.05).blob([-0.02, 0.52, -0.6], 0.03, { detail: 0 });
    hooves(m, b, { ...boarFrame, r: [0.085, 0.05, 0.038], color: fur, low: shade(fur, 0.7) });
  },
};

export const unicorn = {
  seed: 29,
  bones: { ...deer.bones, mane: ['neck2', [0, 1.55, 0.5]], tail2: ['tail', [0, 0.86, -0.8]] },
  limbs: { ...deer.limbs, mane: { tip: [0, -0.3, -0.16], stiff: 26, drag: 3.2, limit: 1.0 }, tail: { tip: [0, -0.24, -0.12], stiff: 40, drag: 4, limit: 0.9 }, tail2: { tip: [0, -0.4, -0.06], stiff: 22, drag: 3, limit: 0.9 } },
  draw(m, b) {
    const coat = '#f1ece4';
    const hair = '#dcb9cf';
    barrel(m, b, coat, 1.12);
    m.color(coat, 0.04).loft([{ p: [0, 1.08, 0.34], r: [0.19, 0.24], bone: [b.chest, 0, 0] }, { p: [0, 1.25, 0.48], r: [0.14, 0.2], bone: [b.neck, 0, 0] }, { p: [0, 1.44, 0.57], r: [0.11, 0.16], bone: [b.neck, b.neck2, 0.5] }, { p: [0, 1.6, 0.62], r: [0.092, 0.125], bone: [b.neck2, 0, 0] }, { p: [0, 1.7, 0.63], r: 0.09, bone: [b.neck2, b.head, 0.7] }], { sides: 8, rough: 0.04, ref: [0, 0, 1] });
    m.bone(b.head).loft([{ p: [0, 1.74, 0.54], r: [0.085, 0.09] }, { p: [0, 1.75, 0.66], r: [0.108, 0.105] }, { p: [0, 1.7, 0.84], r: [0.075, 0.075] }, { p: [0, 1.63, 1.02], r: [0.065, 0.06], c: 'skinPink' }, { p: [0, 1.62, 1.07], r: [0.045, 0.04], c: 'skinPink' }], { sides: 8, rough: 0.04 });
    m.bone(b.jaw).color('#e6d5cc', 0.04).loft([{ p: [0, 1.65, 0.74], r: [0.055, 0.035] }, { p: [0, 1.58, 0.98], r: [0.045, 0.024] }], { sides: 6 });
    m.bone(b.head).color('nose', 0.02).disc([0.024, 1.632, 1.076], 0.011, [0.25, 0.2, 1], 5).disc([-0.024, 1.632, 1.076], 0.011, [-0.25, 0.2, 1], 5);
    for (const s of [1, -1]) {
      m.eye([0.092 * s, 1.785, 0.72], 0.046, [0.85 * s, 0.2, 0.5], { look: [0.2 * s, 0.1], size: 0.5, lid: '#e3d3da', shut: '#e3d3da' });
      // Eyelashes, a little too many.
      m.color('ink', 0.02);
      for (let i = 0; i < 4; i++) m.stick([[(0.115 + i * 0.004) * s, 1.815, 0.69 + i * 0.026], [(0.165 + i * 0.004) * s, 1.86, 0.68 + i * 0.034]], 0.005, 0.0015, { sides: 3 });
      m.bone(b[s > 0 ? 'earL' : 'earR']).color(coat, 0.04).loft([{ p: [0.06 * s, 1.83, 0.6], r: [0.026, 0.02] }, { p: [0.085 * s, 1.92, 0.59], r: [0.034, 0.016] }, { p: [0.09 * s, 2.0, 0.6], r: 0.005 }], { sides: 6, ref: [0, 0, 1] });
      m.bone(b.head);
    }
    // The horn has been bent and never quite forgave it.
    const bend = [[0, 1.84, 0.7], [0.01, 1.98, 0.77], [0.035, 2.1, 0.8], [0.09, 2.2, 0.79], [0.17, 2.27, 0.76]];
    m.emit(0.35).loft(bend.map((p, i) => ({ p, r: 0.036 - i * 0.0075, turn: i * 0.6, c: i % 2 ? '#f6e3ee' : '#e0c0d6' })), { sides: 5, ref: [0, 0, 1] }).emit(0);
    m.color(hair, 0.08);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const bone = t < 0.5 ? b.neck : b.mane;
      m.bone(bone).loft([{ p: [0, 1.36 + t * 0.44, 0.38 + t * 0.12], r: [0.03, 0.08] }, { p: [0.05 * (i % 2 ? 1 : -1), 1.22 + t * 0.42, 0.26 + t * 0.12], r: [0.035, 0.07] }, { p: [0.08 * (i % 2 ? 1 : -1), 1.02 + t * 0.44, 0.22 + t * 0.12], r: 0.008 }], { sides: 5, rough: 0.12, ref: [0, 0, 1] });
    }
    m.bone(b.head).blob([0, 1.86, 0.63], [0.05, 0.05, 0.09], { detail: 0 });
    m.color(hair, 0.08).loft([{ p: [0, 1.1, -0.68], r: 0.05, bone: [b.tail, 0, 0] }, { p: [0, 0.96, -0.78], r: 0.085, bone: [b.tail, b.tail2, 0.4] }, { p: [0, 0.66, -0.84], r: 0.1, bone: [b.tail2, 0, 0] }, { p: [0.03, 0.42, -0.82], r: 0.012, bone: [b.tail2, 0, 0] }], { sides: 7, rough: 0.1 });
    hooves(m, b, { ...deerFrame, r: [0.115, 0.058, 0.046], color: coat, low: '#dccfd2', hoof: '#c9a7b8' });
  },
};

// Half deer, half somebody's uncle. The moustache is real.
export const centaur = {
  seed: 37,
  bones: {
    ...hoofedBones({ hip: [0, 1.0, -0.36], chest: [0, 1.02, 0.2], neck: [0, 1.24, 0.42], head: [0, 1.98, 0.48], jaw: [0, 2.0, 0.6], ears: [0.13, 2.24, 0.46], tail: [0, 1.08, -0.64], front: deerFrame.front, back: deerFrame.back }),
    armL: ['neck', [0.27, 1.78, 0.44]], armL2: ['armL', [0.4, 1.5, 0.5]], armR: ['neck', [-0.27, 1.78, 0.44]], armR2: ['armR', [-0.42, 1.5, 0.52]],
  },
  limbs: { ...deer.limbs, neck: { tip: [0, 0.5, 0.05], dead: true, limit: 1.0 }, head: { tip: [0, 0.26, 0], dead: true, limit: 0.7 }, armL: { tip: [0.12, -0.28, 0.06], dead: true, limit: 1.4 }, armR: { tip: [-0.14, -0.28, 0.08], dead: true, limit: 1.4 } },
  draw(m, b) {
    const hide = '#8f6547';
    const skin = '#cf9a78';
    barrel(m, b, hide, 1.2);
    m.bone(b.tail).color(shade(hide, 0.7), 0.06).loft([{ p: [0, 1.1, -0.68], r: 0.05 }, { p: [0, 0.8, -0.82], r: 0.06 }, { p: [0, 0.5, -0.8], r: 0.012 }], { sides: 6, rough: 0.1 });
    m.color(skin, 0.06).loft([{ p: [0, 1.1, 0.36], r: [0.23, 0.22], bone: [b.chest, 0, 0], c: hide }, { p: [0, 1.32, 0.44], r: [0.2, 0.16], bone: [b.neck, 0, 0], c: hide }, { p: [0, 1.52, 0.45], r: [0.24, 0.17], bone: [b.neck, 0, 0] }, { p: [0, 1.74, 0.44], r: [0.27, 0.16], bone: [b.neck, 0, 0] }, { p: [0, 1.88, 0.44], r: [0.14, 0.11], bone: [b.neck, 0, 0] }, { p: [0, 1.98, 0.46], r: 0.088, bone: [b.neck, b.head, 0.6] }, { p: [0, 2.07, 0.47], r: 0.08, bone: [b.head, 0, 0] }], { sides: 8, rough: 0.04, ref: [0, 0, 1] });
    m.bone(b.neck).color('#6d4b35', 0.05).blob([0, 1.7, 0.592], [0.095, 0.12, 0.03], { detail: 1, lump: 0.22 });
    m.bone(b.head).color(skin, 0.05).loft([{ p: [0, 1.99, 0.47], r: [0.1, 0.1] }, { p: [0, 2.1, 0.48], r: [0.125, 0.13] }, { p: [0, 2.25, 0.47], r: [0.125, 0.13] }, { p: [0, 2.35, 0.45], r: [0.07, 0.08] }], { sides: 8, rough: 0.04, ref: [0, 0, 1] });
    m.color('#d98f6c', 0.04).loft([{ p: [0, 2.2, 0.58], r: [0.024, 0.02] }, { p: [0, 2.13, 0.65], r: [0.045, 0.035] }], { sides: 6, ref: [0, 0, 1] });
    for (const s of [1, -1]) {
      m.bone(b.head).color('#4b3428', 0.07).loft([{ p: [0.01 * s, 2.09, 0.63], r: 0.028 }, { p: [0.09 * s, 2.08, 0.62], r: 0.036 }, { p: [0.17 * s, 2.12, 0.55], r: 0.022 }, { p: [0.21 * s, 2.19, 0.52], r: 0.005 }], { sides: 6 });
      m.eye([0.052 * s, 2.2, 0.58], 0.036, [0.2 * s, 0.1, 1], { look: [0.4, 0.2 * s], size: 0.36, lid: shade(skin, 0.9), shut: shade(skin, 0.9) });
      m.color('#4b3428', 0.06).at([0.055 * s, 2.255, 0.6], [0, 0, -0.25 * s], 1, () => m.box([0, 0, 0], [0.09, 0.024, 0.03]));
      m.bone(b[s > 0 ? 'earL' : 'earR']).color(hide, 0.06).loft([{ p: [0.12 * s, 2.24, 0.46], r: [0.025, 0.018] }, { p: [0.21 * s, 2.29, 0.44], r: [0.045, 0.015] }, { p: [0.31 * s, 2.3, 0.42], r: 0.006 }], { sides: 6 });
      m.bone(b.head).color('#c4a881', 0.06).stick([[0.05 * s, 2.32, 0.46], [0.11 * s, 2.47, 0.42], [0.09 * s, 2.6, 0.44]], 0.018, 0.005, { sides: 5 });
      const arm = b[s > 0 ? 'armL' : 'armR'];
      const fore = b[s > 0 ? 'armL2' : 'armR2'];
      m.color(skin, 0.06).loft([{ p: [0.17 * s, 1.86, 0.44], r: 0.045, bone: [arm, 0, 0] }, { p: [0.23 * s, 1.82, 0.44], r: 0.088, bone: [arm, 0, 0] }, { p: [0.29 * s, 1.72, 0.45], r: 0.092, bone: [arm, 0, 0] }, { p: [0.355 * s, 1.61, 0.465], r: 0.07, bone: [arm, 0, 0] }, { p: [0.41 * s, 1.5, 0.51], r: 0.056, bone: [arm, fore, 0.5] }, { p: [0.415 * s, 1.41, 0.63], r: 0.058, bone: [fore, 0, 0] }, { p: [0.425 * s, 1.34, 0.78], r: 0.04, bone: [fore, 0, 0] }], { sides: 7, rough: 0.05 });
      // The right one closes round the spear, the left one hangs in the air and waits.
      m.bone(fore).at([0.425 * s, 1.35, 0.79], [s < 0 ? -0.25 : -1.0, 0, s < 0 ? -0.08 : 0], [1.6 * s, 1.6, 1.6], () => clumsyHand(m, skin, s < 0 ? 0.95 : 0.4));
    }
    m.bone(b.head).color('#4b3428', 0.08).blob([0, 2.33, 0.42], [0.135, 0.07, 0.13], { detail: 1, lump: 0.16 });
    m.bone(b.armR2).color('wood', 0.07).stick([[-0.38, 1.26, -0.35], [-0.38, 1.26, 0.85], [-0.38, 1.28, 2.05]], 0.026, 0.022, { sides: 6, rough: 0.04 });
    m.color('metal', 0.06).loft([{ p: [-0.38, 1.28, 2.02], r: [0.02, 0.01] }, { p: [-0.38, 1.28, 2.14], r: [0.06, 0.016] }, { p: [-0.38, 1.28, 2.44], r: 0.004 }], { sides: 4 });
    m.color('red', 0.06).loft([{ p: [-0.38, 1.28, 1.96], r: 0.04 }, { p: [-0.38, 1.28, 2.03], r: 0.034 }], { sides: 6 });
    hooves(m, b, { ...deerFrame, r: [0.12, 0.058, 0.044], color: hide, low: shade(hide, 0.7) });
  },
};
