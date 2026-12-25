import { Vector3 } from 'three';

// The bare geometry behind the mesher: normals, frames along a path and a round ball.

// One normal for each flat triangle.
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
export function pathFrames(path, ref) {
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
// A ball of equal triangles, each cut into four `detail` times.
export function ico(detail) {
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

// The way `dir` points, and two more ways square to it and to each other.
export function axes(dir) {
  const n = new Vector3(...dir).normalize();
  const side = new Vector3(0, 1, 0).cross(n);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  return [n, side, new Vector3().crossVectors(n, side)];
}
