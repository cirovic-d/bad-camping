import { Mesh, Object3D } from 'three';
import { treeGeometry } from '../../models/trees.js';
import { worldMaterial } from '../render/material.js';

// Trees that were pushed over. The forest hides the standing one; here it comes down, once,
// and lies there until the morning.

const TIME = 1.15;

export class Falls {
  constructor(scene, world, bursts) {
    this.scene = scene;
    this.world = world;
    this.material = worldMaterial({ glow: true });
    this.bursts = bursts;
    this.list = [];
  }

  add(tree, yaw) {
    if (this.list.some((f) => f.tree === tree)) return;
    const root = new Object3D();
    root.position.set(tree.x, tree.y, tree.z);
    root.rotation.order = 'YXZ';
    root.rotation.y = yaw + Math.PI;
    const turned = new Mesh(treeGeometry(tree.kind, tree.variant < 0.5 ? 0 : 1, 0), this.material);
    turned.castShadow = turned.receiveShadow = true;
    turned.rotation.y = tree.yaw - yaw - Math.PI;
    turned.scale.setScalar(tree.s);
    root.add(turned);
    this.scene.add(root);
    this.list.push({ tree, root, yaw, t: 0, down: false });
  }

  // Trees that stand again after the night.
  keep(ids) {
    const lying = new Set(ids.map((id) => this.world.trees[id]));
    this.list = this.list.filter((f) => {
      if (lying.has(f.tree)) return true;
      this.scene.remove(f.root);
      return false;
    });
    for (const tree of lying) if (!this.list.some((f) => f.tree === tree)) this.layDown(tree);
  }

  // It fell before this player came.
  layDown(tree) {
    this.add(tree, tree.yaw);
    const f = this.list[this.list.length - 1];
    f.t = TIME;
    f.down = true;
    f.root.rotation.x = 1.5;
  }

  update(dt) {
    for (const f of this.list) {
      if (f.down) continue;
      f.t += dt;
      const k = Math.min(1, f.t / TIME);
      f.root.rotation.x = 1.5 * k * k;
      if (k < 1) continue;
      f.down = true;
      this.crash(f);
    }
  }

  crash({ tree, yaw }) {
    for (let d = 2; d < 9; d += 1.4) {
      const x = tree.x - Math.sin(yaw) * d;
      const z = tree.z - Math.cos(yaw) * d;
      const y = this.world.height(x, z);
      this.bursts.dust(x, y + 0.2, z, 4, { mat: 'leaves', size: 0.5, power: 1.6 });
      this.bursts.leaves(x, y + 0.4, z, 7, 1.4, 2);
    }
  }
}
