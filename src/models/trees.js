import { Mesher } from './mesher.js';
import { mix, rgb, shade } from './palette.js';

// Eight kinds of trees. detail: 0 near, 1 middle distance, 2 far away (also used for shadows).
// About nine metres tall at scale 1, with the root collar at y = 0.

const TAU = Math.PI * 2;
const sway = (from, to, most) => (x, y, z) => Math.max(0, Math.min(1, (y - from) / (to - from))) ** 1.4 * most + Math.hypot(x, z) * 0.012;

function trunk(m, points, r0, r1, detail, c0 = 'barkDark', c1 = 'bark') {
  const n = points.length - 1;
  const sides = detail === 0 ? 7 : detail === 1 ? 5 : 3;
  const rings = points.map((p, i) => {
    const t = i / n;
    const flare = i === 0 ? 1.65 : i === 1 && n > 3 ? 1.08 : 1;
    return { p, r: (r0 + (r1 - r0) * t) * flare, c: mix(c0, c1, t) };
  });
  m.loft(rings, { sides, rough: detail === 0 ? 0.09 : 0.03, cap: false });
  if (detail === 0) roots(m, r0, c0);
}

function roots(m, r, c) {
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + m.r(0.5);
    const d = [Math.cos(a), Math.sin(a)];
    const len = r * (2.4 + m.r(0.6));
    m.color(c).stick([[d[0] * r * 0.6, r * 1.3, d[1] * r * 0.6], [d[0] * len * 0.6, r * 0.42, d[1] * len * 0.6], [d[0] * len, -0.12, d[1] * len]], r * 0.42, r * 0.16, { sides: 4, cap: false });
  }
}

const bend = (m, height, n, lean) => {
  const a = m.r(3.14);
  const b = m.r(3.14);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [Math.cos(a) * lean * t * t + Math.cos(b) * lean * 0.35 * Math.sin(t * 5), i === 0 ? -0.25 : t * height, Math.sin(a) * lean * t * t + Math.sin(b) * lean * 0.35 * Math.sin(t * 5)];
  });
};

// One ragged skirt of a spruce: a cone whose hem goes up and down.
function skirt(m, [x, y, z], r, h, points, c, tip, dark) {
  const turn = m.r(3);
  const hem = [];
  const n = points * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + turn;
    const out = i & 1 ? 0.68 : 1;
    const k = r * out * (1 + m.r(0.1));
    hem.push([x + Math.cos(a) * k, y - (i & 1 ? 0 : h * 0.2) + m.r(h * 0.05), z + Math.sin(a) * k]);
  }
  const top = [x + m.r(0.05), y + h, z + m.r(0.05)];
  const under = [x, y + h * 0.28, z];
  for (let i = 0; i < n; i++) {
    const p = hem[i];
    const q = hem[(i + 1) % n];
    const col = mix(c, tip, 0.25 + 0.5 * m.rng.next());
    p.col = mix(c, tip, i & 1 ? 0.1 : 0.7);
    q.col = mix(c, tip, i & 1 ? 0.7 : 0.1);
    top.col = mix(c, tip, 0.3);
    m.tri(top, q, p, col);
    m.tri(under, { ...p, col: undefined, length: 3 }, { ...q, col: undefined, length: 3 }, dark);
  }
}

function spruce(m, detail, variant) {
  const height = 9.6 + variant * 1.6;
  const tiers = detail === 0 ? 7 : detail === 1 ? 5 : 3;
  const points = detail === 0 ? 6 : detail === 1 ? 4 : 3;
  const line = bend(m, height * 0.92, detail === 0 ? 4 : 2, 0.35);
  trunk(m, line, 0.27, 0.06, detail, 'barkDark', 'bark');
  m.wind(sway(1.5, height, 0.34));
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 1.35 + (height - 2.5) * t ** 0.94;
    const r = (2.35 - 1.85 * t) * (1 + (variant ? -0.1 : 0.06));
    const h = (height * 0.34) * (1 - t * 0.42) * (tiers < 5 ? 1.35 : 1);
    const at = pointOn(line, y / (height * 0.92));
    const c = mix('spruce', '#3c6358', 0.6 * (1 - t));
    skirt(m, [at[0], y, at[2]], r, h, points, c, 'spruceTip', shade(c, 0.42));
  }
  m.wind(0);
}

function pointOn(line, t) {
  const f = Math.max(0, Math.min(0.999, t)) * (line.length - 1);
  const i = Math.floor(f);
  const k = f - i;
  return line[i].map((v, a) => v + (line[i + 1][a] - v) * k);
}

// A clump of leaves: light on top, dark and flat underneath.
function clump(m, p, r, detail, c, top, squash = 0.35) {
  m.color(c, 0.07).blob(p, r, { detail: detail === 0 ? 1 : 0, lump: detail === 0 ? 0.13 : 0.06, shadeY: 0.5, top, squash });
}

function pine(m, detail, variant) {
  const height = 9.4 + variant * 1.4;
  const line = bend(m, height * 0.92, detail === 0 ? 5 : 2, 1.0);
  trunk(m, line, 0.28, 0.1, detail, 'barkDark', 'barkRed');
  const n = detail === 0 ? 6 : detail === 1 ? 5 : 3;
  m.wind(sway(3, height, 0.26));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const from = pointOn(line, 0.56 + t * 0.44);
    const a = i * 2.4 + variant + m.r(0.4);
    const reach = (i === n - 1 ? 0.1 : 1.75) * (1 - t * 0.35) * (1 + m.r(0.15));
    const to = [from[0] + Math.cos(a) * reach, from[1] + 0.55 + t * 0.5, from[2] + Math.sin(a) * reach];
    if (detail === 0 && i < n - 1) m.color('barkRed').stick([from, [(from[0] + to[0]) / 2, from[1] + 0.12, (from[2] + to[2]) / 2], to], 0.09, 0.05, { sides: 4, cap: false });
    const r = (1.62 - t * 0.35) * (detail === 2 ? 1.4 : 1);
    clump(m, to, [r, r * 0.66, r * 0.94], detail, mix('pine', '#54703f', m.rng.next() * 0.6), '#8f9f5c', 0.42);
  }
  m.wind(0);
}

function birch(m, detail, variant) {
  const height = 8.6 + variant * 1.2;
  const line = bend(m, height * 0.9, detail === 0 ? 6 : 2, 1.25);
  const n = line.length - 1;
  const sides = detail === 0 ? 6 : detail === 1 ? 4 : 3;
  const from = m.col.length;
  m.loft(line.map((p, i) => ({ p, r: (0.17 - 0.12 * (i / n)) * (i === 0 ? 1.5 : 1), c: 'birch' })), { sides, rough: 0.05, cap: false });
  if (detail === 0) markBirch(m, from);
  const leaves = variant ? ['birchGold', '#ecc968'] : ['birchLeaf', '#d8cf72'];
  m.wind(sway(2, height, 0.42));
  const k = detail === 0 ? 7 : detail === 1 ? 5 : 3;
  for (let i = 0; i < k; i++) {
    const t = i / (k - 1);
    const at = pointOn(line, 0.42 + t * 0.6);
    const a = i * 2.2 + variant * 2;
    const reach = 0.62 * Math.sin(Math.PI * (0.25 + t * 0.7));
    const p = [at[0] + Math.cos(a) * reach, at[1] + 0.25, at[2] + Math.sin(a) * reach];
    if (detail === 0) m.color('birch').stick([at, [(at[0] + p[0]) / 2, at[1] + 0.3, (at[2] + p[2]) / 2], p], 0.05, 0.02, { sides: 3, cap: false });
    const r = (1.36 - Math.abs(t - 0.35) * 0.85) * (detail === 2 ? 1.3 : 1);
    clump(m, p, [r * 0.95, r * 1.02, r * 0.95], detail, mix(leaves[0], shade(leaves[0], 0.8), m.rng.next()), leaves[1]);
  }
  m.wind(0);
}

// Dark eyes and scars on white bark.
function markBirch(m, from) {
  const mark = rgb('birchMark');
  for (let i = from; i < m.col.length; i += 9) {
    if (m.rng.next() > 0.13) continue;
    for (let k = 0; k < 9; k += 3) m.col.splice(i + k, 3, ...mark);
  }
}

function broad(m, detail, variant, { height, girth, spread, leaf, top, bark = ['barkDark', 'bark'], n = 7, lift = 0.44 }) {
  const line = bend(m, height * 0.58, detail === 0 ? 4 : 2, 0.7);
  trunk(m, line, girth, girth * 0.55, detail, bark[0], bark[1]);
  const head = line[line.length - 1];
  const count = detail === 0 ? n : detail === 1 ? Math.ceil(n * 0.7) : 3;
  const crown = [];
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    const a = i * 2.4 + variant * 1.3 + m.r(0.35);
    const ring = Math.sqrt(Math.max(0, 1 - (t * 1.6 - 0.6) ** 2));
    crown.push([head[0] + Math.cos(a) * spread * ring * 0.72, height * lift + t * height * 0.42, head[2] + Math.sin(a) * spread * ring * 0.72, 1 - t * 0.28]);
  }
  if (detail === 0) {
    for (const [x, y, z] of crown.slice(0, Math.min(5, count))) {
      const from = pointOn(line, 0.62 + m.rng.next() * 0.3);
      m.color(bark[1]).stick([from, [(from[0] + x) / 2, (from[1] + y) / 2 - 0.1, (from[2] + z) / 2], [x, y, z]], girth * 0.42, girth * 0.16, { sides: 5, cap: false });
    }
  }
  m.wind(sway(height * 0.35, height, 0.24));
  for (const [x, y, z, k] of crown) {
    const r = spread * 0.62 * k * (1 + m.r(0.12)) * (detail === 2 ? 1.34 : detail === 1 ? 1.12 : 1);
    clump(m, [x, y, z], [r, r * 0.86, r], detail, mix(leaf, shade(leaf, 0.78), m.rng.next() * 0.8), top);
  }
  m.wind(0);
}

const oak = (m, detail, variant) => broad(m, detail, variant, { height: 8.8 + variant, girth: 0.44, spread: 2.9, leaf: variant ? 'oakDark' : 'oak', top: '#a9b45f', n: 9, bark: ['barkDark', 'barkGrey'] });

const maple = (m, detail, variant) => broad(m, detail, variant, {
  height: 8.2 + variant * 0.9, girth: 0.28, spread: 2.25, leaf: variant ? 'mapleRed' : 'maple', top: variant ? '#dc7a45' : 'mapleGold', n: 8, lift: 0.4,
});

function willow(m, detail, variant) {
  const height = 7.4 + variant * 0.8;
  const line = bend(m, height * 0.62, detail === 0 ? 5 : 2, 1.7);
  trunk(m, line, 0.44, 0.24, detail, 'barkDark', 'barkGrey');
  const [hx, hy, hz] = line[line.length - 1];
  m.wind(sway(0.8, height, 0.5));
  clump(m, [hx, hy + 0.7, hz], [2.5, 1.25, 2.4], detail, 'willow', '#b5c172', 0.6);
  const n = detail === 0 ? 15 : detail === 1 ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + m.r(0.15);
    const r = 2.25 + m.r(0.3);
    const long = hy * (0.62 + m.r(0.16));
    const w = (TAU / n) * r * 0.62;
    const px = [-Math.sin(a) * w, Math.cos(a) * w];
    const p = (k, y, s) => [hx + Math.cos(a) * r * k + px[0] * s, hy + 0.75 - y, hz + Math.sin(a) * r * k + px[1] * s];
    const c = mix('willow', '#74894a', m.rng.next() * 0.8);
    m.jitter = 0.05;
    m.sheet([p(0.8, -0.2, -0.8), p(0.8, -0.2, 0.8), p(1.14, long * 0.45, 0.62), p(1.14, long * 0.45, -0.62)], c, shade(c, 0.62));
    m.sheet([p(1.14, long * 0.45, -0.62), p(1.14, long * 0.45, 0.62), p(1.16, long, m.r(0.3))], shade(c, 1.08), shade(c, 0.6));
  }
  m.wind(0);
}

function bough(m, from, dir, len, r, depth, detail) {
  const mid = from.map((v, i) => v + dir[i] * len * 0.5 + m.r(len * 0.09));
  const end = from.map((v, i) => v + dir[i] * len + (i === 1 ? len * 0.12 : 0));
  m.stick([from, mid, end], r, r * 0.4, { sides: detail === 0 ? 5 : 3, cap: false, rough: 0.1 });
  if (depth <= 0) return;
  for (let i = 0; i < 2; i++) {
    const d = [dir[0] + m.r(0.9), dir[1] * 0.6 + 0.35 + m.r(0.3), dir[2] + m.r(0.9)];
    const k = Math.hypot(...d);
    bough(m, i ? mid : end, d.map((v) => v / k), len * (0.62 + m.r(0.1)), r * 0.5, depth - 1, detail);
  }
}

function dead(m, detail, variant) {
  const line = bend(m, 6.2 + variant * 1.2, detail === 2 ? 2 : 5, 1.5);
  trunk(m, line, 0.27, 0.07, detail, 'barkDark', 'dead');
  m.color('dead');
  const n = detail === 2 ? 2 : 5;
  for (let i = 0; i < n; i++) {
    const a = i * 2.5 + variant + m.r(0.4);
    bough(m, pointOn(line, 0.42 + (i / n) * 0.52), [Math.cos(a) * 0.86, 0.5, Math.sin(a) * 0.86], 1.7 - i * 0.18, 0.1, detail === 0 ? 2 : detail === 1 ? 1 : 0, detail);
  }
}

// Near the crater: trunks that lost their way up, caps instead of leaves, and things that glow.
function strange(m, detail, variant) {
  const h = 6.6 + variant * 1.3;
  const n = detail === 0 ? 9 : detail === 1 ? 5 : 3;
  const line = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = t * (variant ? -5.2 : 4.6) + 1;
    const r = Math.sin(t * Math.PI) * 0.95 + t * 0.8;
    return [Math.cos(a) * r - Math.cos(1) * 0, i === 0 ? -0.25 : t * h, Math.sin(a) * r];
  });
  line[0][0] = line[1][0] * 0.6;
  line[0][2] = line[1][2] * 0.6;
  trunk(m, line, 0.32, 0.12, detail, '#4a3f58', '#6d5f86');
  const caps = detail === 0 ? 5 : detail === 1 ? 4 : 2;
  m.wind(sway(1, h, 0.16));
  for (let i = 0; i < caps; i++) {
    const t = 1 - i * 0.17;
    const at = pointOn(line, t);
    const a = i * 2.5 + variant;
    const reach = i === 0 ? 0 : 1.2;
    const p = [at[0] + Math.cos(a) * reach, at[1] + 0.1, at[2] + Math.sin(a) * reach];
    if (i && detail < 2) m.color('#6d5f86').stick([at, [(at[0] + p[0]) / 2, at[1] - 0.12, (at[2] + p[2]) / 2], p], 0.09, 0.07, { sides: 4, cap: false });
    const r = (i === 0 ? 2.1 : 1.25) * (1 + m.r(0.14));
    const c = i % 2 ? 'growthPurple' : 'growthTeal';
    const sides = detail === 0 ? 9 : detail === 1 ? 7 : 5;
    m.loft([
      { p: [p[0], p[1] - 0.18, p[2]], r: r * 0.86, c: shade(c, 0.5), glow: detail === 2 ? 0.05 : 0.22 },
      { p: [p[0], p[1] - 0.05, p[2]], r, c },
      { p: [p[0], p[1] + r * 0.3, p[2]], r: r * 0.68, c },
      { p: [p[0], p[1] + r * 0.46, p[2]], r: r * 0.14, c: mix(c, 'white', 0.18) },
    ], { sides, rough: 0.07, ref: [0, 0, 1] });
    if (detail === 0) {
      for (let k = 0; k < 5; k++) {
        const b = m.r(3.14);
        m.color('glowTeal').emit(1.6).blob([p[0] + Math.cos(b) * r * 0.6, p[1] + r * 0.27, p[2] + Math.sin(b) * r * 0.6], 0.07, { detail: 0 }).emit(0);
      }
    }
  }
  m.wind(0);
}

const KINDS = [spruce, pine, birch, oak, maple, willow, dead, strange];
export const TREE_VARIANTS = 2;

export function treeGeometry(kind, variant, detail) {
  const m = new Mesher(kind * 31 + variant * 7 + 3);
  m.jitter = 0.06;
  KINDS[kind](m, detail, variant);
  return m.build();
}
