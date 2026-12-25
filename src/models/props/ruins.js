import { mix, shade } from '../palette.js';

// Places where somebody or something was before.

const TAU = Math.PI * 2;

export function jetty(m) {
  // Boards along x, 16 metres of them, a little uneven. The bait spot is the far end.
  for (let i = 0; i < 40; i++) {
    const x = -7.8 + i * 0.4;
    const gone = i === 13 || i === 24;
    m.color(['woodGrey', 'plank', 'woodOld'][i % 3], 0.08).at([x, -0.045, gone ? 0.5 : m.r(0.04)], [m.r(0.012), m.r(0.02), m.r(0.02)], 1, () => m.box([0, 0, 0], [0.37, 0.07, gone ? 1.2 : 2.3 + m.r(0.08)], { rough: 0.015 }));
  }
  m.color('woodDark', 0.07).box([0, -0.18, -0.85], [16, 0.18, 0.14], { rough: 0.004 }).box([0, -0.18, 0.85], [16, 0.18, 0.14], { rough: 0.004 });
  for (let i = 0; i < 6; i++) for (const z of [-1.05, 1.05]) {
    const x = -7.2 + i * 2.95;
    m.color('barkDark', 0.09).stick([[x, -4, z], [x + m.r(0.05), 0.55 + (i % 2) * 0.3, z + m.r(0.05)]], 0.13, 0.11, { sides: 7, rough: 0.05 });
    if (i === 5) m.color('tan', 0.05).loft([{ p: [x, 0.25, z], r: 0.16 }, { p: [x, 0.42, z], r: 0.16 }], { sides: 7, ref: [0, 0, 1] });
  }
  // A dent in the last boards, a forgotten bucket hook and a lantern post.
  m.color('woodDark', 0.05).disc([6.2, 0.0, 0], 0.5, [0, 1, 0], 8);
}

export function rowboat(m) {
  const ring = (z, w, low, high) => [[-w, high], [-w * 0.92, (low + high) / 2], [-w * 0.45, low], [w * 0.45, low], [w * 0.92, (low + high) / 2], [w, high]].map(([x, y]) => [x, y, z]);
  const outer = [ring(-1.75, 0.45, -0.1, 0.4), ring(-0.9, 0.72, -0.2, 0.36), ring(0.3, 0.76, -0.2, 0.34), ring(1.2, 0.5, -0.14, 0.42), ring(1.85, 0.05, 0.1, 0.55)];
  const inner = outer.map((loop, i) => loop.map(([x, y, z]) => [x * 0.88, y + 0.05, z * (i === 0 || i === 4 ? 0.95 : 1)]));
  m.color('#7f8f86', 0.08).shell(outer, { close: false, cap: [true, false], paint: (gap, side) => (side === 0 || side === 4 ? 'cream' : null) });
  m.color('woodDark', 0.08).shell(inner.reverse(), { close: false, cap: [false, false] });
  m.color('wood', 0.07).box([0, 0.24, -0.75], [1.36, 0.05, 0.3]).box([0, 0.24, 0.35], [1.38, 0.05, 0.3]);
  // It has a hole and a foot of swamp in it.
  m.color('#4c5a48', 0.04).sheet([[-0.5, 0.0, -1.5], [0.5, 0.0, -1.5], [0.62, 0.0, 0.3], [0.3, 0.0, 1.3], [-0.3, 0.0, 1.3], [-0.62, 0.0, 0.3]].reverse());
  m.color('woodGrey', 0.07).at([0.5, 0.42, 0.1], [0.08, 0.3, 0.1], 1, () => { m.stick([[0, 0, -1.2], [0, 0, 1.0]], 0.028, 0.026, { sides: 5 }); m.box([0, 0, 1.25], [0.17, 0.03, 0.6], { rough: 0.02 }); });
  m.color('moss', 0.12).blob([-0.6, 0.36, -0.9], [0.2, 0.07, 0.4], { detail: 0 });
}

export function cave(m) {
  // Two shoulders, a back wall and a lintel, as one heap of large stones.
  const rocks = [
    [-5.6, 2.6, -4.2, 2.3, 4.4, 5.6], [-5.2, 3.0, 1.4, 1.9, 3.4, 2.2], [-6.6, 1.5, 3.0, 1.6, 2.2, 1.7], [5.7, 2.8, -4.2, 2.4, 4.8, 5.6], [5.5, 3.0, 1.6, 2.0, 3.8, 2.2], [7.0, 1.5, 3.2, 1.6, 2.2, 1.8],
    [0, 2.7, -11.6, 6.6, 4.6, 2.2], [-3.4, 5.6, -8.6, 3.2, 2.4, 3.4], [3.6, 5.8, -8.4, 3.2, 2.4, 3.4], [0.2, 6.1, -2.0, 4.6, 1.75, 3.4], [-3.2, 6.3, 0.2, 2.6, 1.6, 2.0], [3.4, 6.5, 0.0, 2.6, 1.7, 2.0], [0, 6.6, -6.6, 5.4, 2.2, 3.4],
  ];
  rocks.forEach(([x, y, z, rx, ry, rz], i) => m.color(['rock', 'rockDark', 'rockCool'][i % 3], 0.07).blob([x, y, z], [rx, ry, rz], { lump: 0.1, shadeY: 0.35, top: i > 6 ? mix('rock', 'moss', 0.6) : null }));
  // The inside is dark, and swallows the light of the entrance.
  m.color('#1d1a1c', 0.1).shell([
    [[-3.9, -0.4, 1.2], [3.9, -0.4, 1.2], [3.9, 3.6, 1.0], [2.0, 4.6, 0.8], [-2.0, 4.6, 0.8], [-3.9, 3.6, 1.0]],
    [[-3.9, -0.4, -9.9], [3.9, -0.4, -9.9], [3.8, 3.2, -9.9], [1.8, 4.1, -9.9], [-1.8, 4.1, -9.9], [-3.8, 3.2, -9.9]],
  ].map((loop) => [...loop].reverse()), { cap: [false, true], paint: (gap, side) => (side === 0 ? '#3b3733' : side === 5 ? '#4a463f' : '#332f31') });
  m.color('rockDark', 0.09);
  for (const [x, z, h] of [[-2.8, 0.6, 1.3], [-1.6, 0.9, 0.8], [2.2, 0.8, 1.1], [3.1, 0.3, 1.6], [0.7, 0.4, 0.6], [-2.2, -3, 1.4], [1.8, -4, 1.2]]) m.loft([{ p: [x, 4.9, z], r: 0.32 }, { p: [x + 0.05, 4.9 - h, z], r: 0.03 }], { sides: 5, rough: 0.12 });
  // Old bones by the wall. Deer, probably.
  m.color('bone', 0.06);
  for (const [x, z, a] of [[-2.6, -3.4, 0.4], [-2.2, -3.0, 1.5], [2.8, -5.0, 2.2], [2.4, -5.4, 0.7], [-2.9, -6.4, 1.1]]) m.at([x, 0.06, z], [0, a, 0], 1, () => { m.stick([[-0.3, 0, 0], [0.3, 0.02, 0]], 0.035, 0.03, { sides: 5 }); m.blob([-0.32, 0, 0.03], 0.055, { detail: 0 }).blob([0.32, 0.02, -0.03], 0.05, { detail: 0 }); });
  for (const s of [0, 1, 2]) m.stick([[-2.9, 0.02, -4.4 + s * 0.24], [-2.6, 0.42, -4.4 + s * 0.24], [-2.2, 0.3, -4.38 + s * 0.24]], 0.03, 0.015, { sides: 4 });
}

export function torntent(m) {
  const cloth = '#8d8a6c';
  m.color('woodDark', 0.07).stick([[-0.2, 0, -1.3], [0.05, 1.05, -1.25]], 0.035, 0.03, { sides: 5 }).stick([[0.3, 0, 1.1], [-0.5, 0.5, 1.25]], 0.035, 0.03, { sides: 5 });
  m.color(cloth, 0.09).sheet([[-1.05, 0, -1.4], [0.05, 1.05, -1.3], [0.0, 0.62, 0.1], [-0.35, 0.3, 1.2], [-1.0, 0, 1.3]], undefined, shade(cloth, 0.55));
  m.sheet([[1.0, 0, -1.35], [0.9, 0, 0.2], [0.35, 0.45, 0.1], [0.05, 1.05, -1.3]], undefined, shade(cloth, 0.55));
  m.sheet([[1.1, 0.02, 0.5], [1.0, 0.02, 1.4], [0.3, 0.05, 1.5], [0.4, 0.22, 0.6]], undefined, shade(cloth, 0.55));
  // Three long cuts, all in one direction.
  m.color('#2c2826', 0.04);
  for (let i = 0; i < 3; i++) m.sheet([[-0.86 + i * 0.05, 0.22, -0.75 + i * 0.26], [-0.8 + i * 0.05, 0.26, -0.68 + i * 0.26], [-0.32, 0.78, -0.55 + i * 0.2], [-0.35, 0.74, -0.6 + i * 0.2]].map(([x, y, z]) => [x - 0.02, y + 0.03, z]));
  m.color('#7d5a4a', 0.09).loft([{ p: [0.2, 0.08, -0.7], r: [0.3, 0.08] }, { p: [0.15, 0.1, 0.4], r: [0.34, 0.1] }], { sides: 7, rough: 0.1 });
}

export function coldfire(m) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    if (i === 3) continue;
    m.color(i % 2 ? 'rock' : 'rockDark', 0.09).blob([Math.cos(a) * 0.72, 0.05, Math.sin(a) * 0.72], [0.18, 0.13, 0.17], { detail: 0, lump: 0.14 });
  }
  m.color('#5e5752', 0.1).disc([0, 0.1, 0], 0.58, [0, 1, 0], 9);
  m.color('#39332f', 0.1).disc([0.05, 0.13, 0.04], 0.34, [0, 1, 0], 8);
  m.color('ink', 0.08).stick([[-0.4, 0.13, 0.1], [0.3, 0.17, -0.2]], 0.05, 0.03, { sides: 5 }).stick([[0.1, 0.13, 0.4], [-0.1, 0.18, -0.2]], 0.045, 0.03, { sides: 5 });
  m.color('metal', 0.06).at([0.95, 0.12, 0.5], [1.3, 0, 0.4], 1, () => m.lathe([[0.13, 0], [0.16, 0.22]], { sides: 8 }));
}

export function gianttree(m) {
  // Lies along x. Thick end with torn roots at -x, broken crown at +x.
  const profile = [1.05, 0.96, 1.08, 0.94, 1.04, 0.97, 1.07, 0.95, 1.03, 0.98, 1.02];
  m.color('barkDark', 0.09).loft([
    { p: [-10.6, 1.5, 0], r: 1.7 }, { p: [-8.6, 1.35, 0.05], r: 1.42 }, { p: [-4, 1.3, -0.05], r: 1.32 }, { p: [1, 1.22, 0.05], r: 1.25 }, { p: [6, 1.12, 0], r: 1.12 }, { p: [10, 1.0, 0.1], r: 0.95 }, { p: [12, 0.95, 0.1], r: 0.7 },
  ], { sides: 11, rough: 0.05, profile, cap: false });
  m.color('wood', 0.08).disc([12.0, 0.95, 0.1], 0.7, [1, 0, 0], 9);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.2;
    const l = 2.2 + ((i * 5) % 4) * 0.45;
    m.color(i % 2 ? 'barkDark' : 'bark', 0.1).stick([[-10.4, 1.7 + Math.sin(a) * 0.9, Math.cos(a) * 0.9], [-11.3, 2.0 + Math.sin(a) * l * 0.72, Math.cos(a) * l * 0.72], [-11.6 - (i % 3) * 0.3, 2.2 + Math.sin(a + 0.25) * l, Math.cos(a + 0.25) * l]], 0.34, 0.06, { sides: 6, rough: 0.1 });
  }
  m.color('#6b5138', 0.12).blob([-11.0, 1.9, 0], [0.7, 1.7, 1.7], { lump: 0.2 });
  for (const [x, a, l] of [[7.4, 0.6, 3.2], [9.0, 2.4, 2.6], [10.6, 1.4, 3.0], [5.2, 2.0, 2.2]]) m.color('barkDark', 0.1).stick([[x, 1.6, 0], [x + 0.9, 1.6 + Math.sin(a) * l * 0.6, Math.cos(a) * l * 0.6], [x + 1.7, 1.6 + Math.sin(a) * l, Math.cos(a) * l]], 0.28, 0.06, { sides: 6, rough: 0.08 });
  m.color('moss', 0.12);
  for (const [x, z, s] of [[-7, 0.2, 1.4], [-3, -0.4, 1.8], [2.4, 0.2, 1.3], [7.6, 0, 1.0]]) m.blob([x, 2.42 - x * 0.03, z], [s, 0.16, 0.8], { detail: 1, lump: 0.2 });
  for (const [x, s] of [[-5.2, 1], [-4.8, 0.7], [-1.0, 1.1], [3.8, 0.9]]) m.color('#cf9a62', 0.08).at([x, 1.3, 1.24], [1.35, 0, 0], s, () => m.loft([{ p: [0, 0, 0], r: 0.3 }, { p: [0, 0.1, 0], r: 0.2, c: '#e3bf8b' }], { sides: 7, ref: [0, 0, 1] }));
}

export function splittree(m) {
  // Lightning opened it like a book. The inside is still black.
  m.color('bark', 0.1).loft([{ p: [0, -0.4, 0], r: 1.5 }, { p: [0, 0.6, 0], r: 1.02 }, { p: [0, 1.9, 0], r: 0.92 }], { sides: 10, rough: 0.07, ref: [0, 0, 1] });
  for (const s of [-1, 1]) {
    const bend = [[0.28 * s, 1.6, 0], [0.75 * s, 3.8, 0.05], [1.5 * s, 6.2, -0.1], [2.5 * s, 8.4 + s * 0.8, 0]];
    m.color('bark', 0.1).loft([{ p: bend[0], r: [0.62, 0.8] }, { p: bend[1], r: [0.45, 0.62] }, { p: bend[2], r: [0.3, 0.42] }, { p: bend[3], r: 0.1 }], { sides: 8, rough: 0.08, ref: [0, 0, 1] });
    m.color('#241f1d', 0.08).loft([{ p: [0.02 * s, 1.5, 0], r: [0.2, 0.5] }, { p: [0.42 * s, 3.8, 0.05], r: [0.2, 0.42] }, { p: [1.24 * s, 6.1, -0.1], r: [0.14, 0.26] }], { sides: 6, rough: 0.12, ref: [0, 0, 1] });
    for (const [t, l, up, a] of [[0.55, 1.8, 1.4, 0.6], [0.75, 1.5, 1.2, -0.7]]) {
      const y = 1.6 + t * 6;
      m.color('barkDark', 0.1).stick([[1.2 * s * t * 1.4, y, 0], [(1.4 + l * 0.6) * s, y + up * 0.5, l * a * 0.5], [(1.5 + l) * s, y + up, l * a]], 0.17, 0.03, { sides: 5, rough: 0.09 });
    }
  }
  m.color('#241f1d', 0.08).sheet([[-0.16, 0.05, 1.0], [0.18, 0.05, 1.0], [0.3, 1.6, 0.86], [-0.24, 1.7, 0.86]].map(([x, y, z]) => [x, y, z + 0.06]));
  for (let i = 0; i < 6; i++) m.color(i % 2 ? '#3a322d' : 'wood', 0.1).at([Math.cos(i * 1.9) * (1.8 + (i % 3) * 0.6), 0.06, Math.sin(i * 1.9) * (1.8 + (i % 3) * 0.6)], [0, i * 1.3, 0.05], 1, () => m.stick([[-0.6, 0, 0], [0.6, 0.05, 0]], 0.09, 0.02, { sides: 4, rough: 0.12 }));
}

export function ruin(m) {
  const wall = (x, z, w, d, h, yaw = 0) => m.at([x, 0, z], [0, yaw, 0], 1, () => {
    const n = Math.max(2, Math.round(w / 0.55));
    for (let row = 0; row * 0.36 < h; row++) for (let i = 0; i < n; i++) {
      const edge = h - row * 0.36 - 0.3 * Math.abs(Math.sin(i * 1.7 + x));
      if (edge < 0) continue;
      m.color(['rock', 'rockDark', 'rockCool'][(i * 3 + row * 5) % 3], 0.08).box([-w / 2 + (i + 0.5 + (row % 2) * 0.3) * (w / n) - 0.08, row * 0.36 + 0.12, 0], [w / n - 0.03, 0.34, d + m.r(0.05)], { rough: 0.05 });
    }
  });
  wall(-3.4, 0, 5.4, 0.5, 1.9, Math.PI / 2);
  wall(0, -2.7, 7.2, 0.5, 2.2);
  wall(3.4, -1.4, 2.8, 0.5, 1.2, Math.PI / 2);
  wall(-2.0, 2.7, 3.0, 0.5, 0.9);
  // The chimney is the only part that still stands up straight. It has an opinion about that.
  for (let row = 0; row < 11; row++) m.color(['rockDark', 'rock', '#8a7468'][row % 3], 0.08).box([0.4 + m.r(0.03), 0.16 + row * 0.38, -2.2], [1.9 - row * 0.085, 0.37, 0.92 - row * 0.03], { rough: 0.03 });
  m.color('ink', 0.05).box([0.4, 0.5, -1.76], [0.9, 0.95, 0.1], { rough: 0.02 });
  m.color('woodDark', 0.09).stick([[-3.2, 0.1, -1.6], [-0.6, 2.1, -2.5]], 0.13, 0.11, { sides: 6, rough: 0.07 }).stick([[-3.3, 1.5, 1.6], [0.6, 0.08, 1.2]], 0.12, 0.1, { sides: 6, rough: 0.07 });
  m.color('moss', 0.12).blob([-3.4, 1.9, 0.6], [0.35, 0.12, 0.9], { detail: 0 }).blob([-1.6, 0.92, 2.7], [0.9, 0.1, 0.3], { detail: 0 }).blob([1.8, 1.9, -2.7], [0.8, 0.1, 0.3], { detail: 0 });
  for (let i = 0; i < 4; i++) m.color('#86694c', 0.1).at([0.4 + i * 0.6, 0.03, 0.2 + (i % 2) * 0.3], [0, 0.2 - i * 0.12, 0], 1, () => m.box([0, 0, 0], [0.4, 0.05, 2.2], { rough: 0.02 }));
}

export function wreck(m) {
  // Somebody else's van. Same make. It has been here a while.
  const half = (z, low, belt, roof, w) => [[w * 0.9, low], [w, belt], [w * 0.98, belt + 0.4], [w * 0.82, roof]].flatMap(([x, y]) => [[x, y, z]]);
  const ring = (z, low, belt, roof, w) => {
    const h = half(z, low, belt, roof, w);
    return [...h, ...h.map(([x, y, q]) => [-x, y, q]).reverse()];
  };
  m.at([0, -0.18, 0], [0.03, 0, 0.1], 1, () => {
    m.color('#8f7f63', 0.09).shell([ring(-2.95, 0.4, 0.75, 1.0, 0.9), ring(-2.0, 0.34, 0.85, 1.35, 1.05), ring(-1.4, 0.34, 0.9, 2.05, 1.08), ring(0.3, 0.34, 0.92, 2.12, 1.1), ring(2.0, 0.34, 0.92, 2.1, 1.08), ring(2.8, 0.42, 0.9, 1.9, 1.0)], {
      paint: (gap, side) => ((gap === 1 && side >= 2 && side <= 4) ? '#22201f' : side === 0 || side === 6 ? '#7c4c34' : (gap * 5 + side * 3) % 7 === 0 ? 'rust' : null),
    });
    m.color('#22201f', 0.05);
    for (const s of [-1, 1]) for (const z of [-0.9, 0.35, 1.5]) {
      const q = [[1.1 * s, 1.34, z - 0.42], [1.1 * s, 1.34, z + 0.42], [0.95 * s, 1.9, z + 0.38], [0.95 * s, 1.9, z - 0.38]];
      m.poly(s > 0 ? q.reverse() : q);
    }
    m.color('rubber', 0.08).loft([{ p: [0.8, 0.3, -1.8], r: 0.36 }, { p: [1.08, 0.3, -1.8], r: 0.34 }], { sides: 9 }).loft([{ p: [-0.8, 0.3, 1.5], r: 0.36 }, { p: [-1.08, 0.3, 1.5], r: 0.34 }], { sides: 9 });
    m.color('#6f6350', 0.07).at([1.12, 0.95, 0.4], [0, -0.75, 0.08], 1, () => m.box([0.0, 0.1, 0.62], [0.06, 1.25, 1.2], { rough: 0.02 }));
    // Claw marks from the inside.
    m.color('#2c2826', 0.03);
    for (let i = 0; i < 4; i++) m.sheet([[-1.115, 0.75 + i * 0.02, -0.6 + i * 0.17], [-1.115, 0.72 + i * 0.02, -0.54 + i * 0.17], [-1.115, 1.2, -0.3 + i * 0.17], [-1.115, 1.22, -0.36 + i * 0.17]]);
  });
  m.color('moss', 0.12).blob([0.1, 1.98, 0.6], [0.8, 0.14, 1.3], { detail: 1, lump: 0.2 }).blob([-0.3, 1.24, -2.3], [0.5, 0.12, 0.5], { detail: 0 });
  m.color('fern', 0.1);
  for (let i = 0; i < 7; i++) m.wind(0.25).stick([[0.2, 1.1, -2.4], [0.2 + Math.cos(i * 0.9) * 0.5, 1.75, -2.4 + Math.sin(i * 0.9) * 0.4], [0.2 + Math.cos(i * 0.9) * 0.95, 1.6, -2.4 + Math.sin(i * 0.9) * 0.8]], 0.035, 0.012, { sides: 3 }).wind(0);
}

export function meteor(m) {
  // Half buried, cracked, and warm. The cracks breathe, see uStrange.
  m.color('#3b3540', 0.1).blob([0, 0.7, 0], [2.9, 2.6, 2.7], { detail: 2, lump: 0.1, shadeY: 0.3 });
  const crack = (points, r) => m.color('glowTeal', 0.05).emit(1.7).stick(points, r, r * 0.4, { sides: 4, rough: 0.2 }).emit(0);
  crack([[0.4, 3.2, 0.7], [1.0, 2.7, 1.5], [0.9, 1.9, 2.2], [1.6, 1.1, 2.3], [1.5, 0.2, 2.6]], 0.13);
  crack([[1.0, 2.7, 1.5], [1.9, 2.3, 1.1], [2.5, 1.4, 1.2]], 0.1);
  crack([[-0.6, 3.15, 0.2], [-1.5, 2.6, 0.8], [-1.6, 1.8, 1.7], [-2.3, 1.0, 1.5]], 0.12);
  crack([[-1.2, 2.7, -0.8], [-1.6, 1.9, -1.8], [-1.1, 0.9, -2.5]], 0.11);
  crack([[0.8, 2.8, -1.0], [1.7, 1.9, -1.5], [2.0, 0.8, -1.9]], 0.11);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72;
    const r = 3.4 + (i % 3) * 0.9;
    m.color(i % 2 ? 'growthPurple' : 'growthDark', 0.1).stick([[Math.cos(a) * 2.4, 0.0, Math.sin(a) * 2.4], [Math.cos(a + 0.1) * r, 0.35 + (i % 3) * 0.2, Math.sin(a + 0.1) * r], [Math.cos(a + 0.3) * (r + 1.6), -0.3, Math.sin(a + 0.3) * (r + 1.6)]], 0.2, 0.06, { sides: 5, rough: 0.12 });
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 0.8 + 0.3;
    const h = 0.9 + ((i * 3) % 4) * 0.4;
    m.color('#6f5ba0', 0.12).emit(0.25).at([Math.cos(a) * 3.1, -0.2, Math.sin(a) * 3.1], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], 1, () => m.lathe([[0.24, 0], [0.27, h * 0.7], [0.02, h]], { sides: 5, rough: 0.08 })).emit(0);
  }
}

// The blocked road: three trunks across it. The five root knots that hold them are separate.
export function roadblock(m) {
  const trunk = ([x0, y0, z0], [x1, y1, z1], r) => {
    m.color('barkDark', 0.09).loft([{ p: [x0, y0, z0], r }, { p: [(x0 + x1) / 2, (y0 + y1) / 2 + 0.1, (z0 + z1) / 2], r: r * 0.92 }, { p: [x1, y1, z1], r: r * 0.75 }], { sides: 10, rough: 0.06, cap: false });
    m.color('wood', 0.07).disc([x0 - 0.01, y0, z0], r * 0.98, [-1, 0, 0], 10).disc([x1 + 0.01, y1, z1], r * 0.74, [1, 0, 0], 10);
  };
  trunk([-9.6, 0.9, 0.2], [9.4, 1.0, -0.2], 1.12);
  trunk([-8.8, 2.5, -0.5], [8.6, 2.6, 0.5], 0.95);
  trunk([-10.2, 0.8, 3.2], [7.0, 1.5, 2.6], 0.95);
  for (const [x, y, z, a] of [[-6, 3.0, 0, 1.2], [-1.5, 3.4, 0.2, 0.3], [3.8, 3.3, 0, 2.2], [6.8, 2.2, 1.4, 0.8]]) m.color('bark', 0.1).stick([[x, y - 0.4, z], [x + Math.cos(a) * 0.8, y + 0.7, z + Math.sin(a) * 0.8], [x + Math.cos(a) * 1.2, y + 1.6, z + Math.sin(a) * 1.4]], 0.2, 0.05, { sides: 5, rough: 0.1 });
  m.color('moss', 0.12).blob([-3, 3.4, 0], [1.6, 0.14, 0.6], { detail: 0 }).blob([2.6, 2.2, 2.7], [1.4, 0.14, 0.6], { detail: 0 });
}

// One knot of strange roots around the trunks. Withers when a trophy hangs on the post.
export function rootknot(m, { i = 0, withered = false } = {}) {
  const x = -7 + i * 3.4;
  const main = withered ? '#6f665f' : 'growthDark';
  const k = withered ? 0.55 : 1;
  for (let j = 0; j < 4; j++) {
    const s = j * 0.42 - 0.6;
    const lean = Math.sin(i * 2.1 + j) * 0.6;
    const knee = Math.cos(i * 1.7 + j * 2.3) * 0.34;
    const path = [
      [x + s + lean, -0.4, 4.6], [x + s * 1.2, 1.9 * k + 0.4, 4.1], [x + s, 3.5 * k + 0.4, 2.0], [x + s * 0.8 - lean, 4.0 * k + 0.2, 0],
      [x + s + knee, 2.7 * k, -1.7], [x + s * 1.2 - knee, 1.2 * k, -1.95], [x + s * 1.3 + lean, -0.4, -2.7 - knee],
    ];
    m.color(j % 2 && !withered ? 'growthPurple' : main, 0.1).stick(path, 0.3 * k, 0.17 * k, { sides: 6, rough: 0.14 });
    if (withered) continue;
    // Buds that glow, on the side from which people come.
    for (const [a, b, out] of [[3, 4, 0.16], [4, 5, 0.2], [5, 6, 0.16]]) {
      if ((i + j + a) % 3 === 0) continue;
      const [p, q] = [path[a], path[b]];
      m.color('glowTeal', 0.07).emit(1.1).blob([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + (a === 3 ? 0.14 : 0), (p[2] + q[2]) / 2 - out], [0.13, 0.12, 0.1], { detail: 0 }).emit(0);
    }
  }
}
