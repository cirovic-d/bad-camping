import { shade } from '../palette.js';
import { SKINS, HATS, FACES } from './looks.js';

// A camper's head: long, running straight into a thick neck, with eyes that see it coming.

export const EYE_Y = 1.655;

export function drawHead(m, b, look) {
  const skin = SKINS[look.color];
  m.color(skin, 0.05).loft([
    { p: [0, 1.22, 0], r: [0.112, 0.104], bone: [b.chest, 0, 0] }, { p: [0, 1.33, 0.004], r: [0.118, 0.114], bone: [b.chest, b.head, 0.5] }, { p: [0, 1.44, 0.014], r: [0.138, 0.142], bone: [b.head, 0, 0] }, { p: [0, 1.57, 0.02], r: [0.156, 0.158], bone: [b.head, 0, 0] },
    { p: [0, 1.7, 0.014], r: [0.15, 0.153], bone: [b.head, 0, 0] }, { p: [0, 1.82, 0], r: [0.128, 0.132], bone: [b.head, 0, 0] }, { p: [0, 1.9, -0.008], r: [0.07, 0.074], bone: [b.head, 0, 0] },
  ], { sides: 10, rough: 0.018, ref: [0, 0, 1] });
  m.bone(b.head);
  for (const s of [1, -1]) m.color(shade(skin, 0.94), 0.04).loft([{ p: [0.145 * s, 1.59, 0.0], r: [0.038, 0.02] }, { p: [0.192 * s, 1.63, -0.018], r: [0.05, 0.016] }], { sides: 6, ref: [0, 1, 0] });
  FACE[FACES[look.face]](m, b, skin);
  HAT[HATS[look.hat]](m, b, skin);
  m.bone(b.head);
}

// Eyes sit on their own bones, so that they can widen, look about and blink.
function eyes(m, b, skin, { r = 0.062, x = 0.064, look = [0, 0], lids = 0, size = 0.24, uneven = 1 } = {}) {
  for (const s of [1, -1]) {
    const k = s > 0 ? 1 : uneven;
    m.bone(b[s > 0 ? 'eyeL' : 'eyeR']).eye([x * s, EYE_Y, 0.14], r * k, [0.16 * s, 0.04, 1], { look: [look[0] * s, look[1]], size });
    if (lids) m.bone(b.head).color(shade(skin, 0.9), 0.03).at([x * s, EYE_Y + r * (1 - lids) * 0.8, 0.142], [0.1, 0.16 * s, 0], 1, () => m.lid(r * 1.16));
    m.bone(b[s > 0 ? 'lidL' : 'lidR']).color(shade(skin, 0.92), 0.02).blob([x * s, EYE_Y, 0.14], r * k * 0.9, { lump: 0.01 });
  }
  m.bone(b.head);
}

const brow = (m, b, x, y, tilt, c, w = 0.075, h = 0.018) => m.bone(b.brows).color(c, 0.05).at([x, y, 0.168], [0, x * 1.5, tilt], 1, () => m.box([0, 0, 0], [w, h, 0.024], { rough: 0.05 })).bone(b.head);

const nose = (m, skin, r = 0.034, long = 1) => m.color(shade(skin, 1.06), 0.04).loft([{ p: [0, 1.635, 0.155], r: [r * 0.55, r * 0.5] }, { p: [0, 1.58, 0.172 + r * 0.5 * long], r: [r * 1.15, r] }, { p: [0, 1.552, 0.165], r: [r * 0.6, r * 0.5] }], { sides: 6, ref: [0, 0, 1], rough: 0.06 });

// The mouth is a dark hole on its own bone. Talking opens it.
function mouth(m, b, { y = 1.49, w = 0.052, h = 0.02, curve = 0, teeth = 0, tongue = true }) {
  // The face is flat in front and folds back at the cheeks. The mouth has to fold with it.
  const on = (x, up) => [x, y + up, 0.162 - Math.max(0, Math.abs(x) - 0.044) * 0.7];
  const [left, right] = [-w, w].map((x) => [on(x, curve), on(x * 0.55, h + curve * 0.3), on(x * 0.55, -h + curve * 0.4)]);
  m.bone(b.mouth).color('#5a2a2a', 0.03).quad(left[2], right[2], right[1], left[1]);
  m.tri(left[0], left[2], left[1]);
  m.tri(right[0], right[1], right[2]);
  if (tongue) m.color('tongue', 0.03).sheet([[-w * 0.5, y - h * 0.75, 0.1635], [w * 0.5, y - h * 0.75, 0.1635], [w * 0.35, y - h * 0.1, 0.165], [-w * 0.35, y - h * 0.1, 0.165]]);
  if (teeth) m.color('tooth', 0.02).box([0, y + h * 0.62, 0.162], [w * 1.0, h * 0.5 * teeth, 0.01], { rough: 0.02 });
  m.bone(b.head);
}

const FACE = {
  worried(m, b, skin) {
    eyes(m, b, skin, { r: 0.066 });
    nose(m, skin);
    mouth(m, b, { curve: -0.012, h: 0.016 });
    brow(m, b, 0.07, 1.746, -0.42, '#4b3428');
    brow(m, b, -0.07, 1.746, 0.42, '#4b3428');
  },
  sleepy(m, b, skin) {
    eyes(m, b, skin, { r: 0.064, lids: 0.85, look: [0, -0.3] });
    nose(m, skin, 0.04);
    mouth(m, b, { w: 0.036, h: 0.012 });
    m.color(shade(skin, 0.78), 0.03).at([0.066, 1.592, 0.16], [0, 0.3, 0], 1, () => m.box([0, 0, 0], [0.07, 0.01, 0.01])).at([-0.066, 1.592, 0.16], [0, -0.3, 0], 1, () => m.box([0, 0, 0], [0.07, 0.01, 0.01]));
  },
  grin(m, b, skin) {
    eyes(m, b, skin, { r: 0.058, x: 0.058, look: [-0.4, 0] });
    nose(m, skin, 0.03, 1.5);
    mouth(m, b, { w: 0.075, h: 0.022, curve: 0.016, teeth: 1.4, tongue: false });
    brow(m, b, 0.048, 1.738, 0.05, '#2d2320', 0.1, 0.026);
    brow(m, b, -0.048, 1.738, -0.05, '#2d2320', 0.1, 0.026);
  },
  moustache(m, b, skin) {
    eyes(m, b, skin, { r: 0.054, x: 0.06, look: [0.2, 0.1] });
    nose(m, skin, 0.044, 1.2);
    mouth(m, b, { y: 1.47, w: 0.04, h: 0.012 });
    m.color('#6b4630', 0.08);
    for (const s of [1, -1]) m.loft([{ p: [0.004 * s, 1.522, 0.182], r: 0.024 }, { p: [0.06 * s, 1.512, 0.172], r: 0.032 }, { p: [0.122 * s, 1.535, 0.13], r: 0.02 }, { p: [0.158 * s, 1.585, 0.105], r: 0.004 }], { sides: 6, rough: 0.08 });
    brow(m, b, 0.06, 1.735, -0.15, '#6b4630');
    brow(m, b, -0.06, 1.735, 0.15, '#6b4630');
  },
  teeth(m, b, skin) {
    eyes(m, b, skin, { r: 0.066, x: 0.068, uneven: 0.78, look: [0.5, 0.2] });
    nose(m, skin, 0.028);
    mouth(m, b, { w: 0.046, h: 0.014, tongue: false });
    m.color('tooth', 0.03).box([0.016, 1.472, 0.172], [0.028, 0.048, 0.012], { rough: 0.03 }).box([-0.014, 1.477, 0.172], [0.026, 0.038, 0.012], { rough: 0.03 });
    m.color(shade(skin, 0.75), 0.03);
    for (const [x, y] of [[0.092, 1.565], [0.108, 1.545], [0.076, 1.54], [-0.092, 1.565], [-0.108, 1.545], [-0.076, 1.54]]) m.disc([x, y, 0.163 - (Math.abs(x) - 0.06) * 0.8], 0.006, [x * 7, 0, 1], 5);
    brow(m, b, 0.07, 1.756, 0.2, '#c07a3c');
    brow(m, b, -0.064, 1.745, 0.1, '#c07a3c');
  },
  glasses(m, b, skin) {
    eyes(m, b, skin, { r: 0.06, x: 0.068, size: 0.2 });
    nose(m, skin, 0.032);
    mouth(m, b, { w: 0.026, h: 0.024 });
    m.color('#2d2a30', 0.04);
    for (const s of [1, -1]) {
      const ring = Array.from({ length: 9 }, (_, i) => [0.074 * s + Math.cos((i / 8) * 6.283) * 0.074, EYE_Y + Math.sin((i / 8) * 6.283) * 0.07, 0.196 - Math.abs(Math.cos((i / 8) * 6.283) * 0.074 + 0.074 * s) * 0.16]);
      m.stick(ring, 0.0085, 0.0085, { sides: 4 }).stick([[0.146 * s, 1.66, 0.172], [0.168 * s, 1.645, 0.0]], 0.007, 0.007, { sides: 4 });
    }
    m.stick([[-0.01, 1.668, 0.196], [0.01, 1.668, 0.196]], 0.008, 0.008, { sides: 4 });
  },
};

const HAT = {
  hair(m, b) {
    m.bone(b.head).color('#6b4630', 0.09).loft([{ p: [0, 1.72, -0.03], r: [0.156, 0.143] }, { p: [0, 1.83, -0.025], r: [0.15, 0.145] }, { p: [0.01, 1.92, -0.015], r: [0.088, 0.094] }], { sides: 9, rough: 0.07, ref: [0, 0, 1] });
    for (const [x, z, h] of [[0.02, 0.03, 0.12], [-0.05, 0.0, 0.09], [0.06, -0.04, 0.08], [0.0, 0.1, 0.05]]) m.stick([[x, 1.88, z], [x * 1.4 + 0.02, 1.9 + h, z + 0.03]], 0.035, 0.005, { sides: 5 });
  },
  beanie(m, b) {
    m.bone(b.head).color('#cf6a37', 0.07).loft([{ p: [0, 1.79, -0.005], r: [0.16, 0.165] }, { p: [0, 1.88, -0.01], r: [0.149, 0.154] }, { p: [0, 1.97, -0.02], r: [0.088, 0.094] }, { p: [0, 2.0, -0.02], r: 0.03 }], { sides: 9, rough: 0.03, ref: [0, 0, 1] });
    m.color('#efe0c0', 0.05).loft([{ p: [0, 1.768, 0.0], r: [0.171, 0.177] }, { p: [0, 1.818, -0.003], r: [0.173, 0.179] }], { sides: 9, rough: 0.03, ref: [0, 0, 1] });
    m.bone(b.hat).color('#efe0c0', 0.1).blob([0, 2.035, -0.022], 0.05, { lump: 0.2 });
  },
  fishing(m, b) {
    m.bone(b.head).color('#8d9468', 0.06).loft([{ p: [0, 1.745, 0.005], r: [0.255, 0.264] }, { p: [0, 1.785, 0.0], r: [0.167, 0.174] }, { p: [0, 1.9, -0.005], r: [0.132, 0.138] }, { p: [0, 1.915, -0.005], r: [0.066, 0.066] }], { sides: 10, rough: 0.05, ref: [0, 0, 1] });
    m.color('#6d734d', 0.04).loft([{ p: [0, 1.79, 0], r: [0.168, 0.175] }, { p: [0, 1.82, 0], r: [0.161, 0.167] }], { sides: 10, rough: 0.02, ref: [0, 0, 1] });
    m.color('red', 0.05).blob([0.1, 1.815, 0.138], [0.014, 0.014, 0.014], { detail: 0 }).color('metal', 0.04).stick([[0.1, 1.8, 0.145], [0.112, 1.76, 0.155], [0.095, 1.75, 0.157]], 0.004, 0.003, { sides: 3 });
    m.color('yellow', 0.05).stick([[-0.09, 1.8, 0.145], [-0.135, 1.87, 0.145]], 0.012, 0.003, { sides: 4 });
  },
  cap(m, b) {
    m.bone(b.head).color('#3f6a86', 0.06).loft([{ p: [0, 1.765, -0.005], r: [0.161, 0.165] }, { p: [0, 1.84, -0.01], r: [0.152, 0.154] }, { p: [0, 1.905, -0.015], r: [0.088, 0.088] }, { p: [0, 1.92, -0.015], r: 0.02 }], { sides: 9, rough: 0.025, phase: 0.75, ref: [0, 0, 1] });
    m.at([0.03, 1.768, 0.112], [0.12, 0.35, -0.08], 1.12, () => m.shell([[[-0.12, 0, 0], [0.12, 0, 0], [0.12, 0.014, 0], [-0.12, 0.014, 0]], [[-0.1, -0.012, 0.13], [0.1, -0.012, 0.13], [0.1, 0.0, 0.13], [-0.1, 0.0, 0.13]], [[-0.04, -0.02, 0.18], [0.04, -0.02, 0.18], [0.04, -0.01, 0.18], [-0.04, -0.01, 0.18]]]));
    m.color('white', 0.04).at([0.0, 1.808, 0.142], [-0.15, 0, 0], 1, () => m.disc([0, 0, 0.007], 0.034, [0, 0, 1], 7));
  },
  pot(m, b) {
    m.bone(b.hat).color('#8e9396', 0.07).at([0, 1.76, 0], [0.06, 0.4, -0.1], 1, () => {
      m.loft([{ p: [0, 0, 0], r: [0.187, 0.187] }, { p: [0, 0.16, 0], r: [0.178, 0.178] }, { p: [0, 0.175, 0], r: [0.143, 0.143] }], { sides: 10, rough: 0.012, ref: [0, 0, 1] });
      m.loft([{ p: [0, -0.004, 0], r: 0.18 }, { p: [0, 0.016, 0], r: 0.18 }], { sides: 10, rough: 0.01, ref: [0, 0, 1] });
      m.color('#3a3431', 0.05).stick([[0.17, 0.1, 0], [0.4, 0.13, 0]], 0.018, 0.015, { sides: 5 });
      m.color('#6f7477', 0.05).disc([-0.05, 0.176, 0.03], 0.05, [0, 1, 0], 6);
    });
    m.bone(b.head);
  },
  // The folded cap that somebody's grandfather left behind.
  sajkaca(m, b) {
    m.bone(b.head).color('#6f7156', 0.06).shell([
      [[-0.1485, 1.758, -0.132], [0.1485, 1.758, -0.132], [0.165, 1.758, 0.022], [0.099, 1.763, 0.1595], [-0.099, 1.763, 0.1595], [-0.165, 1.758, 0.022]],
      [[-0.1485, 1.85, -0.143], [0.1485, 1.85, -0.143], [0.165, 1.85, 0.022], [0.099, 1.86, 0.165], [-0.099, 1.86, 0.165], [-0.165, 1.85, 0.022]],
      [[-0.11, 1.965, -0.11], [0.11, 1.965, -0.11], [0.0605, 1.93, 0.011], [0.0825, 1.975, 0.1375], [-0.0825, 1.975, 0.1375], [-0.0605, 1.93, 0.011]],
    ]);
    m.color('gold', 0.04).disc([0, 1.81, 0.166], 0.022, [0, 0, 1], 6);
  },
};
