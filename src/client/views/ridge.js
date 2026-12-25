import { InstancedMesh, Matrix4, Quaternion, Euler, Vector3 } from 'three';
import { Mesher } from '../../models/mesher.js';
import { worldMaterial } from '../render/material.js';
import { ease } from '../anim/ease.js';

// The line of broken earth over something that digs. It rises under the digger and sinks
// slowly behind it, so one can see where it came from and where it is going.

const LUMPS = 64;
const STAY = 5; // seconds
const m = new Matrix4();
const q = new Quaternion();
const e = new Euler();
const p = new Vector3();
const s = new Vector3();

export class Ridge {
  constructor(scene, world, bursts) {
    const shape = new Mesher(5);
    shape.color('dirt', 0.12).blob([0, 0, 0], [0.72, 0.46, 0.72], { detail: 1, lump: 0.22 });
    shape.color('#6b523c', 0.12).blob([0.4, 0.12, 0.3], [0.34, 0.26, 0.3], { detail: 0, lump: 0.2 }).blob([-0.42, 0.08, -0.2], [0.3, 0.24, 0.34], { detail: 0, lump: 0.2 });
    shape.color('#7d8f4a', 0.12).at([0.1, 0.4, 0.05], [0.5, 0.4, 0.3], 1, () => shape.box([0, 0, 0], [0.5, 0.07, 0.42], { rough: 0.1 }));
    this.mesh = new InstancedMesh(shape.build(), worldMaterial(), LUMPS);
    this.mesh.count = 0;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.world = world;
    this.bursts = bursts;
    this.lumps = [];
    this.last = null;
    this.t = 0;
  }

  // digger: { x, z, power } or null. power 1 while it travels, more just before it comes up.
  update(dt, digger) {
    this.t += dt;
    if (digger) {
      const far = this.last ? Math.hypot(digger.x - this.last.x, digger.z - this.last.z) : 9;
      if (far > 0.52) {
        const a = Math.random() * 6.28;
        this.lumps.push({ x: digger.x + Math.cos(a) * 0.32, z: digger.z + Math.sin(a) * 0.32, born: this.t, yaw: a, size: 0.8 + Math.random() * 0.5, tilt: (Math.random() - 0.5) * 0.5 });
        if (this.lumps.length > LUMPS) this.lumps.shift();
        this.last = { x: digger.x, z: digger.z };
      }
      const y = this.world.height(digger.x, digger.z);
      if (Math.random() < dt * 26 * digger.power) this.bursts.soil(digger.x, y + 0.25, digger.z, 2, 0.55 * digger.power, 0.7);
      if (Math.random() < dt * 9) this.bursts.dust(digger.x, y + 0.3, digger.z, 1, { mat: 'dirt', size: 0.5 });
    } else this.last = null;
    this.lumps = this.lumps.filter((l) => this.t - l.born < STAY);
    this.mesh.count = this.lumps.length;
    this.mesh.visible = this.mesh.count > 0;
    if (!this.mesh.visible) return;
    this.lumps.forEach((l, i) => {
      const age = this.t - l.born;
      const near = digger ? Math.max(0, 1 - Math.hypot(l.x - digger.x, l.z - digger.z) / 2.2) * (digger.power - 0.6) : 0;
      const up = ease(0, 0.16, age) * (1 - ease(STAY * 0.55, STAY, age)) * l.size * (1 + near * 0.8);
      p.set(l.x, this.world.height(l.x, l.z) - 0.3 + up * 0.36 + (near > 0 ? Math.sin(this.t * 40 + i) * 0.03 : 0), l.z);
      this.mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(l.tilt, l.yaw, l.tilt * 0.7)), s.set(l.size, Math.max(0.05, up), l.size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
