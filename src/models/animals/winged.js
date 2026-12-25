import { shade } from '../palette.js';

// Pheasant, owl and bat. Wings are drawn spread and are folded by the animation.

const birdBones = ({ body, neck, head, jaw, wing, wing2, tail, leg }) => ({
  root: [null, [0, 0, 0]], body: ['root', body], neck: ['body', neck], head: ['neck', head], jaw: ['head', jaw], tail: ['body', tail],
  wingL: ['body', wing], wingL2: ['wingL', wing2], wingR: ['body', [-wing[0], wing[1], wing[2]]], wingR2: ['wingR', [-wing2[0], wing2[1], wing2[2]]],
  legL: ['body', leg], legR: ['body', [-leg[0], leg[1], leg[2]]],
});

const birdLimbs = (long, leg) => ({
  tail: { tip: [0, -0.02, -long], stiff: 130, drag: 6, limit: 0.6 }, neck: { tip: [0, 0.14, 0.05], dead: true, limit: 1.4 }, legL: { tip: [0, -leg, 0], dead: true, limit: 1.3 }, legR: { tip: [0, -leg, 0], dead: true, limit: 1.3 },
  wingL: { tip: [0.3, 0, 0], dead: true, limit: 1.3 }, wingR: { tip: [-0.3, 0, 0], dead: true, limit: 1.3 },
});

// A wing of overlapping quills, from the shoulder out along +x (or -x).
function wing(m, b, side, { at, elbow, tip, chord, inner, outer, bar, dark = 0.84 }) {
  const s = side === 'L' ? 1 : -1;
  const w1 = b[`wing${side}`];
  const w2 = b[`wing${side}2`];
  const p = ([x, y, z]) => [x * s, y, z];
  const sheet = (points, c, back) => m.color(c, 0.07).sheet(s > 0 ? points : points.reverse(), undefined, back);
  m.bone(w1);
  for (let i = 0; i < 4; i++) {
    const a = i / 4;
    const x0 = at[0] + (elbow[0] - at[0]) * a;
    const x1 = at[0] + (elbow[0] - at[0]) * (a + 0.34);
    sheet([p([x0, at[1] + 0.006 * i, at[2] + chord * 0.3]), p([x1, at[1] + 0.006 * i, at[2] + chord * 0.32]), p([x1, at[1] - 0.012, at[2] - chord * (0.62 + a * 0.12)]), p([x0, at[1] - 0.012, at[2] - chord * (0.55 + a * 0.12)])], i % 2 ? inner : shade(inner, 0.88), i % 2 ? bar : shade(bar, 0.88));
  }
  m.bone(w2);
  for (let i = 0; i < 6; i++) {
    const a = i / 6;
    const x0 = elbow[0] + (tip[0] - elbow[0]) * a * 0.55;
    const spread = 0.1 + a * 0.9;
    const end = [elbow[0] + (tip[0] - elbow[0]) * (0.25 + a * 0.75), tip[1], elbow[2] - chord * (0.95 - spread * 0.62)];
    sheet([p([x0 - 0.02, elbow[1] + 0.008, elbow[2] + chord * 0.28]), p([x0 + chord * 0.3, elbow[1] + 0.008, elbow[2] + chord * 0.26]), p([end[0] + chord * 0.1, end[1], end[2] + chord * 0.16]), p(end), p([end[0] - chord * 0.18, end[1], end[2] + chord * 0.02])], i % 2 ? outer : shade(outer, dark), i % 2 ? bar : shade(bar, dark));
  }
}

export const pheasant = {
  seed: 41,
  bones: birdBones({ body: [0, 0.27, 0], neck: [0, 0.33, 0.11], head: [0, 0.48, 0.16], jaw: [0, 0.47, 0.22], wing: [0.085, 0.32, 0.03], wing2: [0.27, 0.32, 0.02], tail: [0, 0.29, -0.15], leg: [0.045, 0.19, 0.0] }),
  limbs: birdLimbs(0.45, 0.18),
  draw(m, b) {
    const copper = '#a55f33';
    m.color(copper, 0.12).loft([
      { p: [0, 0.29, -0.2], r: [0.045, 0.04], bone: [b.body, 0, 0] }, { p: [0, 0.28, -0.1], r: [0.095, 0.09], bone: [b.body, 0, 0] }, { p: [0, 0.275, 0.02], r: [0.112, 0.11], bone: [b.body, 0, 0] }, { p: [0, 0.31, 0.12], r: [0.08, 0.085], bone: [b.body, b.neck, 0.4] },
      { p: [0, 0.365, 0.145], r: 0.054, bone: [b.neck, 0, 0] }, { p: [0, 0.388, 0.148], r: 0.05, bone: [b.neck, 0, 0], c: 'white' }, { p: [0, 0.43, 0.154], r: 0.041, bone: [b.neck, 0, 0], c: '#35604f' }, { p: [0, 0.475, 0.158], r: 0.036, bone: [b.neck, b.head, 0.7], c: '#35604f' }, { p: [0, 0.51, 0.16], r: 0.028, bone: [b.head, 0, 0], c: '#35604f' },
    ], { sides: 8, rough: 0.05 });
    // Dark scallops on the breast and the flanks, flat against the feathers.
    m.color('#5c3020', 0.08);
    for (const [z, ry, y0, angles] of [[0.075, 0.1, 0.292, [-0.75, -0.2, 0.35]], [0.02, 0.113, 0.275, [-0.95, -0.42, 0.1]], [-0.04, 0.107, 0.278, [-0.7, -0.18]]]) {
      m.bone(b.body);
      for (const a of angles) for (const s of [1, -1]) m.disc([Math.cos(a) * ry * 0.985 * s, y0 + Math.sin(a) * ry * 0.985, z], 0.0135, [Math.cos(a) * s, Math.sin(a), 0.25], 5);
    }
    m.bone(b.head).color('#35604f', 0.07).blob([0, 0.505, 0.165], [0.05, 0.05, 0.056], { lump: 0.05 });
    m.color('red', 0.06).blob([0.036, 0.498, 0.183], [0.026, 0.034, 0.03], { detail: 0 }).blob([-0.036, 0.498, 0.183], [0.026, 0.034, 0.03], { detail: 0 });
    m.color('beak', 0.05).loft([{ p: [0, 0.505, 0.205], r: [0.02, 0.018] }, { p: [0, 0.5, 0.25], r: 0.004 }], { sides: 5 });
    m.bone(b.jaw).color('#c98a3a', 0.05).loft([{ p: [0, 0.488, 0.205], r: [0.014, 0.008] }, { p: [0, 0.487, 0.236], r: 0.003 }], { sides: 5 });
    m.bone(b.head).eye([0.046, 0.52, 0.194], 0.0205, [0.72, 0.05, 0.6], { look: [0.1, -0.1], size: 0.44, shut: shade('red', 0.75) }).eye([-0.046, 0.52, 0.194], 0.0205, [-0.72, 0.05, 0.6], { look: [-0.1, -0.1], size: 0.44, shut: shade('red', 0.75) });
    // One eyebrow for both eyes. Nothing has ever pleased this bird.
    m.color('ink', 0.03).stick([[-0.07, 0.537, 0.182], [-0.034, 0.547, 0.221], [0, 0.533, 0.224], [0.034, 0.547, 0.221], [0.07, 0.537, 0.182]], 0.0095, 0.0095, { sides: 4 });
    // A tail longer than the bird, barred, and roof-shaped so that it shows from every side.
    m.bone(b.tail);
    for (const [x, long, w, lift] of [[0, 0.66, 0.044, 0.1], [0.036, 0.46, 0.031, 0.055], [-0.036, 0.42, 0.031, 0.05]]) {
      const bars = 9;
      const rib = (k) => {
        const t = k / bars;
        const y = 0.305 + lift * t * t;
        const half = w * (1 - t * 0.82);
        return { left: [x * (1 + t) - half, y - half * 0.62, -0.13 - long * t], ridge: [x * (1 + t), y, -0.13 - long * t], right: [x * (1 + t) + half, y - half * 0.62, -0.13 - long * t] };
      };
      for (let k = 0; k < bars; k++) {
        const [a, z] = [rib(k), rib(k + 1)];
        const bar = k % 2 ? '#5b3a28' : '#cf9658';
        m.color(bar, 0.06).sheet([a.left, a.ridge, z.ridge, z.left]).sheet([a.ridge, a.right, z.right, z.ridge]);
      }
    }
    for (const side of ['L', 'R']) wing(m, b, side, { at: [0.08, 0.32, 0.03], elbow: [0.27, 0.32, 0.02], tip: [0.52, 0.32, 0], chord: 0.19, inner: '#c98a55', outer: '#b98a58', bar: '#cf9a62', dark: 0.6 });
    birdLegs(m, b, { x: 0.045, top: 0.2, r: 0.011, z: 0.0, color: '#b79a6c', toe: 0.055 });
  },
};

function birdLegs(m, b, { x, top, r, z, color, toe }) {
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    m.bone(b[`leg${side}`]).color(color, 0.05).stick([[x * s, top, z], [x * s, top * 0.45, z - toe * 0.4], [x * s, 0.012, z]], r, r * 0.85, { sides: 5 });
    for (const t of [-0.55, 0, 0.55]) m.stick([[x * s, 0.01, z], [(x + t * toe * 0.6) * s, 0.007, z + toe]], r * 0.8, r * 0.35, { sides: 4 });
    m.stick([[x * s, 0.01, z], [x * s, 0.007, z - toe * 0.6]], r * 0.8, r * 0.35, { sides: 4 });
  }
}

export const owl = {
  seed: 43,
  bones: birdBones({ body: [0, 0.2, 0], neck: [0, 0.36, 0.01], head: [0, 0.38, 0.01], jaw: [0, 0.42, 0.13], wing: [0.12, 0.34, 0.0], wing2: [0.36, 0.34, -0.01], tail: [0, 0.12, -0.08], leg: [0.05, 0.08, 0.03] }),
  limbs: birdLimbs(0.18, 0.08),
  draw(m, b) {
    const brown = '#9b7c59';
    m.color(brown, 0.1).loft([{ p: [0, 0.06, -0.01], r: [0.07, 0.07], bone: [b.body, 0, 0] }, { p: [0, 0.14, 0], r: [0.135, 0.13], bone: [b.body, 0, 0] }, { p: [0, 0.26, 0], r: [0.148, 0.138], bone: [b.body, 0, 0] }, { p: [0, 0.35, 0.005], r: [0.128, 0.12], bone: [b.body, b.neck, 0.5] }], { sides: 9, rough: 0.05, ref: [0, 0, 1] });
    m.bone(b.body).color('#e3d2b0', 0.07).blob([0, 0.2, 0.08], [0.1, 0.12, 0.07], { lump: 0.06 });
    m.color('#6f573f', 0.06);
    for (const [x, y] of [[-0.05, 0.27], [0, 0.285], [0.05, 0.27], [-0.03, 0.22], [0.03, 0.22], [0, 0.17], [-0.05, 0.165], [0.05, 0.165]]) m.disc([x, y, 0.15 - Math.abs(x) * 0.35 - Math.abs(y - 0.2) * 0.12], 0.0135, [x * 4, 0, 1], 4);
    m.bone(b.head).color(brown, 0.09).loft([{ p: [0, 0.36, 0], r: [0.12, 0.115] }, { p: [0, 0.45, 0.012], r: [0.152, 0.135] }, { p: [0, 0.54, 0.0], r: [0.12, 0.11] }, { p: [0, 0.575, -0.01], r: [0.05, 0.05] }], { sides: 9, rough: 0.04, ref: [0, 0, 1] });
    for (const s of [1, -1]) {
      m.color('#d9c39a', 0.06).disc([0.066 * s, 0.462, 0.132], s > 0 ? 0.08 : 0.068, [0.22 * s, 0, 1], 9);
      m.color('#6f573f', 0.07).stick([[0.07 * s, 0.555, 0.06], [0.13 * s, 0.655, 0.05]], 0.03, 0.004, { sides: 4 });
    }
    // One eye has seen too much, and shows it.
    m.eye([0.068, 0.464, 0.128], 0.061, [0.2, 0.02, 1], { white: 'yellow', size: 0.48, look: [-0.2, 0.1], glow: 0.5, shut: '#d9c39a' }).eye([-0.064, 0.462, 0.13], 0.04, [-0.2, 0.02, 1], { white: 'yellow', size: 0.42, look: [0.35, -0.1], glow: 0.5, shut: '#d9c39a' });
    m.color('beak', 0.05).stick([[0, 0.45, 0.135], [0, 0.428, 0.17], [0, 0.4, 0.165]], 0.017, 0.003, { sides: 5 });
    // Roof-shaped too, or it would be a needle from the side.
    const roof = (x, y, z) => [x, y - Math.abs(x) * 0.55, z];
    for (let i = 0; i < 4; i++) m.bone(b.tail).color(i % 2 ? '#7d6146' : brown, 0.06).sheet([roof((i - 2) * 0.04, 0.14, -0.09), roof((i - 1) * 0.04, 0.14, -0.09), roof((i - 0.9) * 0.05, 0.065, -0.2), roof((i - 2.1) * 0.05, 0.065, -0.2)].reverse());
    for (const side of ['L', 'R']) wing(m, b, side, { at: [0.11, 0.34, 0.0], elbow: [0.36, 0.34, -0.01], tip: [0.72, 0.34, -0.02], chord: 0.24, inner: brown, outer: '#7d6146', bar: '#d9c7a4' });
    birdLegs(m, b, { x: 0.05, top: 0.09, r: 0.016, z: 0.04, color: 'beak', toe: 0.05 });
  },
};

export const bat = {
  seed: 47,
  bones: birdBones({ body: [0, 0, 0], neck: [0, 0.03, 0.03], head: [0, 0.045, 0.045], jaw: [0, 0.03, 0.08], wing: [0.03, 0.02, 0.01], wing2: [0.15, 0.03, 0.01], tail: [0, -0.01, -0.05], leg: [0.015, -0.03, -0.03] }),
  limbs: { ...birdLimbs(0.05, 0.03), wingL: { tip: [0.15, 0, 0], dead: true, limit: 1.4 }, wingR: { tip: [-0.15, 0, 0], dead: true, limit: 1.4 } },
  draw(m, b) {
    const fur = '#5d4a58';
    m.bone(b.body).color(fur, 0.1).loft([{ p: [0, -0.01, -0.055], r: 0.014 }, { p: [0, 0, -0.02], r: 0.036 }, { p: [0, 0.012, 0.03], r: 0.038 }, { p: [0, 0.026, 0.055], r: 0.024 }], { sides: 7, rough: 0.09 });
    m.bone(b.head).blob([0, 0.046, 0.07], [0.036, 0.034, 0.034], { lump: 0.07 });
    m.color('#c78f86', 0.05).blob([0, 0.038, 0.102], [0.012, 0.01, 0.008], { detail: 0 });
    for (const s of [1, -1]) {
      // It flies by ear because its eyes only look at each other.
      m.bone(b.head).eye([0.017 * s, 0.056, 0.096], 0.0125, [0.2 * s, 0.1, 1], { look: [-0.95 * s, 0], size: 0.45, shut: fur });
      m.color(fur, 0.07).shell([[[0.008 * s, 0.07, 0.075], [0.04 * s, 0.066, 0.07], [0.024 * s, 0.068, 0.058]], [[0.04 * s, 0.132, 0.068], [0.044 * s, 0.13, 0.068], [0.042 * s, 0.13, 0.064]]]);
      m.color('tooth', 0.02).stick([[0.007 * s, 0.031, 0.102], [0.007 * s, 0.017, 0.104]], 0.003, 0.0008, { sides: 3 });
      const inner = b[s > 0 ? 'wingL' : 'wingR'];
      const outer = b[s > 0 ? 'wingL2' : 'wingR2'];
      const p = (x, y, z) => [x * s, y, z];
      const skin = (points) => m.color('#7a5f70', 0.08).sheet(s > 0 ? points : points.reverse(), undefined, '#8d6f80');
      m.bone(inner);
      skin([p(0.02, 0.02, 0.04), p(0.15, 0.03, 0.045), p(0.145, 0.028, -0.07), p(0.085, 0.022, -0.045), p(0.02, 0.0, -0.06)]);
      m.color(fur, 0.05).stick([p(0.02, 0.022, 0.03), p(0.15, 0.032, 0.045)], 0.007, 0.005, { sides: 4 });
      m.bone(outer);
      skin([p(0.15, 0.03, 0.045), p(0.33, 0.03, -0.02), p(0.265, 0.028, -0.025), p(0.235, 0.028, -0.085), p(0.19, 0.028, -0.04), p(0.145, 0.028, -0.07)]);
      m.color(fur, 0.05).stick([p(0.15, 0.032, 0.045), p(0.33, 0.032, -0.02)], 0.005, 0.003, { sides: 4 }).stick([p(0.15, 0.032, 0.045), p(0.235, 0.03, -0.085)], 0.004, 0.0025, { sides: 4 }).stick([p(0.15, 0.032, 0.045), p(0.145, 0.03, -0.07)], 0.004, 0.0025, { sides: 4 });
    }
  },
};
