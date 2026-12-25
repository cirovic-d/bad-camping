import { BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, OctahedronGeometry, Quaternion, TetrahedronGeometry, Vector3 } from 'three';
import { worldMaterial } from '../render/material.js';

// All small flying bits. Each shape is one instanced mesh with a fixed number of places;
// when they run out, the oldest bit gives up its place.

const MAX = { puff: 200, smoke: 160, chunk: 220, leaf: 260, glow: 420, shell: 40 };
const tint = new Color();
const m = new Matrix4();
const p = new Vector3();
const q = new Quaternion();
const s = new Vector3();
const axis = new Vector3();

export class Particles {
  constructor(scene, world) {
    this.world = world;
    this.sets = {};
    for (const shape in MAX) this.sets[shape] = this.makeSet(scene, shape);
  }

  makeSet(scene, shape) {
    const n = MAX[shape];
    const mesh = new InstancedMesh(GEOMETRY[shape](), material(shape), n);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, tint.set(0xffffff));
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    const bits = Array.from({ length: n }, () => ({
      on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 1, grow: 0, fall: 0, drag: 0, spin: 0, ax: 0, ay: 1, az: 0, a: 0, r: 1, g: 1, b: 1, r2: 1, g2: 1, b2: 1, stretch: 1, floor: false, flutter: 0, curve: 0,
    }));
    return { mesh, bits, next: 0, alive: 0 };
  }

  // o: x y z, vx vy vz, life, size, grow, fall (gravity), drag, spin, color, to (second
  // color), stretch, floor (lands), flutter, curve 0 shrink, 1 swell and shrink, 2 keep
  add(shape, o) {
    const set = this.sets[shape];
    const b = set.bits[set.next];
    set.next = (set.next + 1) % set.bits.length;
    b.on = true;
    b.t = 0;
    b.x = o.x;
    b.y = o.y;
    b.z = o.z;
    b.vx = o.vx ?? 0;
    b.vy = o.vy ?? 0;
    b.vz = o.vz ?? 0;
    b.life = o.life ?? 1;
    b.size = o.size ?? 0.1;
    b.grow = o.grow ?? 0;
    b.fall = o.fall ?? 0;
    b.drag = o.drag ?? 0;
    b.spin = o.spin ?? 0;
    b.stretch = o.stretch ?? 1;
    b.floor = !!o.floor;
    b.flutter = o.flutter ?? 0;
    b.curve = o.curve ?? 0;
    b.a = Math.random() * 6.28;
    axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    b.ax = axis.x;
    b.ay = axis.y;
    b.az = axis.z;
    const c = colorOf(o.color ?? '#ffffff');
    const k = (o.bright ?? 1) * (1 + (Math.random() - 0.5) * 0.16);
    b.r = c.r * k;
    b.g = c.g * k;
    b.b = c.b * k;
    const d = o.to ? colorOf(o.to) : c;
    b.r2 = d.r * k;
    b.g2 = d.g * k;
    b.b2 = d.b * k;
    return b;
  }

  update(dt) {
    const step = Math.min(dt, 0.05);
    for (const shape in this.sets) this.updateSet(this.sets[shape], step, shape);
  }

  updateSet(set, dt, shape) {
    const { mesh, bits } = set;
    let n = 0;
    for (const b of bits) {
      if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) {
        b.on = false;
        continue;
      }
      this.move(b, dt);
      this.write(mesh, n++, b, shape);
    }
    if (n === 0 && mesh.count === 0) return;
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  move(b, dt) {
    const slow = b.drag ? Math.exp(-b.drag * dt) : 1;
    b.vx *= slow;
    b.vy = b.vy * slow - b.fall * dt;
    b.vz *= slow;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.a += b.spin * dt;
    if (b.flutter) {
      b.x += Math.sin(b.t * 5 + b.ax * 9) * b.flutter * dt;
      b.z += Math.cos(b.t * 4.3 + b.az * 9) * b.flutter * dt;
    }
    if (!b.floor) return;
    const ground = this.world.height(b.x, b.z) + b.size * 0.5;
    if (b.y > ground) return;
    b.y = ground;
    if (b.vy < -1.6) {
      b.vy *= -0.32;
      b.vx *= 0.6;
      b.vz *= 0.6;
      b.spin *= 0.6;
    } else {
      b.vx = b.vy = b.vz = 0;
      b.spin = 0;
      b.fall = 0;
      b.flutter = 0;
    }
  }

  write(mesh, i, b, shape) {
    const k = b.t / b.life;
    let size = b.size * (1 + b.grow * k);
    if (b.curve === 0) size *= 1 - k * k;
    else if (b.curve === 1) size *= Math.min(1, k * 6) * (1 - k ** 3);
    else size *= Math.min(1, (1 - k) * 8);
    p.set(b.x, b.y, b.z);
    if (b.stretch !== 1 && shape === 'glow') {
      axis.set(b.vx, b.vy, b.vz);
      if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0);
      q.setFromUnitVectors(UP, axis.normalize());
      s.set(size, size * b.stretch, size);
    } else {
      q.setFromAxisAngle(axis.set(b.ax, b.ay, b.az), b.a);
      s.set(size, size * b.stretch, size);
    }
    m.compose(p, q, s).toArray(mesh.instanceMatrix.array, i * 16);
    const c = mesh.instanceColor.array;
    c[i * 3] = b.r + (b.r2 - b.r) * k;
    c[i * 3 + 1] = b.g + (b.g2 - b.g) * k;
    c[i * 3 + 2] = b.b + (b.b2 - b.b) * k;
  }
}

const UP = new Vector3(0, 1, 0);
const colors = new Map();
function colorOf(name) {
  if (!colors.has(name)) colors.set(name, new Color(name));
  return colors.get(name);
}

const GEOMETRY = {
  puff: () => new IcosahedronGeometry(0.5, 1),
  smoke: () => new IcosahedronGeometry(0.5, 1),
  chunk: () => new TetrahedronGeometry(0.62, 0),
  leaf: leafShape,
  glow: () => new OctahedronGeometry(0.5, 0),
  shell: () => new ConeGeometry(0.22, 1, 6).scale(1, 1, 1),
};

function leafShape() {
  const g = new BufferGeometry();
  const v = [[0, 0, -0.55], [0.26, 0.05, -0.05], [0, -0.04, 0.05], [-0.26, 0.05, -0.05], [0, 0.03, 0.6]];
  const tri = [[0, 2, 1], [0, 3, 2], [1, 2, 4], [2, 3, 4]];
  g.setAttribute('position', new BufferAttribute(new Float32Array(tri.flatMap((t) => t.flatMap((i) => v[i]))), 3));
  g.computeVertexNormals();
  return g;
}

function material(shape) {
  if (shape === 'glow') return new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  if (shape === 'smoke') return worldMaterial({ plain: true, facets: true, own: true, smoke: true, see: 0.34 });
  return worldMaterial({ plain: true, facets: true, side: DoubleSide, own: true, airy: true, dust: shape === 'puff' });
}
