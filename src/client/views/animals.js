import { ANIMALS } from '../../data/animals.js';
import { headScale } from '../../data/mods.js';
import { animalRig } from '../../models/animals/index.js';
import { spawnRig, Loose } from '../../models/rig.js';
import { worldMaterial } from '../render/material.js';
import { AnimalPose } from '../anim/animals.js';
import { followAngle } from '../anim/ease.js';

// Living animals. Far ones are not drawn, and those in the middle distance move at half rate.

const REACH = { rabbit: 75, frog: 40, bat: 55, owl: 80, pheasant: 80 };
const DEFAULT_REACH = 130;

// One of them has three.
export const headsOf = (rig) => Object.keys(rig.bones).filter((name) => /^head[LR]?$/.test(name)).map((name) => rig.bones[name]);

export class AnimalsView {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.views = new Map();
    this.pool = new Map(); // rigs of animals that are gone, by kind and coat
    this.frame = 0;
    this.mods = null;
  }

  update(dt, mirror, eye) {
    this.frame++;
    for (const [id, view] of this.views) if (!mirror.animals.has(id)) this.drop(id, view);
    for (const a of mirror.animals.values()) {
      const far = Math.hypot(a.x - eye.x, a.z - eye.z);
      const seen = !a.gone && far < (REACH[a.type] ?? DEFAULT_REACH);
      let view = this.views.get(a.id);
      if (!seen) {
        if (view) this.drop(a.id, view);
        continue;
      }
      if (!view) this.views.set(a.id, (view = this.make(a)));
      this.pose(dt, view, a, far);
    }
  }

  make(a) {
    const key = `${a.type}-${a.look % 4}`;
    const spare = this.pool.get(key)?.pop();
    if (spare) {
      spare.yaw = a.yaw;
      spare.loose.forget();
      this.scene.add(spare.rig.mesh);
      return spare;
    }
    const material = worldMaterial({ own: true, glow: true, rim: true });
    const rig = spawnRig(animalRig(a.type, a.look), material);
    this.scene.add(rig.mesh);
    const limbs = Object.fromEntries(Object.entries(rig.rig.limbs).filter(([, l]) => !l.dead));
    return { key, rig, material, heads: headsOf(rig), pose: new AnimalPose(a.type, rig, (a.id * 0.37) % 1), loose: new Loose(rig, limbs), yaw: a.yaw, flash: 0, wait: 0 };
  }

  drop(id, view) {
    this.scene.remove(view.rig.mesh);
    this.views.delete(id);
    if (!this.pool.has(view.key)) this.pool.set(view.key, []);
    const list = this.pool.get(view.key);
    if (list.length < 5) list.push(view);
  }

  pose(dt, view, a, far) {
    const { mesh } = view.rig;
    view.yaw = followAngle(view.yaw, a.yaw, 14, dt);
    mesh.position.set(a.x, a.y, a.z);
    mesh.rotation.set(0, view.yaw + Math.PI, 0);
    mesh.scale.setScalar(a.size);
    view.flash = Math.max(0, view.flash - dt * 7);
    view.material.userData.flash.value = view.flash;
    view.wait += dt;
    if (far > 45 && (this.frame + a.id) % 2) return;
    const ground = this.world.height(a.x, a.z);
    view.pose.update(view.wait, { state: a.state, speed: a.speed, yaw: a.yaw, y: a.y, ground });
    for (const bone of view.heads) bone.scale.multiplyScalar(headScale(this.mods, 'animal'));
    if (far < 35) {
      mesh.updateMatrixWorld(true);
      view.loose.update(view.wait);
    }
    view.wait = 0;
  }

  hit(id) {
    const view = this.views.get(id);
    if (!view) return;
    view.flash = 1;
    view.pose.jolt(4.5);
  }

  // Where an animal's head is, for its voice.
  static headHeight(a) {
    return ANIMALS[a.type].head[0] * a.size;
  }
}
