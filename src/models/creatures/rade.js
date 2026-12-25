import { lerp } from '../../sim/math.js';
import { shade } from '../palette.js';
import { clumsyHand } from '../camper/body.js';

// Uncle Rade, facing +z. Standing straight he is over three metres tall, so he never does.
// look.bare: without the glove, for the very end.

const SKIN = '#cbb39b';
const COAT = '#57503f';
const GLOVE = '#8c3440';
export const TENDRIL = 6; // joints
const TIP = 0.58; // metres per joint

const joint = (i) => [0.5 + i * TIP, 0.98, 0.1];

// Only the glove, lying flat with its fingers toward +z, as if somebody had just left it.
export function glove(m) {
  const red = shade(GLOVE, 1.12);
  m.color(red, 0.05).loft([
    { p: [0, 0.03, -0.14], r: [0.085, 0.034] }, { p: [0, 0.036, -0.03], r: [0.105, 0.036] }, { p: [0, 0.034, 0.07], r: [0.112, 0.032] }, { p: [0, 0.03, 0.12], r: [0.1, 0.024] },
  ], { sides: 9, rough: 0.05, ref: [0, 1, 0] });
  const fingers = [[-0.082, 0.2, -0.03], [-0.029, 0.27, -0.012], [0.026, 0.285, 0.016], [0.08, 0.235, 0.05]];
  for (const [x, z, lean] of fingers) {
    m.loft([{ p: [x, 0.03, 0.09], r: [0.03, 0.025] }, { p: [x + lean * 0.4, 0.04, lerp(0.09, z, 0.45)], r: [0.028, 0.023] }, { p: [x + lean, 0.022, z], r: [0.024, 0.016] }], { sides: 6, rough: 0.08, ref: [0, 1, 0] });
  }
  m.loft([{ p: [0.075, 0.034, -0.07], r: [0.035, 0.028] }, { p: [0.15, 0.036, -0.01], r: [0.031, 0.025] }, { p: [0.185, 0.02, 0.07], r: [0.024, 0.016] }], { sides: 6, rough: 0.08, ref: [0, 1, 0] });
  m.color(shade(GLOVE, 0.72), 0.05).loft([{ p: [0, 0.034, -0.12], r: [0.095, 0.04] }, { p: [0, 0.05, -0.24], r: [0.128, 0.052] }], { sides: 10, rough: 0.05, ref: [0, 1, 0] });
  m.color('ink', 0.02).loft([{ p: [0, 0.052, -0.236], r: [0.104, 0.036] }, { p: [0, 0.053, -0.243], r: [0.104, 0.036] }], { sides: 10, rough: 0.05, ref: [0, 1, 0] });
  m.color('cream', 0.04);
  for (const x of [-0.05, 0, 0.05]) m.stick([[x, 0.074, -0.02], [x * 1.1, 0.07, 0.06]], 0.006, 0.004, { sides: 4 });
}

export const rade = {
  seed: 67,
  bones: {
    root: [null, [0, 0, 0]], hips: ['root', [0, 1.3, 0]], chest: ['hips', [0, 1.75, 0]], neck: ['chest', [0, 2.28, 0.02]], neck2: ['neck', [0, 2.46, 0.05]], head: ['neck2', [0, 2.62, 0.08]],
    jaw: ['head', [0, 2.7, 0.12]], eyeL: ['head', [0.095, 2.97, 0.2]], eyeR: ['head', [-0.095, 2.95, 0.2]], brows: ['head', [0, 3.06, 0.2]], hat: ['head', [0, 3.12, 0.02]],
    armL: ['chest', [0.34, 2.14, 0]], armL2: ['armL', [0.47, 1.56, -0.04]], handL: ['armL2', [0.5, 0.98, 0.1]], armR: ['chest', [-0.34, 2.14, 0]], armR2: ['armR', [-0.47, 1.56, -0.04]], handR: ['armR2', [-0.5, 0.98, 0.1]],
    legL: ['hips', [0.16, 1.22, 0]], legL2: ['legL', [0.18, 0.66, 0.03]], legR: ['hips', [-0.16, 1.22, 0]], legR2: ['legR', [-0.18, 0.66, 0.03]],
    coatF: ['hips', [0, 1.2, 0.22]], coatB: ['hips', [0, 1.2, -0.2]], keys: ['hips', [-0.32, 1.28, 0.12]],
    ...Object.fromEntries(Array.from({ length: TENDRIL }, (_, i) => [`t${i}`, [i ? `t${i - 1}` : 'armL2', joint(i)]])),
  },
  limbs: {
    coatF: { tip: [0, -0.8, 0.08], stiff: 40, drag: 5, limit: 0.5 }, coatB: { tip: [0, -0.85, -0.12], stiff: 34, drag: 4.5, limit: 0.6 }, keys: { tip: [0, -0.24, 0], stiff: 30, drag: 3, limit: 0.9 },
    hat: { tip: [0, 0.2, 0], stiff: 220, drag: 10, limit: 0.3 },
  },
  draw(m, b, look = {}) {
    legs(m, b);
    coat(m, b, look?.bare);
    arms(m, b, look?.bare);
    head(m, b, look?.bare);
    if (look?.bare) {
      tendril(m, b);
      growth(m, b);
    }
  },
};

function legs(m, b) {
  for (const s of [1, -1]) {
    const [up, low] = s > 0 ? [b.legL, b.legL2] : [b.legR, b.legR2];
    m.color('#3d3a36', 0.06).loft([{ p: [0.15 * s, 1.3, 0], r: 0.13, bone: [up, 0, 0] }, { p: [0.18 * s, 0.68, 0.02], r: 0.09, bone: [up, low, 0.5] }, { p: [0.18 * s, 0.14, -0.02], r: 0.085, bone: [low, 0, 0] }], { sides: 6, rough: 0.05, ref: [0, 0, 1] });
    m.bone(low).color('#4c3527', 0.07).loft([{ p: [0.18 * s, 0.1, -0.12], r: [0.085, 0.09] }, { p: [0.19 * s, 0.1, 0.06], r: [0.1, 0.09] }, { p: [0.21 * s, 0.07, 0.27], r: [0.095, 0.06] }, { p: [0.22 * s, 0.05, 0.36], r: [0.05, 0.035] }], { sides: 8, rough: 0.06 });
    m.loft([{ p: [0.18 * s, 0.12, -0.02], r: 0.1 }, { p: [0.18 * s, 0.42, -0.01], r: 0.115 }], { sides: 7, rough: 0.05, ref: [0, 0, 1] });
  }
}

function coat(m, b, bare) {
  const [hips, chest] = [b.hips, b.chest];
  m.color(COAT, 0.07).loft([
    { p: [0, 1.1, 0.02], r: [0.33, 0.29], bone: [hips, 0, 0] }, { p: [0, 1.4, 0.03], r: [0.31, 0.27], bone: [hips, 0, 0] }, { p: [0, 1.72, 0.02], r: [0.34, 0.26], bone: [hips, chest, 0.5] }, { p: [0, 2.02, 0], r: [0.37, 0.24], bone: [chest, 0, 0] },
    { p: [0, 2.2, -0.01], r: [0.31, 0.2], bone: [chest, 0, 0] }, { p: [0, 2.3, 0], r: [0.17, 0.15], bone: [chest, 0, 0] },
  ], { sides: 10, rough: 0.035, ref: [0, 0, 1] });
  // Two flaps that swing when he walks.
  const flap = (bone, z, s) => m.bone(bone).shell([
    [[-0.34, 1.24, z * 0.55], [0.34, 1.24, z * 0.55], [0.3, 1.24, z], [-0.3, 1.24, z]],
    [[-0.42, 0.78, z * 0.62], [0.42, 0.78, z * 0.62], [0.36, 0.76, z * 1.25], [-0.36, 0.76, z * 1.25]],
    [[-0.46, 0.4, z * 0.7], [0.46, 0.36, z * 0.7], [0.4, 0.33, z * 1.42], [-0.4, 0.38 + s * 0.04, z * 1.42]],
  ], { close: true });
  m.color(shade(COAT, 0.93), 0.08);
  flap(b.coatF, 0.27, 1);
  m.color(shade(COAT, 0.86), 0.08);
  flap(b.coatB, -0.26, -1);
  // Patches from other people's clothes, buttons from other people's coats.
  m.color('#a65a3a', 0.06).bone(chest).at([0.2, 1.93, 0.235], [0, 0.5, 0.15], 1, () => m.box([0, 0, 0], [0.15, 0.17, 0.02], { rough: 0.06 }));
  m.color('#5f7f86', 0.06).bone(hips).at([-0.19, 1.46, 0.262], [0, -0.45, -0.2], 1, () => m.box([0, 0, 0], [0.16, 0.13, 0.02], { rough: 0.06 }));
  m.color('#c0a050', 0.06).bone(b.coatF).at([0.2, 0.72, 0.345], [0.12, 0.2, 0.1], 1, () => m.box([0, 0, 0], [0.17, 0.2, 0.02], { rough: 0.06 }));
  [['cream', 2.06, chest], ['red', 1.9, chest], ['brass', 1.72, chest], ['#5f8f6a', 1.52, hips], ['white', 1.34, hips]].forEach(([c, y, bone], i) => m.bone(bone).color(c, 0.04).disc([0.035 * (i % 2 ? 1 : -1), y, 0.262 + (y < 1.8 ? 0.03 : -0.012)], 0.026, [0, 0.05, 1], 6));
  // Collar up to the ears, a scarf, a rope for a belt.
  m.bone(chest).color(shade(COAT, 0.8), 0.06).loft([{ p: [0, 2.22, 0], r: [0.24, 0.19] }, { p: [0, 2.38, -0.03], r: [0.21, 0.18] }], { sides: 9, rough: 0.08, ref: [0, 0, 1], cap: false });
  m.color('#b9863c', 0.09).loft([{ p: [0, 2.27, 0.02], r: [0.18, 0.17] }, { p: [0, 2.36, 0.03], r: [0.165, 0.155] }], { sides: 8, rough: 0.08, ref: [0, 0, 1] }).loft([{ p: [0.06, 2.28, 0.18], r: [0.06, 0.03] }, { p: [0.1, 2.05, 0.255], r: [0.07, 0.022] }, { p: [0.08, 1.84, 0.29], r: [0.075, 0.018] }], { sides: 6, rough: 0.07, ref: [1, 0, 0] });
  m.bone(hips).color('tan', 0.08).loft([{ p: [0, 1.27, 0.02], r: [0.345, 0.3] }, { p: [0, 1.32, 0.02], r: [0.342, 0.298] }], { sides: 10, rough: 0.03, ref: [0, 0, 1] });
  // Keys to doors that are not there any more.
  m.bone(b.keys).color('metal', 0.05).stick([[-0.33, 1.28, 0.13], [-0.35, 1.18, 0.15]], 0.01, 0.008, { sides: 4 });
  for (const [dx, h] of [[-0.03, 0.12], [0.0, 0.16], [0.035, 0.11]]) m.box([-0.35 + dx, 1.17 - h / 2, 0.15 + dx], [0.02, h, 0.01], { rough: 0.02 }).box([-0.34 + dx, 1.18 - h, 0.15 + dx], [0.045, 0.025, 0.01], { rough: 0.02 });
  if (bare) return;
  // A tin cup and a spoon that nobody ever saw him use.
  m.bone(hips).color('#dfe3de', 0.04).lathe([[0.045, 0], [0.05, 0.1]], { sides: 7, at: [0.32, 1.12, 0.14] });
}

function arms(m, b, bare) {
  for (const s of [1, -1]) {
    const [up, low, hand] = s > 0 ? [b.armL, b.armL2, b.handL] : [b.armR, b.armR2, b.handR];
    m.color(shade(COAT, 1.04), 0.07).loft([
      { p: [0.2 * s, 2.14, 0], r: 0.13, bone: [up, 0, 0] }, { p: [0.35 * s, 2.13, 0], r: 0.135, bone: [up, 0, 0] }, { p: [0.42 * s, 1.84, -0.02], r: 0.105, bone: [up, 0, 0] }, { p: [0.47 * s, 1.56, -0.04], r: 0.095, bone: [up, low, 0.5] }, { p: [0.49 * s, 1.28, 0.03], r: 0.1, bone: [low, 0, 0] }, { p: [0.5 * s, 1.08, 0.08], r: 0.12, bone: [low, 0, 0] },
    ], { sides: 8, rough: 0.05, ref: [0, 0, 1] });
    if (s > 0 && bare) continue;
    m.bone(low).color(s > 0 ? GLOVE : SKIN, 0.05).loft([{ p: [0.5 * s, 1.14, 0.06], r: 0.06 }, { p: [0.5 * s, 0.98, 0.1], r: s > 0 ? 0.075 : 0.058 }], { sides: 7, ref: [0, 0, 1] });
    m.bone(hand).at([0.5 * s, 0.98, 0.1], [0.1, 0, 0], [s * 1.85, 1.95, 1.85], () => clumsyHand(m, s > 0 ? GLOVE : SKIN, 0.5));
    if (s > 0) m.color(shade(GLOVE, 0.75), 0.05).loft([{ p: [0.5, 1.12, 0.07], r: 0.088 }, { p: [0.5, 1.03, 0.09], r: 0.092 }], { sides: 8, rough: 0.06, ref: [0, 0, 1] });
  }
}

function head(m, b, bare) {
  m.color(SKIN, 0.04).loft([
    { p: [0, 2.2, 0.0], r: 0.09, bone: [b.chest, 0, 0] }, { p: [0, 2.36, 0.03], r: 0.082, bone: [b.neck, 0, 0] }, { p: [0, 2.5, 0.05], r: 0.085, bone: [b.neck, b.neck2, 0.5] }, { p: [0, 2.6, 0.08], r: [0.1, 0.11], bone: [b.neck2, b.head, 0.6] },
    { p: [0, 2.72, 0.09], r: [0.155, 0.15], bone: [b.head, 0, 0] }, { p: [0, 2.86, 0.08], r: [0.168, 0.165], bone: [b.head, 0, 0] }, { p: [0, 3.0, 0.06], r: [0.158, 0.16], bone: [b.head, 0, 0] }, { p: [0, 3.14, 0.03], r: [0.12, 0.13], bone: [b.head, 0, 0] },
  ], { sides: 10, rough: 0.03, ref: [0, 0, 1] });
  m.bone(b.head);
  // A smile that goes on for too long, with too much in it.
  const arc = (k, y, z = 0) => Array.from({ length: 9 }, (_, i) => {
    const t = i / 4 - 1;
    return [t * 0.155 * k, y + t * t * 0.075, 0.238 - t * t * 0.105 + z];
  });
  const top = arc(1, 2.752);
  const low = arc(0.92, 2.7, 0.002);
  m.color('#3a1f22', 0.03);
  for (let i = 0; i < 8; i++) m.sheet([low[i], low[i + 1], top[i + 1], top[i]]);
  m.color('tooth', 0.07);
  for (let i = 0; i < 8; i++) {
    const [x, y, z] = [(top[i][0] + top[i + 1][0]) / 2, (top[i][1] + top[i + 1][1]) / 2, (top[i][2] + top[i + 1][2]) / 2];
    m.at([x, y - 0.012, z + 0.004], [0, x * 4.2, 0], 1, () => m.box([0, 0, 0], [0.034, 0.03, 0.014], { rough: 0.06 }));
  }
  m.bone(b.jaw).color(shade(SKIN, 0.9), 0.04).loft(arc(0.95, 2.688, 0.008).map((p) => ({ p, r: [0.02, 0.018] })), { sides: 5, rough: 0.05 });
  m.color('tooth', 0.07);
  for (let i = 1; i < 7; i++) {
    const [x, y, z] = [(low[i][0] + low[i + 1][0]) / 2, (low[i][1] + low[i + 1][1]) / 2, (low[i][2] + low[i + 1][2]) / 2];
    m.at([x, y + 0.008, z + 0.004], [0, x * 4.2, 0], 1, () => m.box([0, 0, 0], [0.03, 0.022, 0.014], { rough: 0.06 }));
  }
  m.bone(b.head).color(shade(SKIN, 1.05), 0.04).loft([{ p: [0, 2.98, 0.2], r: [0.028, 0.026] }, { p: [0.01, 2.89, 0.27], r: [0.042, 0.036] }, { p: [0.015, 2.8, 0.31], r: [0.05, 0.042] }, { p: [0.012, 2.765, 0.295], r: [0.028, 0.024] }], { sides: 7, rough: 0.06, ref: [0, 0, 1] });
  m.bone(b.eyeL).eye([0.095, 2.97, 0.19], 0.072, [0.18, 0.05, 1], { look: [0, 0], size: 0.2 });
  m.bone(b.eyeR).eye([-0.095, 2.95, 0.19], 0.058, [-0.18, 0.05, 1], { look: [0, 0], size: 0.24 });
  m.bone(b.brows).color('#8b8579', 0.08);
  m.at([0.1, 3.07, 0.2], [0, 0.2, 0.32], 1, () => m.box([0, 0, 0], [0.13, 0.035, 0.05], { rough: 0.12 })).at([-0.095, 3.04, 0.205], [0, -0.2, -0.18], 1, () => m.box([0, 0, 0], [0.12, 0.032, 0.05], { rough: 0.12 }));
  m.bone(b.head).color('#9c968a', 0.1);
  for (const s of [1, -1]) {
    m.loft([{ p: [0.13 * s, 3.04, -0.02], r: [0.05, 0.08] }, { p: [0.19 * s, 2.9, -0.05], r: [0.045, 0.08] }, { p: [0.21 * s, 2.74, -0.07], r: 0.015 }], { sides: 6, rough: 0.14 });
    m.color(shade(SKIN, 0.95), 0.05).loft([{ p: [0.15 * s, 2.86, 0.06], r: [0.05, 0.025] }, { p: [0.24 * s, 2.9, 0.03], r: [0.085, 0.024] }, { p: [0.29 * s, 2.94, 0.01], r: [0.05, 0.012] }], { sides: 6, ref: [0, 1, 0] }).color('#9c968a', 0.1);
  }
  m.color('#a9a396', 0.1).loft([{ p: [0, 2.655, 0.2], r: [0.06, 0.03] }, { p: [0.01, 2.56, 0.24], r: [0.035, 0.025] }, { p: [0.0, 2.48, 0.24], r: 0.006 }], { sides: 6, rough: 0.12, ref: [0, 0, 1] });
  if (bare) m.color('#3fb8a6', 0.08).emit(0.9).blob([-0.12, 3.02, 0.05], [0.05, 0.05, 0.04], { detail: 0 }).emit(0);
  m.bone(b.hat).color('#4a4034', 0.07).at([0, 3.1, 0.02], [-0.08, 0, 0.09], 1, () => {
    m.loft([{ p: [0, -0.01, 0], r: [0.27, 0.28] }, { p: [0, 0.02, 0], r: [0.25, 0.26] }], { sides: 10, rough: 0.06, ref: [0, 0, 1] });
    m.loft([{ p: [0, 0.0, 0], r: [0.175, 0.185] }, { p: [0, 0.14, -0.01], r: [0.16, 0.17] }, { p: [0.01, 0.2, -0.01], r: [0.1, 0.12] }], { sides: 9, rough: 0.05, ref: [0, 0, 1] });
    m.color('#8c3440', 0.05).loft([{ p: [0, 0.02, 0], r: [0.18, 0.19] }, { p: [0, 0.06, 0], r: [0.176, 0.186] }], { sides: 9, rough: 0.02, ref: [0, 0, 1] });
    m.color('ink', 0.05).stick([[0.17, 0.04, 0.02], [0.21, 0.2, -0.04], [0.19, 0.36, -0.12]], 0.022, 0.004, { sides: 4 });
  });
}

// What the glove was for.
function tendril(m, b) {
  const rings = [];
  for (let i = 0; i <= TENDRIL; i++) {
    const [x, y, z] = joint(i);
    const k = i / TENDRIL;
    rings.push({ p: [x, y, z], r: 0.135 * (1 - k) + 0.028, bone: i === TENDRIL ? [b[`t${i - 1}`], 0, 0] : [i ? b[`t${i - 1}`] : b.armL2, b[`t${i}`], 0.5], c: i % 2 ? '#6f4a9a' : '#4d3f86' });
    if (i < TENDRIL) rings.push({ p: [x + TIP * 0.5, y, z], r: 0.135 * (1 - k) + 0.018, bone: [b[`t${i}`], 0, 0], c: '#5f4594' });
  }
  m.color('#5f4594', 0.09).loft([{ p: [0.5, 1.12, 0.07], r: 0.1, bone: [b.armL2, 0, 0] }, ...rings], { sides: 8, rough: 0.1 });
  for (let i = 0; i < TENDRIL * 2; i++) {
    const [x, y, z] = [0.62 + i * TIP * 0.5, 0.98, 0.1];
    const r = 0.135 * (1 - i / (TENDRIL * 2)) + 0.024;
    m.bone(b[`t${Math.floor(i / 2)}`]).color('#58e0c4', 0.06).emit(1.5).blob([x, y - r * 0.8, z + r * 0.35], r * 0.42, { detail: 0 }).emit(0);
  }
  m.bone(b[`t${TENDRIL - 1}`]).color('#58e0c4', 0.06).emit(1.2).blob([0.5 + TENDRIL * TIP, 0.98, 0.1], [0.09, 0.05, 0.05], { detail: 0 }).emit(0);
}

function growth(m, b) {
  m.bone(b.chest).color('#58e0c4', 0.08).emit(1.6);
  // The weak spot: something bright where a heart should be.
  m.blob([0, 1.96, 0.24], [0.13, 0.15, 0.07], { detail: 1, lump: 0.12 }).emit(0);
  m.color('#6f4a9a', 0.1);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.28;
    m.stick([[Math.cos(a) * 0.1, 1.96 + Math.sin(a) * 0.12, 0.245], [Math.cos(a) * 0.22, 1.96 + Math.sin(a) * 0.26, 0.235], [Math.cos(a + 0.3) * 0.32, 1.98 + Math.sin(a + 0.3) * 0.32, 0.16]], 0.022, 0.006, { sides: 4 });
  }
  for (const [x, y, z, h] of [[0.28, 2.22, -0.08, 0.3], [0.36, 2.2, 0.02, 0.22], [0.2, 2.26, -0.14, 0.2]]) m.color('#7a4ea8', 0.08).stick([[x, y - 0.05, z], [x * 1.15, y + h, z - 0.05]], 0.05, 0.02, { sides: 6 }).color('#58e0c4', 0.06).emit(1.2).blob([x * 1.17, y + h, z - 0.05], [0.07, 0.035, 0.07], { detail: 0 }).emit(0);
}
