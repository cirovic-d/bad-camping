import { animalRig } from '../../models/animals/index.js';
import { spawnRig, Loose } from '../../models/rig.js';
import { worldMaterial } from '../render/material.js';
import { AnimalPose } from '../anim/animals.js';
import { follow } from '../anim/ease.js';

// The Crown's herd: deer made of cold light, there for one run and gone.

export class Ghosts {
  constructor(scene, bursts) {
    this.scene = scene;
    this.bursts = bursts;
    this.views = new Map();
  }

  update(dt, minions) {
    for (const [id, view] of this.views) {
      if (minions.has(id)) continue;
      this.scene.remove(view.rig.mesh);
      this.views.delete(id);
    }
    for (const g of minions.values()) {
      let view = this.views.get(g.id);
      if (!view) this.views.set(g.id, (view = this.make(g)));
      this.pose(dt, view, g);
    }
  }

  make(g) {
    const material = worldMaterial({ ghost: true, own: true, see: 0.7, depthWrite: true });
    const rig = spawnRig(animalRig('deer', 0), material);
    rig.mesh.castShadow = false;
    this.scene.add(rig.mesh);
    return { rig, material, pose: new AnimalPose('deer', rig, (g.id * 0.31) % 1), loose: new Loose(rig, {}), x: g.x, z: g.z, speed: 0, show: 0 };
  }

  pose(dt, view, g) {
    const { mesh } = view.rig;
    view.speed = follow(view.speed, dt > 0 ? Math.min(12, Math.hypot(g.x - view.x, g.z - view.z) / dt) : 0, 10, dt);
    view.show = Math.min(1, view.show + dt * 1.6);
    view.x = g.x;
    view.z = g.z;
    view.material.opacity = 0.72 * view.show * (0.85 + Math.sin(performance.now() * 0.01 + g.id) * 0.15);
    mesh.position.set(g.x, g.y + (1 - view.show) * 0.5, g.z);
    mesh.rotation.y = g.yaw + Math.PI;
    mesh.scale.setScalar(1.12);
    view.pose.update(dt, { state: g.wait ? 'alert' : 'flee', speed: view.speed, yaw: g.yaw, y: g.y, ground: g.y });
    if (Math.random() < dt * 14) this.bursts.wisp(g.x, g.y + 1, g.z);
  }

  hit(id) {
    const view = this.views.get(id);
    if (view) view.material.userData.flash.value = 1;
  }

  gone(d) {
    for (let i = 0; i < 16; i++) this.bursts.wisp(d.x, d.y + 1, d.z, 1.4);
  }
}
