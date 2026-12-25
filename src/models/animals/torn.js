import { ANIMALS } from '../../data/animals.js';
import { Mesher } from '../mesher.js';

// What something with bigger teeth has left of an animal: both flanks torn open and the ribs
// showing. With blood turned off it was stuffed with leaves all along.

const LEAVES = ['#c8622d', '#d99a3a', '#8f5a34', '#b5483a', '#a9803c'];
const CORNERS = 11;

// The same model with the wounds added to it. Every animal has a bone called body.
export function tearOpen(spec, type, bloody) {
  const { body: [y, z, r] } = ANIMALS[type];
  return {
    ...spec,
    draw(m, b, look) {
      spec.draw(m, b, look);
      const skin = flank(m, y, z, r);
      m.bone(b.body);
      for (const side of [1, -1]) wound(m, { y: y + r * 0.02, z: z - r * 0.08, long: r * 0.62, high: r * 0.46, side, skin, bloody });
    },
  };
}

// How far out the hide is on one side of the body, at a height and a length.
function flank(m, y0, z0, r) {
  const p = m.pos;
  const faces = [];
  for (let i = 0; i < p.length; i += 9) {
    const near = [0, 3, 6].some((k) => Math.abs(p[i + k + 1] - y0) < r && Math.abs(p[i + k + 2] - z0) < r);
    if (near) faces.push(i);
  }
  return (side, y, z) => {
    let best = 0;
    for (const i of faces) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9);
      const det = (by - cy) * (az - cz) + (cz - bz) * (ay - cy);
      if (Math.abs(det) < 1e-9) continue;
      const u = ((by - cy) * (z - cz) + (cz - bz) * (y - cy)) / det;
      const v = ((cy - ay) * (z - cz) + (az - cz) * (y - cy)) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      best = Math.max(best, side * (u * ax + v * bx + (1 - u - v) * cx));
    }
    return best;
  };
}

function wound(m, { y, z, long, high, side, skin, bloody }) {
  const thick = long * 0.05;
  const at = (a, k, lift) => {
    const [py, pz] = [y + Math.sin(a) * high * k, z + Math.cos(a) * long * k];
    return [side * (Math.max(skin(side, py, pz), skin(side, y, z) * 0.35) + lift), py, pz];
  };
  const ring = (k, lift, rough) => Array.from({ length: CORNERS }, (_, i) => at((i / CORNERS) * Math.PI * 2, k * (1 + m.r(rough)), lift));
  const rim = ring(1, thick * 0.4, 0.17);
  const lip = ring(0.78, thick * 1.9, 0.12);
  const deep = ring(0.62, thick * 0.9, 0.08);
  const middle = at(0, 0, thick * 0.9);
  const face = (a, b, c) => (side > 0 ? m.tri(a, c, b) : m.tri(a, b, c));
  for (let i = 0; i < CORNERS; i++) {
    const j = (i + 1) % CORNERS;
    m.color(bloody ? (i % 3 ? 'meat' : 'blood') : LEAVES[i % LEAVES.length], 0.1);
    face(rim[i], rim[j], lip[j]);
    face(rim[i], lip[j], lip[i]);
    m.color(bloody ? 'meatDark' : '#6d4a30', 0.1);
    face(lip[i], lip[j], deep[j]);
    face(lip[i], deep[j], deep[i]);
    m.color(bloody ? '#5e1f1f' : '#3d2a1e', 0.08);
    face(deep[i], deep[j], middle);
  }
  if (bloody) ribs(m, { y, z, long, high, at: (py, pz, lift) => [side * (skin(side, py, pz) + lift), py, pz], thick });
  else stuffing(m, at, long, thick);
}

function ribs(m, { y, z, long, high, at, thick }) {
  for (const k of [-0.42, -0.14, 0.14, 0.4]) {
    const reach = high * Math.sqrt(1 - (k * 1.3) ** 2) * 0.8;
    const from = z + k * long;
    m.color('bone', 0.07).stick([1, 0.35, -0.3, -0.85].map((h, i) => at(y + h * reach, from - i * long * 0.035, thick * (i % 3 ? 1.9 : 0.8))), long * 0.05, long * 0.036, { rough: 0.12 });
  }
  for (const [k, h] of [[-0.55, -0.62], [0.1, -0.85], [0.52, -0.5]]) {
    m.color(k > 0.3 ? 'meatDark' : 'meat', 0.1).blob(at(y + h * high, z + k * long, thick), [long * 0.1, long * 0.13, long * 0.16], { detail: 0, lump: 0.25 });
  }
}

function stuffing(m, at, long, thick) {
  for (let i = 0; i < 17; i++) {
    const [x, y, z] = at(i * 2.4, 0.12 + (i % 6) * 0.15, thick * (1.2 + (i % 3)));
    m.color(LEAVES[i % LEAVES.length], 0.1).at([x, y, z], [m.r(1.4), m.r(3), m.r(1.4)], long * 0.2, () => leaf(m));
  }
}

const leaf = (m) => m.sheet([[0, 0, -1], [0.55, 0.08, -0.1], [0, 0, 1], [-0.55, 0.08, -0.1]]);

// What lies around it on the ground, in the coordinates of the world.
export function litter(x0, z0, height, r, bloody) {
  const m = new Mesher(Math.round(x0 * 7 + z0 * 13));
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + m.r(0.4);
    const d = r * (0.75 + (i % 5) * 0.32 + m.r(0.12));
    const [x, z] = [x0 + Math.cos(a) * d, z0 + Math.sin(a) * d];
    const y = height(x, z);
    const s = r * (0.1 + 0.09 * m.rng.next());
    if (!bloody) m.color(LEAVES[i % LEAVES.length], 0.1).at([x, y + 0.03, z], [m.r(0.35), a, m.r(0.35)], s * 1.5, () => leaf(m));
    else if (i % 3 === 0) m.color('blood', 0.08).blob([x, y + 0.004, z], [s * 2.1, 0.014, s * 1.5], { detail: 0, lump: 0.3 });
    else m.color(i % 4 === 1 ? 'meatDark' : 'meat', 0.12).blob([x, y + s * 0.4, z], [s, s * 0.7, s * 0.8], { detail: 0, lump: 0.3 });
  }
  if (bloody) m.color('bone', 0.06).stick([[x0 + r * 1.1, height(x0 + r * 1.1, z0) + 0.05, z0 - r * 0.3], [x0 + r * 1.5, height(x0 + r * 1.5, z0) + 0.06, z0 + r * 0.2]], r * 0.06, r * 0.05, { rough: 0.15 });
  return m.build();
}
