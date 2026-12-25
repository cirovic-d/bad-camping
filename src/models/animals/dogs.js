import { drawLeg } from '../rig.js';
import { shade } from '../palette.js';

// Fox, wolf, and the big dog from the crater.

const dogBones = ({ hip, chest, neck, head, jaw, ears, tail, front, back }) => ({
  root: [null, [0, 0, 0]], body: ['root', hip], chest: ['body', chest], neck: ['chest', neck], head: ['neck', head], jaw: ['head', jaw],
  earL: ['head', ears], earR: ['head', [-ears[0], ears[1], ears[2]]], tail: ['body', tail[0]], tail2: ['tail', tail[1]],
  ...Object.fromEntries([['F', front, 'chest'], ['B', back, 'body']].flatMap(([k, [h, n], parent]) => [['L', 1], ['R', -1]].flatMap(([side, s]) => [
    [`leg${k}${side}`, [parent, [h[0] * s, h[1], h[2]]]], [`leg${k}${side}2`, [`leg${k}${side}`, [n[0] * s, n[1], n[2]]]],
  ]))),
});

const dogLimbs = (h, tail) => ({
  earL: { tip: [0.03, 0.1, 0], stiff: 260, drag: 10, limit: 0.7 }, earR: { tip: [-0.03, 0.1, 0], stiff: 230, drag: 9, limit: 0.7 }, tail2: { tip: tail, stiff: 70, drag: 5 },
  neck: { tip: [0, 0.12, 0.2], dead: true, limit: 0.8 }, head: { tip: [0, 0, 0.2], dead: true, limit: 0.8 },
  ...Object.fromEntries(['FL', 'FR', 'BL', 'BR'].flatMap((n) => [[`leg${n}`, { tip: [0, -h * 0.5, 0], dead: true, limit: 1.3 }], [`leg${n}2`, { tip: [0, -h * 0.45, 0.02], dead: true, limit: 0.9 }]])),
});

function paws(m, b, spec) {
  const { front, back, feet, r, color, sock } = spec;
  for (const [k, [h, n], f] of [['F', front, feet[0]], ['B', back, feet[1]]]) for (const [side, s] of [['L', 1], ['R', -1]]) {
    const at = ([x, y, z]) => [x * s, y, z];
    drawLeg(m, b, `leg${k}${side}`, { hip: at(h), knee: at(n), foot: at(f), r: k === 'F' ? r : [r[0] * 1.25, r[1] * 1.1, r[2]], color, low: sock });
    m.color(sock, 0.06).blob([f[0] * s, f[1] * 0.7, f[2] + r[2] * 1.1], [r[2] * 1.3, r[2] * 0.85, r[2] * 1.9], { detail: 0 });
  }
}

const COATS = ['#cf7238', '#bd6632', '#d98645', '#a85c36'];

export const fox = {
  seed: 5,
  bones: dogBones({ hip: [0, 0.34, -0.12], chest: [0, 0.35, 0.05], neck: [0, 0.4, 0.2], head: [0, 0.5, 0.32], jaw: [0, 0.47, 0.38], ears: [0.05, 0.56, 0.32], tail: [[0, 0.36, -0.26], [0, 0.33, -0.44]], front: [[0.075, 0.32, 0.17], [0.075, 0.17, 0.16]], back: [[0.08, 0.33, -0.18], [0.09, 0.18, -0.26]] }),
  limbs: dogLimbs(0.32, [0, 0.0, -0.36]),
  draw(m, b, look) {
    const fur = COATS[look % 4];
    m.color(fur, 0.08).loft([
      { p: [0, 0.35, -0.29], r: 0.06, bone: [b.body, 0, 0] }, { p: [0, 0.35, -0.22], r: [0.095, 0.105], bone: [b.body, 0, 0] }, { p: [0, 0.345, -0.05], r: [0.09, 0.1], bone: [b.body, b.chest, 0.3] }, { p: [0, 0.35, 0.1], r: [0.1, 0.12], bone: [b.chest, 0, 0] },
      { p: [0, 0.38, 0.2], r: [0.085, 0.105], bone: [b.chest, b.neck, 0.4] }, { p: [0, 0.45, 0.27], r: [0.07, 0.08], bone: [b.neck, 0, 0] }, { p: [0, 0.5, 0.32], r: 0.06, bone: [b.neck, b.head, 0.6] },
    ], { sides: 8, rough: 0.05 });
    m.bone(b.chest).color('white', 0.06).blob([0, 0.34, 0.215], [0.062, 0.1, 0.05], { detail: 1, lump: 0.12 });
    m.bone(b.head).color(fur, 0.07).loft([{ p: [0, 0.505, 0.27], r: [0.06, 0.055] }, { p: [0, 0.51, 0.34], r: [0.09, 0.072] }, { p: [0, 0.495, 0.42], r: [0.05, 0.045] }, { p: [0, 0.487, 0.54], r: [0.024, 0.021] }], { sides: 8, rough: 0.04 });
    m.color('white', 0.05).blob([0.058, 0.487, 0.36], [0.036, 0.034, 0.05], { detail: 0 }).blob([-0.058, 0.487, 0.36], [0.036, 0.034, 0.05], { detail: 0 });
    m.color('nose', 0.03).blob([0, 0.496, 0.548], [0.018, 0.016, 0.014], { detail: 0 });
    // The lower jaw is a size too long. It knows.
    m.bone(b.jaw).color('white', 0.05).loft([{ p: [0, 0.462, 0.37], r: [0.045, 0.018] }, { p: [0, 0.458, 0.48], r: [0.028, 0.014] }, { p: [0, 0.462, 0.575], r: [0.02, 0.012] }], { sides: 6 });
    m.color('tooth', 0.03);
    for (const [x, h] of [[-0.013, 0.026], [0.0, 0.017], [0.012, 0.022]]) m.stick([[x, 0.47, 0.565], [x, 0.47 + h, 0.572]], 0.0055, 0.0015, { sides: 4 });
    m.bone(b.head);
    for (const s of [1, -1]) {
      m.eye([0.05 * s, 0.538, 0.392], 0.024, [0.6 * s, 0.35, 0.8], { look: [-0.3 * s, 0.1], size: 0.4, lid: fur, shut: fur });
      m.bone(b[s > 0 ? 'earL' : 'earR']).color(fur, 0.06).shell([[[0.02 * s, 0.55, 0.335], [0.09 * s, 0.545, 0.32], [0.055 * s, 0.55, 0.285]], [[0.05 * s, 0.665, 0.325], [0.058 * s, 0.663, 0.323], [0.054 * s, 0.664, 0.318]]]);
      m.color('nose', 0.04).sheet([[0.035 * s, 0.562, 0.337], [0.078 * s, 0.56, 0.329], [0.054 * s, 0.64, 0.329]]);
      m.bone(b.head);
    }
    // A tail with its own opinions.
    m.color(fur, 0.09).loft([{ p: [0, 0.36, -0.26], r: 0.034, bone: [b.tail, 0, 0] }, { p: [0, 0.34, -0.36], r: 0.075, bone: [b.tail, 0, 0] }, { p: [0, 0.33, -0.48], r: 0.105, bone: [b.tail, b.tail2, 0.5] }, { p: [0, 0.34, -0.62], r: 0.1, bone: [b.tail2, 0, 0] }, { p: [0, 0.36, -0.71], r: 0.075, bone: [b.tail2, 0, 0], c: 'white' }, { p: [0, 0.38, -0.83], r: 0.012, bone: [b.tail2, 0, 0], c: 'white' }], { sides: 8, rough: 0.1 });
    paws(m, b, { front: [[0.075, 0.33, 0.17], [0.075, 0.17, 0.165]], back: [[0.08, 0.34, -0.18], [0.09, 0.18, -0.255]], feet: [[0.075, 0.022, 0.17], [0.085, 0.022, -0.19]], r: [0.05, 0.026, 0.02], color: fur, sock: 'nose' });
  },
};

const GREYS = ['#8a8d92', '#75787f', '#9a9488', '#6b6a70'];

export const wolf = {
  seed: 8,
  bones: dogBones({ hip: [0, 0.68, -0.3], chest: [0, 0.7, 0.08], neck: [0, 0.78, 0.32], head: [0, 0.86, 0.54], jaw: [0, 0.8, 0.62], ears: [0.085, 0.97, 0.52], tail: [[0, 0.7, -0.52], [0, 0.55, -0.68]], front: [[0.14, 0.62, 0.26], [0.14, 0.33, 0.24]], back: [[0.14, 0.66, -0.4], [0.16, 0.36, -0.54]] }),
  limbs: { ...dogLimbs(0.62, [0, -0.28, -0.14]), tongue: { tip: [0.02, -0.14, 0.05], stiff: 55, drag: 3.5, limit: 1.1 } },
  draw(m, b, look) {
    const fur = GREYS[look % 4];
    const pale = '#c9c4b8';
    m.color(fur, 0.09).loft([
      { p: [0, 0.68, -0.56], r: [0.08, 0.09], bone: [b.body, 0, 0] }, { p: [0, 0.69, -0.42], r: [0.15, 0.18], bone: [b.body, 0, 0] }, { p: [0, 0.68, -0.15], r: [0.13, 0.16], bone: [b.body, b.chest, 0.3] }, { p: [0, 0.71, 0.12], r: [0.18, 0.23], bone: [b.chest, 0, 0] },
      { p: [0, 0.77, 0.3], r: [0.19, 0.22], bone: [b.chest, b.neck, 0.4] }, { p: [0, 0.83, 0.42], r: [0.16, 0.18], bone: [b.neck, 0, 0] }, { p: [0, 0.87, 0.52], r: 0.11, bone: [b.neck, b.head, 0.6] },
    ], { sides: 9, rough: 0.07 });
    // A ruff of loose tufts around the shoulders.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      m.bone(b.neck).color(i % 2 ? fur : shade(fur, 0.8), 0.08).stick([[Math.cos(a) * 0.12, 0.8 + Math.sin(a) * 0.13, 0.36], [Math.cos(a) * 0.23, 0.76 + Math.sin(a) * 0.24, 0.2]], 0.065, 0.006, { sides: 4 });
    }
    m.bone(b.head).color(fur, 0.08).loft([{ p: [0, 0.89, 0.46], r: [0.1, 0.09] }, { p: [0, 0.895, 0.56], r: [0.125, 0.1] }, { p: [0, 0.87, 0.67], r: [0.075, 0.065] }, { p: [0, 0.85, 0.84], r: [0.05, 0.042] }], { sides: 8, rough: 0.05 });
    m.color(pale, 0.06).blob([0.075, 0.845, 0.6], [0.05, 0.05, 0.08], { detail: 0 }).blob([-0.075, 0.845, 0.6], [0.05, 0.05, 0.08], { detail: 0 });
    m.color('nose', 0.03).blob([0, 0.872, 0.862], [0.032, 0.026, 0.024], { detail: 0 });
    m.color('tooth', 0.03);
    for (const s of [1, -1]) m.stick([[0.034 * s, 0.825, 0.8], [0.036 * s, 0.775, 0.81]], 0.011, 0.002, { sides: 4 }).stick([[0.04 * s, 0.825, 0.72], [0.042 * s, 0.795, 0.725]], 0.009, 0.002, { sides: 4 });
    m.bone(b.jaw).color(pale, 0.06).loft([{ p: [0, 0.8, 0.58], r: [0.07, 0.032] }, { p: [0, 0.78, 0.72], r: [0.045, 0.024] }, { p: [0, 0.785, 0.82], r: [0.032, 0.018] }], { sides: 7 });
    // The tongue has never been inside.
    m.color('tongue', 0.05).loft([{ p: [0.01, 0.803, 0.7], r: [0.03, 0.01], bone: [b.jaw, 0, 0] }, { p: [0.02, 0.808, 0.82], r: [0.032, 0.011], bone: [b.jaw, b.tongue, 0.5] }, { p: [0.03, 0.76, 0.86], r: [0.032, 0.01], bone: [b.tongue, 0, 0] }, { p: [0.035, 0.67, 0.865], r: [0.02, 0.008], bone: [b.tongue, 0, 0] }], { sides: 6 });
    m.bone(b.head);
    for (const s of [1, -1]) {
      m.eye([0.066 * s, 0.93, 0.635], 0.027, [0.55 * s, 0.35, 0.85], { look: [-0.35 * s, -0.2], size: 0.36, white: '#f3e6a8', lid: shade(fur, 0.8), glow: 0.35, shut: shade(fur, 0.8) });
      m.bone(b[s > 0 ? 'earL' : 'earR']).color(fur, 0.07);
      const top = s > 0 ? [0.1, 1.1, 0.5] : [-0.115, 1.055, 0.5];
      m.shell([[[0.04 * s, 0.96, 0.545], [0.135 * s, 0.945, 0.525], [0.09 * s, 0.955, 0.47]], [[top[0] - 0.008, top[1], top[2] + 0.004], [top[0] + 0.008, top[1], top[2] + 0.004], [top[0], top[1], top[2] - 0.006]]]);
      // The right ear lost an argument.
      if (s < 0) m.color('gums', 0.04).disc([-0.118, 1.05, 0.505], 0.022, [-0.2, 1, 0.3], 5);
      m.bone(b.head);
    }
    m.color(fur, 0.09).loft([{ p: [0, 0.71, -0.52], r: 0.06, bone: [b.tail, 0, 0] }, { p: [0, 0.63, -0.6], r: 0.082, bone: [b.tail, 0, 0] }, { p: [0, 0.52, -0.69], r: 0.085, bone: [b.tail, b.tail2, 0.5] }, { p: [0, 0.38, -0.76], r: 0.07, bone: [b.tail2, 0, 0] }, { p: [0, 0.25, -0.82], r: 0.012, bone: [b.tail2, 0, 0], c: '#4c4d52' }], { sides: 7, rough: 0.1 });
    paws(m, b, { front: [[0.14, 0.64, 0.26], [0.14, 0.33, 0.245]], back: [[0.14, 0.67, -0.4], [0.16, 0.36, -0.53]], feet: [[0.14, 0.035, 0.26], [0.15, 0.035, -0.42]], r: [0.088, 0.046, 0.036], color: fur, sock: shade(fur, 0.72) });
  },
};
wolf.bones.tongue = ['jaw', [0.015, 0.805, 0.82]];

// Three heads that have never agreed on anything: one angry, one asleep, one delighted.
const cerberusBones = dogBones({ hip: [0, 1.1, -0.5], chest: [0, 1.15, 0.2], neck: [0, 1.28, 0.55], head: [0, 1.5, 0.95], jaw: [0, 1.38, 1.1], ears: [0.14, 1.72, 0.92], tail: [[0, 1.15, -0.95], [0, 0.95, -1.25]], front: [[0.3, 0.98, 0.42], [0.31, 0.52, 0.4]], back: [[0.28, 1.05, -0.66], [0.32, 0.55, -0.9]] });
const sideHead = { L: [0.42, 1.24, 0.5], R: [-0.42, 1.24, 0.5] };
for (const [k, s] of [['L', 1], ['R', -1]]) {
  cerberusBones[`neck${k}`] = ['chest', sideHead[k]];
  cerberusBones[`head${k}`] = [`neck${k}`, [0.62 * s, 1.36, 0.86]];
  cerberusBones[`jaw${k}`] = [`head${k}`, [0.66 * s, 1.24, 1.0]];
}

export const cerberus = {
  seed: 13,
  bones: cerberusBones,
  limbs: { ...dogLimbs(1.0, [0, -0.35, -0.3]), neckL: { tip: [0.2, 0.12, 0.36], stiff: 120, drag: 6, limit: 0.4 }, neckR: { tip: [-0.2, 0.12, 0.36], stiff: 150, drag: 7, limit: 0.4 } },
  draw(m, b) {
    const fur = '#4b424c';
    m.color(fur, 0.09).loft([
      { p: [0, 1.12, -1.02], r: [0.16, 0.18], bone: [b.body, 0, 0] }, { p: [0, 1.12, -0.75], r: [0.32, 0.36], bone: [b.body, 0, 0] }, { p: [0, 1.1, -0.2], r: [0.31, 0.34], bone: [b.body, b.chest, 0.35] }, { p: [0, 1.15, 0.25], r: [0.48, 0.46], bone: [b.chest, 0, 0] }, { p: [0, 1.2, 0.58], r: [0.46, 0.38], bone: [b.chest, 0, 0] }, { p: [0, 1.22, 0.76], r: [0.26, 0.22], bone: [b.chest, 0, 0] },
    ], { sides: 10, rough: 0.06 });
    for (let i = 0; i < 7; i++) m.bone(i < 3 ? b.body : b.chest).color('#2f2932', 0.08).stick([[0, 1.4 + (i > 3 ? 0.12 : 0), -0.8 + i * 0.22], [0, 1.72 + (i % 2) * 0.1, -0.95 + i * 0.22]], 0.09, 0.008, { sides: 5 });
    dogHead(m, b, { neck: b.neck, head: b.head, jaw: b.jaw, from: [0, 1.25, 0.6], at: [0, 1.5, 0.98], turn: 0, mood: 'angry', fur });
    dogHead(m, b, { neck: b.neckL, head: b.headL, jaw: b.jawL, from: [0.38, 1.2, 0.52], at: [0.64, 1.36, 0.9], turn: 0.4, mood: 'happy', fur: '#574a50' });
    dogHead(m, b, { neck: b.neckR, head: b.headR, jaw: b.jawR, from: [-0.38, 1.2, 0.52], at: [-0.64, 1.3, 0.88], turn: -0.45, mood: 'sleepy', fur: '#443d48' });
    m.color(fur, 0.09).loft([{ p: [0, 1.17, -0.98], r: 0.13, bone: [b.tail, 0, 0] }, { p: [0, 1.05, -1.18], r: 0.12, bone: [b.tail, b.tail2, 0.5] }, { p: [0, 0.8, -1.4], r: 0.08, bone: [b.tail2, 0, 0] }, { p: [0, 0.72, -1.62], r: 0.02, bone: [b.tail2, 0, 0] }], { sides: 7, rough: 0.08 });
    paws(m, b, { front: [[0.3, 1.02, 0.42], [0.31, 0.52, 0.4]], back: [[0.28, 1.08, -0.66], [0.32, 0.55, -0.88]], feet: [[0.31, 0.07, 0.44], [0.31, 0.07, -0.7]], r: [0.19, 0.105, 0.085], color: fur, sock: '#332c36' });
  },
};

function dogHead(m, b, { neck, head, jaw, from, at, turn, mood, fur }) {
  m.color(fur, 0.09).loft([{ p: from, r: 0.26, bone: [neck, 0, 0] }, { p: [(from[0] + at[0]) / 2, (from[1] + at[1]) / 2 + 0.03, (from[2] + at[2]) / 2], r: 0.22, bone: [neck, 0, 0] }, { p: at, r: 0.16, bone: [neck, head, 0.6] }], { sides: 8, rough: 0.07 });
  m.at(at, [0, turn, mood === 'sleepy' ? 0.35 : mood === 'happy' ? -0.12 : 0], 1, () => {
    m.bone(head).color(fur, 0.08).loft([{ p: [0, 0.06, -0.12], r: [0.16, 0.14] }, { p: [0, 0.07, 0.05], r: [0.21, 0.17] }, { p: [0, 0.02, 0.24], r: [0.14, 0.11] }, { p: [0, -0.02, 0.48], r: [0.1, 0.078] }], { sides: 8, rough: 0.05 });
    m.color('nose', 0.03).blob([0, 0.03, 0.52], [0.06, 0.045, 0.04], { detail: 0 });
    m.color('tooth', 0.03);
    for (const s of [1, -1]) m.stick([[0.066 * s, -0.06, 0.44], [0.07 * s, -0.17, 0.45]], 0.022, 0.003, { sides: 4 }).stick([[0.085 * s, -0.05, 0.3], [0.088 * s, -0.12, 0.31]], 0.018, 0.003, { sides: 4 });
    for (const s of [1, -1]) {
      const lid = mood === 'happy' ? null : shade(fur, 0.8);
      m.eye([0.11 * s, 0.15, 0.2], mood === 'happy' ? 0.062 : 0.05, [0.45 * s, 0.35, 0.85], { look: mood === 'happy' ? [0.5 * s, 0.4] : [-0.4 * s, -0.25], size: 0.34, white: mood === 'angry' ? '#f2c65a' : '#f3eee2', glow: mood === 'angry' ? 0.8 : 0.2, lid, shut: mood === 'sleepy' ? null : shade(fur, 0.8) });
      if (mood === 'sleepy') m.color(shade(fur, 0.86), 0.04).blob([0.11 * s, 0.155, 0.205], [0.056, 0.05, 0.054], { detail: 1, lump: 0.03 });
      if (mood === 'angry') m.color('#2f2932', 0.05).at([0.11 * s, 0.215, 0.24], [0, 0, 0.45 * s], 1, () => m.box([0, 0, 0], [0.13, 0.04, 0.06]));
      m.color(fur, 0.07);
      if (mood === 'sleepy') m.stick([[0.15 * s, 0.17, 0.0], [0.25 * s, 0.12, 0.02], [0.27 * s, -0.06, 0.04]], 0.07, 0.03, { sides: 5 });
      else m.shell([[[0.06 * s, 0.19, 0.06], [0.2 * s, 0.16, 0.02], [0.13 * s, 0.17, -0.06]], [[0.15 * s, 0.42, -0.02], [0.17 * s, 0.415, -0.02], [0.16 * s, 0.415, -0.04]]]);
    }
    m.bone(jaw).color(shade(fur, 0.85), 0.07).at([0, 0, 0], [mood === 'happy' ? 0.28 : 0.08, 0, 0], 1, () => m.loft([{ p: [0, -0.08, 0.08], r: [0.13, 0.055] }, { p: [0, -0.13, 0.28], r: [0.095, 0.045] }, { p: [0, -0.12, 0.45], r: [0.07, 0.034] }], { sides: 7 }));
    if (mood === 'happy') m.color('tongue', 0.05).loft([{ p: [0, -0.1, 0.24], r: [0.06, 0.02] }, { p: [0.03, -0.14, 0.46], r: [0.065, 0.02] }, { p: [0.08, -0.32, 0.5], r: [0.055, 0.018] }, { p: [0.09, -0.42, 0.48], r: [0.03, 0.012] }], { sides: 6 });
    if (mood === 'sleepy') m.color('#bcd6dc', 0.03).stick([[0.05, -0.15, 0.46], [0.055, -0.36, 0.46]], 0.012, 0.018, { sides: 5 });
  });
}
