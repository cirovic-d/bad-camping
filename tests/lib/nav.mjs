import { pushOut } from '../../src/sim/world/colliders.js';
import { borderRise } from '../../src/sim/world/height.js';
import { toWorld } from '../../src/sim/world/world.js';
import { PLACES } from '../../src/data/map.js';

// Finds ways through the forest for the test campers: A* on a grid of two metres, then the
// corners are cut wherever a person could walk straight.

const CELL = 2;
const SIDE = 196;
const EDGE = (SIDE * CELL) / 2;
const RADIUS = 0.42;
const STEP = 0.46;
const TALL = 1.72;
const DEEP = 1.0;
const CORNER = 60; // cells. Fewer than that in reach are a dead corner and not the forest
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

const normal = { x: 0, y: 1, z: 0 };
let feet = 0;
let px = 0;
let pz = 0;
let blocked = false;

let door = null;

function test(col) {
  if (blocked || col === door || col.y1 <= feet + STEP || col.y0 >= feet + TALL) return;
  if (pushOut(col, px, pz, RADIUS).hit) blocked = true;
}

const grids = new WeakMap();

export class Nav {
  // One grid for each world, shared by its campers and filled in as they go. The hut's door
  // counts as open, because nobody goes shopping at night.
  static of(world) {
    if (!grids.has(world)) grids.set(world, new Nav(world));
    return grids.get(world);
  }

  constructor(world) {
    this.world = world;
    this.known = new Uint8Array(SIDE * SIDE); // 1 when links have been looked up
    this.links = new Uint8Array(SIDE * SIDE);
    this.spots = new Float32Array(SIDE * SIDE * 2);
    this.state = new Int8Array(SIDE * SIDE).fill(-1); // -1 unknown, 0 shut, 1 open, 2 deep water
    this.cost = new Float32Array(SIDE * SIDE);
    this.from = new Int32Array(SIDE * SIDE);
    this.seen = new Uint32Array(SIDE * SIDE);
    this.shut = new Uint32Array(SIDE * SIDE);
    this.round = 0;
    this.space = new Float32Array(SIDE * SIDE).fill(-1);
    this.road = false; // whether the trunks on the road are gone
    this.reached = 0; // cells the last search went through
  }

  // Once the road is clear, what was known about the ground around it is wrong. Whoever walked
  // through would not find the way back.
  lookAgain() {
    const road = !this.world.roadSolids[0].on;
    if (road === this.road) return;
    this.road = road;
    this.known.fill(0);
    this.links.fill(0);
    this.state.fill(-1);
    this.space.fill(-1);
  }

  // How much of the ground within six metres can be walked on, 0 to 1. Low in corners.
  room(x, z) {
    const ci = Math.floor((x + EDGE) / CELL);
    const cj = Math.floor((z + EDGE) / CELL);
    if (ci < 0 || cj < 0 || ci >= SIDE || cj >= SIDE) return 0;
    const c = cj * SIDE + ci;
    if (this.space[c] >= 0) return this.space[c];
    let free = 0;
    for (let j = cj - 3; j <= cj + 3; j++) {
      for (let i = ci - 3; i <= ci + 3; i++) {
        if (i >= 0 && j >= 0 && i < SIDE && j < SIDE && this.stateOf(j * SIDE + i) === 1) free++;
      }
    }
    this.space[c] = free / 49;
    return this.space[c];
  }

  // Can a person stand here?
  open(x, z) {
    if (Math.abs(x) > 188 || z < -188 || z > 180 || borderRise(x, z) > 2.2) return false;
    this.world.terrain.normal(x, z, normal);
    if (normal.y < 0.66) return false;
    feet = this.world.height(x, z);
    door = this.world.door;
    px = x;
    pz = z;
    blocked = false;
    this.world.colliders.forNear(x, z, RADIUS + 0.05, test);
    return !blocked;
  }

  clear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.ceil(d / 0.45));
    for (let i = 1; i <= n; i++) if (!this.open(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false;
    return true;
  }

  dry(x0, z0, x1, z1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2));
    for (let i = 1; i <= n; i++) if (this.world.waterDepth(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n) > DEEP) return false;
    return true;
  }

  stateOf(c) {
    if (this.state[c] >= 0) return this.state[c];
    const cx = (c % SIDE) * CELL - EDGE + CELL / 2;
    const cz = Math.floor(c / SIDE) * CELL - EDGE + CELL / 2;
    this.state[c] = 0;
    for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [0.6, 0.6], [-0.6, -0.6]]) {
      if (!this.open(cx + dx, cz + dz)) continue;
      this.spots[c * 2] = cx + dx;
      this.spots[c * 2 + 1] = cz + dz;
      this.state[c] = this.world.waterDepth(cx + dx, cz + dz) > DEEP ? 2 : 1;
      break;
    }
    return this.state[c];
  }

  linksOf(c) {
    if (this.known[c]) return this.links[c];
    this.known[c] = 1;
    const i = c % SIDE;
    const j = Math.floor(c / SIDE);
    for (let k = 0; k < 8; k++) {
      const ni = i + DIRS[k][0];
      const nj = j + DIRS[k][1];
      if (ni < 0 || nj < 0 || ni >= SIDE || nj >= SIDE) continue;
      const n = nj * SIDE + ni;
      if (!this.stateOf(n)) continue;
      if (this.clear(this.spots[c * 2], this.spots[c * 2 + 1], this.spots[n * 2], this.spots[n * 2 + 1])) this.links[c] |= 1 << k;
    }
    return this.links[c];
  }

  // The nearest cell somebody could stand on, but none of those in `not`.
  cellNear(x, z, not = []) {
    const ci = Math.floor((x + EDGE) / CELL);
    const cj = Math.floor((z + EDGE) / CELL);
    let best = -1;
    let bestD = Infinity;
    for (let r = 0; r <= 4 && best < 0; r++) {
      for (let j = Math.max(0, cj - r); j <= Math.min(SIDE - 1, cj + r); j++) {
        for (let i = Math.max(0, ci - r); i <= Math.min(SIDE - 1, ci + r); i++) {
          const c = j * SIDE + i;
          if (!this.stateOf(c) || not.includes(c)) continue;
          const d = Math.hypot(this.spots[c * 2] - x, this.spots[c * 2 + 1] - z);
          const cost = d + (this.clear(x, z, this.spots[c * 2], this.spots[c * 2 + 1]) ? 0 : 6);
          if (cost < bestD) {
            best = c;
            bestD = cost;
          }
        }
      }
    }
    return best;
  }

  // Points to walk through, without the start. null when there is no way.
  path(x0, z0, x1, z1) {
    this.lookAgain();
    if (Math.hypot(x1 - x0, z1 - z0) < 26 && this.clear(x0, z0, x1, z1) && this.dry(x0, z0, x1, z1)) return [[x1, z1]];
    const goal = this.cellNear(x1, z1);
    if (goal < 0) return null;
    // Close to a wall the nearest cell may be on its other side, in a corner without a way out.
    const tried = [];
    let cells = null;
    while (!cells && tried.length < 9) {
      const start = this.cellNear(x0, z0, tried);
      if (start < 0) break;
      tried.push(start);
      cells = this.search(start, goal);
      if (this.reached > CORNER) break;
    }
    if (!cells) return null;
    const pts = cells.map((c) => [this.spots[c * 2], this.spots[c * 2 + 1]]);
    if (this.open(x1, z1)) pts.push([x1, z1]);
    return this.straighten(x0, z0, pts);
  }

  search(start, goal) {
    const { cost, from, seen, shut } = this;
    const round = ++this.round;
    const gx = goal % SIDE;
    const gz = Math.floor(goal / SIDE);
    const guess = (c) => {
      const dx = Math.abs((c % SIDE) - gx);
      const dz = Math.abs(Math.floor(c / SIDE) - gz);
      return (Math.max(dx, dz) + 0.42 * Math.min(dx, dz)) * 1.15;
    };
    const heap = new Heap();
    cost[start] = 0;
    from[start] = -1;
    seen[start] = round;
    heap.push(start, guess(start));
    this.reached = 0;
    while (heap.size) {
      const c = heap.pop();
      if (c === goal) return this.trace(c);
      if (shut[c] === round) continue;
      shut[c] = round;
      this.reached++;
      const links = this.linksOf(c);
      const i = c % SIDE;
      const j = Math.floor(c / SIDE);
      for (let k = 0; k < 8; k++) {
        if (!(links & (1 << k))) continue;
        const n = (j + DIRS[k][1]) * SIDE + i + DIRS[k][0];
        if (shut[n] === round) continue;
        const g = cost[c] + (k & 1 ? 1.42 : 1) * (this.state[n] === 2 ? 5 : 1);
        if (seen[n] === round && cost[n] <= g) continue;
        seen[n] = round;
        cost[n] = g;
        from[n] = c;
        heap.push(n, g + guess(n));
      }
    }
    return null;
  }

  trace(c) {
    const cells = [];
    for (let n = c; n >= 0; n = this.from[n]) cells.push(n);
    return cells.reverse();
  }

  straighten(x, z, pts) {
    const out = [];
    let i = 0;
    while (i < pts.length) {
      let far = i;
      for (let k = Math.min(pts.length - 1, i + 9); k > i; k--) {
        if (!this.clear(x, z, pts[k][0], pts[k][1]) || (this.dry(x, z, x, z) && !this.dry(x, z, pts[k][0], pts[k][1]))) continue;
        far = k;
        break;
      }
      out.push(pts[far]);
      [x, z] = pts[far];
      i = far + 1;
    }
    return out;
  }
}

class Heap {
  constructor() {
    this.ids = [];
    this.keys = [];
  }

  get size() {
    return this.ids.length;
  }

  push(id, key) {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      ids[i] = ids[up];
      keys[i] = keys[up];
      i = up;
    }
    ids[i] = id;
    keys[i] = key;
  }

  pop() {
    const { ids, keys } = this;
    const top = ids[0];
    const id = ids.pop();
    const key = keys.pop();
    const n = ids.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= n) break;
      if (k + 1 < n && keys[k + 1] < keys[k]) k++;
      if (keys[k] >= key) break;
      ids[i] = ids[k];
      keys[i] = keys[k];
      i = k;
    }
    ids[i] = id;
    keys[i] = key;
    return top;
  }
}

// Bait spots above the ground: where to stand, and the last steps up to it.
export function climbTo(id) {
  if (id === 'jetty') {
    const { x, z } = PLACES.jetty;
    return [[x - 1, z], [x + 13.6, z]];
  }
  if (id !== 'tower') return null;
  const at = (lx, lz) => {
    const p = toWorld({ ...PLACES.tower, yaw: 0.35 }, lx, lz);
    return [p.x, p.z];
  };
  return [at(-1.75, 10.6), at(-1.75, 9.4), at(-1.72, 2.6), at(-1.5, 1.2), at(-0.2, -0.2)];
}
