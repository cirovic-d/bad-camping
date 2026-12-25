import { Group, Vector3 } from 'three';
import { BOSSES } from '../../data/bosses.js';
import { headScale } from '../../data/mods.js';
import { creatureRig } from '../../models/creatures/index.js';
import { spawnRig, Loose } from '../../models/rig.js';
import { worldMaterial } from '../render/material.js';
import { followAngle } from '../anim/ease.js';
import { POSES } from '../anim/creatures/index.js';
import { Shots } from './shots.js';
import { Puddles } from './puddles.js';
import { Ghosts } from './ghosts.js';
import { Ridge } from './ridge.js';

// The creature that is about, everything it throws, spills and calls. How each one moves is
// in anim/creatures/; this file only knows what they have in common.

const v = new Vector3();

export class FoeView {
  constructor(scene, world, bursts, stage) {
    this.scene = scene;
    this.world = world;
    this.bursts = bursts;
    this.stage = stage;
    this.root = new Group();
    this.root.visible = false;
    scene.add(this.root);
    this.rigs = new Map();
    this.shots = new Shots(scene, world, bursts);
    this.puddles = new Puddles(scene, world, bursts);
    this.ghosts = new Ghosts(scene, bursts);
    this.ridge = new Ridge(scene, world, bursts);
    this.now = null;
    this.type = null;
    this.id = null;
    this.t = 0;
    this.yaw = 0;
    this.tongue = null;
    this.mods = null;
  }

  // Models are built once, the first time a creature comes.
  take(type) {
    if (!this.rigs.has(type)) {
      const material = worldMaterial({ own: true, glow: true, rim: true });
      const rig = spawnRig(creatureRig(type, type === 'rade' ? { bare: true } : null), material);
      rig.mesh.frustumCulled = false;
      this.rigs.set(type, { rig, material, loose: new Loose(rig, rig.rig.limbs) });
    }
    return this.rigs.get(type);
  }

  appears(boss) {
    if (this.now) this.root.remove(this.now.rig.mesh);
    this.now = null;
    this.root.visible = !!boss;
    this.type = boss?.type ?? null;
    this.id = boss?.id ?? null;
    this.tongue = null;
    if (!boss) return;
    const kit = this.take(boss.type);
    kit.loose.forget();
    kit.pose ??= new POSES[boss.type](kit.rig, this);
    kit.pose.last = null;
    this.root.add(kit.rig.mesh);
    this.now = Object.assign(kit, { flash: 0, fresh: true, acts: -1, since: 0 });
  }

  update(dt, mirror, eye) {
    this.t += dt;
    this.shots.update(dt);
    this.puddles.update(dt);
    const { boss } = mirror;
    this.ghosts.update(dt, mirror.minions, eye);
    if ((boss?.id ?? null) !== this.id) this.appears(boss);
    this.ridge.update(dt, boss?.hidden ? { x: boss.x, z: boss.z, power: boss.act === 'tremble' ? 2 : 1 } : null);
    const { now } = this;
    if (!now || !boss) return;
    this.yaw = now.fresh ? boss.yaw : followAngle(this.yaw, boss.yaw, 16, dt);
    now.fresh = false;
    now.since = boss.acts === now.acts ? now.since + dt : 0;
    now.acts = boss.acts;
    now.flash = Math.max(0, now.flash - dt * 7);
    now.material.userData.flash.value = now.flash * 0.75;
    this.root.position.set(boss.x, boss.y, boss.z);
    this.root.rotation.y = this.yaw + Math.PI;
    if (this.tongue) this.tongue.t += dt;
    // How far through the present move, as smooth as the frames.
    const k = Math.min(1, now.since / Math.max(0.05, boss.dur));
    now.pose.update(dt, { boss, act: boss.act, k, since: now.since, ground: this.world.height(boss.x, boss.z), eye });
    now.rig.bones.head.scale.multiplyScalar(headScale(this.mods, 'creature'));
    now.rig.mesh.updateMatrixWorld(true);
    now.loose.update(dt);
  }

  hit(id, weak) {
    if (this.now) this.now.flash = weak ? 1 : 0.6;
    this.ghosts.hit(id);
  }

  // The blow after a wind-up.
  strike() {
    this.now?.pose.strike();
  }

  // Lashes out at something `len` metres off: a tongue, or an arm that is no arm.
  lash(len, hit) {
    this.tongue = { len, hit, t: 0 };
  }

  head(out = v) {
    const bone = this.now?.rig.bones.jaw ?? this.now?.rig.bones.head;
    return bone ? bone.getWorldPosition(out) : out.copy(this.root.position);
  }

  get size() {
    return this.type ? BOSSES[this.type].radius : 0;
  }
}
