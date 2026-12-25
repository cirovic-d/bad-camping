import { Mesh } from 'three';
import { Mesher } from '../../models/mesher.js';
import { worldMaterial } from '../render/material.js';

// What Rotgut could not keep down: glowing puddles that nobody should stand in.

export class Puddles {
  constructor(scene, world, bursts) {
    this.scene = scene;
    this.world = world;
    this.bursts = bursts;
    this.material = worldMaterial({ glow: true });
    this.list = [];
  }

  add({ x, z, r, t }) {
    const m = new Mesher(Math.round(x * 13 + z * 7) & 1023);
    // A flat blob that lies on the ground as it is.
    const n = 14;
    const at = (a, k) => {
      const far = r * k * (1 + Math.sin(a * 3 + x) * 0.12);
      const px = Math.cos(a) * far;
      const pz = Math.sin(a) * far;
      return [px, this.world.height(x + px, z + pz) + (k < 0.9 ? 0.05 : 0.025), pz];
    };
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      const b = ((i + 1) / n) * 6.283;
      m.color('#7fc85a', 0.1).emit(0.75).sheet([at(b, 0.62), at(a, 0.62), at(a, 0), at(b, 0)]);
      m.color('#4f8f4a', 0.12).emit(0.3).sheet([at(b, 1), at(a, 1), at(a, 0.62), at(b, 0.62)]);
    }
    const mesh = new Mesh(m.build(), this.material);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.list.push({ mesh, x, z, r, t, left: t });
  }

  update(dt) {
    this.list = this.list.filter((p) => {
      p.left -= dt;
      const k = Math.min(1, (p.t - p.left) * 4, p.left * 1.5);
      p.mesh.scale.set(k, 1, k);
      if (Math.random() < dt * 9) {
        const a = Math.random() * 6.28;
        const d = Math.random() * p.r * 0.8;
        const x = p.x + Math.cos(a) * d;
        const z = p.z + Math.sin(a) * d;
        this.bursts.goo(x, this.world.height(x, z) + 0.08, z, 2, '#a6e06a');
      }
      if (p.left > 0) return true;
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      return false;
    });
  }
}
