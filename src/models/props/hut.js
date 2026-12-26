import { mix, shade } from '../palette.js';

// Uncle Rade's hut, inside and out. The rules know its walls from props.js, so walls, floor
// and counter must stay where they are. Everything else leans.

const FLOOR = 0.18;
const RIDGE = 4.75; // the top of the roof, which falls by PITCH for every metre and sags in the middle
const PITCH = 0.494;
const EAVES = 3.95;
const WOODS = ['#8a7257', '#7b654d', '#957c60', '#6f5b47', '#83705a'];

export function hut(m) {
  walls(m);
  roof(m);
  porch(m);
  counter(m);
  backroom(m);
  shopWall(m);
  workbench(m);
  loft(m);
  outsideClutter(m);
}

// One wall of upright boards between two points, with holes for a door or windows. A board on
// the edge of a hole is sawn along it.
function boards(m, [x0, z0], [x1, z1], top, out, holes = []) {
  const long = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.round(long / 0.34);
  const ux = (x1 - x0) / long;
  const uz = (z1 - z0) / long;
  const yaw = Math.atan2(-uz, ux);
  const saw = holes.flatMap((h) => [h.from, h.to]);
  for (let i = 0; i < n; i++) {
    const [from, to] = [(i / n) * long, ((i + 1) / n) * long];
    const high = top((i + 0.5) / n) + m.r(0.05);
    const off = m.r(0.02);
    const lean = m.r(0.012);
    const edges = [from, ...saw.filter((s) => s > from + 0.02 && s < to - 0.02).sort((a, b) => a - b), to];
    m.color(WOODS[(i * 7 + Math.round(long)) % WOODS.length], 0.07);
    for (let k = 1; k < edges.length; k++) {
      const w = edges[k] - edges[k - 1];
      const t = edges[k - 1] + w / 2;
      for (const [a, b] of cut([[-0.35, high]], holes.filter((h) => t > h.from && t < h.to))) {
        m.at([x0 + ux * t + out[0] * off, 0, z0 + uz * t + out[1] * off], [0, yaw, lean], 1, () => m.box([0, (a + b) / 2, 0], [w - 0.01, b - a, 0.1], { rough: 0.015 }));
      }
    }
  }
}

const cut = (spans, holes) => holes.reduce((list, h) => list.flatMap(([a, b]) => [[a, Math.min(b, h.y0)], [Math.max(a, h.y1), b]].filter(([p, q]) => q - p > 0.05)), spans);

function walls(m) {
  m.color('#5d4c3c', 0.05).box([0, FLOOR - 0.12, 0], [8.2, 0.24, 6.6], { rough: 0.004 });
  for (let i = 0; i < 12; i++) m.color(i % 2 ? '#86694c' : '#7c6147', 0.06).box([-3.67 + i * 0.667, FLOOR - 0.005, 0], [0.65, 0.02, 6.2], { rough: 0.003 });
  const high = 3.0;
  boards(m, [-4, 3.15], [4, 3.15], () => high, [0, 1], [{ from: 1.85, to: 2.85, y0: -1, y1: 2.5 }, { from: 4.5, to: 6.6, y0: 1.15, y1: 2.15 }]);
  boards(m, [4, -3.15], [-4, -3.15], () => high, [0, -1], [{ from: 1.5, to: 2.7, y0: 1.3, y1: 2.1 }]);
  const gable = (t) => RIDGE - 0.14 - PITCH * 3.15 * Math.abs(t * 2 - 1);
  boards(m, [-3.95, -3.15], [-3.95, 3.15], gable, [-1, 0], [{ from: 2.5, to: 3.8, y0: 1.2, y1: 2.15 }]);
  boards(m, [3.95, 3.15], [3.95, -3.15], gable, [1, 0]);
  // Corner posts, a beam on top of the long walls, door frame, window frames.
  m.color('#5b4836', 0.08);
  for (const z of [-3.12, 3.12]) m.stick([[-4.1, 3.04, z], [0, 2.98, z], [4.1, 3.05, z]], 0.1, 0.1, { sides: 6, rough: 0.05 });
  for (const [x, z] of [[-4, 3.2], [4, 3.2], [-4, -3.2], [4, -3.2]]) m.stick([[x, -0.5, z], [x + m.r(0.08), 3.1, z]], 0.14, 0.12, { sides: 6, rough: 0.07 });
  m.box([-2.2, 1.3, 3.2], [0.14, 2.75, 0.2]).box([-1.1, 1.3, 3.2], [0.14, 2.75, 0.2]).at([-1.65, 2.62, 3.22], [0, 0, 0.03], 1, () => m.box([0, 0, 0], [1.5, 0.16, 0.24]));
  // Each window has one frame outside and one inside.
  for (const [at, yaw, w, h] of [
    [[1.55, 1.65, 3.2], 0, 2.1, 1], [[1.55, 1.65, 3.08], Math.PI, 2.1, 1], [[1.9, 1.7, -3.2], Math.PI, 1.2, 0.8], [[1.9, 1.7, -3.08], 0, 1.2, 0.8],
    [[-4.02, 1.68, 0], -Math.PI / 2, 1.3, 0.95], [[-3.88, 1.68, 0], Math.PI / 2, 1.3, 0.95],
  ]) frame(m, at, yaw, w, h);
}

function frame(m, at, yaw, w, h) {
  m.at(at, [0, yaw, 0], 1, () => {
    m.color('#5b4836', 0.07);
    m.box([0, h / 2 + 0.05, 0.02], [w + 0.24, 0.12, 0.16]).box([0, -h / 2 - 0.05, 0.04], [w + 0.3, 0.12, 0.24]).box([-w / 2 - 0.05, 0, 0.02], [0.11, h, 0.16]).box([w / 2 + 0.05, 0, 0.02], [0.11, h, 0.16]);
    m.box([0, 0, 0.02], [0.06, h, 0.06]).box([0, 0.02, 0.02], [w, 0.05, 0.06]);
  });
}

// The panes glow on their own dial, see scenery.js: he turns his lamp off at night. From inside
// they are plain glass.
export function hutWindows(m) {
  const pane = (x, y, z, yaw, w, h) => m.at([x, y, z], [0, yaw, 0], 1, () => {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const out = [[0, 0, 0], [(sx * w) / 2, 0, 0], [(sx * w) / 2, (sy * h) / 2, 0], [0, (sy * h) / 2, 0]];
      if (sx * sy < 0) out.reverse();
      m.color('#ffc873', 0.1).emit(1).poly(out);
      m.color('#b4cdd0', 0.05).emit(0).poly(out.reverse());
    }
  });
  pane(1.55, 1.65, 3.14, 0, 2.1, 1.0);
  pane(1.9, 1.7, -3.14, Math.PI, 1.2, 0.8);
  pane(-3.95, 1.68, 0.0, -Math.PI / 2, 1.3, 0.95);
}

const sag = (x) => 0.16 * (1 - (x / 4.6) ** 2);

// A deck on rafters, shingles on the deck, and a board along each gable that hides their ends.
function roof(m) {
  const slope = Math.atan(PITCH);
  const down = Math.hypot(EAVES, EAVES * PITCH);
  for (const s of [-1, 1]) {
    const under = (x, z, up) => [x, RIDGE - sag(x) - PITCH * z + up, s * z];
    m.color('#5a4838', 0.05).shell([-4.5, -2.4, 0, 2.4, 4.5].map((x) => [under(x, 0, 0.03), under(x, EAVES - 0.05, 0.03), under(x, EAVES - 0.05, -0.05), under(x, 0, -0.05)]));
    m.color('#6b543f', 0.08);
    for (const x of [-3.3, -1.95, -0.6, 0.75, 2.05, 3.35]) m.at(under(x, EAVES / 2, -0.1), [s * slope, 0, 0], 1, () => m.box([0, 0, 0], [0.11, 0.13, down - 0.1], { rough: 0.01 }));
    for (const x of [-4.62, 4.66]) m.color('#6d5a49', 0.06).at([x, RIDGE - (EAVES * PITCH) / 2 + 0.01, (s * EAVES) / 2 + s * 0.05], [s * slope, 0, 0], 1, () => m.box([0, 0, 0], [0.07, 0.27, down + 0.14], { rough: 0.012 }));
    for (let row = 0; row < 6; row++) {
      const t0 = row / 6;
      const t1 = (row + 1) / 6 + 0.04;
      const n = 11;
      for (let i = 0; i < n; i++) {
        const x0 = -4.6 + (i / n) * 9.2 + (row % 2) * 0.12;
        const x1 = x0 + 0.82;
        const at = (x, t, up) => [x, RIDGE - sag(x) - t * EAVES * PITCH + up + 0.02 * Math.sin(i * 3 + row), s * (0.02 + t * EAVES)];
        const k = 0.8 + ((i * 7 + row * 5) % 9) * 0.045;
        m.color(mix(shade('#6d5a49', k), 'moss', ((i * 3 + row * 7) % 5) * 0.13), 0.06);
        const drop = m.r(0.05);
        m.quad(...order(s, at(x0, t0, 0.05), at(x1, t0, 0.05), at(x1, t1 + drop, 0.1), at(x0, t1 + drop, 0.1)));
        m.quad(...order(-s, at(x0, t1 + drop, 0.03), at(x1, t1 + drop, 0.03), at(x1, t1 + drop, 0.1), at(x0, t1 + drop, 0.1)).reverse());
      }
    }
  }
  m.color('#5b4836', 0.08).stick([[-4.75, RIDGE + 0.08, 0], [0, RIDGE - 0.07, 0.02], [4.75, RIDGE + 0.1, 0]], 0.12, 0.12, { sides: 6, rough: 0.07 });
  // A stove pipe that has been repaired with optimism.
  m.color('metalDark', 0.08).stick([[2.6, 3.0, -1.6], [2.62, 5.0, -1.6]], 0.13, 0.13, { sides: 7 }).stick([[2.62, 4.95, -1.6], [2.85, 5.35, -1.5], [2.8, 5.75, -1.5]], 0.14, 0.13, { sides: 7 });
  m.color('rust', 0.09).lathe([[0.26, 0], [0.05, 0.16]], { sides: 7, at: [2.8, 5.86, -1.5] });
  m.color('metal', 0.05).loft([{ p: [2.62, 4.72, -1.6], r: 0.15 }, { p: [2.62, 4.86, -1.6], r: 0.15 }], { sides: 7, ref: [0, 0, 1] });
}

const order = (s, a, b, c, d) => (s > 0 ? [a, d, c, b] : [a, b, c, d]);

function porch(m) {
  for (let i = 0; i < 5; i++) m.color(i % 2 ? '#86694c' : '#76603f', 0.08).at([-2.55 + i * 0.45, 0.06, 4.0], [0, m.r(0.02), 0], 1, () => m.box([0, 0, 0], [0.42, 0.07, 1.42], { rough: 0.02 }));
  m.color('#5b4836', 0.08);
  for (const x of [-2.72, -0.6]) m.stick([[x, -0.5, 4.62], [x + 0.04, 1.5, 4.64], [x - 0.05, 2.5, 4.5]], 0.075, 0.06, { sides: 6, rough: 0.08 });
  for (let i = 0; i < 6; i++) m.color(i % 2 ? '#6d5a49' : '#7a6854', 0.07).at([-2.75 + i * 0.44, 2.62 - i * 0.012, 3.95], [0.24, 0, 0.02], 1, () => m.box([0, 0, 0], [0.43, 0.06, 1.7], { rough: 0.02 }));
  // A string of odd things hangs from the porch: bones, spoons, a small bell.
  const hang = [['bone', -2.35], ['metal', -2.0], ['bone', -1.25], ['brass', -0.9]];
  for (const [c, x] of hang) {
    m.color('tan', 0.02).stick([[x, 2.42, 4.62], [x, 2.1, 4.62]], 0.006, 0.006, { sides: 3 });
    m.color(c, 0.06).stick([[x, 2.12, 4.62], [x + 0.02, 1.88, 4.62]], 0.018, 0.028, { sides: 5 });
  }
}

function counter(m) {
  for (let i = 0; i < 9; i++) m.color(WOODS[i % 5], 0.06).box([-3.6 + i * 0.6, 0.68, -0.13], [0.58, 1.0, 0.06], { rough: 0.015 });
  m.color('#a07c55', 0.05).box([-1.2, 1.18, -0.45], [5.42, 0.08, 0.78], { rough: 0.006, side: '#7f6142' });
  m.color('#6f5b47', 0.06).box([1.55, 0.68, -1.85], [0.2, 1.0, 2.6]).box([1.55, 1.18, -1.85], [0.32, 0.08, 2.7], { top: '#a07c55' });
  // Scales, a jar of something, the till and the open story book at the end.
  m.color('brass', 0.06).stick([[-3.4, 1.22, -0.6], [-3.4, 1.66, -0.6]], 0.03, 0.02, { sides: 6 }).stick([[-3.7, 1.62, -0.6], [-3.1, 1.68, -0.6]], 0.014, 0.014, { sides: 4 }).lathe([[0.13, 0], [0.09, 0.03]], { sides: 8, at: [-3.4, 1.22, -0.6] });
  for (const [x, y] of [[-3.7, 1.4], [-3.1, 1.46]]) {
    m.lathe([[0.03, 0], [0.12, 0.04]], { sides: 8, at: [x, y, -0.6] });
    m.stick([[x, y + 0.04, -0.6], [x, y + 0.22, -0.6]], 0.004, 0.004, { sides: 3 });
  }
  m.color('#5e6e64', 0.05).shell([
    [[1.12, 1.22, -0.8], [1.66, 1.22, -0.8], [1.66, 1.5, -0.8], [1.12, 1.5, -0.8]], [[1.12, 1.22, -1.05], [1.66, 1.22, -1.05], [1.66, 1.62, -1.05], [1.12, 1.62, -1.05]], [[1.12, 1.22, -1.3], [1.66, 1.22, -1.3], [1.66, 1.6, -1.3], [1.12, 1.6, -1.3]],
  ]);
  m.color('brass', 0.04).stick([[1.7, 1.4, -1.0], [1.8, 1.52, -0.92]], 0.012, 0.012, { sides: 4 });
  m.color('#6e3f2e', 0.05).at([0.75, 1.245, -0.45], [0, 0.18, 0], 1, () => m.box([0, 0, 0], [0.56, 0.035, 0.38], { rough: 0.02 }));
  m.color('paper', 0.04).at([0.75, 1.27, -0.45], [0, 0.18, 0], 1, () => {
    m.shell([[[-0.25, 0, -0.17], [-0.13, 0.035, -0.17], [0, 0.012, -0.17], [0.13, 0.035, -0.17], [0.25, 0, -0.17]], [[-0.25, 0, 0.17], [-0.13, 0.035, 0.17], [0, 0.012, 0.17], [0.13, 0.035, 0.17], [0.25, 0, 0.17]]], { close: false, cap: [false, false] });
    m.shell([[[-0.25, 0, 0.17], [-0.13, 0.035, 0.17], [0, 0.012, 0.17], [0.13, 0.035, 0.17], [0.25, 0, 0.17]], [[-0.25, 0, -0.17], [-0.13, 0.035, -0.17], [0, 0.012, -0.17], [0.13, 0.035, -0.17], [0.25, 0, -0.17]]], { close: false, cap: [false, false] });
    m.color('#5a4a3e', 0);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.sheet([[s * 0.13 - 0.085, 0.039, -0.12 + i * 0.045], [s * 0.13 - 0.085, 0.039, -0.112 + i * 0.045], [s * 0.13 + 0.07 - (i % 3) * 0.02, 0.039, -0.112 + i * 0.045], [s * 0.13 + 0.07 - (i % 3) * 0.02, 0.039, -0.12 + i * 0.045]]);
  });
}

// Shelves behind him, full of jars nobody asks about, and hides on a line.
function backroom(m) {
  for (const y of [1.1, 1.75, 2.35]) m.color('#7b654d', 0.06).box([-2.4, y, -2.92], [2.9, 0.05, 0.36], { rough: 0.01 });
  const jar = (x, y, r, h, c) => {
    m.color(c, 0.07).lathe([[r, 0], [r * 1.04, h * 0.75], [r * 0.7, h * 0.92]], { sides: 7, at: [x, y, -2.92] });
    m.color('metalDark', 0.05).lathe([[r * 0.78, h * 0.9], [r * 0.78, h * 1.08]], { sides: 7, at: [x, y, -2.92] });
  };
  const colors = ['#9fb08a', '#c99a5c', '#b5655a', '#8fa5ad', '#cbb98c', '#7f8f6a'];
  let k = 0;
  for (const y of [1.125, 1.775, 2.375]) for (let x = -3.65; x < -1.1; x += 0.27 + ((k * 7) % 4) * 0.05) jar(x, y, 0.075 + ((k * 5) % 4) * 0.012, 0.2 + ((k * 3) % 5) * 0.035, colors[k++ % 6]);
  m.color('tan', 0.03).stick([[-0.6, 2.6, -2.9], [0.4, 2.5, -2.85], [1.4, 2.6, -2.9]], 0.01, 0.01, { sides: 3 });
  [['#a9774b', -0.3], ['#8c8f94', 0.35], ['#cf7238', 0.95]].forEach(([c, x]) => m.color(c, 0.09).sheet([[x - 0.22, 2.55, -2.88], [x + 0.22, 2.55, -2.88], [x + 0.26, 2.0, -2.86], [x + 0.15, 1.6, -2.84], [x, 1.75, -2.86], [x - 0.14, 1.55, -2.84], [x - 0.27, 2.05, -2.86]].reverse(), undefined, 'fat'));
  m.color('#54443a', 0.06).box([-3.1, 0.5, -2.5], [1.1, 0.64, 0.7], { rough: 0.02 }).box([-0.6, 0.36, -2.75], [0.7, 0.36, 0.5], { rough: 0.03 });
  // His stool. He never sits on it.
  m.color('#7b654d', 0.07).drum([0.6, 0.78, -2.1], 0.2, 0.19, 0.05, { sides: 8 });
  for (const a of [0.3, 2.4, 4.5]) m.stick([[0.6 + Math.cos(a) * 0.12, 0.78, -2.1 + Math.sin(a) * 0.12], [0.6 + Math.cos(a) * 0.22, FLOOR, -2.1 + Math.sin(a) * 0.22]], 0.022, 0.022, { sides: 4 });
}

// The wall on the right: pegs for guns, a shelf for boxes of ammunition.
function shopWall(m) {
  m.color('#7b654d', 0.06).box([3.5, 0.6, 0.45], [0.62, 0.08, 3.3], { rough: 0.008 });
  for (const z of [-1.1, 0.45, 2.0]) m.box([3.55, 0.36, z], [0.5, 0.42, 0.07]);
  m.color('#5b4836', 0.05);
  for (const [y, z0, z1] of [[1.2, 1.55, 1.95], [1.7, 0.6, 1.3], [1.2, 0.42, 0.82], [1.7, -1.15, -0.3], [1.2, -1.4, -0.3]]) for (const z of [z0, z1]) m.stick([[3.88, y + 0.02, z], [3.7, y + 0.06, z]], 0.018, 0.016, { sides: 5 });
  m.color('#b8a07a', 0.05).at([3.86, 1.6, 0.25], [0, 0, 0], 1, () => m.box([0, 0, 0], [0.03, 1.35, 3.5], { rough: 0.004 }));
}

function workbench(m) {
  m.color('#8c6b48', 0.06).box([2.3, 1.03, 2.62], [2.72, 0.1, 0.82], { rough: 0.008 });
  m.color('#5b4836', 0.07);
  for (const x of [1.1, 2.3, 3.5]) m.box([x, 0.6, 2.4], [0.1, 0.84, 0.1]).box([x, 0.6, 2.9], [0.1, 0.84, 0.1]);
  m.box([2.3, 0.34, 2.65], [2.4, 0.05, 0.6]);
  // Tools on nails between the window and the bench, a vice, a lamp.
  m.color('metalDark', 0.05).box([3.42, 1.17, 2.9], [0.2, 0.18, 0.16]).stick([[3.3, 1.18, 2.78], [3.55, 1.18, 2.78]], 0.014, 0.014, { sides: 4 });
  m.color('metal', 0.05).stick([[0.98, 1.95, 3.05], [0.98, 1.6, 3.05]], 0.02, 0.02, { sides: 5 }).box([0.98, 1.96, 3.04], [0.18, 0.08, 0.05]);
  m.color('#5e6e64', 0.05).drum([2.85, 0.38, 2.7], 0.16, 0.16, 0.3, { sides: 8 }).box([1.6, 0.5, 2.7], [0.5, 0.26, 0.36]);
}

// Under the roof: beams, a stuffed fish, ropes, and a lamp over the counter.
function loft(m) {
  m.color('#5b4836', 0.07);
  for (const x of [-2.6, 0, 2.6]) m.stick([[x, 2.95, -3.1], [x + 0.04, 2.98, 3.1]], 0.09, 0.09, { sides: 6, rough: 0.05 });
  m.color('metalDark', 0.04).stick([[-1.6, 3.0, -0.3], [-1.6, 2.6, -0.3]], 0.01, 0.01, { sides: 3 }).lathe([[0.24, 0], [0.09, 0.15], [0.04, 0.2]], { sides: 8, at: [-1.6, 2.45, -0.3] });
  m.color('#6f8c94', 0.07).loft([{ p: [-0.55, 2.62, 3.02], r: 0.03 }, { p: [-0.3, 2.65, 3.0], r: [0.05, 0.13] }, { p: [0.15, 2.66, 3.0], r: [0.05, 0.12] }, { p: [0.42, 2.64, 3.0], r: [0.02, 0.05] }, { p: [0.6, 2.64, 3.0], r: [0.01, 0.13] }], { sides: 6, rough: 0.05 });
  m.eye([-0.4, 2.7, 2.95], 0.03, [-0.3, 0.2, -1], { look: [0.4, 0.2] });
  m.color('tan', 0.06).loft([{ p: [2.6, 2.7, 1.2], r: [0.16, 0.2] }, { p: [2.6, 2.7, 1.32], r: [0.16, 0.2] }], { sides: 8 });
}

export function hutLamp(m) {
  m.color('#ffd48a', 0.03).emit(1).blob([-1.6, 2.44, -0.3], [0.075, 0.09, 0.075], { detail: 0 });
}

// Things leaning on the outside. He throws nothing away.
function outsideClutter(m) {
  // A zinc tub, bottom outwards.
  m.at([3.42, 0.48, 3.56], [-1.79, 0, 0], 1, () => {
    m.color('metal', 0.05).lathe([[0.34, 0], [0.42, 0.23]], { sides: 11, rough: 0.004 });
    m.color(shade('metal', 0.8), 0.04).lathe([[0.45, 0.21], [0.45, 0.245]], { sides: 11 }).lathe([[0.27, -0.012], [0.29, 0.002]], { sides: 11 });
    for (const s of [-1, 1]) m.stick([[0.4 * s, 0.17, -0.09], [0.49 * s, 0.17, -0.07], [0.49 * s, 0.17, 0.07], [0.4 * s, 0.17, 0.09]], 0.013, 0.013, { sides: 4 });
  });
  m.color('rust', 0.09).stick([[4.25, 0, -1.2], [4.12, 1.9, -1.1]], 0.03, 0.03, { sides: 5 }).stick([[4.3, 0, -1.7], [4.12, 1.7, -1.5]], 0.03, 0.03, { sides: 5 });
  m.color('#7f6142', 0.08).at([-4.35, 0.45, -1.6], [0, 0.08, 0.1], 1, () => { m.box([0, 0, 0], [0.5, 0.9, 1.2], { rough: 0.02 }); m.box([0, 0.5, 0], [0.62, 0.07, 1.34]); });
  // Antlers on the edge of the porch.
  m.color('fat', 0.05).blob([-1.65, 2.5, 4.84], [0.09, 0.13, 0.08], { detail: 0 });
  m.color('#b99b73', 0.07);
  for (const s of [-1, 1]) m.stick([[-1.65 + 0.05 * s, 2.57, 4.84], [-1.65 + 0.32 * s, 2.72, 4.92], [-1.65 + 0.42 * s, 3.02, 4.9]], 0.028, 0.008, { sides: 5 }).stick([[-1.65 + 0.28 * s, 2.69, 4.91], [-1.65 + 0.2 * s, 2.96, 4.96]], 0.02, 0.006, { sides: 5 });
}

// Hangs on its left edge, which is the origin.
export function hutDoor(m) {
  for (let i = 0; i < 4; i++) m.color(WOODS[(i * 3) % 5], 0.06).box([0.13 + i * 0.25, 1.32, 0], [0.24, 2.36 - (i % 2) * 0.05, 0.07], { rough: 0.015 });
  m.color('#5b4836', 0.06).box([0.5, 0.55, 0.055], [0.96, 0.13, 0.05]).box([0.5, 2.05, 0.055], [0.96, 0.13, 0.05]);
  m.color('metalDark', 0.05).stick([[0.86, 1.32, 0.05], [0.86, 1.32, 0.12], [0.86, 1.2, 0.12]], 0.018, 0.016, { sides: 5 });
  m.color('brass', 0.05).box([0.86, 1.05, 0.05], [0.13, 0.15, 0.05]);
}

export function barrel(m) {
  m.color('#8c6b48', 0.08).lathe([[0.29, 0], [0.36, 0.28], [0.37, 0.5], [0.35, 0.72], [0.29, 0.95]], { sides: 10, rough: 0.015, colors: ['#7b5c3d', '#8c6b48', '#8c6b48', '#7b5c3d'] });
  m.color('metalDark', 0.05);
  for (const [y, r] of [[0.16, 0.36], [0.72, 0.375]]) m.loft([{ p: [0, y, 0], r }, { p: [0, y + 0.06, 0], r: r + 0.004 }], { sides: 10, ref: [0, 0, 1], rough: 0.004, cap: false });
  m.color('#5d4733', 0.05).disc([0, 0.9505, 0], 0.27, [0, 1, 0], 10);
}

export function crate(m) {
  for (let i = 0; i < 4; i++) for (const [x, z, w, d] of [[0, 0.4, 0.84, 0.04], [0, -0.4, 0.84, 0.04], [0.4, 0, 0.04, 0.78], [-0.4, 0, 0.04, 0.78]]) m.color(i % 2 ? 'woodGrey' : 'plank', 0.08).box([x, 0.1 + i * 0.2, z], [w, 0.185, d], { rough: 0.02 });
  m.color('woodDark', 0.07);
  for (const [x, z] of [[-0.4, 0.42], [0.4, 0.42], [-0.4, -0.42], [0.4, -0.42]]) m.box([x, 0.4, z], [0.09, 0.8, 0.06]);
  for (let i = 0; i < 4; i++) m.color(i % 2 ? 'plank' : 'woodGrey', 0.08).box([-0.3 + i * 0.2, 0.79, 0], [0.19, 0.03, 0.82], { rough: 0.02 });
}
