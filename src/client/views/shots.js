import { Mesh } from 'three';
import { ITEMS } from '../../data/items.js';
import { ANIMALS } from '../../data/animals.js';
import { itemGeometry } from '../../models/items/index.js';
import { animalRig } from '../../models/animals/index.js';
import { spawnRig } from '../../models/rig.js';
import { Mesher } from '../../models/mesher.js';
import { worldMaterial } from '../render/material.js';

// Whatever a creature throws. It flies here by the same arithmetic as on the host.

const own = new Map();

const SHAPES = {
  goo: (m) => m.color('#58d0b4', 0.12).emit(0.8).blob([0, 0, 0], [0.24, 0.2, 0.26], { detail: 1, lump: 0.2 }).blob([0.1, 0.12, -0.2], 0.12, { detail: 0 }),
  foot: (m) => m.color('#cdb99a', 0.1).loft([{ p: [0, 0, -0.18], r: 0.07 }, { p: [0, 0.01, 0], r: [0.09, 0.07] }, { p: [0, 0.03, 0.2], r: [0.1, 0.06] }], { sides: 6 }).color('#b3262a', 0.08).disc([0, 0, -0.185], 0.06, [0, 0, -1], 6).color('#8a5a9a', 0.05).stick([[-0.09, 0, -0.1], [0.09, 0, -0.1]], 0.02),
  rock: (m) => m.color('#7a6c5c', 0.12).blob([0, 0, 0], [0.3, 0.26, 0.28], { detail: 1, lump: 0.2 }),
  log: (m) => m.color('bark', 0.1).loft([{ p: [-1.5, 0, 0], r: 0.3 }, { p: [0, 0.03, 0], r: 0.33 }, { p: [1.5, 0, 0], r: 0.28 }], { sides: 8, rough: 0.06 }).color('woodLight', 0.05).disc([-1.51, 0, 0], 0.27, [-1, 0, 0], 8).disc([1.51, 0, 0], 0.25, [1, 0, 0], 8).color('bark', 0.1).stick([[0.5, 0.2, 0], [0.7, 0.62, 0.1]], 0.08, 0.05),
  feather: (m) => m.color('#8a7358', 0.1).loft([{ p: [0, 0, -0.5], r: 0.012 }, { p: [0, 0, -0.2], r: [0.09, 0.02] }, { p: [0, 0, 0.3], r: [0.07, 0.018] }, { p: [0, 0, 0.55], r: 0.006 }], { sides: 5 }).color('#58d0b4', 0.05).emit(0.7).stick([[0, 0, -0.5], [0, 0, 0.55]], 0.014, 0.008),
};

function shapeOf(kind) {
  if (!own.has(kind)) {
    const m = new Mesher(kind.length * 7 + 3);
    SHAPES[kind](m);
    own.set(kind, m.build());
  }
  return own.get(kind);
}

export class Shots {
  constructor(scene, world, bursts) {
    this.scene = scene;
    this.world = world;
    this.bursts = bursts;
    this.solid = worldMaterial({ glow: true });
    this.list = new Map();
  }

  add(d) {
    const mesh = this.make(d.k);
    mesh.position.set(d.x, d.y, d.z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    const long = d.k === 'feather';
    if (long) mesh.rotation.set(-Math.atan2(d.vy, Math.hypot(d.vx, d.vz)), Math.atan2(d.vx, d.vz), 0, 'YXZ');
    if (d.k === 'log') mesh.rotation.y = Math.atan2(d.vx, d.vz);
    this.list.set(d.id, { ...d, mesh, long, t: 0 });
  }

  make(kind) {
    if (SHAPES[kind]) return new Mesh(shapeOf(kind), this.solid);
    if (ITEMS[kind]) return new Mesh(itemGeometry(kind), this.solid);
    if (ANIMALS[kind]) return spawnRig(animalRig(kind, 0), this.solid).mesh;
    return new Mesh(shapeOf('rock'), this.solid);
  }

  update(dt) {
    for (const [id, s] of this.list) {
      s.t += dt;
      s.vy -= s.g * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      if (s.long) s.mesh.rotation.x = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz));
      else s.mesh.rotation.x += dt * (s.k === 'log' ? 7 : 11);
      if (s.k === 'goo' && Math.random() < 0.5) this.bursts.goo(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z, 1);
      if (s.t > 7 || s.mesh.position.y < this.world.height(s.mesh.position.x, s.mesh.position.z) - 2) this.remove(id);
    }
  }

  end(d) {
    this.remove(d.id);
    if (d.k === 'goo') return this.bursts.goo(d.x, d.y, d.z, 14);
    this.bursts.dust(d.x, d.y, d.z, d.k === 'log' ? 12 : 4, { mat: 'dirt', size: d.k === 'log' ? 0.5 : 0.24 });
    if (d.k === 'log' || d.k === 'rock') this.bursts.chips(d.x, d.y, d.z, 0, 1, 0, d.k === 'log' ? 'wood' : 'rock', 8);
    return undefined;
  }

  remove(id) {
    const s = this.list.get(id);
    if (!s) return;
    this.scene.remove(s.mesh);
    this.list.delete(id);
  }
}
