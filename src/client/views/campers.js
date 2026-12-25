import { Group, Mesh, Quaternion, Vector3 } from 'three';
import { camperRig } from '../../models/camper/index.js';
import { cleanLook } from '../../models/camper/looks.js';
import { itemGeometry } from '../../models/items/index.js';
import { spawnRig, Loose } from '../../models/rig.js';
import { ITEMS } from '../../data/items.js';
import { headScale } from '../../data/mods.js';
import { worldMaterial } from '../render/material.js';
import { CamperPose } from '../anim/camper.js';
import { ease, follow, followAngle } from '../anim/ease.js';
import { SHADOW_LAYER } from '../render/stage.js';

// The campers. One's own is there too: a shadow with a head, and a body without one, so
// that looking down shows a belly, legs and feet.

const BODY_MIDDLE = 0.95; // of a standing camper, where the falling body turns
const v = new Vector3();
const q = new Quaternion();

export class CampersView {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    this.mods = null;
    this.ground = (x, z) => world.height(x, z);
  }

  // looks: from the shared state, by index. me: own index or -1.
  setLooks(players, me) {
    players.forEach((p, i) => {
      const look = cleanLook(p.look);
      const key = JSON.stringify(look) + (i === me ? 'me' : '');
      if (this.list[i]?.key === key) return;
      if (this.list[i]) this.remove(this.list[i]);
      this.list[i] = this.make(look, i, key, i === me);
    });
    while (this.list.length > players.length) this.remove(this.list.pop());
  }

  make(look, i, key, own) {
    const material = worldMaterial({ own: true, glow: true, rim: true });
    const root = new Group();
    const rig = spawnRig(camperRig(look), material);
    root.add(rig.mesh);
    const solid = worldMaterial({ glow: true });
    const held = new Mesh(undefined, solid);
    held.castShadow = true;
    held.visible = false;
    const view = { key, i, root, rig, material, pose: new CamperPose(rig, i * 0.29 + 0.1), held, heldKey: '', yaw: 0, flash: 0, scared: 0, limpT: 0, own, wasLimp: false, seen: true };
    view.pose.hold.add(held);
    view.loose = new Loose(rig, rig.rig.limbs);
    view.lantern = new Mesh(itemGeometry('lantern'), solid);
    view.lantern.visible = false;
    root.add(view.lantern);
    if (own) this.splitOwn(view, look, solid);
    this.scene.add(root);
    return view;
  }

  // The full body only casts a shadow. A second one without head and arms is what one sees.
  splitOwn(view, look) {
    view.below = spawnRig(camperRig(look), view.material);
    view.below.mesh.castShadow = false;
    view.belowPose = new CamperPose(view.below, view.i * 0.29 + 0.1);
    view.root.add(view.below.mesh);
    this.dress(view);
  }

  dress(view) {
    for (const mesh of [view.rig.mesh, view.held]) {
      mesh.layers.set(SHADOW_LAYER);
      if (this.wholeOwn) mesh.layers.enable(0);
    }
  }

  // At the mirror one sees the whole own camper instead of the headless half.
  showOwn(i, yes) {
    this.wholeOwn = yes;
    if (this.list[i]?.below) this.dress(this.list[i]);
  }

  remove(view) {
    this.scene.remove(view.root);
  }

  // One camper for one frame. s: x, y, z, yaw and everything CamperPose wants, plus limp
  // (a quaternion or null), asleep, visible, loud.
  update(dt, i, s) {
    const view = this.list[i];
    if (!view) return;
    const { root, rig, pose } = view;
    root.visible = s.visible !== false;
    if (!root.visible) return;
    view.flash = Math.max(0, view.flash - dt * 6);
    view.material.userData.flash.value = view.flash;
    view.scared = follow(view.scared, Math.max(s.scared ?? 0, view.flash), 4, dt);
    this.setHeld(view, s);
    if (s.limp) return this.goLimp(dt, view, s);
    if (view.wasLimp) this.standAgain(view);
    root.position.set(s.x, s.y, s.z);
    view.yaw = view.own ? s.yaw : followAngle(view.yaw, s.yaw, 18, dt);
    root.rotation.set(0, view.yaw + Math.PI, 0);
    if (s.asleep) pose.sleep(dt);
    else pose.update(dt, { ...s, scared: view.scared });
    pose.settle(dt);
    this.finish(dt, view, s, pose, rig);
    if (view.own) this.showBelow(dt, view, s);
    return undefined;
  }

  finish(dt, view, s, pose, rig) {
    rig.bones.head.scale.multiplyScalar(headScale(this.mods, 'camper'));
    const lit = s.lantern && !s.asleep;
    view.lantern.visible = lit && !view.own;
    if (!lit) return;
    // Hangs from the belt on the left while the hands are busy.
    view.lantern.position.set(0.27, 0.72 - (pose.drop ?? 0), 0.06);
    view.lantern.rotation.z = Math.sin(pose.beat ?? 0) * 0.16 * (pose.go ?? 0);
  }

  showBelow(dt, view, s) {
    const { below, belowPose } = view;
    belowPose.update(dt, s);
    belowPose.settle(dt);
    const { bones } = below;
    bones.head.scale.setScalar(0.0001);
    bones.armL.scale.setScalar(0.0001);
    bones.armR.scale.setScalar(0.0001);
    // Stands a little behind the eye, or the chest would fill the view.
    below.mesh.position.set(0, 0, -0.2 - Math.max(0, belowPose.crouch) * 0.12);
    // Whoever looks straight down leans out of the way, or the view would end in the own collar.
    below.mesh.rotation.x = -0.24 * ease(0.55, 1.3, -s.pitch);
    below.mesh.visible = s.state === 'up' && !s.asleep && !s.swim && !this.wholeOwn;
  }

  goLimp(dt, view, s) {
    const { root, rig, loose } = view;
    if (!view.wasLimp) {
      view.wasLimp = true;
      view.pose.reset();
      loose.forget();
      view.limpT = 0;
    }
    if (view.below) view.below.mesh.visible = false;
    view.lantern.visible = false;
    view.limpT += dt;
    root.position.set(s.x, s.y + 0.24, s.z);
    root.quaternion.set(s.limp.x, s.limp.y, s.limp.z, s.limp.w).normalize();
    rig.mesh.position.set(0, -BODY_MIDDLE, 0);
    const shut = s.state === 'dead' ? 1.29 : 0.02;
    rig.bones.lidL.scale.setScalar(shut);
    rig.bones.lidR.scale.setScalar(shut);
    rig.bones.mouth.scale.set(1.2, 1 + (s.loud ?? 0) * 3 + (s.state === 'dead' ? 0.4 : 1.8), 1);
    root.updateMatrixWorld(true);
    loose.update(dt, { stiff: 0.03, ground: s.held3 ? null : this.ground });
    return undefined;
  }

  standAgain(view) {
    view.wasLimp = false;
    view.rig.mesh.position.set(0, 0, 0);
    for (const bone of Object.values(view.rig.bones)) bone.quaternion.identity();
  }

  setHeld(view, s) {
    const show = s.held && !s.carry && !s.limp && !s.asleep && !s.swim;
    const key = show ? `${s.held}|${s.heldSt}|${s.heldUp}` : '';
    if (key === view.heldKey) return;
    view.heldKey = key;
    view.held.visible = !!show;
    if (!show) return;
    view.held.geometry = itemGeometry(s.held, { st: s.heldSt, up: s.heldUp });
    const def = ITEMS[s.held];
    view.held.position.y = def && !def.weapon ? Math.min(0.1, (def.shape.r ?? def.shape[1]) * 0.6) : 0;
  }

  // Where things in both arms hang, in the world.
  carryPoint(i, out) {
    const view = this.list[i];
    if (!view) return null;
    out.position.set(0, 0.95, 0.72).applyMatrix4(view.root.matrixWorld);
    out.quaternion.copy(view.root.quaternion);
    return out;
  }

  headPoint(i, out) {
    const view = this.list[i];
    if (!view) return null;
    view.rig.bones.head.getWorldPosition(out);
    return out.add(v.set(0, 0.25, 0).applyQuaternion(view.root.getWorldQuaternion(q)));
  }

  flash(i) {
    if (this.list[i]) this.list[i].flash = 1;
  }

  fright(i) {
    if (this.list[i]) this.list[i].scared = 1;
  }

  // Hit by something light that flew along dx, dz.
  stagger(i, dx, dz, power) {
    const view = this.list[i];
    if (!view) return;
    const [c, n] = [Math.cos(view.yaw + Math.PI), Math.sin(view.yaw + Math.PI)];
    this.fright(i);
    this.act(i, 'staggered', { x: dx * c - dz * n, z: dx * n + dz * c, power });
  }

  act(i, name, value) {
    this.list[i]?.pose[name](value);
    this.list[i]?.belowPose?.[name](value);
  }
}
