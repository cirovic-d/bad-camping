import { BackSide, Group, Mesh, MeshBasicMaterial } from 'three';
import { Mesher } from '../../models/mesher.js';
import { itemGeometry } from '../../models/items/index.js';
import { worldMaterial } from '../render/material.js';

// The inside of Mother Croak: warm, wet, and not empty. It hangs high above the valley, and
// the camera goes there while somebody is swallowed.

export const BELLY_HEIGHT = 140;
const JUNK = ['boot', 'bucket', 'rubber_duck', 'frying_pan', 'gnome'];

export class Belly {
  constructor(scene) {
    this.scene = scene;
    this.root = null;
    this.t = 0;
  }

  build() {
    this.root = new Group();
    const m = new Mesher(41);
    m.color('#5b2b3f', 0.2).blob([0, 0, 0], [2.3, 1.9, 2.3], { detail: 3, lump: 0.1, shadeY: 0.35, top: '#8a4152' });
    this.wall = new Mesh(m.build(), new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false }));
    const folds = new Mesher(42);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      const ring = Array.from({ length: 7 }, (_, j) => {
        const b = (j / 6 - 0.5) * 2.5;
        const r = 2.12 + Math.sin(i * 2 + j) * 0.05;
        return { p: [Math.cos(a + Math.sin(j) * 0.06) * Math.cos(b) * r, Math.sin(b) * r * 0.82, Math.sin(a + Math.sin(j) * 0.06) * Math.cos(b) * r], r: 0.13 + (j % 2) * 0.05 };
      });
      folds.color(i % 3 ? '#a2566a' : '#74384c', 0.12).loft(ring, { sides: 5, rough: 0.14 });
    }
    folds.color('glowTeal', 0.12).emit(1);
    for (const [x, y, z, r] of [[1.6, 0.7, -0.9, 0.1], [-1.5, 0.9, -1.0, 0.13], [0.4, 1.4, -1.4, 0.08], [-1.8, -0.1, 0.8, 0.09], [1.2, 1.1, 1.2, 0.1], [0.2, 0.9, 1.9, 0.12]]) folds.blob([x, y, z], r, { detail: 1 });
    this.folds = new Mesh(folds.build(), new MeshBasicMaterial({ vertexColors: true, fog: false }));
    const pool = new Mesher(43);
    pool.color('#6fc79a', 0.12).disc([0, 0, 0], 2.1, [0, 1, 0], 14);
    this.pool = new Mesh(pool.build(), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.82, fog: false }));
    this.junk = JUNK.map((type, i) => {
      const mesh = new Mesh(itemGeometry(type), worldMaterial({ glow: true }));
      mesh.userData.a = (i / JUNK.length) * 6.283 + 0.5;
      return mesh;
    });
    this.root.add(this.wall, this.folds, this.pool, ...this.junk);
    this.scene.add(this.root);
  }

  // at: where the camera stands, or null. Knife stabs make it flinch.
  update(dt, at, stage, flinch = 0) {
    if (!at) {
      if (this.root) this.root.visible = false;
      return;
    }
    if (!this.root) this.build();
    this.t += dt;
    const { t, root } = this;
    root.visible = true;
    root.position.set(at.x, at.y - 0.15, at.z);
    const beat = Math.max(0, Math.sin(t * 4.4)) ** 6 * 0.05 + flinch * 0.16;
    root.scale.set(1 + Math.sin(t * 1.7) * 0.06 - beat, 1 + Math.sin(t * 1.3 + 1) * 0.07 + beat, 1 + Math.sin(t * 2.1 + 2) * 0.06 - beat);
    root.rotation.set(Math.sin(t * 0.7) * 0.09, Math.sin(t * 0.31) * 0.3, Math.sin(t * 0.9) * 0.11);
    this.pool.position.y = -0.95 + Math.sin(t * 1.9) * 0.04;
    for (const [i, mesh] of this.junk.entries()) {
      const a = mesh.userData.a + t * 0.05;
      const r = 1.15 + (i % 2) * 0.35;
      mesh.position.set(Math.cos(a) * r, this.pool.position.y + 0.04 + Math.sin(t * 1.6 + i) * 0.06, Math.sin(a) * r);
      mesh.rotation.set(0.5 + Math.sin(t + i) * 0.3, a * 2, 0.9 + Math.sin(t * 1.2 + i * 2) * 0.25);
    }
    stage.lights.ask(at.x + 0.3, at.y - 0.6, at.z - 0.5, '#7dffd0', 5, 5, 6);
    stage.lights.ask(at.x - 0.6, at.y + 0.9, at.z + 0.4, '#ff9a9a', 3, 5, 6);
  }
}
