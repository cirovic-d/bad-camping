import { mix, shade } from '../palette.js';
import { OUTFITS, SKINS } from './looks.js';

// Clothes, limbs and the famous hands.

export const SHOULDER = [0.2, 1.2, 0];
export const ELBOW = [0.245, 0.945, -0.012];
export const WRIST = [0.262, 0.7, 0.012];

export function drawBody(m, b, look) {
  const skin = SKINS[look.color];
  const o = OUTFITS[look.outfit];
  torso(m, b, o);
  for (const s of [1, -1]) {
    leg(m, b, o, s);
    arm(m, b, o, skin, s);
  }
  EXTRA[o.cut](m, b, o);
}

function torso(m, b, o) {
  const [hips, chest] = [b.hips, b.chest];
  m.color(o.top, 0.06).loft([
    { p: [0, 0.76, 0], r: [0.165, 0.13], bone: [hips, 0, 0], c: o.trousers }, { p: [0, 0.86, 0], r: [0.182, 0.148], bone: [hips, 0, 0], c: o.trousers }, { p: [0, 0.9, 0.004], r: [0.196, 0.162], bone: [hips, 0, 0] }, { p: [0, 1.02, 0.01], r: [0.194, 0.16], bone: [hips, chest, 0.5] },
    { p: [0, 1.15, 0.002], r: [0.2, 0.146], bone: [chest, 0, 0] }, { p: [0, 1.24, -0.004], r: [0.17, 0.122], bone: [chest, 0, 0] }, { p: [0, 1.29, 0], r: [0.112, 0.102], bone: [chest, 0, 0] },
  ], { sides: 10, rough: 0.025, ref: [0, 0, 1] });
}

function leg(m, b, o, s) {
  const [up, low] = s > 0 ? [b.legL, b.legL2] : [b.legR, b.legR2];
  m.color(o.trousers, 0.06).loft([
    { p: [0.09 * s, 0.86, 0], r: [0.086, 0.1], bone: [up, 0, 0] }, { p: [0.1 * s, 0.68, 0], r: [0.092, 0.095], bone: [up, 0, 0] }, { p: [0.1 * s, 0.46, 0.012], r: 0.074, bone: [up, low, 0.5] }, { p: [0.104 * s, 0.28, 0.0], r: 0.07, bone: [low, 0, 0] }, { p: [0.106 * s, 0.13, -0.004], r: 0.078, bone: [low, 0, 0] },
  ], { sides: 7, rough: 0.04, ref: [0, 0, 1] });
  const slipper = o.cut === 'pyjamas';
  m.bone(low).color(o.shoes, 0.06).loft([{ p: [0.11 * s, 0.075, -0.085], r: [0.06, 0.066] }, { p: [0.112 * s, 0.075, 0.03], r: [0.072, 0.068] }, { p: [0.118 * s, 0.062, 0.14], r: [0.075, 0.052] }, { p: [0.122 * s, 0.05, 0.2], r: [0.045, 0.034] }], { sides: 8, rough: 0.05 });
  if (!slipper) {
    m.loft([{ p: [0.106 * s, 0.1, -0.02], r: 0.076 }, { p: [0.106 * s, 0.185, -0.01], r: 0.078 }], { sides: 7, ref: [0, 0, 1] });
    m.color('gunDark', 0.04).box([0.114 * s, 0.014, 0.05], [0.14, 0.028, 0.31], { rough: 0.03 });
  } else {
    // Bunny slippers. Of course.
    m.color(shade(o.shoes, 1.08), 0.05);
    for (const k of [-1, 1]) m.stick([[(0.115 + k * 0.026) * s, 0.1, 0.13], [(0.115 + k * 0.05) * s, 0.2, 0.09]], 0.02, 0.012, { sides: 5 });
    m.color('ink', 0).disc([(0.12 + 0.02) * s, 0.082, 0.19], 0.008, [0.3, 0.6, 1], 5).disc([(0.12 - 0.02) * s, 0.082, 0.19], 0.008, [-0.3, 0.6, 1], 5);
  }
}

function arm(m, b, o, skin, s) {
  const [up, low] = s > 0 ? [b.armL, b.armL2] : [b.armR, b.armR2];
  const hand = s > 0 ? b.handL : b.handR;
  const at = ([x, y, z]) => [x * s, y, z];
  m.color(o.top, 0.06).loft([
    { p: [0.13 * s, 1.235, 0], r: 0.05, bone: [up, 0, 0] }, { p: at(SHOULDER), r: 0.076, bone: [up, 0, 0] }, { p: [0.228 * s, 1.07, -0.006], r: 0.066, bone: [up, 0, 0] }, { p: at(ELBOW), r: 0.06, bone: [up, low, 0.5] }, { p: [0.254 * s, 0.83, 0.0], r: 0.06, bone: [low, 0, 0] }, { p: [0.262 * s, 0.735, 0.01], r: 0.066, bone: [low, 0, 0] },
  ], { sides: 7, rough: 0.04, ref: [0, 0, 1] });
  m.bone(low).color(shade(skin, 0.98), 0.04).loft([{ p: [0.26 * s, 0.75, 0.01], r: 0.042 }, { p: at(WRIST), r: 0.04 }], { sides: 6, ref: [0, 0, 1] });
  m.bone(hand);
  m.at(at(WRIST), [0, 0, 0], [s, 1, 1], () => clumsyHand(m, skin));
}

// Hangs down from the wrist. The palm faces the body.
export function clumsyHand(m, skin, curl = 0.35) {
  m.color(skin, 0.05).loft([{ p: [0, 0.01, 0], r: [0.036, 0.042] }, { p: [0.002, -0.055, 0.004], r: [0.04, 0.062] }, { p: [0.002, -0.11, 0.004], r: [0.036, 0.062] }], { sides: 7, rough: 0.05, ref: [0, 0, 1] });
  for (let i = 0; i < 3; i++) {
    const z = -0.036 + i * 0.038;
    m.stick([[0, -0.1, z], [-0.012 * curl * 2, -0.15, z * 1.05], [-0.05 * curl * 2, -0.19 + curl * 0.03, z * 1.08]], 0.023, 0.019, { sides: 6, rough: 0.05 });
  }
  m.stick([[-0.006, -0.04, 0.05], [-0.024, -0.075, 0.088], [-0.036, -0.12, 0.092]], 0.022, 0.018, { sides: 6, rough: 0.05 });
}

const buttons = (m, b, c, y0, n, z = 0.165) => {
  m.bone(b.chest).color(c, 0.03);
  for (let i = 0; i < n; i++) m.disc([0, y0 - i * 0.075, z - Math.abs(i - 1) * 0.004], 0.013, [0, 0, 1], 5);
};

const EXTRA = {
  flannel(m, b, o) {
    // Checks, cut out of darker cloth.
    m.bone(b.hips).color(o.accent, 0.05);
    for (const y of [0.945, 1.0]) m.loft([{ p: [0, y, 0.006], r: [0.199, 0.165] }, { p: [0, y + 0.018, 0.006], r: [0.1995, 0.1655] }], { sides: 10, rough: 0.005, ref: [0, 0, 1], cap: false });
    m.bone(b.chest);
    for (const y of [1.08, 1.15]) m.loft([{ p: [0, y, 0.004], r: [0.203, 0.156] }, { p: [0, y + 0.018, 0.004], r: [0.203, 0.154] }], { sides: 10, rough: 0.005, ref: [0, 0, 1], cap: false });
    buttons(m, b, 'cream', 1.17, 2, 0.158);
    m.color(shade(o.top, 1.15), 0.05).sheet([[-0.09, 1.28, 0.1], [0, 1.2, 0.152], [-0.02, 1.29, 0.12]]).sheet([[0.09, 1.28, 0.1], [0.02, 1.29, 0.12], [0, 1.2, 0.152]]);
  },
  raincoat(m, b, o) {
    m.color(o.top, 0.06).loft([{ p: [0, 0.94, 0], r: [0.2, 0.166], bone: [b.hips, 0, 0] }, { p: [0, 0.74, 0], r: [0.225, 0.19], bone: [b.hips, 0, 0] }, { p: [0, 0.6, 0], r: [0.25, 0.215], bone: [b.hips, 0, 0] }], { sides: 10, rough: 0.03, ref: [0, 0, 1], cap: false });
    m.color(shade(o.top, 0.6), 0.05).loft([{ p: [0, 0.6, 0], r: [0.248, 0.213], bone: [b.hips, 0, 0] }, { p: [0, 0.78, 0], r: [0.19, 0.16], bone: [b.hips, 0, 0] }], { sides: 10, ref: [0, 0, 1], cap: false });
    m.bone(b.chest).color(o.accent, 0.06).loft([{ p: [0, 1.24, -0.03], r: [0.15, 0.12] }, { p: [0, 1.3, -0.08], r: [0.14, 0.09] }, { p: [0, 1.27, -0.14], r: [0.09, 0.05] }], { sides: 8, rough: 0.05, ref: [0, 0, 1] });
    buttons(m, b, '#3a3431', 1.17, 3, 0.163);
  },
  scout(m, b, o) {
    m.bone(b.chest).color(o.accent, 0.06).loft([{ p: [0, 1.225, 0.0], r: [0.15, 0.13] }, { p: [0, 1.275, 0.0], r: [0.122, 0.115] }], { sides: 9, rough: 0.06, ref: [0, 0, 1], cap: false });
    m.stick([[0, 1.225, 0.13], [0.03, 1.12, 0.168]], 0.03, 0.012, { sides: 5 }).stick([[0, 1.225, 0.13], [-0.035, 1.11, 0.166]], 0.03, 0.012, { sides: 5 });
    m.color('woodLight', 0.04).blob([0, 1.215, 0.142], [0.024, 0.02, 0.02], { detail: 0 });
    m.color(shade(o.top, 0.8), 0.04);
    for (const s of [1, -1]) m.box([0.09 * s, 1.09, 0.148], [0.075, 0.07, 0.02], { rough: 0.03 });
    m.color('yellow', 0.05).disc([0.15, 1.18, 0.105], 0.018, [0.6, 0, 1], 5).color('green', 0.05).disc([0.17, 1.14, 0.1], 0.018, [0.7, 0, 1], 5);
    m.bone(b.hips).color('#4a3a30', 0.04).loft([{ p: [0, 0.875, 0.004], r: [0.192, 0.16] }, { p: [0, 0.91, 0.004], r: [0.2, 0.166] }], { sides: 10, rough: 0.01, ref: [0, 0, 1], cap: false });
  },
  pyjamas(m, b, o) {
    m.color(o.accent, 0.04);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.17;
      const p = (y, rx, rz) => [Math.cos(a) * rx, y, Math.sin(a) * rz + 0.005];
      const w = 0.1;
      const q = (y, rx, rz, k) => [Math.cos(a + w * k) * rx, y, Math.sin(a + w * k) * rz + 0.005];
      m.bone(b.hips).sheet([q(0.91, 0.201, 0.167, 1), q(0.91, 0.201, 0.167, -1), q(1.03, 0.199, 0.165, -1), q(1.03, 0.199, 0.165, 1)]);
      m.bone(b.chest).sheet([q(1.03, 0.199, 0.165, 1), q(1.03, 0.199, 0.165, -1), q(1.16, 0.205, 0.151, -1), q(1.16, 0.205, 0.151, 1)]);
      p(0, 0, 0);
    }
    buttons(m, b, '#d98f8f', 1.19, 3, 0.162);
  },
  overalls(m, b, o) {
    m.bone(b.chest).color(o.trousers, 0.05).shell([[[-0.12, 1.0, 0.162], [0.12, 1.0, 0.162], [0.12, 1.0, 0.18], [-0.12, 1.0, 0.18]], [[-0.1, 1.17, 0.142], [0.1, 1.17, 0.142], [0.1, 1.17, 0.16], [-0.1, 1.17, 0.16]]]);
    m.bone(b.hips).loft([{ p: [0, 0.86, 0], r: [0.196, 0.162] }, { p: [0, 1.0, 0.008], r: [0.202, 0.17] }], { sides: 10, rough: 0.015, ref: [0, 0, 1], cap: false });
    m.bone(b.chest).color(shade(o.trousers, 0.85), 0.05);
    for (const s of [1, -1]) m.stick([[0.08 * s, 1.15, 0.155], [0.1 * s, 1.26, 0.08], [0.09 * s, 1.24, -0.09], [0.05 * s, 1.02, -0.162]], 0.018, 0.018, { sides: 4 });
    m.color(o.accent, 0.04).disc([0.08, 1.15, 0.165], 0.016, [0, 0, 1], 6).disc([-0.08, 1.15, 0.165], 0.016, [0, 0, 1], 6);
    m.color(shade(o.trousers, 1.12), 0.05).box([0, 1.08, 0.172], [0.1, 0.07, 0.014], { rough: 0.03 });
  },
  tracksuit(m, b, o) {
    m.color(o.accent, 0.04);
    for (const s of [1, -1]) {
      const [up, low] = s > 0 ? [b.legL, b.legL2] : [b.legR, b.legR2];
      for (const z of [-0.03, 0.01, 0.05]) {
        m.stick([[0.186 * s, 0.82, z], [0.194 * s, 0.68, z]].map((p) => p), 0.008, 0.008, { sides: 3 });
        m.bone(up).stick([[0.176 * s, 0.84, z], [0.194 * s, 0.68, z], [0.176 * s, 0.48, z]], 0.008, 0.008, { sides: 3 });
        m.bone(low).stick([[0.176 * s, 0.46, z], [0.186 * s, 0.14, z]], 0.008, 0.008, { sides: 3 });
      }
      const [au, al] = s > 0 ? [b.armL, b.armL2] : [b.armR, b.armR2];
      m.bone(au).stick([[0.262 * s, 1.24, 0], [0.297 * s, 1.07, -0.006], [0.306 * s, 0.955, -0.012]], 0.0085, 0.0085, { sides: 3 });
      m.bone(al).stick([[0.306 * s, 0.94, -0.012], [0.33 * s, 0.74, 0.01]], 0.0085, 0.0085, { sides: 3 });
    }
    m.bone(b.chest).color(mix(o.accent, 'metal', 0.4), 0.03).stick([[0, 1.28, 0.112], [0, 1.15, 0.156], [0, 1.03, 0.172]], 0.0075, 0.0075, { sides: 4 });
    m.color(o.top, 0.05).loft([{ p: [0, 1.26, 0], r: [0.13, 0.12] }, { p: [0, 1.325, 0], r: [0.128, 0.124] }], { sides: 9, rough: 0.03, ref: [0, 0, 1], cap: false });
  },
};
