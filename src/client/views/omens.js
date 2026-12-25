import { Group, Mesh } from 'three';
import { PLACES } from '../../data/map.js';
import { Mesher } from '../../models/mesher.js';
import { worldMaterial } from '../render/material.js';

// Things in the forest that were not there yesterday: prints that are too big, bark that was
// scratched too high up. Nothing on the first day, a little more every day after that.

// day, kind, place, metres from it, steps or height, direction
const OMENS = [
  { day: 2, kind: 'hare', near: 'stump', dx: -9, dz: 7, yaw: 2.4, n: 5 },
  { day: 2, kind: 'claws', near: 'cave', r: 16 },
  { day: 2, kind: 'claws', near: 'stump', r: 15 },
  { day: 2, kind: 'bear', near: 'cave', dx: 7, dz: 10, yaw: 0.6, n: 6 },
  { day: 3, kind: 'claws', near: 'vendor', r: 19 },
  { day: 3, kind: 'hare', near: 'camp', dx: 17, dz: -9, yaw: 1.2, n: 4 },
  { day: 3, kind: 'hoof', near: 'oak', dx: 8, dz: -9, yaw: 0.8, n: 7 },
  { day: 4, kind: 'claws', near: 'tower', r: 15 },
  { day: 4, kind: 'bear', near: 'lake', dx: -20, dz: 6, yaw: 1.9, n: 6 },
  { day: 5, kind: 'hoof', near: 'camp', dx: -16, dz: 8, yaw: 2.2, n: 6 },
  { day: 6, kind: 'claws', near: 'camp', r: 17 },
];

export class Omens {
  constructor(scene, world) {
    this.world = world;
    this.root = new Group();
    scene.add(this.root);
    this.byDay = new Map();
    this.solid = worldMaterial({ glow: true });
    for (const day of new Set(OMENS.map((o) => o.day))) this.build(day);
  }

  build(day) {
    const m = new Mesher(day * 17);
    for (const o of OMENS) if (o.day === day && PLACES[o.near]) (o.kind === 'claws' ? this.scratch : this.walk).call(this, m, o);
    if (!m.triangles) return;
    const mesh = new Mesh(m.build(), this.solid);
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.root.add(mesh);
    this.byDay.set(day, mesh);
  }

  show(day) {
    for (const [from, mesh] of this.byDay) mesh.visible = day >= from;
  }

  // A line of prints pressed into the ground, left and right in turn.
  walk(m, o) {
    const from = PLACES[o.near];
    const step = { hare: 2.9, bear: 1.5, hoof: 1.7 }[o.kind];
    for (let i = 0; i < o.n; i++) {
      const side = i % 2 ? 1 : -1;
      const x = from.x + o.dx - Math.sin(o.yaw) * step * i + Math.cos(o.yaw) * 0.34 * side;
      const z = from.z + o.dz - Math.cos(o.yaw) * step * i - Math.sin(o.yaw) * 0.34 * side;
      const y = this.world.height(x, z);
      if (this.world.waterDepth(x, z) > 0) continue;
      const n = slope(this.world, x, z);
      m.at([x, y + 0.018, z], [n.x, o.yaw + side * 0.1, n.z], 1, () => PRINTS[o.kind](m));
    }
  }

  // Three long cuts through the bark, higher than anybody can reach.
  scratch(m, o) {
    const from = PLACES[o.near];
    let best = null;
    for (const t of this.world.trees) {
      const d = Math.hypot(t.x - from.x, t.z - from.z);
      if (d > 6 && (!best || Math.abs(d - o.r) < Math.abs(best.d - o.r)) && (t.r ?? 0.3) > 0.2) best = { t, d };
    }
    if (!best) return;
    const { t } = best;
    const yaw = Math.atan2(from.x - t.x, from.z - t.z);
    const r = (t.r ?? 0.3) * 1.02;
    m.at([t.x, this.world.height(t.x, t.z) + 2.5, t.z], [0, yaw, 0], 1, () => {
      for (const k of [-1, 0, 1]) {
        const x = k * 0.1;
        const z = Math.sqrt(Math.max(0.01, r * r - x * x));
        m.color('#e0c69a', 0.06).loft([{ p: [x - 0.05, 0.55 - Math.abs(k) * 0.1, z * 0.94], r: 0.008 }, { p: [x, 0.2, z * 0.985], r: [0.032, 0.03] }, { p: [x + 0.03, -0.25, z], r: [0.034, 0.03] }, { p: [x + 0.07, -0.7 + Math.abs(k) * 0.12, z * 0.98], r: 0.006 }], { sides: 5, rough: 0.12, ref: [0, 0, 1] });
      }
    });
  }
}

const DARK = '#4d3c2c';
const pad = (m, x, z, rx, rz) => m.color(DARK, 0.08).poly(Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * rx, 0, z - Math.sin(i * 0.785) * rz]));

const PRINTS = {
  hare(m) {
    for (const s of [-1, 1]) {
      pad(m, 0.2 * s, 0.1, 0.13, 0.42);
      for (const k of [-1, 0, 1]) pad(m, 0.2 * s + k * 0.08, -0.36, 0.045, 0.07);
    }
  },
  bear(m) {
    pad(m, 0, 0.08, 0.27, 0.21);
    for (let k = -2; k <= 2; k++) {
      pad(m, k * 0.115, -0.2 + Math.abs(k) * 0.035, 0.052, 0.065);
      pad(m, k * 0.13, -0.36 + Math.abs(k) * 0.05, 0.014, 0.06);
    }
  },
  hoof(m) {
    for (const s of [-1, 1]) pad(m, 0.075 * s, 0, 0.062, 0.2);
  },
};

// How far the ground leans under a print.
function slope(world, x, z) {
  const e = 0.4;
  const dx = world.height(x + e, z) - world.height(x - e, z);
  const dz = world.height(x, z + e) - world.height(x, z - e);
  return { x: Math.atan2(dz, 2 * e), z: -Math.atan2(dx, 2 * e) };
}
