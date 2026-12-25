import { Group, Mesh, Quaternion, Vector3 } from 'three';
import { ITEMS } from '../../data/items.js';
import { ANIMALS } from '../../data/animals.js';
import { headScale } from '../../data/mods.js';
import { itemGeometry } from '../../models/items/index.js';
import { animalRig, tornRig } from '../../models/animals/index.js';
import { litter } from '../../models/animals/torn.js';
import { spawnRig, Loose } from '../../models/rig.js';
import { worldMaterial } from '../render/material.js';
import { headsOf } from './animals.js';

// Everything loose: items on the ground, in the air and in somebody's arms, and carcasses,
// whose limbs flop about on this screen only.

const FAR_SMALL = 45;
const FAR = 90;
const tip = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const q = new Quaternion();
const v = new Vector3();

export class ThingsView {
  constructor(scene, world, bursts) {
    this.scene = scene;
    this.world = world;
    this.bursts = bursts;
    this.solid = worldMaterial({ glow: true });
    this.views = new Map();
    this.flying = []; // things on their way into a pocket
    this.flyT = 0;
    this.mods = null;
    this.ground = (x, z) => world.height(x, z);
  }

  // carriedAt(player index) returns where a camper holds things, or null.
  update(dt, mirror, eye, carriedAt) {
    const bloody = this.bursts.settings.blood !== false;
    for (const [id, view] of this.views) if (!mirror.things.has(id) || (view.torn && view.bloody !== bloody)) this.forget(id, view);
    for (const t of mirror.things.values()) {
      let view = this.views.get(t.id);
      if (!view) this.views.set(t.id, (view = this.make(t, bloody)));
      if (t.kind === 'item') this.refresh(view, t);
      this.place(view, t, eye, carriedAt, dt);
    }
    this.fly(dt);
    this.buzz(dt, mirror, eye);
  }

  make(t, bloody) {
    return t.kind === 'item' ? this.makeItem(t) : this.makeCarcass(t, bloody);
  }

  forget(id, view) {
    this.scene.remove(view.root);
    if (view.litter) this.scene.remove(view.litter);
    view.litter?.geometry.dispose();
    this.views.delete(id);
  }

  makeItem(t) {
    const root = new Mesh(this.geometry(t.stack), this.solid);
    root.castShadow = root.receiveShadow = true;
    this.scene.add(root);
    const { shape, r } = ITEMS[t.stack.type];
    const big = Math.max(...(Array.isArray(shape) ? shape : [shape?.r ?? r ?? 0.1]));
    return { root, key: keyOf(t.stack), far: big < 0.16 ? FAR_SMALL : FAR, pop: 0 };
  }

  geometry(stack) {
    return itemGeometry(stack.type, { st: stack.st, up: stack.up });
  }

  // Meat changes on the grill and as it goes off. Bigger stacks look bigger.
  refresh(view, t) {
    const key = keyOf(t.stack);
    if (view.key === key) return;
    view.key = key;
    view.root.geometry = this.geometry(t.stack);
  }

  makeCarcass(t, bloody) {
    const root = new Group();
    const rig = spawnRig(t.torn ? tornRig(t.animal, t.look, bloody) : animalRig(t.animal, t.look), this.solid);
    rig.mesh.scale.setScalar(t.size);
    const def = ANIMALS[t.animal];
    rig.mesh.position.set(0, -def.body[0] * t.size, -def.body[1] * t.size);
    root.add(rig.mesh);
    this.scene.add(root);
    for (const bone of headsOf(rig)) bone.scale.setScalar(headScale(this.mods, 'animal'));
    // Now and then one eye stays open, to be sure.
    const lids = Object.keys(rig.bones).filter((name) => name.startsWith('lid'));
    lids.forEach((name, i) => rig.bones[name].scale.setScalar(i % 2 && t.id % 3 === 0 ? 0.02 : 1));
    foldWings(rig.bones);
    return { root, rig, loose: new Loose(rig, rig.rig.limbs), calm: 0, far: FAR, size: t.size, torn: !!t.torn, bloody, litter: null };
  }

  place(view, t, eye, carriedAt, dt) {
    const { root } = view;
    const held = t.holder ? carriedAt(t.holder - 1) : null;
    if (held) {
      root.position.copy(held.position);
      root.quaternion.copy(held.quaternion);
      if (t.kind === 'carcass') root.quaternion.multiply(ACROSS);
    } else {
      root.position.set(t.x, t.y, t.z);
      root.quaternion.set(t.q[0], t.q[1], t.q[2], t.q[3]);
      if (t.kind === 'carcass') root.quaternion.multiply(tip);
    }
    const far = Math.hypot(root.position.x - eye.x, root.position.z - eye.z);
    root.visible = far < view.far;
    if (t.kind !== 'carcass' || !root.visible) return;
    view.calm = t.moving || t.holder ? 0 : view.calm + dt;
    if (view.torn && !view.litter && view.calm > 0.3) this.scatter(view, t);
    if (view.calm < 3 && far < 40) {
      root.updateMatrixWorld(true);
      view.loose.update(dt, { stiff: 0.02, ground: held ? null : this.ground });
    }
  }

  // Where something was eaten, it was not eaten tidily. This stays when the body is moved.
  scatter(view, t) {
    view.litter = new Mesh(litter(t.x, t.z, this.ground, ANIMALS[t.animal].body[2] * t.size, view.bloody), this.solid);
    view.litter.receiveShadow = true;
    this.scene.add(view.litter);
  }

  // An item jumps from where it lay into the hand of whoever took it.
  pickUp(type, st, x, y, z, target) {
    const mesh = new Mesh(itemGeometry(type, { st }), this.solid);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.flying.push({ mesh, from: mesh.position.clone(), target, t: 0 });
  }

  fly(dt) {
    this.flying = this.flying.filter((f) => {
      f.t += dt / 0.17;
      if (f.t >= 1) {
        this.scene.remove(f.mesh);
        return false;
      }
      f.target(v);
      f.mesh.position.lerpVectors(f.from, v, f.t * f.t);
      f.mesh.position.y += Math.sin(f.t * Math.PI) * 0.22;
      f.mesh.scale.setScalar(1 - f.t * 0.6);
      f.mesh.rotation.x += dt * 14;
      return true;
    });
  }

  // Flies find old meat before anybody else does.
  buzz(dt, mirror, eye) {
    this.flyT -= dt;
    if (this.flyT > 0) return;
    this.flyT = 0.09;
    for (const t of mirror.things.values()) {
      const off = t.stack?.st === 'spoiled' || t.torn;
      if (off && !t.holder && Math.hypot(t.x - eye.x, t.z - eye.z) < 16) this.bursts.fly(t.x, t.y, t.z);
    }
  }

  meshOf(id) {
    return this.views.get(id)?.root ?? null;
  }
}

const ACROSS = q.clone().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
const keyOf = (s) => `${s.type}|${s.st ?? ''}|${s.up ? 1 : 0}`;

function foldWings(bones) {
  for (const [name, s] of [['wingL', 1], ['wingR', -1]]) if (bones[name]) bones[name].scale.x = 0.75 * Math.abs(s);
}
