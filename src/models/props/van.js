import { shade } from '../palette.js';

// The van that brought everyone here. Its nose points to -z.

// s is -1 for the left side and 1 for the right.
const OURS = { low: '#c56a3e', high: '#ecdfc0', glass: '#51666b', curtains: ['#c56a3e', '#e2c48a'], headlights: [-1, 1], taillights: [-1, 1] };
export const SIDE_WINDOWS = [[-1.22, -0.42], [-0.22, 0.72], [0.92, 1.8]];

// Half a cross-section, from the middle of the floor over the side to the middle of the roof.
function section(z, [low, belt, sill, roof], [wLow, wBelt, wSill, wRoof]) {
  const half = [[wLow, low], [wBelt, belt], [wSill, sill], [wRoof, roof - 0.09], [wRoof * 0.72, roof]];
  return [...half.map(([x, y]) => [x, y, z]), ...half.reverse().map(([x, y]) => [-x, y, z])];
}

export function van(m) {
  coach(m, OURS);
  m.color('metal', 0.05).stick([[-0.98, 0.42, 2.44], [-0.9, 0.42, 2.56], [0.9, 0.42, 2.56], [0.98, 0.42, 2.44]], 0.055, 0.055, { sides: 5 });
  for (const s of [-1, 1]) for (const z of [-1.75, 1.45]) wheel(m, s, z);
  roof(m);
}

// The body without wheels, luggage and rear bumper. patch: rust, by ring and side of the shell.
export function coach(m, look) {
  const { low, high, glass } = look;
  const loops = [
    section(-2.8, [0.46, 0.62, 0.8, 0.98], [0.72, 0.84, 0.86, 0.8]),
    section(-2.62, [0.38, 0.62, 0.9, 1.14], [0.88, 0.96, 0.97, 0.9]),
    section(-1.98, [0.36, 0.7, 1.05, 1.3], [0.94, 1.02, 1.02, 0.95]),
    section(-1.42, [0.36, 0.72, 1.16, 2.02], [0.95, 1.03, 1.01, 0.84]),
    section(0.2, [0.36, 0.72, 1.18, 2.14], [0.95, 1.03, 1.02, 0.86]),
    section(1.9, [0.36, 0.72, 1.18, 2.12], [0.95, 1.03, 1.02, 0.85]),
    section(2.42, [0.44, 0.72, 1.18, 2.0], [0.88, 0.98, 0.97, 0.78]),
  ];
  m.color(low, 0.04).shell(loops, {
    paint: (gap, side) => {
      if (gap === 2 && side >= 2 && side <= 6) return glass;
      const rust = look.patch?.(gap, side);
      if (rust) return rust;
      if (side === 0 || side === 1 || side === 7 || side === 8) return gap < 2 && (side === 1 || side === 7) ? high : low;
      return side === 9 ? '#3a3431' : high;
    },
  });
  windows(m, look);
  face(m, look);
  m.color('red', 0.05);
  for (const s of look.taillights) m.box([0.84 * s, 0.8, 2.4], [0.13, 0.22, 0.09]);
}

// A rectangle on the side, a little off the metal. The side leans in above and below the belt.
export function onSide(s, z0, z1, y0, y1, off) {
  const x = (y) => (1.018 - Math.max(0, y - 1.18) * 0.185 - Math.max(0, 0.72 - y) * 0.2 + off) * s;
  const q = [[x(y0), y0, z0], [x(y0), y0, z1], [x(y1), y1, z1], [x(y1), y1, z0]];
  return s > 0 ? q.reverse() : q;
}

function windows(m, { low, glass, curtains }) {
  for (const s of [-1, 1]) {
    for (const [z0, z1] of SIDE_WINDOWS) {
      m.color(shade(low, 0.8), 0.03).poly(onSide(s, z0 - 0.05, z1 + 0.05, 1.22, 1.86, 0.012));
      m.color(glass, 0.04).poly(onSide(s, z0, z1, 1.27, 1.81, 0.02));
      if (curtains) m.color(curtains[z0 > 0 ? 1 : 0], 0.07).poly(onSide(s, z0, z0 + 0.2, 1.27, 1.81, 0.026)).poly(onSide(s, z1 - 0.2, z1, 1.27, 1.81, 0.026));
    }
    m.color('metal', 0.04).box([1.035 * s, 0.98, -0.3], [0.03, 0.035, 0.16], { rough: 0.01 });
    m.color('metal', 0.04).stick([[0.98 * s, 1.3, -1.7], [1.22 * s, 1.42, -1.74]], 0.014, 0.012, { sides: 4 }).box([1.26 * s, 1.5, -1.74], [0.15, 0.24, 0.05]);
    m.color('#2f2b29', 0.02).box([1.035 * s, 0.78, 0.2], [0.012, 0.02, 3.2], { rough: 0 });
  }
  // The back has two doors.
  const back = (x0, x1, y0, y1, lean, z) => m.poly([[x0, y0, z], [x1, y0, z], [x1 - lean, y1, z], [x0 + lean, y1, z]]);
  m.color(shade(low, 0.8), 0.03);
  back(-0.67, 0.67, 1.24, 1.84, 0.06, 2.43);
  m.color(glass, 0.03);
  back(-0.61, -0.03, 1.29, 1.79, 0.02, 2.437);
  back(0.03, 0.61, 1.29, 1.79, 0.02, 2.437);
  if (curtains) {
    m.color(curtains[0], 0.05);
    back(-0.61, -0.4, 1.29, 1.79, 0.02, 2.443);
    back(0.4, 0.61, 1.29, 1.79, 0.02, 2.443);
  }
  m.color('#2f2b29', 0.02).box([0, 0.86, 2.424], [0.018, 0.74, 0.014], { rough: 0 });
  m.color('metal', 0.04).box([0.1, 1.06, 2.44], [0.05, 0.16, 0.03], { rough: 0.006 });
}

function face(m, { headlights }) {
  for (const s of [-1, 1]) {
    m.color('metal', 0.04).loft([{ p: [0.62 * s, 0.78, -2.72], r: 0.19 }, { p: [0.62 * s, 0.78, -2.86], r: 0.18 }], { sides: 9, rough: 0.01 });
    const lit = headlights.includes(s);
    m.color(lit ? '#fff0c4' : '#1f1c1b', 0.02).emit(lit ? 0.25 : 0).disc([0.62 * s, 0.78, -2.866], 0.145, [0, 0, -1], 9).emit(0);
  }
  m.color('#3a3431', 0.03).box([0, 0.76, -2.8], [0.72, 0.2, 0.05], { rough: 0.02 });
  m.color('metal', 0.04);
  for (let i = 0; i < 3; i++) m.box([0, 0.7 + i * 0.06, -2.83], [0.7, 0.018, 0.03], { rough: 0.01 });
  m.stick([[-0.94, 0.44, -2.72], [-0.8, 0.44, -2.92], [0.8, 0.44, -2.92], [0.94, 0.44, -2.72]], 0.06, 0.06, { sides: 5 });
  m.color('cream', 0.03).box([0.02, 0.45, -2.99], [0.42, 0.13, 0.02], { rough: 0.02 });
  m.color('#2f2b29', 0.02).stick([[-0.4, 1.32, -1.96], [0.02, 1.62, -1.75]], 0.012, 0.01, { sides: 4 }).stick([[0.1, 1.32, -1.96], [0.5, 1.62, -1.75]], 0.012, 0.01, { sides: 4 });
}

export function wheel(m, s, z, cap = 'cream') {
  m.color('rubber', 0.06).loft([{ p: [0.78 * s, 0.37, z], r: 0.36 }, { p: [1.0 * s, 0.37, z], r: 0.37 }, { p: [1.05 * s, 0.37, z], r: 0.32 }], { sides: 11, rough: 0.012 });
  m.color(cap, 0.04).disc([1.056 * s, 0.37, z], 0.21, [s, 0, 0], 9);
  m.color('metal', 0.04).blob([1.06 * s, 0.37, z], [0.05, 0.09, 0.09], { detail: 0 });
  arch(m, s, z);
}

export function arch(m, s, z) {
  const edge = [[-0.5, 0.36], [-0.44, 0.62], [-0.22, 0.8], [0.12, 0.82], [0.38, 0.66], [0.48, 0.36]].map(([a, y]) => [1.034 * s, y, z + a]);
  m.color('#3a3431', 0.02).poly(s > 0 ? edge : edge.reverse());
}

function roof(m) {
  m.color('metalDark', 0.04);
  for (const s of [-1, 1]) m.stick([[0.72 * s, 2.24, -1.2], [0.72 * s, 2.28, 1.7]], 0.02, 0.02, { sides: 4 });
  for (const z of [-1.1, -0.15, 0.8, 1.6]) m.stick([[-0.72, 2.12, z], [-0.72, 2.27, z], [0.72, 2.27, z], [0.72, 2.12, z]], 0.018, 0.018, { sides: 4 });
  m.color('#7a5b3e', 0.07).box([-0.3, 2.43, -0.62], [0.66, 0.3, 0.86], { rough: 0.02 });
  m.color('tan', 0.05).box([-0.3, 2.43, -0.8], [0.68, 0.32, 0.06]).box([-0.3, 2.43, -0.42], [0.68, 0.32, 0.06]);
  m.color('#5f86a5', 0.08).loft([{ p: [0.38, 2.44, -1.05], r: 0.17 }, { p: [0.38, 2.45, 0.05], r: 0.18 }], { sides: 8, rough: 0.06 });
  m.color('cream', 0.04);
  for (const z of [-0.85, -0.15]) m.loft([{ p: [0.38, 2.445, z], r: 0.187 }, { p: [0.38, 2.445, z + 0.05], r: 0.187 }], { sides: 8 });
  // A canoe, upside down, slightly longer than is allowed.
  m.color('#7a9a55', 0.06).loft([
    { p: [0.05, 2.36, 0.2], r: [0.02, 0.04] }, { p: [0.02, 2.44, 0.6], r: [0.3, 0.17] }, { p: [0, 2.46, 1.3], r: [0.38, 0.21] }, { p: [-0.02, 2.44, 2.1], r: [0.3, 0.17] }, { p: [-0.04, 2.34, 2.72], r: [0.02, 0.04] },
  ], { sides: 8, rough: 0.03 });
  m.color('tan', 0.03).stick([[-0.72, 2.27, 0.8], [-0.3, 2.62, 0.82], [0.34, 2.62, 0.82], [0.72, 2.27, 0.8]], 0.012, 0.012, { sides: 4 });
}
