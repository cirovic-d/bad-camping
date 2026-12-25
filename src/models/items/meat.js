import { mix, rgb } from '../palette.js';

// Meat is one shape per animal, painted by its state. Everything is a little too large and
// has a bone, because that is what meat looks like in a cartoon.

const PAINT = {
  raw: { flesh: 'meat', fat: 'fat', bone: 'bone' },
  cooked: { flesh: 'cooked', fat: '#c98f4e', bone: 'bone' },
  burnt: { flesh: 'burnt', fat: '#241d1a', bone: '#6b6157' },
  spoiled: { flesh: 'spoiled', fat: '#b9bd7e', bone: '#c9c49b' },
};

const steak = (m, c, s) => {
  m.color(c.fat, 0.05).shell([outline(s, 0.036 * s), outline(s * 1.05, 0), outline(s, -0.036 * s)]);
  m.color(c.flesh, 0.07);
  for (const y of [0.0365, -0.0365]) m.sheet(outline(s * 0.88, y * s));
  m.color(mix(c.flesh, c.fat, 0.35), 0.05);
  for (const y of [0.0372, -0.0372]) m.disc([0.05 * s, y * s, -0.05 * s], 0.045 * s, [0, y, 0], 7);
  m.color(c.bone, 0.04);
  for (const y of [0.0385, -0.0385]) m.disc([0.05 * s, y * s, -0.05 * s], 0.024 * s, [0, y, 0], 6);
};

const outline = (s, y) => [[-0.05, 0.17], [0.07, 0.15], [0.13, 0.04], [0.11, -0.1], [0.02, -0.17], [-0.08, -0.13], [-0.12, -0.01], [-0.11, 0.1]].map(([x, z]) => [x * s, y, z * s]);

const drumstick = (m, c, s) => {
  m.color(c.flesh, 0.08).loft([
    { p: [0, 0, -0.13 * s], r: 0.03 * s }, { p: [0, 0.01 * s, -0.09 * s], r: 0.066 * s }, { p: [0, 0.008 * s, -0.02 * s], r: 0.072 * s }, { p: [0, 0, 0.05 * s], r: 0.036 * s }, { p: [0, 0, 0.075 * s], r: 0.026 * s, c: c.fat },
  ], { sides: 7, rough: 0.07 });
  m.color(c.bone, 0.04).stick([[0, 0, 0.07 * s], [0, 0, 0.125 * s]], 0.015 * s, 0.013 * s);
  m.blob([-0.011 * s, 0, 0.135 * s], 0.019 * s, { detail: 0 }).blob([0.013 * s, 0.004, 0.137 * s], 0.018 * s, { detail: 0 });
};

const joint = (m, c, s) => {
  m.color(c.flesh, 0.08).loft([
    { p: [0, 0, -0.17 * s], r: 0.05 * s }, { p: [0, 0.004, -0.11 * s], r: 0.105 * s }, { p: [0, 0, 0.0], r: 0.112 * s }, { p: [0, 0, 0.1 * s], r: 0.09 * s }, { p: [0, 0, 0.14 * s], r: 0.05 * s },
  ], { sides: 8, rough: 0.07 });
  m.color(c.bone, 0.04).stick([[0, 0, -0.24 * s], [0, 0, 0.21 * s]], 0.02 * s, 0.02 * s);
  for (const z of [-0.25, 0.22]) m.blob([-0.018 * s, 0, z * s], 0.027 * s, { detail: 0 }).blob([0.018 * s, 0, z * s], 0.027 * s, { detail: 0 });
  m.color(c.fat, 0.05);
  for (const z of [-0.055, 0.045]) m.loft([{ p: [0, 0, z * s], r: 0.114 * s }, { p: [0, 0, (z + 0.022) * s], r: 0.114 * s }], { sides: 8, rough: 0.03 });
};

const ribs = (m, c, s) => {
  m.color(c.flesh, 0.08).shell([
    [[-0.13, 0.0, -0.13], [0.13, 0.0, -0.13], [0.12, 0.06, -0.12], [-0.12, 0.06, -0.12]].map((p) => p.map((v) => v * s)),
    [[-0.14, -0.02, 0.0], [0.14, -0.02, 0.0], [0.13, 0.055, 0.0], [-0.13, 0.055, 0.0]].map((p) => p.map((v) => v * s)),
    [[-0.12, -0.05, 0.12], [0.12, -0.05, 0.12], [0.11, 0.01, 0.13], [-0.11, 0.01, 0.13]].map((p) => p.map((v) => v * s)),
  ]);
  m.color(c.bone, 0.04);
  for (const x of [-0.1, -0.035, 0.035, 0.1]) m.stick([[x * s, 0.036 * s, -0.16 * s], [x * s, 0.03 * s, 0.02 * s], [x * s, -0.02 * s, 0.17 * s]], 0.015 * s, 0.012 * s);
};

const wholeBird = (m, c, s) => {
  m.color(c.flesh, 0.07).loft([
    { p: [0, 0.01 * s, -0.12 * s], r: 0.028 * s }, { p: [0, 0.012 * s, -0.07 * s], r: 0.072 * s }, { p: [0, 0.006 * s, 0.01 * s], r: 0.085 * s }, { p: [0, 0, 0.09 * s], r: 0.05 * s },
  ], { sides: 7, rough: 0.06 });
  for (const k of [-1, 1]) {
    m.color(c.flesh, 0.07).loft([{ p: [0.05 * k * s, 0.004, 0.0], r: 0.038 * s }, { p: [0.07 * k * s, 0.02 * s, 0.07 * s], r: 0.03 * s }, { p: [0.05 * k * s, 0.03 * s, 0.13 * s], r: 0.014 * s }], { sides: 6 });
    m.color(c.bone, 0.04).stick([[0.05 * k * s, 0.03 * s, 0.13 * s], [0.045 * k * s, 0.034 * s, 0.165 * s]], 0.01 * s, 0.012 * s);
    m.color(c.flesh, 0.07).stick([[0.07 * k * s, 0.02 * s, -0.05 * s], [0.1 * k * s, 0.004, -0.01], [0.075 * k * s, 0.01 * s, 0.03 * s]], 0.02 * s, 0.012 * s);
  }
};

const SHAPES = {
  rabbit_meat: (m, c) => drumstick(m, c, 0.85), frog_meat: (m, c) => wholeBird(m, c, 0.5), pheasant_meat: (m, c) => wholeBird(m, c, 0.95),
  fox_meat: (m, c) => steak(m, c, 0.72), deer_meat: (m, c) => steak(m, c, 1.1), boar_meat: (m, c) => joint(m, c, 0.78), wolf_meat: (m, c) => ribs(m, c, 0.82),
  owl_meat: (m, c) => wholeBird(m, c, 0.78), bat_meat: (m, c) => drumstick(m, c, 0.42),
};

export function drawMeat(m, type, state = 'raw') {
  const c = PAINT[state] ?? PAINT.raw;
  (SHAPES[type] ?? SHAPES.fox_meat)(m, { flesh: rgb(c.flesh), fat: rgb(c.fat), bone: rgb(c.bone) });
  if (state !== 'spoiled') return;
  m.color('#5f7340', 0.1);
  for (const [x, y, z] of [[0.04, 0.045, 0.03], [-0.03, 0.05, -0.04], [0.01, 0.05, 0.07], [-0.05, 0.03, 0.04]]) m.blob([x, y, z], [0.016, 0.008, 0.016], { detail: 0 });
}
