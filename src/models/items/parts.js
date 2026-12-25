import { mix, shade } from '../palette.js';

// What comes off an animal. Each function draws into a Mesher, centred, long side along z.

const pelt = (main, back, spots) => (m, s = 1) => {
  // A rolled hide, fur outside, with a loose flap and four dangling corners.
  m.color(main, 0.1);
  m.loft([
    { p: [-0.19 * s, 0, 0], r: 0.062 * s }, { p: [-0.08 * s, 0.012, 0.004], r: 0.072 * s }, { p: [0.07 * s, -0.004, 0], r: 0.068 * s }, { p: [0.19 * s, 0.006, 0], r: 0.058 * s },
  ], { sides: 8, rough: 0.09 });
  m.color(back, 0.05);
  for (const x of [-0.193, 0.193]) m.disc([x * s, 0, 0], 0.045 * s, [Math.sign(x), 0, 0], 7);
  const flap = [[-0.18, 0.045, 0.045], [0.18, 0.045, 0.045], [0.21, -0.02, 0.1], [0.12, -0.035, 0.105], [0.07, -0.05, 0.15], [0.0, -0.045, 0.115], [-0.09, -0.052, 0.15], [-0.12, -0.03, 0.1], [-0.2, -0.03, 0.115]];
  m.color(main, 0.1).sheet(flap.map((p) => p.map((v) => v * s)), undefined, mix(back, main, 0.2));
  m.color(spots ?? shade(main, 0.75), 0.1);
  for (const [x, z] of [[-0.11, 0.072], [0.02, 0.078], [0.12, 0.07]]) m.blob([x * s, 0.03 * s, -z * s], [0.035 * s, 0.03 * s, 0.018 * s], { detail: 0 });
  m.color('tan', 0.05).stick([[0.06 * s, 0.075 * s, 0.02], [0.065 * s, 0, 0.082 * s], [0.06 * s, -0.07 * s, 0.01], [0.055 * s, 0, -0.085 * s], [0.06 * s, 0.075 * s, 0.02]], 0.008, 0.008, { sides: 4 });
};

export const PART_MODELS = {
  rabbit_foot(m) {
    m.color('#c9b8a0', 0.08).loft([
      { p: [0, 0.004, 0.09], r: [0.02, 0.016] }, { p: [0, 0, 0.055], r: [0.036, 0.024] }, { p: [0, 0.002, 0], r: [0.028, 0.024] }, { p: [0, 0.012, -0.05], r: [0.033, 0.034] }, { p: [0, 0.018, -0.075], r: [0.024, 0.026], c: 'white' },
    ], { sides: 7, rough: 0.08 });
    m.color('skinPink', 0.04);
    for (const x of [-0.016, 0, 0.016]) m.blob([x, -0.012, 0.074], [0.009, 0.006, 0.012], { detail: 0 });
    m.color('gold', 0.04).drum([0, 0.012, -0.088], 0.026, 0.024, 0.012, { sides: 7 });
  },
  rabbit_pelt: (m) => pelt('#b79f82', 'skinPink', 'white')(m, 0.72),
  frog_eye(m) {
    m.color('#dfe6a8', 0.03).blob([0, 0, 0], 0.044, { lump: 0.03 });
    m.color('#b9c65a', 0.03).disc([0, 0.004, 0.043], 0.026, [0, 0, 1], 8);
    m.color('ink', 0).disc([0.002, 0.004, 0.0455], 0.014, [0, 0, 1], 6);
    m.color('gums', 0.05).stick([[0, 0, -0.04], [0.008, -0.006, -0.062], [-0.004, -0.004, -0.082]], 0.009, 0.004, { sides: 5 });
  },
  frog_legs(m) {
    m.color('#7f9a4c', 0.08);
    for (const s of [-1, 1]) {
      m.loft([{ p: [0.012 * s, 0.01, -0.09], r: 0.028 }, { p: [0.034 * s, 0.014, -0.035], r: 0.03 }, { p: [0.052 * s, 0.004, 0.02], r: 0.014 }], { sides: 6, rough: 0.08 });
      m.stick([[0.052 * s, 0.004, 0.02], [0.03 * s, 0, 0.07]], 0.013, 0.008);
      for (const t of [-0.5, 0, 0.5]) m.stick([[0.03 * s, 0, 0.07], [(0.03 + t * 0.05) * s, -0.004, 0.105]], 0.007, 0.005, { sides: 4 });
    }
    m.color('fat', 0.04).blob([0, 0.008, -0.096], [0.034, 0.022, 0.014], { detail: 0 });
  },
  pheasant_feather: (m) => feather(m, 0.24, 0.026, '#9b6a3c', '#4a3526', 5),
  owl_feather: (m) => feather(m, 0.18, 0.036, '#b79a74', '#6f573f', 3),
  fox_tail(m) {
    m.color('#cf7238', 0.09).loft([
      { p: [0, 0, -0.22], r: 0.02 }, { p: [0.008, 0.006, -0.13], r: 0.048 }, { p: [0.02, 0.012, 0], r: 0.066 }, { p: [0.008, 0.004, 0.1], r: 0.052 }, { p: [0, 0, 0.13], r: 0.05, c: 'white' }, { p: [-0.008, 0, 0.22], r: 0.012, c: 'white' },
    ], { sides: 7, rough: 0.12 });
    m.color('meat', 0.05).disc([0, 0, -0.222], 0.016, [0, 0, -1], 6);
  },
  fox_pelt: (m) => pelt('#cf7238', 'fat', 'white')(m, 0.95),
  antler(m) {
    m.color('#b99b73', 0.07);
    const beam = [[0, -0.02, -0.3], [0.03, 0.01, -0.16], [0.02, 0.03, 0.02], [-0.03, 0.03, 0.18], [-0.09, 0.02, 0.3]];
    m.stick(beam, 0.034, 0.008, { sides: 6, rough: 0.1 });
    m.stick([[0.03, 0.01, -0.17], [0.09, 0.03, -0.1], [0.13, 0.04, 0.0]], 0.02, 0.005, { sides: 5 });
    m.stick([[0.02, 0.03, 0.0], [0.09, 0.05, 0.08], [0.11, 0.05, 0.19]], 0.02, 0.005, { sides: 5 });
    m.stick([[-0.02, 0.03, 0.15], [0.03, 0.05, 0.22], [0.03, 0.04, 0.31]], 0.016, 0.004, { sides: 5 });
    m.color('fat', 0.05).drum([0, -0.02, -0.3], 0.048, 0.04, 0.012, { sides: 7 });
  },
  deer_hide: (m) => pelt('#a9774b', 'fat', '#e9d9b8')(m, 1.3),
  boar_tusk(m) {
    m.color('tooth', 0.05).stick([[0, -0.03, -0.1], [0, -0.012, -0.03], [0, 0.02, 0.04], [0, 0.06, 0.09]], 0.028, 0.004, { sides: 6 });
    m.color('gums', 0.05).drum([0, -0.045, -0.1], 0.03, 0.028, 0.018, { sides: 6 });
  },
  boar_hide: (m) => pelt('#6b5648', 'fat', '#4b3c33')(m, 1.25),
  wolf_fang(m) {
    m.color('tooth', 0.04).stick([[0, -0.012, -0.066], [0, -0.004, -0.01], [0, 0.012, 0.03], [0, 0.03, 0.06]], 0.022, 0.003, { sides: 6 });
    m.color('bone', 0.06).blob([0, -0.014, -0.066], [0.02, 0.018, 0.016], { detail: 0 });
  },
  wolf_pelt: (m) => pelt('#8c8f94', 'fat', '#5d6066')(m, 1.2),
  owl_claw(m) {
    m.color('beak', 0.06).stick([[0, 0.012, -0.055], [0, 0.014, -0.012]], 0.017, 0.015, { sides: 6 });
    m.color('claw', 0.05);
    for (const [x, z] of [[-0.03, 0.035], [0, 0.045], [0.03, 0.035]]) m.stick([[x * 0.3, 0.014, -0.012], [x, 0.012, z * 0.6], [x * 1.2, -0.022, z + 0.012]], 0.011, 0.002, { sides: 5 });
    m.stick([[0, 0.01, -0.02], [0, -0.006, -0.05], [0, -0.028, -0.058]], 0.009, 0.002, { sides: 5 });
  },
  bat_wing(m) {
    const bone = [[-0.11, 0.006, -0.03], [-0.03, 0.014, -0.075], [0.12, 0.004, -0.02]];
    m.color('#6b5563', 0.08).sheet([bone[0], bone[1], bone[2], [0.075, -0.004, 0.035], [0.02, 0, 0.02], [-0.035, -0.006, 0.08], [-0.07, 0, 0.03], [-0.115, -0.004, 0.05]], undefined, shade('#6b5563', 0.8));
    m.color('#3f323c', 0.05).stick(bone, 0.008, 0.004, { sides: 4 });
    for (const to of [[0.075, 0, 0.035], [-0.035, -0.002, 0.08], [-0.115, 0, 0.05]]) m.stick([bone[1], to], 0.005, 0.003, { sides: 4 });
  },
};

function feather(m, half, wide, light, dark, bars) {
  const n = bars * 2 + 1;
  const width = (t) => wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.6;
  const at = (t, side) => [side * width(t), 0.006 * Math.sin(t * 3) + (side ? -0.004 : 0.004), -half * 0.62 + t * half * 1.62];
  for (let i = 0; i < n; i++) {
    const a = i / n;
    const b = (i + 1) / n;
    m.color(i % 2 ? dark : light, 0.06);
    for (const s of [-1, 1]) m.sheet([at(a, 0), at(b, 0), at(b, s), at(a, s)]);
  }
  m.color('cream', 0.03).stick([[0, 0.002, -half], [0, 0.004, -half * 0.5], [0, 0.004, half * 0.9]], 0.0055, 0.0022, { sides: 4 });
}
