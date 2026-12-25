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

// height, half width, half depth, how far forward
const TORSO = [[0.76, 0.165, 0.13, 0], [0.86, 0.182, 0.148, 0], [0.9, 0.204, 0.172, 0.006], [1.0, 0.203, 0.174, 0.014], [1.14, 0.192, 0.15, 0.004], [1.225, 0.17, 0.126, -0.002], [1.275, 0.135, 0.122, 0]];

// The outline of the torso at a height, `out` metres larger.
function around(y, out = 0) {
  const i = Math.max(1, TORSO.findIndex((r) => r[0] >= y));
  const [a, b] = [TORSO[i - 1], TORSO[i]];
  const t = (y - a[0]) / (b[0] - a[0]);
  const [w, d, z] = [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t);
  return { p: [0, y, z], r: [w + out, d + out] };
}

const band = (m, y0, y1, out = 0.004) => m.loft([around(y0, out), around(y1, out)], { sides: 10, rough: 0.004, ref: [0, 0, 1], cap: false });

function torso(m, b, o) {
  const [hips, chest] = [b.hips, b.chest];
  const joint = { 0.76: [hips, 0, 0], 0.86: [hips, 0, 0], 0.9: [hips, 0, 0], 1: [hips, chest, 0.5] };
  m.color(o.top, 0.06).loft(TORSO.map(([y]) => ({ ...around(y), bone: joint[y] ?? [chest, 0, 0], ...(y < 0.9 && { c: o.trousers }) })), { sides: 10, rough: 0.012, ref: [0, 0, 1] });
  // A collar hides where the neck begins.
  m.bone(chest).color(shade(o.top, 0.88), 0.05).loft([{ p: [0, 1.245, 0], r: [0.15, 0.134] }, { p: [0, 1.302, 0.002], r: [0.136, 0.13] }], { sides: 10, rough: 0.03, ref: [0, 0, 1], cap: false });
}

function leg(m, b, o, s) {
  const [up, low] = s > 0 ? [b.legL, b.legL2] : [b.legR, b.legR2];
  m.color(o.trousers, 0.06).loft([
    { p: [0.09 * s, 0.86, 0], r: [0.086, 0.1], bone: [up, 0, 0] }, { p: [0.1 * s, 0.68, 0], r: [0.092, 0.095], bone: [up, 0, 0] }, { p: [0.1 * s, 0.46, 0.012], r: 0.074, bone: [up, low, 0.5] }, { p: [0.104 * s, 0.28, 0.0], r: 0.07, bone: [low, 0, 0] }, { p: [0.106 * s, 0.13, -0.004], r: 0.078, bone: [low, 0, 0] },
  ], { sides: 7, rough: 0.04, ref: [0, 0, 1] });
  const slipper = o.cut === 'pyjamas';
  const foot = s > 0 ? b.footL : b.footR;
  m.bone(foot).color(o.shoes, 0.06).loft([{ p: [0.11 * s, 0.075, -0.085], r: [0.06, 0.066] }, { p: [0.112 * s, 0.075, 0.03], r: [0.072, 0.068] }, { p: [0.118 * s, 0.062, 0.14], r: [0.075, 0.052] }, { p: [0.122 * s, 0.05, 0.2], r: [0.045, 0.034] }], { sides: 8, rough: 0.05 });
  if (!slipper) {
    m.bone(low).loft([{ p: [0.106 * s, 0.1, -0.02], r: 0.076 }, { p: [0.106 * s, 0.185, -0.01], r: 0.078 }], { sides: 7, ref: [0, 0, 1] });
    m.bone(foot).color('gunDark', 0.04).box([0.114 * s, 0.014, 0.05], [0.14, 0.028, 0.31], { rough: 0.03 });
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
    { p: [0.1 * s, 1.195, 0], r: 0.075, bone: [up, 0, 0] }, { p: at(SHOULDER), r: 0.078, bone: [up, 0, 0] }, { p: [0.228 * s, 1.07, -0.006], r: 0.066, bone: [up, 0, 0] }, { p: at(ELBOW), r: 0.06, bone: [up, low, 0.5] }, { p: [0.254 * s, 0.83, 0.0], r: 0.06, bone: [low, 0, 0] }, { p: [0.262 * s, 0.735, 0.01], r: 0.066, bone: [low, 0, 0] },
  ], { sides: 7, rough: 0.04, ref: [0, 0, 1] });
  m.bone(low).color(shade(skin, 0.98), 0.04).loft([{ p: [0.26 * s, 0.75, 0.01], r: 0.042 }, { p: at(WRIST), r: 0.04 }], { sides: 6, ref: [0, 0, 1] });
  m.bone(hand);
  m.at(at(WRIST), [0, 0, 0], [s * 1.28, 1.28, 1.28], () => clumsyHand(m, skin));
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

// A point on the front of the torso, `out` metres off the cloth.
function onFront(x, y, out = 0.003) {
  const { p, r } = around(y);
  return [x, y, p[2] + r[1] * Math.sqrt(Math.max(0, 1 - (x / r[0]) ** 2)) + out];
}

const buttons = (m, b, c, y0, n) => {
  m.bone(b.chest).color(c, 0.03);
  for (let i = 0; i < n; i++) m.disc(onFront(0, y0 - i * 0.075, 0.005), 0.013, [0, 0, 1], 5);
};

const EXTRA = {
  flannel(m, b, o) {
    // Checks, cut out of darker cloth.
    m.bone(b.hips).color(o.accent, 0.05);
    for (const y of [0.92, 0.975]) band(m, y, y + 0.016);
    m.bone(b.chest);
    for (const y of [1.03, 1.085, 1.145]) band(m, y, y + 0.016);
    for (const x of [-0.12, 0.12]) m.sheet([1.17, 1.01].flatMap((y, k) => [k ? 0.008 : -0.008, k ? -0.008 : 0.008].map((w) => onFront(x + w, y, 0.006))));
    buttons(m, b, 'cream', 1.19, 3);
    m.color(shade(o.top, 1.15), 0.05).sheet([[-0.09, 1.28, 0.1], [0, 1.2, 0.152], [-0.02, 1.29, 0.12]]).sheet([[0.09, 1.28, 0.1], [0.02, 1.29, 0.12], [0, 1.2, 0.152]]);
  },
  raincoat(m, b, o) {
    m.color(o.top, 0.06).loft([{ p: [0, 0.945, 0.008], r: [0.208, 0.178], bone: [b.hips, 0, 0] }, { p: [0, 0.74, 0], r: [0.225, 0.19], bone: [b.hips, 0, 0] }, { p: [0, 0.6, 0], r: [0.25, 0.215], bone: [b.hips, 0, 0] }], { sides: 10, rough: 0.03, ref: [0, 0, 1], cap: false });
    m.color(shade(o.top, 0.6), 0.05).loft([{ p: [0, 0.6, 0], r: [0.248, 0.213], bone: [b.hips, 0, 0] }, { p: [0, 0.78, 0], r: [0.19, 0.16], bone: [b.hips, 0, 0] }], { sides: 10, ref: [0, 0, 1], cap: false });
    m.bone(b.chest).color(o.accent, 0.06).loft([{ p: [0, 1.24, -0.03], r: [0.15, 0.12] }, { p: [0, 1.3, -0.08], r: [0.14, 0.09] }, { p: [0, 1.27, -0.14], r: [0.09, 0.05] }], { sides: 8, rough: 0.05, ref: [0, 0, 1] });
    buttons(m, b, '#3a3431', 1.19, 3);
  },
  scout(m, b, o) {
    m.bone(b.chest).color(o.accent, 0.06).loft([{ p: [0, 1.225, 0.0], r: [0.15, 0.13] }, { p: [0, 1.275, 0.0], r: [0.122, 0.115] }], { sides: 9, rough: 0.06, ref: [0, 0, 1], cap: false });
    m.stick([[0, 1.225, 0.13], [0.03, 1.12, 0.168]], 0.03, 0.012, { sides: 5 }).stick([[0, 1.225, 0.13], [-0.035, 1.11, 0.166]], 0.03, 0.012, { sides: 5 });
    m.color('woodLight', 0.04).blob([0, 1.215, 0.142], [0.024, 0.02, 0.02], { detail: 0 });
    m.color(shade(o.top, 0.8), 0.04);
    for (const s of [1, -1]) m.box([0.09 * s, 1.09, 0.152], [0.075, 0.07, 0.02], { rough: 0.03 });
    m.color('yellow', 0.05).disc([0.15, 1.18, 0.105], 0.018, [0.6, 0, 1], 5).color('green', 0.05).disc([0.17, 1.14, 0.1], 0.018, [0.7, 0, 1], 5);
    band(m.bone(b.hips).color('#4a3a30', 0.04), 0.9, 0.935, 0.008);
    m.color('gold', 0.05).disc(onFront(0, 0.917, 0.012), 0.024, [0, 0, 1], 6);
  },
  pyjamas(m, b, o) {
    m.color(o.accent, 0.04);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.17;
      const at = (y, k) => {
        const { p, r } = around(y, 0.004);
        return [Math.cos(a + 0.09 * k) * r[0], y, p[2] + Math.sin(a + 0.09 * k) * r[1]];
      };
      const strip = (low, high) => m.sheet([at(low, 1), at(low, -1), at(high, -1), at(high, 1)]);
      m.bone(b.hips);
      strip(0.905, 1.0);
      m.bone(b.chest);
      strip(1.0, 1.14);
      strip(1.14, 1.225);
    }
    buttons(m, b, '#d98f8f', 1.19, 3);
  },
  overalls(m, b, o) {
    m.bone(b.chest).color(o.trousers, 0.05).shell([[[-0.12, 0.99, 0.14], [0.12, 0.99, 0.14], [0.12, 0.99, 0.195], [-0.12, 0.99, 0.195]], [[-0.1, 1.17, 0.11], [0.1, 1.17, 0.11], [0.1, 1.17, 0.158], [-0.1, 1.17, 0.158]]]);
    m.bone(b.hips);
    band(m, 0.87, 0.9, 0.01);
    band(m, 0.9, 1.0, 0.008);
    m.bone(b.chest).color(shade(o.trousers, 0.85), 0.05);
    for (const s of [1, -1]) m.stick([[0.08 * s, 1.15, 0.155], [0.1 * s, 1.26, 0.08], [0.09 * s, 1.24, -0.09], [0.05 * s, 1.02, -0.162]], 0.018, 0.018, { sides: 4 });
    m.color(o.accent, 0.04).disc([0.08, 1.15, 0.166], 0.016, [0, 0, 1], 6).disc([-0.08, 1.15, 0.166], 0.016, [0, 0, 1], 6);
    m.color(shade(o.trousers, 1.12), 0.05).box([0, 1.08, 0.178], [0.1, 0.07, 0.014], { rough: 0.03 });
  },
  tracksuit(m, b, o) {
    m.color(o.accent, 0.04);
    for (const s of [1, -1]) {
      const [up, low] = s > 0 ? [b.legL, b.legL2] : [b.legR, b.legR2];
      for (const z of [-0.03, 0.01, 0.05]) {
        m.bone(up).stick([[0.176 * s, 0.84, z], [0.194 * s, 0.68, z], [0.176 * s, 0.48, z]], 0.008, 0.008, { sides: 3 });
        m.bone(low).stick([[0.176 * s, 0.46, z], [0.186 * s, 0.14, z]], 0.008, 0.008, { sides: 3 });
      }
      const [au, al] = s > 0 ? [b.armL, b.armL2] : [b.armR, b.armR2];
      m.bone(au).stick([[0.262 * s, 1.24, 0], [0.297 * s, 1.07, -0.006], [0.306 * s, 0.955, -0.012]], 0.0085, 0.0085, { sides: 3 });
      m.bone(al).stick([[0.306 * s, 0.94, -0.012], [0.33 * s, 0.74, 0.01]], 0.0085, 0.0085, { sides: 3 });
    }
    m.bone(b.chest).color(mix(o.accent, 'metal', 0.4), 0.03).stick([[0, 1.29, 0.13], onFront(0, 1.2, 0.004), onFront(0, 1.12, 0.004), onFront(0, 1.0, 0.004), onFront(0, 0.91, 0.004)], 0.0075, 0.0075, { sides: 4 });
  },
};
