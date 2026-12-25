import { shade } from '../palette.js';

// Everything at the campsite. Fronts face +z, the ground is y = 0.

export const TENT_COLORS = [
  { cloth: '#cf7a3a', trim: '#f0dfb8' }, { cloth: '#5f7f9b', trim: '#e9d9b0' }, { cloth: '#8a9a4c', trim: '#f0dfb8' }, { cloth: '#b5533f', trim: '#e9d9b0' },
];

export function tent(m, { player = 0 } = {}) {
  const { cloth, trim } = TENT_COLORS[player];
  const W = 1.15;
  const rows = [[-1.6, 1.32, 0.96], [-0.9, 1.44, 1.0], [0, 1.41, 1.02], [0.9, 1.5, 1.0], [1.6, 1.58, 0.98]];
  // Two sagging walls, a darker inside, and a striped hem.
  for (const s of [-1, 1]) {
    for (let i = 1; i < rows.length; i++) {
      const [z0, h0, w0] = rows[i - 1];
      const [z1, h1, w1] = rows[i];
      const at = (z, h, w, t) => [s * W * w * (1 - t) * (1 - 0.1 * Math.sin(t * Math.PI)), h * t - 0.05 * Math.sin(t * Math.PI), z];
      for (const [a, b, c] of [[0, 0.16, trim], [0.16, 0.58, cloth], [0.58, 1, shade(cloth, 1.08)]]) {
        const quad = [at(z0, h0, w0, a), at(z1, h1, w1, a), at(z1, h1, w1, b), at(z0, h0, w0, b)];
        m.color(c, 0.06).sheet(s > 0 ? quad.reverse() : quad, undefined, shade(c, 0.45));
      }
    }
    // Flaps tied back at the entrance.
    m.color(cloth, 0.07).sheet([[s * W * 0.98, 0, 1.6], [s * 0.72, 0.0, 1.86], [s * 0.4, 0.82, 1.78], [0.03 * s, 1.5, 1.6]], undefined, shade(cloth, 0.7));
    m.color(trim, 0.04).stick([[s * 0.62, 0.48, 1.76], [s * 0.7, 0.44, 1.7]], 0.03, 0.03, { sides: 5 });
    m.color('tan', 0.03).stick([[0.0, 1.55, 1.62], [s * 0.5, 0.02, 2.5]], 0.011, 0.011, { sides: 3 }).stick([[s * W * 0.55, 0.62, 0], [s * 1.75, 0.02, 0.1]], 0.01, 0.01, { sides: 3 });
    m.color('woodDark', 0.06).stick([[s * 0.5, 0.16, 2.47], [s * 0.53, -0.08, 2.54]], 0.026, 0.02, { sides: 4 }).stick([[s * 1.75, 0.13, 0.08], [s * 1.78, -0.08, 0.12]], 0.026, 0.02, { sides: 4 });
  }
  m.color(shade(cloth, 0.85), 0.05).sheet([[-W * 0.96, 0, -1.6], [0, 1.32, -1.62], [W * 0.96, 0, -1.6]].reverse(), undefined, shade(cloth, 0.4));
  m.color('wood', 0.06).stick([[0, 0, 1.62], [0, 1.66, 1.62]], 0.032, 0.028, { sides: 6 }).stick([[0, 0, -1.62], [0, 1.4, -1.62]], 0.032, 0.028, { sides: 6 });
  m.stick([[0, 1.56, 1.7], [0, 1.44, 0], [0, 1.34, -1.7]], 0.026, 0.026, { sides: 5 });
  // Groundsheet, sleeping bag and a pillow.
  m.color('#5e5a4c', 0.05).sheet([[-1.05, 0.03, 1.55], [1.05, 0.03, 1.55], [1.05, 0.03, -1.55], [-1.05, 0.03, -1.55]]);
  const bag = ['#a5493c', '#d0a24c', '#5f86a5', '#7a9a55'][player];
  m.color(bag, 0.08).loft([{ p: [0, 0.09, 1.1], r: [0.26, 0.07] }, { p: [0, 0.13, 0.7], r: [0.36, 0.12] }, { p: [0, 0.14, -0.2], r: [0.4, 0.13] }, { p: [0, 0.12, -0.8], r: [0.38, 0.1] }], { sides: 8, rough: 0.08 });
  m.color('cream', 0.05).box([0, 0.14, -1.12], [0.62, 0.16, 0.34], { rough: 0.07 });
  // A patch, badly sewn.
  m.color(trim, 0.06).at([0.62, 0.72, -0.62], [0, 0, -0.95], 1, () => m.sheet([[-0.16, 0.035, -0.14], [-0.15, 0.035, 0.15], [0.15, 0.035, 0.16], [0.16, 0.035, -0.13]]));
}

// Where things lie inside: columns, rows, width, depth and height of the floor.
export const BOX_INSIDE = {
  chest: { cols: 4, rows: 3, w: 0.84, d: 0.45, y: 0.13 },
  cooler: { cols: 3, rows: 2, w: 0.68, d: 0.42, y: 0.15 },
};

// Four walls round a hollow, so that one can look in when the lid is up.
function hollow(m, w, d, y, h, thick, options) {
  for (const s of [-1, 1]) m.box([0, y, (s * (d - thick)) / 2], [w, h, thick], options).box([(s * (w - thick)) / 2, y, 0], [thick, h, d - thick * 2], options);
}

export function chest(m, { player = 0 } = {}) {
  m.color('wood', 0.09);
  for (let i = 0; i < 3; i++) hollow(m, 0.98, 0.58, 0.075 + i * 0.13, 0.124, 0.055, { rough: 0.02, top: 'woodLight' });
  m.color('#5a4434', 0.1);
  for (let i = 0; i < 4; i++) m.box([0, 0.06, -0.18 + i * 0.12], [0.88, 0.06, 0.115], { rough: 0.015 });
  m.color('metalDark', 0.06);
  for (const x of [-0.36, 0.36]) for (const s of [-1, 1]) m.box([x, 0.2, 0.288 * s], [0.07, 0.41, 0.03], { rough: 0.02 });
  m.color(TENT_COLORS[player].cloth, 0.05).box([0, 0.23, 0.292], [0.2, 0.13, 0.02]);
}

// The lid turns around its back edge, so its origin lies there.
export function chestLid(m, { player = 0 } = {}) {
  m.color('woodDark', 0.08).shell([[-0.5], [0.5]].map(([x]) => [[-0.0, 0], [0.6, 0], [0.6, 0.07], [0.44, 0.15], [0.16, 0.15], [0, 0.07]].map(([z, y]) => [x, y, z])));
  m.color('metalDark', 0.05);
  for (const x of [-0.36, 0.36]) m.shell([[x - 0.035], [x + 0.035]].map(([q]) => [[-0.006, -0.01], [0.606, -0.01], [0.606, 0.074], [0.446, 0.158], [0.154, 0.158], [-0.006, 0.074]].map(([z, y]) => [q, y, z])));
  m.color(TENT_COLORS[player].cloth, 0.04).box([0, 0.02, 0.605], [0.1, 0.1, 0.03]);
}

export function cooler(m, { player = 0 } = {}) {
  m.color(TENT_COLORS[player].cloth, 0.05);
  hollow(m, 0.83, 0.55, 0.18, 0.36, 0.05, { rough: 0.015 });
  m.color('white', 0.04);
  hollow(m, 0.85, 0.57, 0.37, 0.05, 0.065, { rough: 0.01 });
  hollow(m, 0.74, 0.46, 0.2, 0.34, 0.02, { rough: 0.004 });
  m.color('#dfeaf0', 0.05).box([0, 0.06, 0], [0.72, 0.08, 0.44], { rough: 0.01 });
  for (let i = 0; i < 16; i++) m.color(i % 3 ? '#cfe2ea' : '#eaf4f7', 0.05).at([-0.31 + (i % 6) * 0.124 + m.r(0.02), 0.115, -0.16 + Math.floor(i / 6) * 0.15 + m.r(0.03)], [m.r(1.4), m.r(3), m.r(1.4)], 1, () => m.box([0, 0, 0], [0.055, 0.055, 0.055], { rough: 0.006 }));
  m.color('metal', 0.04).stick([[-0.44, 0.27, -0.15], [-0.49, 0.25, 0], [-0.44, 0.27, 0.15]], 0.016, 0.016, { sides: 5 }).stick([[0.44, 0.27, -0.15], [0.49, 0.25, 0], [0.44, 0.27, 0.15]], 0.016, 0.016, { sides: 5 });
  m.color('white', 0.03).box([0.0, 0.19, 0.272], [0.3, 0.14, 0.012], { rough: 0.02 });
  m.color('blue', 0.03);
  for (const a of [0, 1.05, 2.1]) m.at([0, 0.19, 0.282], [0, 0, a], 1, () => m.box([0, 0, 0], [0.012, 0.11, 0.006], { rough: 0 }));
}

export function coolerLid(m) {
  m.color('white', 0.05).box([0, 0.045, 0.28], [0.86, 0.09, 0.58], { rough: 0.015, taper: 0.93 });
  m.color('metal', 0.04).stick([[-0.12, 0.09, 0.28], [-0.1, 0.13, 0.28], [0.1, 0.13, 0.28], [0.12, 0.09, 0.28]], 0.014, 0.014, { sides: 5 });
}

export function firepit(m) {
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const r = 0.68 + m.r(0.04);
    m.color(i % 3 ? 'rock' : 'rockDark', 0.09).blob([Math.cos(a) * r, 0.09, Math.sin(a) * r], [0.17 + m.r(0.03), 0.15 + m.r(0.03), 0.16], { detail: 1, lump: 0.14, shadeY: 0.35 });
  }
  m.color('#2d2623', 0.12).disc([0, 0.045, 0], 0.62, [0, 1, 0], 11);
  m.color('barkDark', 0.12);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.3;
    m.stick([[Math.cos(a) * 0.46, 0.07, Math.sin(a) * 0.46], [Math.cos(a + 2.7) * 0.06, 0.34, Math.sin(a + 2.7) * 0.06]], 0.062, 0.045, { sides: 6, rough: 0.12 });
  }
  // The grill stands on three legs over one half of the fire.
  m.color('metalDark', 0.06);
  for (const [x, z] of [[-0.5, -0.36], [0.5, -0.36], [0.5, 0.44], [-0.5, 0.44]]) m.stick([[x * 1.12, 0, z * 1.12], [x, 0.62, z]], 0.018, 0.016, { sides: 4 });
  for (let i = 0; i < 9; i++) m.stick([[-0.5, 0.62, -0.36 + i * 0.1], [0.5, 0.62, -0.36 + i * 0.1]], 0.0095, 0.0095, { sides: 4 });
  for (const x of [-0.5, 0.5]) m.stick([[x, 0.62, -0.4], [x, 0.62, 0.48]], 0.014, 0.014, { sides: 4 });
}

export function logseat(m) {
  m.color('bark', 0.1).loft([{ p: [-1.02, 0.2, 0], r: 0.21 }, { p: [-0.4, 0.22, 0.02], r: 0.225 }, { p: [0.4, 0.21, -0.01], r: 0.22 }, { p: [1.02, 0.2, 0.02], r: 0.2 }], { sides: 9, rough: 0.06, cap: false });
  for (const s of [-1, 1]) {
    m.color('woodLight', 0.06).disc([1.021 * s, 0.2, s > 0 ? 0.02 : 0], 0.198, [s, 0, 0], 9);
    m.color('wood', 0.05).disc([1.026 * s, 0.205, 0.01], 0.1, [s, 0, 0], 7);
  }
  m.color('#c0926a', 0.06).box([0, 0.405, 0], [1.6, 0.03, 0.24], { rough: 0.03 });
  m.color('moss', 0.1).blob([-0.7, 0.36, 0.13], [0.2, 0.06, 0.1], { detail: 0 }).blob([0.6, 0.3, -0.17], [0.24, 0.08, 0.06], { detail: 0 });
}

export function trophypost(m) {
  m.color('bark', 0.09).loft([{ p: [0, -0.1, 0], r: 0.25 }, { p: [0.02, 0.8, 0], r: 0.2 }, { p: [-0.01, 2.2, 0.01], r: 0.18 }, { p: [0.02, 3.5, 0], r: 0.15 }], { sides: 8, rough: 0.07 });
  m.color('woodLight', 0.05).disc([0.02, 3.505, 0], 0.145, [0, 1, 0], 8);
  // Two crossbars with five hooks. The hooks are where trophies.js hangs things.
  m.color('woodGrey', 0.09).box([0, 2.95, 0.13], [2.2, 0.17, 0.11], { rough: 0.03 }).box([0, 2.05, 0.15], [1.7, 0.16, 0.11], { rough: 0.03 });
  m.color('tan', 0.05);
  for (const y of [2.95, 2.05]) for (const k of [-1, 1]) m.stick([[-0.16, y + 0.12 * k, 0.2], [0, y, 0.23], [0.16, y - 0.12 * k, 0.2]], 0.022, 0.022, { sides: 5 });
  m.color('metalDark', 0.05);
  for (const [x, y] of TROPHY_HOOKS) m.stick([[x, y + 0.02, 0.2], [x, y - 0.03, 0.3], [x, y + 0.04, 0.34]], 0.014, 0.01, { sides: 4 });
}
export const TROPHY_HOOKS = [[-0.86, 2.88], [0, 3.02], [0.86, 2.88], [-0.6, 1.98], [0.6, 1.98]];

export function noticeboard(m) {
  m.color('woodDark', 0.08);
  for (const x of [-1.05, 1.05]) m.stick([[x, -0.1, 0], [x * 1.01, 2.25, 0.01]], 0.08, 0.065, { sides: 6, rough: 0.07 });
  for (let i = 0; i < 5; i++) m.color(i % 2 ? 'woodGrey' : 'plank', 0.07).box([0.01 * (i % 3), 0.96 + i * 0.235, 0], [2.0, 0.225, 0.06], { rough: 0.02 });
  m.color('barkDark', 0.07).at([0, 2.34, 0.05], [0.35, 0, 0], 1, () => m.box([0, 0, 0], [2.5, 0.06, 0.5], { rough: 0.03 }));
  const notes = [[-0.62, 1.62, 0.34, 0.42, 0.06, 'paper'], [-0.14, 1.36, 0.36, 0.3, -0.09, '#dcd3ae'], [0.36, 1.66, 0.42, 0.34, 0.05, 'paper'], [0.72, 1.24, 0.28, 0.38, -0.06, '#e6c9a0'], [-0.68, 1.12, 0.3, 0.2, -0.04, '#dcd3ae']];
  notes.forEach(([x, y, w, h, a, c], i) => m.at([x, y, 0.04], [0, 0, a], 1, () => {
    m.color(c, 0.03).sheet([[-w / 2, -h / 2, 0.012], [w / 2, -h / 2, 0.004], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]]);
    m.color('#6b5a4a', 0);
    for (let k = 0; k < 3 + (i % 2); k++) m.sheet([[-w * 0.36, h * 0.24 - k * 0.07, 0.014], [w * (0.36 - (k % 2) * 0.16), h * 0.24 - k * 0.07, 0.014], [w * (0.36 - (k % 2) * 0.16), h * 0.24 - k * 0.07 + 0.014, 0.014], [-w * 0.36, h * 0.24 - k * 0.07 + 0.014, 0.014]]);
    m.color(i % 2 ? 'red' : 'yellow', 0.03).blob([0, h / 2 - 0.03, 0.016], 0.018, { detail: 0 });
  }));
}

export function mirror(m) {
  m.color('barkDark', 0.09).stick([[0, -0.1, 0], [0.03, 0.8, 0], [0, 1.72, 0]], 0.09, 0.06, { sides: 6, rough: 0.09 });
  m.stick([[0.02, 1.05, 0], [0.26, 1.3, 0.01]], 0.045, 0.02).stick([[0, 1.3, 0], [-0.22, 1.52, 0]], 0.04, 0.02);
  const oval = (k, z) => Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * 6.283) * 0.3 * k, 1.52 + Math.sin((i / 10) * 6.283) * 0.42 * k, z]);
  m.color('brass', 0.08).shell([oval(1, 0.06), oval(1.04, 0.09), oval(0.98, 0.12), oval(0.84, 0.115)], { cap: [true, false] });
  m.color('#b4cbd0', 0.03).poly(oval(0.85, 0.114));
  m.color('#e3eef0', 0.02).sheet([[-0.16, 1.55, 0.117], [-0.09, 1.49, 0.117], [0.08, 1.75, 0.117], [0.03, 1.79, 0.117]]);
}

export function radio(m) {
  m.color('barkDark', 0.08).drum([0, 0, 0], 0.27, 0.25, 0.2, { sides: 9, rough: 0.05, c1: 'bark' });
  m.color('woodLight', 0.05).disc([0, 0.201, 0], 0.24, [0, 1, 0], 9);
  m.at([0, 0.36, 0], [0, 0, 0], 1, () => {
    m.color('red', 0.05).shell([-0.09, 0.09].map((z) => [[-0.24, -0.15], [0.24, -0.15], [0.25, 0.09], [0.19, 0.15], [-0.19, 0.15], [-0.25, 0.09]].map(([x, y]) => [x, y, z])));
    m.color('cream', 0.04).box([-0.07, -0.02, 0.092], [0.26, 0.2, 0.012], { rough: 0.01 });
    m.color('woodDark', 0.05);
    for (let i = 0; i < 6; i++) m.box([-0.07, -0.1 + i * 0.032, 0.1], [0.22, 0.01, 0.006], { rough: 0 });
    m.color('gold', 0.04);
    for (const y of [-0.07, 0.03]) m.loft([{ p: [0.15, y, 0.09], r: 0.035 }, { p: [0.15, y, 0.118], r: 0.029 }], { sides: 7 });
    m.color('metal', 0.04).stick([[0.18, 0.15, -0.05], [0.34, 0.56, -0.09]], 0.008, 0.005, { sides: 4 }).stick([[-0.16, 0.15, 0], [-0.13, 0.22, 0], [0.13, 0.22, 0], [0.16, 0.15, 0]], 0.011, 0.011, { sides: 4 });
  });
}

export function camptable(m) {
  for (let i = 0; i < 4; i++) m.color(i % 2 ? 'wood' : 'woodLight', 0.07).box([0, 0.755, -0.33 + i * 0.22], [1.72, 0.045, 0.205], { rough: 0.015 });
  m.color('woodDark', 0.07);
  for (const x of [-0.62, 0.62]) for (const s of [-1, 1]) m.stick([[x, 0, 0.4 * s], [x, 0.75, -0.3 * s]], 0.035, 0.03, { sides: 5 });
  m.color('white', 0.04).lathe([[0.05, 0], [0.056, 0.09]], { sides: 7, at: [-0.52, 0.78, 0.12] }).stick([[-0.46, 0.85, 0.12], [-0.42, 0.83, 0.12], [-0.46, 0.79, 0.12]], 0.008, 0.008, { sides: 4 });
  m.color('blue', 0.05).lathe([[0.07, 0], [0.13, 0.028]], { sides: 9, at: [-0.1, 0.78, -0.08] });
  m.color('green', 0.06).lathe([[0.036, 0], [0.036, 0.13], [0.013, 0.17], [0.013, 0.22]], { sides: 7, at: [0.32, 0.78, 0.18] });
  m.color('paper', 0.04).at([0.45, 0.782, -0.14], [0, 0.3, 0], 1, () => m.box([0, 0.004, 0], [0.42, 0.008, 0.3], { rough: 0.01 }));
  m.color('red', 0.02).at([0.45, 0.792, -0.14], [0, 0.3, 0], 1, () => m.sheet([[-0.13, 0, 0.06], [0.0, 0, 0.0], [0.12, 0, -0.08], [0.12, 0, -0.095], [0.0, 0, -0.016], [-0.13, 0, 0.045]]));
}

export function woodpile(m) {
  let n = 0;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4 - row; i++) {
      const x = 0;
      const z = -0.33 + i * 0.22 + row * 0.11;
      const y = 0.12 + row * 0.19;
      const tone = ['bark', 'barkDark', 'barkGrey'][n++ % 3];
      const long = 0.84 + m.r(0.08);
      m.color(tone, 0.1).loft([{ p: [x - long, y, z], r: 0.112 }, { p: [x + long, y, z + m.r(0.02)], r: 0.105 }], { sides: 7, rough: 0.08, cap: false });
      m.color('woodLight', 0.07).disc([x - long, y, z], 0.107, [-1, 0, 0], 7).disc([x + long, y, z], 0.1, [1, 0, 0], 7);
    }
  }
  m.at([0.5, 0.62, 0.36], [0.2, 0.4, 0.5], 1, () => {
    m.color('wood', 0.06).stick([[0, -0.1, 0], [0, 0.55, 0.03]], 0.024, 0.02, { sides: 5 });
    m.color('metal', 0.06).shell([[[-0.02, -0.16, -0.05], [0.02, -0.16, -0.05], [0.02, -0.04, -0.05], [-0.02, -0.04, -0.05]], [[-0.003, -0.2, 0.17], [0.003, -0.2, 0.17], [0.003, 0.0, 0.17], [-0.003, 0.0, 0.17]]]);
  });
}

export function lightpole(m) {
  m.color('woodGrey', 0.09).stick([[0, -0.1, 0], [0.04, 1.4, 0.02], [-0.02, 2.8, 0]], 0.062, 0.045, { sides: 6, rough: 0.08 });
  m.color('metalDark', 0.04).stick([[-0.02, 2.72, 0], [0.1, 2.76, 0.02]], 0.01, 0.01, { sides: 4 });
}
