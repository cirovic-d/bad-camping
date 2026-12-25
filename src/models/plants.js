import { Mesher } from './mesher.js';
import { mix, shade } from './palette.js';

// Everything that grows or lies on the forest floor. Origin on the ground, scale 1 is the
// natural size.

const TAU = Math.PI * 2;
const sway = (most) => (x, y) => Math.max(0, y) * most;

function roundBush(m, c, top, berries) {
  m.wind(sway(0.12));
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = i * 2.3 + m.r(0.4);
    const r = 0.5 + m.r(0.1);
    const d = i === 0 ? 0 : 0.42;
    m.color(mix(c, shade(c, 0.8), m.rng.next())).blob([Math.cos(a) * d, r * 0.72, Math.sin(a) * d], [r, r * 0.86, r], { detail: 1, lump: 0.15, shadeY: 0.5, top });
  }
  if (!berries) return;
  for (let i = 0; i < 9; i++) {
    const a = m.r(3.14);
    const y = 0.4 + m.rng.next() * 0.45;
    m.color(berries).blob([Math.cos(a) * (0.82 - y * 0.25), y, Math.sin(a) * (0.82 - y * 0.25)], 0.05, { detail: 0 });
  }
}

const BUSHES = {
  bushRound: (m) => roundBush(m, 'oak', '#adb860', null),
  bushBerry: (m) => roundBush(m, 'oakDark', '#8aa356', 'red'),
  bushTwig(m) {
    // Bare whips with a few last leaves.
    m.wind(sway(0.16));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + m.r(0.3);
      const lean = 0.35 + m.rng.next() * 0.4;
      const h = 0.9 + m.r(0.25);
      const end = [Math.cos(a) * lean, h, Math.sin(a) * lean];
      m.color('bark').stick([[Math.cos(a) * 0.06, -0.05, Math.sin(a) * 0.06], [end[0] * 0.35, h * 0.55, end[2] * 0.35], end], 0.028, 0.012, { sides: 3, cap: false });
      for (let k = 0; k < 2; k++) m.color(k ? 'mapleGold' : 'maple').blob([end[0] + m.r(0.1), h - k * 0.24, end[2] + m.r(0.1)], [0.15, 0.07, 0.12], { detail: 0, lump: 0.2 });
    }
  },
};

function fern(m) {
  m.wind(sway(0.2));
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + m.r(0.25);
    const long = 0.72 + m.r(0.14);
    const c = mix('fern', '#8da95a', m.rng.next() * 0.7);
    const at = (t, side) => {
      const r = t * long;
      const y = 0.08 + Math.sin(t * 2.5) * 0.42;
      return [Math.cos(a) * r - Math.sin(a) * side, y, Math.sin(a) * r + Math.cos(a) * side];
    };
    // The leaf is a zigzag, which is all a fern needs from a metre away.
    const rows = 5;
    for (let k = 0; k < rows; k++) {
      const t0 = 0.12 + (k / rows) * 0.88;
      const t1 = 0.12 + ((k + 1) / rows) * 0.88;
      const w = 0.19 * Math.sin(Math.PI * (0.16 + 0.8 * (1 - k / rows)));
      for (const s of [-1, 1]) m.sheet([at(t0, 0), at(t0 - 0.05, w * s), at(t1, 0)], c, shade(c, 0.65));
    }
  }
}

function tallGrass(m) {
  m.wind((x, y) => y * y * 0.24);
  for (let i = 0; i < 13; i++) {
    const a = m.r(3.14);
    const d = m.rng.next() * 0.3;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = 0.85 + m.r(0.3);
    const lean = 0.26 + m.r(0.12);
    const w = 0.03;
    const c = mix('grassDry', '#d3bf78', m.rng.next());
    const sx = -Math.sin(a) * w;
    const sz = Math.cos(a) * w;
    const end = [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean];
    const mid = [x + Math.cos(a) * lean * 0.35, h * 0.6, z + Math.sin(a) * lean * 0.35];
    m.sheet([[x - sx, -0.05, z - sz], [x + sx, -0.05, z + sz], [mid[0] + sx * 0.7, mid[1], mid[2] + sz * 0.7], [mid[0] - sx * 0.7, mid[1], mid[2] - sz * 0.7]], shade(c, 0.8));
    m.sheet([[mid[0] - sx * 0.7, mid[1], mid[2] - sz * 0.7], [mid[0] + sx * 0.7, mid[1], mid[2] + sz * 0.7], end], c);
    if (i % 2) m.color('#c9a765').blob([end[0], h - 0.03, end[2]], [0.03, 0.1, 0.03], { detail: 0 });
  }
}

function reeds(m) {
  m.wind((x, y) => y * y * 0.08);
  for (let i = 0; i < 11; i++) {
    const a = m.r(3.14);
    const d = m.rng.next() * 0.45;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = 1.35 + m.r(0.4);
    const end = [x + m.r(0.22), h, z + m.r(0.22)];
    m.color(mix('willow', 'grassDry', m.rng.next())).stick([[x, -0.4, z], [x, h * 0.5, z], end], 0.024, 0.012, { sides: 3, cap: false });
    if (i % 3 === 0) m.color('woodDark').loft([{ p: [end[0], h - 0.05, end[2]], r: 0.045 }, { p: [end[0], h + 0.2, end[2]], r: 0.04 }], { sides: 5 });
  }
}

function mushroom(m, [x, z], s, cap, dots) {
  m.at([x, 0, z], [m.r(0.14), m.r(3), m.r(0.14)], s, () => {
    m.color('cream').loft([{ p: [0, -0.05, 0], r: 0.055 }, { p: [0, 0.12, 0], r: 0.036 }, { p: [0, 0.18, 0], r: 0.04 }], { sides: 6, cap: false });
    m.loft([
      { p: [0, 0.165, 0], r: 0.06, c: 'cream' }, { p: [0, 0.16, 0], r: 0.135, c: shade(cap, 0.72) }, { p: [0, 0.2, 0], r: 0.13, c: cap },
      { p: [0, 0.26, 0], r: 0.08, c: cap }, { p: [0, 0.285, 0], r: 0.02, c: cap },
    ], { sides: 8, rough: 0.06 });
    if (dots) {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1;
        const r = 0.05 + (i % 2) * 0.052;
        m.color('white').blob([Math.cos(a) * r, 0.268 - r * 0.45, Math.sin(a) * r], [0.017, 0.01, 0.017], { detail: 0 });
      }
    }
  });
}

const FLOOR = {
  fern,
  tallGrass,
  reeds,
  mushroomRed(m) {
    mushroom(m, [0, 0], 1.25, 'red', true);
    mushroom(m, [0.24, 0.1], 0.8, 'red', true);
    mushroom(m, [-0.1, 0.24], 0.6, '#d0644a', true);
  },
  mushroomBrown(m) {
    mushroom(m, [0, 0], 1.0, 'brown', false);
    mushroom(m, [-0.2, 0.08], 1.35, '#94683f', false);
    mushroom(m, [0.13, -0.2], 0.7, 'brown', false);
  },
  flowers(m) {
    m.wind(sway(0.3));
    for (let i = 0; i < 9; i++) {
      const a = m.r(3.14);
      const d = 0.12 + m.rng.next() * 0.45;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const h = 0.24 + m.rng.next() * 0.16;
      m.color('fern').stick([[x, -0.04, z], [x + m.r(0.03), h, z + m.r(0.03)]], 0.012, 0.009, { sides: 3, cap: false });
      m.color(['white', 'yellow', 'white', '#c98fb0'][i % 4]);
      for (let k = 0; k < 5; k++) {
        const b = (k / 5) * TAU;
        m.sheet([[x, h, z], [x + Math.cos(b - 0.45) * 0.055, h + 0.012, z + Math.sin(b - 0.45) * 0.055], [x + Math.cos(b + 0.45) * 0.055, h + 0.012, z + Math.sin(b + 0.45) * 0.055]]);
      }
      m.color('orange').blob([x, h + 0.012, z], 0.02, { detail: 0 });
    }
  },
  leafPile(m) {
    const tones = ['maple', 'mapleGold', 'litter', 'mapleRed', '#c08b48'];
    m.color('litter').blob([0, -0.03, 0], [0.7, 0.2, 0.62], { detail: 1, lump: 0.12, squash: 0.8, top: '#c78a45', shadeY: 0.2 });
    for (let i = 0; i < 46; i++) {
      const a = m.r(3.14);
      const d = Math.sqrt(m.rng.next()) * 0.95;
      const y = 0.18 * Math.max(0, 1 - (d / 0.72) ** 2) + 0.018;
      leaf(m, [Math.cos(a) * d, y, Math.sin(a) * d], 0.075, tones[i % 5]);
    }
  },
  twigs(m) {
    for (let i = 0; i < 6; i++) {
      const a = m.r(3.14);
      const x = m.r(0.4);
      const z = m.r(0.4);
      const l = 0.22 + m.rng.next() * 0.3;
      m.color(i % 2 ? 'bark' : 'barkGrey').stick([[x, 0.02, z], [x + Math.cos(a) * l * 0.5, 0.035, z + Math.sin(a) * l * 0.5 + 0.03], [x + Math.cos(a) * l, 0.02, z + Math.sin(a) * l]], 0.016, 0.008, { sides: 4 });
    }
  },
  pebbles(m) {
    for (let i = 0; i < 6; i++) {
      const r = 0.05 + m.rng.next() * 0.11;
      m.color(i % 2 ? 'rock' : 'rockCool').blob([m.r(0.45), r * 0.3, m.r(0.45)], [r * 1.25, r * 0.75, r], { detail: 0, lump: 0.18 });
    }
  },
  lily(m) {
    for (let i = 0; i < 4; i++) {
      const x = m.r(0.7);
      const z = m.r(0.7);
      const r = 0.2 + m.rng.next() * 0.13;
      const start = m.r(3);
      const pts = [[x, 0.012, z]];
      for (let k = 0; k <= 8; k++) {
        const a = start + (k / 8) * 5.6;
        pts.push([x + Math.cos(a) * r, 0.018, z + Math.sin(a) * r]);
      }
      m.color(i % 2 ? '#6f9a55' : '#84a95e');
      for (let k = 2; k < pts.length; k++) m.sheet([pts[0], pts[k], pts[k - 1]]);
      if (i === 0) m.color('pink').loft([{ p: [x, 0.02, z], r: 0.03 }, { p: [x, 0.09, z], r: 0.1 }], { sides: 6, cap: false }).color('yellow').blob([x, 0.06, z], 0.035, { detail: 0 });
    }
  },
};

function leaf(m, [x, y, z], s, c) {
  const a = m.r(3.14);
  const tilt = m.r(0.02);
  const p = (r, b, dy) => [x + Math.cos(a + b) * r * s, y + dy + tilt, z + Math.sin(a + b) * r * s];
  m.color(c, 0.12).sheet([p(1, 0, 0.01), p(0.6, 1.3, 0.02), p(0.9, 3.14, 0), p(0.6, -1.3, 0.015)]);
}

// Only near the crater, and wherever a creature has been.
const ODD = {
  fungus(m) {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const d = 0.09 + i * 0.075;
      const h = 0.16 + m.rng.next() * 0.4;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const c = i % 3 === 0 ? 'growthPurple' : 'growthTeal';
      m.color(shade(c, 0.6)).stick([[x, -0.05, z], [x + m.r(0.05), h, z + m.r(0.05)]], 0.035, 0.022, { sides: 4, cap: false });
      m.loft([{ p: [x, h - 0.03, z], r: 0.11, c: 'glowTeal', glow: 0.75 }, { p: [x, h + 0.01, z], r: 0.13, c }, { p: [x, h + 0.09, z], r: 0.03, c: mix(c, 'white', 0.2) }], { sides: 7 });
    }
  },
  tendrils(m) {
    m.wind(sway(0.25));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + m.r(0.3);
      const h = 0.75 + m.r(0.3);
      const pts = Array.from({ length: 5 }, (_, k) => {
        const t = k / 4;
        const r = 0.1 + t * 0.32 + Math.sin(t * 5 + i) * 0.06;
        return [Math.cos(a + t * 1.2) * r, t * h - 0.05 - t * t * 0.18, Math.sin(a + t * 1.2) * r];
      });
      m.color(i % 2 ? 'growthPurple' : 'growthDark').stick(pts, 0.045, 0.014, { sides: 4, cap: false });
      m.color('glowTeal').emit(1.4).blob(pts[4], 0.045, { detail: 0 }).emit(0);
    }
  },
  crystal(m) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7;
      const h = (i === 0 ? 1.15 : 0.5) + m.r(0.15);
      const d = i === 0 ? 0 : 0.26;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const lean = i === 0 ? 0.06 : 0.24;
      m.loft([
        { p: [x, -0.1, z], r: 0.12, c: 'growthDark' }, { p: [x + Math.cos(a) * lean * 0.7, h * 0.72, z + Math.sin(a) * lean * 0.7], r: 0.13, c: 'growthPurple', glow: 0.35 },
        { p: [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean], r: 0.012, c: 'glowPurple', glow: 1.1 },
      ], { sides: 5, rough: 0.08 });
    }
  },
};

export const PLANTS = { ...BUSHES, ...FLOOR, ...ODD };

export function plantGeometry(name) {
  const m = new Mesher(name.length * 77 + name.charCodeAt(0));
  PLANTS[name](m);
  return m.build();
}

// Loose rocks. variant changes the shape.
export function rockGeometry(variant) {
  const m = new Mesher(variant * 13 + 5);
  // The fourth one lies near the crater, where the moss has another colour.
  const c = variant === 3 ? '#6b6078' : variant % 2 ? 'rockCool' : 'rock';
  m.color(c, 0.07).blob([0, 0.28, 0], [1, 0.78, 0.92], { detail: 1, lump: 0.16, shadeY: 0.32, top: mix(c, variant === 3 ? 'growthTeal' : 'moss', variant === 3 ? 0.4 : 0.75) });
  if (variant > 0) m.color(c).blob([0.72, 0.05, 0.5], [0.42, 0.34, 0.36], { detail: 0, lump: 0.15, shadeY: 0.3 });
  return m.build();
}
