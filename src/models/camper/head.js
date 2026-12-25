import { shade } from '../palette.js';
import { SKINS, HATS, FACES } from './looks.js';

// A camper's head: long, running straight into a thick neck, with eyes that see it coming.

export const EYE_Y = 1.655;

export function drawHead(m, b, look) {
  const skin = SKINS[look.color];
  m.color(skin, 0.05).loft([
    { p: [0, 1.24, 0], r: [0.105, 0.1], bone: [b.chest, 0, 0] }, { p: [0, 1.34, 0.005], r: [0.112, 0.112], bone: [b.chest, b.head, 0.5] }, { p: [0, 1.46, 0.015], r: [0.128, 0.138], bone: [b.head, 0, 0] }, { p: [0, 1.58, 0.018], r: [0.138, 0.148], bone: [b.head, 0, 0] },
    { p: [0, 1.7, 0.012], r: [0.134, 0.144], bone: [b.head, 0, 0] }, { p: [0, 1.81, 0], r: [0.118, 0.124], bone: [b.head, 0, 0] }, { p: [0, 1.885, -0.008], r: [0.066, 0.07], bone: [b.head, 0, 0] },
  ], { sides: 9, rough: 0.022, ref: [0, 0, 1], phase: 0.25 });
  m.bone(b.head);
  for (const s of [1, -1]) m.color(shade(skin, 0.94), 0.04).loft([{ p: [0.13 * s, 1.6, 0.0], r: [0.035, 0.018] }, { p: [0.165 * s, 1.63, -0.012], r: [0.042, 0.016] }], { sides: 6, ref: [0, 1, 0] });
  FACE[FACES[look.face]](m, b, skin);
  HAT[HATS[look.hat]](m, b, skin);
  m.bone(b.head);
}

// Eyes sit on their own bones, so that they can widen, look about and blink.
function eyes(m, b, skin, { r = 0.05, x = 0.058, look = [0, 0], lids = 0, size = 0.3, uneven = 1 } = {}) {
  for (const s of [1, -1]) {
    const k = s > 0 ? 1 : uneven;
    m.bone(b[s > 0 ? 'eyeL' : 'eyeR']).eye([x * s, EYE_Y, 0.128], r * k, [0.16 * s, 0.04, 1], { look: [look[0] * s, look[1]], size });
    if (lids) m.bone(b.head).color(shade(skin, 0.9), 0.03).at([x * s, EYE_Y + r * (1 - lids) * 0.8, 0.13], [0.25, 0.16 * s, 0], 1, () => m.lid(r * 1.12));
    m.bone(b[s > 0 ? 'lidL' : 'lidR']).color(shade(skin, 0.92), 0.02).blob([x * s, EYE_Y, 0.128], r * 0.9, { lump: 0.01 });
  }
  m.bone(b.head);
}

const brow = (m, b, x, y, tilt, c, w = 0.075, h = 0.018) => m.bone(b.brows).color(c, 0.05).at([x, y, 0.15], [0, x * 1.5, tilt], 1, () => m.box([0, 0, 0], [w, h, 0.024], { rough: 0.05 })).bone(b.head);

const nose = (m, skin, r = 0.034, long = 1) => m.color(shade(skin, 1.06), 0.04).loft([{ p: [0, 1.63, 0.14], r: [r * 0.55, r * 0.5] }, { p: [0, 1.585, 0.155 + r * 0.5 * long], r: [r, r * 0.9] }, { p: [0, 1.56, 0.15], r: [r * 0.6, r * 0.5] }], { sides: 6, ref: [0, 0, 1], rough: 0.06 });

// The mouth is a dark hole on its own bone. Talking opens it.
function mouth(m, b, { y = 1.49, w = 0.052, h = 0.02, curve = 0, teeth = 0, tongue = true }) {
  const at = (k) => [[-w, curve], [-w * 0.55, h + curve * 0.3], [w * 0.55, h + curve * 0.3], [w, curve], [w * 0.55, -h + curve * 0.4], [-w * 0.55, -h + curve * 0.4]].map(([x, q]) => [x * k, y + q * k, 0.15 - Math.abs(x) * 0.4 + (k > 0.9 ? 0.0 : 0.004)]);
  m.bone(b.mouth).color('#5a2a2a', 0.03).poly(at(1).reverse());
  if (tongue) m.color('tongue', 0.03).sheet([[-w * 0.5, y - h * 0.75, 0.152], [w * 0.5, y - h * 0.75, 0.152], [w * 0.35, y - h * 0.1, 0.154], [-w * 0.35, y - h * 0.1, 0.154]]);
  if (teeth) m.color('tooth', 0.02).box([0, y + h * 0.62, 0.15], [w * 1.0, h * 0.5 * teeth, 0.01], { rough: 0.02 });
  m.bone(b.head);
}

const FACE = {
  worried(m, b, skin) {
    eyes(m, b, skin, { r: 0.054 });
    nose(m, skin);
    mouth(m, b, { curve: -0.012, h: 0.016 });
    brow(m, b, 0.062, 1.742, 0.42, '#4b3428');
    brow(m, b, -0.062, 1.742, -0.42, '#4b3428');
  },
  sleepy(m, b, skin) {
    eyes(m, b, skin, { r: 0.052, lids: 0.75, look: [0, -0.3] });
    nose(m, skin, 0.04);
    mouth(m, b, { w: 0.036, h: 0.012 });
    m.color(shade(skin, 0.78), 0.03).at([0.06, 1.6, 0.137], [0, 0.3, 0], 1, () => m.box([0, 0, 0], [0.07, 0.01, 0.01])).at([-0.06, 1.6, 0.137], [0, -0.3, 0], 1, () => m.box([0, 0, 0], [0.07, 0.01, 0.01]));
  },
  grin(m, b, skin) {
    eyes(m, b, skin, { r: 0.046, x: 0.05, look: [-0.4, 0] });
    nose(m, skin, 0.03, 1.5);
    mouth(m, b, { w: 0.075, h: 0.022, curve: 0.016, teeth: 1.4, tongue: false });
    brow(m, b, 0.045, 1.722, 0.05, '#2d2320', 0.1, 0.026);
    brow(m, b, -0.045, 1.722, -0.05, '#2d2320', 0.1, 0.026);
  },
  moustache(m, b, skin) {
    eyes(m, b, skin, { r: 0.044, x: 0.054, look: [0.2, 0.1] });
    nose(m, skin, 0.044, 1.2);
    mouth(m, b, { y: 1.47, w: 0.04, h: 0.012 });
    m.color('#6b4630', 0.08);
    for (const s of [1, -1]) m.loft([{ p: [0.005 * s, 1.522, 0.162], r: 0.022 }, { p: [0.055 * s, 1.515, 0.152], r: 0.028 }, { p: [0.105 * s, 1.535, 0.118], r: 0.016 }, { p: [0.128 * s, 1.57, 0.1], r: 0.004 }], { sides: 6, rough: 0.08 });
    brow(m, b, 0.06, 1.725, -0.15, '#6b4630');
    brow(m, b, -0.06, 1.725, 0.15, '#6b4630');
  },
  teeth(m, b, skin) {
    eyes(m, b, skin, { r: 0.052, uneven: 0.8, look: [0.5, 0.2] });
    nose(m, skin, 0.028);
    mouth(m, b, { w: 0.046, h: 0.014, tongue: false });
    m.color('tooth', 0.03).box([0.014, 1.474, 0.152], [0.024, 0.042, 0.012], { rough: 0.03 }).box([-0.013, 1.478, 0.152], [0.022, 0.034, 0.012], { rough: 0.03 });
    m.color(shade(skin, 0.75), 0.03);
    for (const [x, y] of [[0.085, 1.57], [0.1, 1.55], [0.07, 1.548], [-0.085, 1.57], [-0.1, 1.55], [-0.07, 1.548]]) m.disc([x, y, 0.137 - (Math.abs(x) - 0.06) * 0.75], 0.0055, [x * 7, 0, 1], 5);
    brow(m, b, 0.06, 1.74, 0.2, '#c07a3c');
    brow(m, b, -0.06, 1.75, 0.1, '#c07a3c');
  },
  glasses(m, b, skin) {
    eyes(m, b, skin, { r: 0.056, x: 0.063, size: 0.24 });
    nose(m, skin, 0.032);
    mouth(m, b, { w: 0.026, h: 0.024 });
    m.color('#2d2a30', 0.04);
    for (const s of [1, -1]) {
      const ring = Array.from({ length: 9 }, (_, i) => [0.066 * s + Math.cos((i / 8) * 6.283) * 0.067, EYE_Y + Math.sin((i / 8) * 6.283) * 0.062, 0.168 - Math.abs(Math.cos((i / 8) * 6.283) * 0.067 + 0.066 * s) * 0.12]);
      m.stick(ring, 0.0075, 0.0075, { sides: 4 }).stick([[0.133 * s, 1.66, 0.15], [0.148 * s, 1.65, 0.0]], 0.006, 0.006, { sides: 4 });
    }
    m.stick([[-0.01, 1.665, 0.172], [0.01, 1.665, 0.172]], 0.007, 0.007, { sides: 4 });
  },
};

const HAT = {
  hair(m, b) {
    m.bone(b.head).color('#6b4630', 0.09).loft([{ p: [0, 1.72, -0.03], r: [0.142, 0.13] }, { p: [0, 1.83, -0.025], r: [0.136, 0.132] }, { p: [0.01, 1.92, -0.015], r: [0.08, 0.085] }], { sides: 9, rough: 0.07, ref: [0, 0, 1] });
    for (const [x, z, h] of [[0.02, 0.03, 0.12], [-0.05, 0.0, 0.09], [0.06, -0.04, 0.08], [0.0, 0.1, 0.05]]) m.stick([[x, 1.88, z], [x * 1.4 + 0.02, 1.9 + h, z + 0.03]], 0.035, 0.005, { sides: 5 });
  },
  beanie(m, b) {
    m.bone(b.head).color('#cf6a37', 0.07).loft([{ p: [0, 1.76, -0.005], r: [0.145, 0.15] }, { p: [0, 1.86, -0.01], r: [0.135, 0.14] }, { p: [0, 1.95, -0.02], r: [0.08, 0.085] }, { p: [0, 1.98, -0.02], r: 0.03 }], { sides: 9, rough: 0.03, ref: [0, 0, 1] });
    m.color('#efe0c0', 0.05).loft([{ p: [0, 1.735, 0.0], r: [0.15, 0.156] }, { p: [0, 1.785, -0.003], r: [0.153, 0.158] }], { sides: 9, rough: 0.03, ref: [0, 0, 1] });
    m.bone(b.hat).color('#efe0c0', 0.1).blob([0, 2.015, -0.022], 0.05, { lump: 0.2 });
  },
  fishing(m, b) {
    m.bone(b.head).color('#8d9468', 0.06).loft([{ p: [0, 1.745, 0.005], r: [0.232, 0.24] }, { p: [0, 1.785, 0.0], r: [0.152, 0.158] }, { p: [0, 1.9, -0.005], r: [0.12, 0.125] }, { p: [0, 1.915, -0.005], r: [0.06, 0.06] }], { sides: 10, rough: 0.05, ref: [0, 0, 1] });
    m.color('#6d734d', 0.04).loft([{ p: [0, 1.79, 0], r: [0.153, 0.159] }, { p: [0, 1.82, 0], r: [0.146, 0.152] }], { sides: 10, rough: 0.02, ref: [0, 0, 1] });
    m.color('red', 0.05).blob([0.09, 1.815, 0.125], [0.014, 0.014, 0.014], { detail: 0 }).color('metal', 0.04).stick([[0.09, 1.8, 0.13], [0.1, 1.76, 0.14], [0.085, 1.75, 0.142]], 0.004, 0.003, { sides: 3 });
    m.color('yellow', 0.05).stick([[-0.08, 1.8, 0.13], [-0.12, 1.86, 0.13]], 0.012, 0.003, { sides: 4 });
  },
  cap(m, b) {
    m.bone(b.head).color('#3f6a86', 0.06).loft([{ p: [0, 1.765, -0.005], r: [0.146, 0.15] }, { p: [0, 1.84, -0.01], r: [0.138, 0.14] }, { p: [0, 1.905, -0.015], r: [0.08, 0.08] }, { p: [0, 1.92, -0.015], r: 0.02 }], { sides: 9, rough: 0.025, ref: [0, 0, 1] });
    m.at([0.03, 1.768, 0.1], [0.12, 0.35, -0.08], 1, () => m.shell([[[-0.12, 0, 0], [0.12, 0, 0], [0.12, 0.014, 0], [-0.12, 0.014, 0]], [[-0.1, -0.012, 0.13], [0.1, -0.012, 0.13], [0.1, 0.0, 0.13], [-0.1, 0.0, 0.13]], [[-0.04, -0.02, 0.18], [0.04, -0.02, 0.18], [0.04, -0.01, 0.18], [-0.04, -0.01, 0.18]]]));
    m.color('white', 0.04).at([0.0, 1.83, 0.128], [-0.25, 0, 0], 1, () => m.disc([0, 0, 0.004], 0.042, [0, 0, 1], 7));
  },
  pot(m, b) {
    m.bone(b.hat).color('#8e9396', 0.07).at([0, 1.76, 0], [0.06, 0.4, -0.1], 1, () => {
      m.loft([{ p: [0, 0, 0], r: [0.17, 0.17] }, { p: [0, 0.16, 0], r: [0.162, 0.162] }, { p: [0, 0.175, 0], r: [0.13, 0.13] }], { sides: 10, rough: 0.012, ref: [0, 0, 1] });
      m.loft([{ p: [0, -0.004, 0], r: 0.18 }, { p: [0, 0.016, 0], r: 0.18 }], { sides: 10, rough: 0.01, ref: [0, 0, 1] });
      m.color('#3a3431', 0.05).stick([[0.17, 0.1, 0], [0.4, 0.13, 0]], 0.018, 0.015, { sides: 5 });
      m.color('#6f7477', 0.05).disc([-0.05, 0.176, 0.03], 0.05, [0, 1, 0], 6);
    });
    m.bone(b.head);
  },
  // The folded cap that somebody's grandfather left behind.
  sajkaca(m, b) {
    m.bone(b.head).color('#6f7156', 0.06).shell([
      [[-0.135, 1.74, -0.12], [0.135, 1.74, -0.12], [0.15, 1.74, 0.02], [0.09, 1.745, 0.145], [-0.09, 1.745, 0.145], [-0.15, 1.74, 0.02]],
      [[-0.135, 1.83, -0.13], [0.135, 1.83, -0.13], [0.15, 1.83, 0.02], [0.09, 1.84, 0.15], [-0.09, 1.84, 0.15], [-0.15, 1.83, 0.02]],
      [[-0.1, 1.93, -0.1], [0.1, 1.93, -0.1], [0.055, 1.87, 0.01], [0.075, 1.935, 0.125], [-0.075, 1.935, 0.125], [-0.055, 1.87, 0.01]],
    ]);
    m.color('gold', 0.04).disc([0, 1.79, 0.152], 0.02, [0, 0, 1], 6);
  },
};
