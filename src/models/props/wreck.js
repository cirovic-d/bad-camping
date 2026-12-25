import { mix, shade } from '../palette.js';
import { SIDE_WINDOWS, arch, coach, onSide, wheel } from './van.js';

// Somebody else's van. Same make. It has been here a while.

const LOW = '#71503f';
const HIGH = '#a0927a';
const DARK = '#1c1a1d';
const LOOK = {
  low: LOW, high: HIGH, glass: DARK, headlights: [], taillights: [1],
  patch: (ring, side) => (side < 9 && (ring * 5 + side * 3) % 7 === 0 ? mix(HIGH, 'rust', 0.55) : null),
};

export function wreck(m) {
  // Sunk into the ground on its left side. One wheel still holds up the right front corner.
  m.at([0, -0.33, 0], [0.03, 0, 0.08], 1, () => {
    coach(m, LOOK);
    wheel(m, 1, -1.75, 'rust');
    wheel(m, -1, 1.45, 'rust');
    arch(m, 1, 1.45);
    arch(m, -1, -1.75);
    shards(m);
    rust(m);
    clawedOpen(m);
    m.color(DARK, 0.02);
    for (const [y0, y1] of [[0.44, 0.72], [0.72, 1.18], [1.18, 1.92]]) m.poly(onSide(1, -0.32, 0.68, y0, y1, 0.03));
    m.color('metal', 0.06).stick([[-0.98, 0.42, 2.44], [-0.8, 0.36, 2.58], [0.6, 0.2, 2.62], [0.98, 0.12, 2.6]], 0.055, 0.055, { sides: 5, rough: 0.04 });
    m.color('cream', 0.05).at([0.12, 0.64, 2.45], [0, 0, 0.42], 1, () => m.box([0, 0, 0], [0.42, 0.13, 0.02]));
    m.color('metalDark', 0.06).stick([[-0.72, 2.2, -1.2], [-0.72, 2.28, 0.4], [-0.95, 2.05, 1.5]], 0.02, 0.02, { sides: 4 });
    for (const z of [-1.1, -0.15]) m.stick([[-0.72, 2.12, z], [-0.72, 2.26, z], [0.5, 2.3 - z * 0.05, z + 0.1]], 0.018, 0.018, { sides: 4 });
    overgrown(m);
  });
  lyingAbout(m);
}

// What is left of the glass, in the corners.
function shards(m) {
  m.color('#93aaab', 0.08);
  const corner = (s, z0, z1, y0, y1, k) => {
    const q = onSide(s, z0, z1, y0, y1, 0.027);
    m.poly([q[k], q[(k + 1) % 4], q[(k + 3) % 4]]);
  };
  SIDE_WINDOWS.forEach(([z0, z1], i) => {
    corner(-1, z0, z0 + 0.3 - i * 0.06, 1.27, 1.45 + i * 0.08, 0);
    corner(-1, z1 - 0.24, z1, 1.6 - i * 0.05, 1.81, 2);
    if (i !== 1) corner(1, z0, z0 + 0.22 + i * 0.05, 1.27, 1.6, 3);
  });
  m.sheet([[-0.9, 1.32, -1.985], [-0.35, 1.32, -1.985], [-0.84, 1.68, -1.71]]).sheet([[0.88, 1.33, -1.98], [0.8, 1.82, -1.6], [0.55, 1.33, -1.985]]);
  m.sheet([[0.61, 1.29, 2.446], [0.6, 1.66, 2.446], [0.3, 1.29, 2.446]]).sheet([[-0.6, 1.79, 2.446], [-0.61, 1.5, 2.446], [-0.38, 1.79, 2.446]]);
}

// It runs down from every edge where water stands.
function rust(m) {
  m.color('rust', 0.1);
  for (const [s, z, w, long] of [[-1, -1.0, 0.12, 0.3], [-1, -0.05, 0.09, 0.42], [-1, 1.1, 0.14, 0.26], [-1, 1.62, 0.07, 0.4], [1, -0.9, 0.1, 0.36], [1, 1.25, 0.13, 0.3], [1, 1.6, 0.06, 0.46]]) {
    const q = onSide(s, z - w, z + w, 1.21 - long, 1.21, 0.014);
    const low = s > 0 ? [3, 2] : [0, 1];
    q[low[0]][2] += w * 0.8;
    q[low[1]][2] -= w * 0.8;
    m.poly(q);
  }
  m.sheet([[-0.52, 1.24, 2.434], [-0.3, 1.24, 2.434], [-0.37, 0.8, 2.434], [-0.44, 0.8, 2.434]]);
}

// Four long tears in the side. The metal is bent outwards.
function clawedOpen(m) {
  for (let i = 0; i < 4; i++) {
    const z = -0.62 + i * 0.2;
    m.color(DARK, 0.02).sheet([[-1.052, 0.5, z], [-1.052, 0.47, z + 0.06], [-1.05, 1.2, z + 0.36], [-1.05, 1.16, z + 0.27]]);
    m.color(shade(HIGH, 0.85), 0.06).sheet([[-1.045, 0.56, z + 0.07], [-1.17, 0.84, z + 0.27], [-1.05, 1.12, z + 0.35]]);
  }
}

function overgrown(m) {
  m.color('moss', 0.12).blob([0.1, 2.12, 0.7], [0.68, 0.11, 1.25], { detail: 1, lump: 0.22 }).blob([-0.35, 1.2, -2.3], [0.42, 0.1, 0.3], { detail: 0 });
  m.color('fern', 0.1);
  for (let i = 0; i < 7; i++) {
    const [c, s] = [Math.cos(i * 0.9), Math.sin(i * 0.9)];
    m.wind(0.25).stick([[-0.1, 1.1, -2.3], [-0.1 + c * 0.45, 1.7, -2.3 + s * 0.36], [-0.1 + c * 0.85, 1.55, -2.3 + s * 0.72]], 0.035, 0.012, { sides: 3 }).wind(0);
  }
  // A birch that got in through the front window and wants to drive.
  m.color('birch', 0.06).stick([[0.42, 1.0, -1.5], [0.48, 1.7, -1.86], [0.4, 2.5, -2.02], [0.52, 3.3, -1.9]], 0.05, 0.022, { sides: 5 });
  m.color('birchGold', 0.12);
  for (const [x, y, z, r] of [[0.36, 2.55, -2.1, 0.24], [0.66, 2.9, -1.85, 0.27], [0.4, 3.2, -2.05, 0.25], [0.54, 3.5, -1.9, 0.19]]) m.wind(0.2).blob([x, y, z], [r, r * 0.8, r], { detail: 0, lump: 0.2 }).wind(0);
}

function lyingAbout(m) {
  // The door it lost, and a wheel nobody took.
  m.at([1.27, 0.72, 1.3], [0, 0, 0.13], 1, () => {
    m.color(HIGH, 0.05).box([0, 0.36, 0], [0.06, 0.74, 0.92], { rough: 0.012 }).color(LOW, 0.05).box([0, -0.36, 0], [0.065, 0.7, 0.93], { rough: 0.012 });
    m.color(DARK, 0.02).box([0, 0.4, 0], [0.075, 0.44, 0.68]);
    m.color('metal', 0.04).box([0.045, 0.02, 0.3], [0.03, 0.035, 0.16]);
  });
  m.color('rubber', 0.06).at([-1.28, 0.31, 2.0], [0, 0.15, -0.2], 1, () => m.loft([{ p: [-0.13, 0, 0], r: 0.32 }, { p: [-0.09, 0, 0], r: 0.36 }, { p: [0.09, 0, 0], r: 0.36 }, { p: [0.13, 0, 0], r: 0.32 }], { sides: 11, rough: 0.012 }).color('rust', 0.06).disc([-0.133, 0, 0], 0.2, [-1, 0, 0], 9));
  m.color('moss', 0.12).blob([-1.05, 0.02, 0.1], [0.3, 0.13, 1.1], { detail: 0 }).blob([0.9, 0.02, 2.3], [0.36, 0.12, 0.4], { detail: 0 });
}
