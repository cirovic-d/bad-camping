import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { SHADOW_LAYER } from './stage.js';

const CELL = 20;
const SIDE = 22;
const cellOf = (v) => Math.max(0, Math.min(SIDE - 1, Math.floor((v + 220) / CELL)));

// Draws thousands of still things that share a few shapes. Every few steps it works out
// which of them are near enough and in front of the camera, and at which level of detail.
//
// kinds: [{ shapes: [near, middle, far], material, near (material of the first shape), shadow }], things: [{ kind, x, y, z, yaw, s }]
export class ScatterView {
  constructor(scene, kinds, things) {
    this.kinds = kinds;
    this.things = things;
    this.hidden = new Set();
    this.cells = Array.from({ length: SIDE * SIDE }, () => []);
    this.matrices = new Float32Array(things.length * 16);
    this.reach = 6;
    this.placeAll();
    this.meshes = kinds.map((kind) => this.makeMeshes(scene, kind));
    this.last = { x: 1e9, z: 0, yaw: 0, far: 0 };
    this.eye = new Vector3();
  }

  placeAll() {
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const counts = this.kinds.map(() => 0);
    this.things.forEach((t, i) => {
      m.compose(new Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.yaw ?? 0), new Vector3(t.s, t.s * (t.sy ?? 1), t.s));
      m.toArray(this.matrices, i * 16);
      this.cells[cellOf(t.z) * SIDE + cellOf(t.x)].push(i);
      counts[t.kind]++;
    });
    this.kinds.forEach((k, i) => (k.count = counts[i]));
  }

  makeMeshes(scene, kind) {
    const make = (geometry, material, max) => {
      const mesh = new InstancedMesh(geometry, material, Math.max(1, Math.min(kind.count, max)));
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    const levels = kind.shapes.map((g, i) => {
      const mesh = make(g, (i === 0 && kind.near) || kind.material, kind.max ?? 4000);
      mesh.receiveShadow = kind.receive !== false;
      return mesh;
    });
    let shadow = null;
    if (kind.shadow) {
      shadow = make(kind.shapes[kind.shapes.length - 1], kind.material, kind.max ?? 4000);
      shadow.castShadow = true;
      shadow.layers.set(SHADOW_LAYER);
    }
    return { levels, shadow };
  }

  // Shows or hides one thing, for trees that fall.
  hide(index, hidden) {
    if (hidden) this.hidden.add(index);
    else this.hidden.delete(index);
    this.last.x = 1e9;
  }

  // reaches: metres up to which each level of detail is used. The last one ends the view.
  update(camera, reaches, shadowReach) {
    camera.getWorldPosition(this.eye);
    const { x, z } = this.eye;
    const e = camera.matrixWorld.elements;
    const fx = -e[8];
    const fz = -e[10];
    const yaw = Math.atan2(fx, fz);
    const far = reaches[reaches.length - 1];
    const { last } = this;
    const turned = Math.abs(Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw)));
    if (Math.hypot(x - last.x, z - last.z) < 1.2 && turned < 0.06 && last.far === far) return;
    Object.assign(last, { x, z, yaw, far });
    this.fill(x, z, fx, fz, camera, reaches, shadowReach);
  }

  fill(x, z, fx, fz, camera, reaches, shadowReach) {
    const flat = Math.hypot(fx, fz);
    // Looking steeply up or down, everything around may be in view.
    const steep = flat < 0.5;
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) + 0.16;
    const cosHalf = Math.cos(Math.min(1.5, half));
    const ux = fx / (flat || 1);
    const uz = fz / (flat || 1);
    const far = reaches[reaches.length - 1];
    for (const { levels, shadow } of this.meshes) {
      for (const mesh of levels) mesh.count = 0;
      if (shadow) shadow.count = 0;
    }
    for (let j = cellOf(z - far); j <= cellOf(z + far); j++) {
      for (let i = cellOf(x - far); i <= cellOf(x + far); i++) {
        for (const k of this.cells[j * SIDE + i]) this.consider(k, x, z, ux, uz, steep, cosHalf, reaches, shadowReach);
      }
    }
    for (const { levels, shadow } of this.meshes) {
      for (const mesh of levels) mesh.instanceMatrix.needsUpdate = true;
      if (shadow) shadow.instanceMatrix.needsUpdate = true;
    }
  }

  consider(k, x, z, ux, uz, steep, cosHalf, reaches, shadowReach) {
    if (this.hidden.size && this.hidden.has(k)) return;
    const t = this.things[k];
    const dx = t.x - x;
    const dz = t.z - z;
    const d = Math.hypot(dx, dz);
    const set = this.meshes[t.kind];
    if (set.shadow && d < shadowReach) this.add(set.shadow, k);
    if (d > reaches[reaches.length - 1]) return;
    if (!steep && d > this.reach && (dx * ux + dz * uz + this.reach) / (d + 0.01) < cosHalf - 0.02) return;
    let level = 0;
    while (level < set.levels.length - 1 && d > reaches[level]) level++;
    this.add(set.levels[level], k);
  }

  add(mesh, k) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const from = k * 16;
    const to = mesh.count++ * 16;
    const out = mesh.instanceMatrix.array;
    const { matrices } = this;
    for (let i = 0; i < 16; i++) out[to + i] = matrices[from + i];
  }
}
