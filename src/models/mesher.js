import { BufferAttribute, BufferGeometry, Matrix4, Vector3, Quaternion, Euler } from 'three';
import { Rng } from '../sim/rng.js';
import { rgb } from './palette.js';

const v = new Vector3();
const TAU = Math.PI * 2;

// Builds one flat-shaded mesh out of lofts, lumps and planks. Every shape is slightly
// uneven, so nothing looks like it came straight out of a machine.
export class Mesher {
  constructor(seed = 1) {
    this.rng = new Rng(seed);
    this.pos = [];
    this.col = [];
    this.glow = [];
    this.sway = [];
    this.skin = [];
    this.weight = [];
    this.stack = [];
    this.m = new Matrix4();
    this.tint = rgb('white');
    this.jitter = 0.05; // how much the brightness of faces differs
    this.glowing = 0;
    this.swaying = 0;
    this.bones = [0, 0, 0]; // bone a, bone b, share of b
  }

  // ---- state

  color(c, jitter = this.jitter) {
    this.tint = typeof c === 'string' ? rgb(c) : c;
    this.jitter = jitter;
    return this;
  }

  // Light the faces give off by themselves, 0 to about 3.
  emit(amount) {
    this.glowing = amount;
    return this;
  }

  // How far vertices move in the wind: a number, or a function of the vertex position.
  wind(amount) {
    this.swaying = amount;
    return this;
  }

  // Bone that following vertices hang on, or two bones with the share of the second.
  bone(a, b = 0, share = 0) {
    this.bones = [a, b, share];
    return this;
  }

  // Runs fn inside a moved, turned and scaled space.
  at([x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], s = 1, fn = null) {
    const scale = Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s);
    const local = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), scale);
    this.stack.push(this.m.clone());
    this.m.multiply(local);
    fn(this);
    this.m = this.stack.pop();
    return this;
  }

  r(range) {
    return (this.rng.next() - 0.5) * 2 * range;
  }

  // ---- raw faces

  tri(a, b, c, col = this.tint) {
    const k = 1 + this.r(this.jitter);
    const flip = this.m.determinant() < 0;
    for (const p of flip ? [a, c, b] : [a, b, c]) {
      v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
      this.pos.push(v.x, v.y, v.z);
      const tone = p.col ?? col;
      this.col.push(tone[0] * k, tone[1] * k, tone[2] * k);
      this.glow.push(p.glow ?? this.glowing);
      this.sway.push(typeof this.swaying === 'function' ? this.swaying(v.x, v.y, v.z) : this.swaying);
      const bone = p.bone ?? this.bones;
      this.skin.push(bone[0], bone[1], 0, 0);
      this.weight.push(1 - bone[2], bone[2], 0, 0);
    }
  }

  quad(a, b, c, d, col) {
    this.tri(a, b, c, col);
    this.tri(a, c, d, col);
    return this;
  }

  poly(points, col) {
    for (let i = 2; i < points.length; i++) this.tri(points[0], points[i - 1], points[i], col);
    return this;
  }

  // A thin sheet with a front and a back.
  sheet(points, col, back = col) {
    this.poly(points, toColor(col) ?? this.tint);
    return this.poly([...points].reverse(), toColor(back) ?? this.tint);
  }

  // Turns everything added since `from` around if it came out inside out.
  fixWinding(from) {
    let volume = 0;
    const p = this.pos;
    for (let i = from; i < p.length; i += 9) {
      volume += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
    }
    if (volume >= 0) return;
    for (let i = from; i < p.length; i += 9) {
      swap(p, i + 3, i + 6, 3);
      swap(this.col, i + 3, i + 6, 3);
      const k = i / 3;
      swap(this.glow, k + 1, k + 2, 1);
      swap(this.sway, k + 1, k + 2, 1);
      swap(this.skin, (k + 1) * 4, (k + 2) * 4, 4);
      swap(this.weight, (k + 1) * 4, (k + 2) * 4, 4);
    }
  }

  // ---- shapes

  // Rings of points along a path. rings: [{ p: [x, y, z], r | [rx, ry], c, bone, turn }].
  // sides: points per ring. rough: unevenness as a share of the radius. ref: which way the
  // ry radius points. profile: factor for each side, to make bellies and ridges.
  loft(rings, { sides = 7, rough = 0.05, cap = true, ref = null, profile = null, phase = 0 } = {}) {
    const from = this.pos.length;
    const frames = pathFrames(rings.map((k) => k.p), ref);
    const loops = rings.map((ring, i) => this.ring(ring, frames[i], sides, rough, profile, phase));
    for (let i = 1; i < loops.length; i++) this.bridge(loops[i - 1], loops[i], rings[i - 1].c, rings[i].c);
    if (cap) {
      this.capEnd(loops[0], rings[0], true);
      this.capEnd(loops[loops.length - 1], rings[rings.length - 1], false);
    }
    this.fixWinding(from);
    return this;
  }

  ring(ring, { side, up }, sides, rough, profile, phase) {
    const [rx, ry] = Array.isArray(ring.r) ? ring.r : [ring.r, ring.r];
    const loop = [];
    for (let i = 0; i < sides; i++) {
      const a = ((i + phase) / sides) * TAU + (ring.turn ?? 0);
      const k = (profile ? profile[i % profile.length] : 1) * (1 + this.r(rough));
      const cx = Math.cos(a) * rx * k;
      const cy = Math.sin(a) * ry * k;
      const p = [ring.p[0] + side[0] * cx + up[0] * cy, ring.p[1] + side[1] * cx + up[1] * cy, ring.p[2] + side[2] * cx + up[2] * cy];
      if (ring.bone) p.bone = ring.bone;
      if (ring.glow !== undefined) p.glow = ring.glow;
      loop.push(p);
    }
    return loop;
  }

  bridge(a, b, ca, cb) {
    const n = a.length;
    const col = toColor(cb ?? ca) ?? this.tint;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if ((i & 1) === 0) {
        this.tri(a[i], a[j], b[j], col);
        this.tri(a[i], b[j], b[i], col);
      } else {
        this.tri(a[i], a[j], b[i], col);
        this.tri(a[j], b[j], b[i], col);
      }
    }
  }

  capEnd(loop, ring, start) {
    const col = toColor(ring.c) ?? this.tint;
    const p = [0, 0, 0];
    for (const q of loop) for (let k = 0; k < 3; k++) p[k] += q[k] / loop.length;
    if (ring.bone) p.bone = ring.bone;
    if (ring.glow !== undefined) p.glow = ring.glow;
    for (let i = 0; i < loop.length; i++) {
      const j = (i + 1) % loop.length;
      if (start) this.tri(p, loop[j], loop[i], col);
      else this.tri(p, loop[i], loop[j], col);
    }
  }

  // Joins hand-made loops of points, all with the same number of corners. colors: one per
  // gap, or paint(gap, side) for every face. Leave an end open with cap: [start, end].
  shell(loops, { colors = [], paint = null, cap = [true, true], close = true } = {}) {
    const from = this.pos.length;
    for (let i = 1; i < loops.length; i++) {
      const col = toColor(colors[i - 1] ?? colors[colors.length - 1]) ?? this.tint;
      const a = loops[i - 1];
      const b = loops[i];
      const n = a.length;
      for (let k = 0; k < (close ? n : n - 1); k++) this.quad(a[k], a[(k + 1) % n], b[(k + 1) % n], b[k], toColor(paint?.(i - 1, k)) ?? col);
    }
    if (cap[0]) this.poly([...loops[0]].reverse(), toColor(colors[0]) ?? this.tint);
    if (cap[1]) this.poly(loops[loops.length - 1], toColor(colors[colors.length - 1]) ?? this.tint);
    if (close && cap[0] && cap[1]) this.fixWinding(from);
    return this;
  }

  // A flat outline in the x-y plane given some thickness along z.
  slab2d(points, z0, z1, { side = null, back = null } = {}) {
    const from = this.pos.length;
    const near = points.map(([x, y]) => [x, y, z1]);
    const far = points.map(([x, y]) => [x, y, z0]);
    this.poly(near);
    this.poly([...far].reverse(), toColor(back) ?? this.tint);
    const s = toColor(side) ?? this.tint;
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      this.quad(far[i], far[j], near[j], near[i], s);
    }
    this.fixWinding(from);
    return this;
  }

  // A turned shape: outline [[radius, height], ...] spun around y.
  lathe(outline, { sides = 9, rough = 0.02, colors = [], at = [0, 0, 0] } = {}) {
    const rings = outline.map(([r, y], i) => ({ p: [at[0], at[1] + y, at[2]], r: Math.max(0.0005, r), c: colors[Math.max(0, i - 1)] ?? colors[colors.length - 1] }));
    return this.loft(rings, { sides, rough, ref: [0, 0, 1] });
  }

  // A straight or bent stick between points, thinner at the end.
  stick(points, r0, r1 = r0, options = {}) {
    const n = points.length - 1;
    return this.loft(points.map((p, i) => ({ p, r: r0 + (r1 - r0) * (i / n) })), { sides: 5, ...options });
  }

  // A lumpy ball. detail 0 has 20 faces, 1 has 80. shadeY darkens the lower half.
  blob([x, y, z], radius, { detail = 1, lump = 0.12, shadeY = 0, top = null, squash = 0 } = {}) {
    const from = this.pos.length;
    const [rx, ry, rz] = Array.isArray(radius) ? radius : [radius, radius, radius];
    const { points, faces } = ico(detail);
    const verts = points.map(([px, py, pz]) => {
      const k = 1 + this.r(lump);
      const flat = squash && py < 0 ? 1 - squash : 1;
      const p = [x + px * rx * k, y + py * ry * k * flat, z + pz * rz * k];
      if (shadeY || top) {
        const t = py * 0.5 + 0.5;
        const base = top ? blend(this.tint, toColor(top), Math.max(0, py) ** 1.5) : this.tint;
        const s = 1 - shadeY * (1 - t);
        p.col = [base[0] * s, base[1] * s, base[2] * s];
      }
      return p;
    });
    for (const [a, b, c] of faces) this.tri(verts[a], verts[b], verts[c]);
    this.fixWinding(from);
    return this;
  }

  // A box whose corners are a little off. chamfer cuts the long edges.
  box([x, y, z], [sx, sy, sz], { rough = 0.02, taper = 1, top = null, side = null } = {}) {
    const from = this.pos.length;
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const w = Math.min(sx, sy, sz) * rough * 2 + Math.max(sx, sy, sz) * rough * 0.25;
    const c = [];
    for (const yy of [-1, 1]) {
      const t = yy > 0 ? taper : 1;
      for (const [xx, zz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push([x + xx * hx * t + this.r(w), y + yy * hy + this.r(w), z + zz * hz * t + this.r(w)]);
    }
    const s = toColor(side) ?? this.tint;
    this.quad(c[4], c[5], c[6], c[7], toColor(top) ?? this.tint);
    this.quad(c[3], c[2], c[1], c[0]);
    this.quad(c[0], c[1], c[5], c[4], s);
    this.quad(c[1], c[2], c[6], c[5]);
    this.quad(c[2], c[3], c[7], c[6], s);
    this.quad(c[3], c[0], c[4], c[7]);
    this.fixWinding(from);
    return this;
  }

  // Upright cylinder or cone standing on y.
  drum([x, y, z], r0, r1, h, { sides = 8, rough = 0.03, cap = true, c0, c1, phase = 0 } = {}) {
    return this.loft([{ p: [x, y, z], r: r0, c: c0 }, { p: [x, y + h, z], r: r1, c: c1 }], { sides, rough, cap, ref: [0, 0, 1], phase });
  }

  // Eyes that look slightly the wrong way. dir: where the eye bulges out, look: [side, up].
  eye([x, y, z], r, dir, { look = [0, 0], white = 'white', pupil = 'ink', size = 0.42, glow = 0, lid = null } = {}) {
    const d = new Vector3(...dir).normalize();
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), d);
    const before = this.jitter;
    const e = new Euler().setFromQuaternion(q);
    this.at([x, y, z], [e.x, e.y, e.z], 1, () => {
      this.color(white, 0.02).emit(glow).blob([0, 0, 0], r, { detail: 1, lump: 0.02 }).emit(0);
      const px = look[0] * r * 0.5;
      const py = look[1] * r * 0.5;
      const pz = Math.sqrt(Math.max(0.05, 1 - (px * px + py * py) / (r * r))) * r * 0.93;
      this.color(pupil, 0).disc([px, py, pz + r * 0.09], r * size, [px * 0.6, py * 0.6, 1]);
      if (lid) this.color(lid, 0.03).lid(r * 1.08);
    });
    this.jitter = before;
    return this;
  }

  // A flat many-sided spot facing `dir`.
  disc([x, y, z], r, dir = [0, 0, 1], sides = 7) {
    const n = new Vector3(...dir).normalize();
    const side = new Vector3(0, 1, 0).cross(n);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    const up = new Vector3().crossVectors(n, side);
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU;
      const k = r * (1 + this.r(0.07));
      pts.push([x + (side.x * Math.cos(a) + up.x * Math.sin(a)) * k, y + (side.y * Math.cos(a) + up.y * Math.sin(a)) * k, z + (side.z * Math.cos(a) + up.z * Math.sin(a)) * k]);
    }
    this.poly(pts);
    return this;
  }

  // The upper half of a shell around an eye.
  lid(r) {
    const rows = [[0.02, 1.02], [0.55, 0.88], [1, 0.05]];
    const loops = rows.map(([y, k]) => Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU;
      return [Math.cos(a) * r * k, y * r, Math.sin(a) * r * k];
    }));
    this.bridge(loops[1], loops[0]);
    this.bridge(loops[2], loops[1]);
    return this;
  }

  // ---- result

  get triangles() {
    return this.pos.length / 9;
  }

  build({ skinned = false } = {}) {
    const g = new BufferGeometry();
    const pos = new Float32Array(this.pos);
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(faceNormals(pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    if (this.glow.some((x) => x > 0)) g.setAttribute('aGlow', new BufferAttribute(new Float32Array(this.glow), 1));
    if (this.sway.some((x) => x > 0)) g.setAttribute('aSway', new BufferAttribute(new Float32Array(this.sway), 1));
    if (skinned) {
      g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(this.skin), 4));
      g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.weight), 4));
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const toColor = (c) => (c === undefined || c === null ? null : typeof c === 'string' ? rgb(c) : c);
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function swap(list, a, b, n) {
  for (let i = 0; i < n; i++) [list[a + i], list[b + i]] = [list[b + i], list[a + i]];
}

export function faceNormals(pos) {
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2];
    const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    for (let k = 0; k < 9; k += 3) {
      out[i + k] = nx;
      out[i + k + 1] = ny;
      out[i + k + 2] = nz;
    }
  }
  return out;
}

// A side and an up vector for every point of a path, turning as little as possible.
function pathFrames(path, ref) {
  const n = path.length;
  const frames = [];
  const t = new Vector3();
  const r = new Vector3();
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (ref) r.set(...ref);
    else if (Math.abs(t.y) > 0.8) r.set(0, 0, 1);
    else r.set(0, 1, 0);
    const side = new Vector3().crossVectors(r, t);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = new Vector3().crossVectors(t, side).normalize();
    frames.push({ side: side.toArray(), up: up.toArray() });
  }
  return frames;
}

const icoCache = [];
function ico(detail) {
  if (icoCache[detail]) return icoCache[detail];
  if (detail === 0) {
    const t = (1 + Math.sqrt(5)) / 2;
    const raw = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    const points = raw.map(unit);
    const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    return (icoCache[0] = { points, faces });
  }
  const base = ico(detail - 1);
  const points = base.points.slice();
  const faces = [];
  const mids = new Map();
  const mid = (a, b) => {
    const key = a < b ? a * 10000 + b : b * 10000 + a;
    if (!mids.has(key)) {
      const p = points[a];
      const q = points[b];
      points.push(unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]));
      mids.set(key, points.length - 1);
    }
    return mids.get(key);
  };
  for (const [a, b, c] of base.faces) {
    const ab = mid(a, b);
    const bc = mid(b, c);
    const ca = mid(c, a);
    faces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
  }
  return (icoCache[detail] = { points, faces });
}

function unit([x, y, z]) {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
}
