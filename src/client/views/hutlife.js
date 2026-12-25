import { Group, Mesh, Matrix4, Vector3 } from 'three';
import { headScale } from '../../data/mods.js';
import { LEGENDS, LEGEND_IDS } from '../../data/riddles.js';
import { COUNTER, OFFERS, VENDOR_SPOT, FLOOR } from '../../data/shop.js';
import { WEAPONS, AMMO, BAYONET } from '../../data/weapons.js';
import { creatureRig } from '../../models/creatures/index.js';
import { itemGeometry } from '../../models/items/index.js';
import { spawnRig, Loose } from '../../models/rig.js';
import { Mesher } from '../../models/mesher.js';
import { worldMaterial } from '../render/material.js';
import { Lettering } from '../render/lettering.js';
import { VendorPose, talkCurve } from '../anim/vendor.js';
import { worldToHut } from '../../sim/vendor.js';

// Inside the hut: Uncle Rade, and the goods on his wall with their price tags.

const eye = new Vector3();

export class HutLife {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.hut = world.hut;
    this.root = new Group();
    this.root.position.set(this.hut.x, this.hut.y, this.hut.z);
    this.root.rotation.y = this.hut.yaw;
    scene.add(this.root);
    this.solid = worldMaterial({ glow: true });
    this.hangGoods();
    this.addTags();
    this.addRelics();
    this.rig = spawnRig(creatureRig('rade'), this.solid);
    this.rig.mesh.position.set(VENDOR_SPOT.x, FLOOR, VENDOR_SPOT.z);
    this.root.add(this.rig.mesh);
    this.pose = new VendorPose(this.rig);
    this.loose = new Loose(this.rig, this.rig.rig.limbs);
    this.says = 0; // seconds he goes on talking
    this.sinceHit = 9;
    this.sinceSold = 9;
    this.item = null;
    this.tale = 0;
    this.t = 0;
    this.mods = null;
  }

  // Guns hang on two hooks, muzzle to the door. Small things lie on the shelf and the bench.
  hangGoods() {
    this.goods = {};
    for (const id in OFFERS) {
      const o = OFFERS[id];
      const mesh = new Mesh(itemGeometry(TOOL[id] ?? id), this.solid);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(o.x, FLOOR + o.y, o.z);
      if (o.kind === 'weapon') {
        mesh.rotation.set(0, 0, -0.06, 'YXZ');
        mesh.position.x = 3.72;
        mesh.scale.setScalar(id === 'pistol' ? 1.35 : 1.12);
      } else mesh.rotation.y = -Math.PI / 2 + ((o.z * 7.3) % 0.4);
      this.goods[id] = mesh;
      this.root.add(mesh);
    }
  }

  // What the last evening asks for, side by side on the counter once it has been laid there.
  addRelics() {
    this.relics = LEGEND_IDS.map((id, i) => {
      const geometry = itemGeometry(LEGENDS[id].drop);
      const mesh = new Mesh(geometry, this.solid);
      mesh.position.set(-1.75 + i * 0.85, FLOOR + COUNTER.y0 + 0.02 - geometry.boundingBox.min.y, -0.38);
      mesh.rotation.y = 0.5 - i * 0.6;
      mesh.castShadow = true;
      mesh.visible = false;
      this.root.add(mesh);
      return { id, mesh };
    });
  }

  // Paper tags on strings. The price of sharpening depends on the knife, so its tag has none.
  addTags() {
    const price = (id) => {
      const o = OFFERS[id];
      if (o.kind === 'weapon') return `${WEAPONS[id].price}`;
      if (o.kind === 'ammo') return `${AMMO[o.ammo].price}`;
      return o.kind === 'upgrade' ? `${WEAPONS[o.weapon].upgrade.price}` : `${BAYONET.sharpenPrice[0]}+`;
    };
    const letters = new Lettering(Object.keys(OFFERS).map((id) => `$${price(id)}`));
    const m = new Mesher(19);
    for (const id in OFFERS) {
      const { x, y, z, kind } = OFFERS[id];
      const wall = kind === 'weapon';
      const at = wall ? [3.7, FLOOR + y - 0.27, z + 0.1] : kind === 'ammo' ? [3.29, FLOOR + y - 0.1, z] : [x, FLOOR + y - 0.12, 2.19];
      const turn = wall || kind === 'ammo' ? [0, -Math.PI / 2, (z % 0.3) * 0.5] : [0, Math.PI, (x % 0.3) * 0.4];
      m.at(at, turn, 1, () => {
        m.color('paper', 0.04).sheet([[-0.13, -0.06, 0], [0.12, -0.065, 0.004], [0.13, 0.055, 0], [-0.12, 0.06, 0.004]]);
        if (wall) m.color('tan', 0.02).stick([[0, 0.05, 0.002], [0.01, 0.17, -0.02]], 0.004, 0.004, { sides: 3 });
      });
      const place = new Matrix4().makeTranslation(...at).multiply(new Matrix4().makeRotationY(turn[1])).multiply(new Matrix4().makeRotationZ(turn[2])).multiply(new Matrix4().makeTranslation(0, 0, 0.007));
      letters.add(`$${price(id)}`, place, 0.4, 0.105, Vector3);
    }
    const paper = new Mesh(m.build(), this.solid);
    const words = new Mesh(letters.geometry(), letters.material());
    this.root.add(paper, words);
  }

  // The hut's own space, as his pose wants it.
  local(p) {
    const at = worldToHut(this.world, p.x, p.z);
    return { x: at.x - VENDOR_SPOT.x, y: p.y - this.hut.y - FLOOR, z: at.z - VENDOR_SPOT.z };
  }

  // s: here (he is in), light (0..1), loud, laid (ids of legends), folk (eyes of the campers), thing(id), stage
  update(dt, s) {
    this.t += dt;
    this.sinceHit += dt;
    this.sinceSold += dt;
    this.says = Math.max(0, this.says - dt);
    this.tale = Math.max(0, this.tale - dt);
    const { mesh } = this.rig;
    mesh.visible = s.here;
    for (const r of this.relics) r.mesh.visible = s.here && s.laid.includes(r.id);
    if (s.near) {
      const warm = s.light;
      this.lamp(s.stage, -1.2, 2.55, 0.8, 9 * warm, 9);
      this.lamp(s.stage, 2.6, 2.4, 1.2, 5 * warm, 7);
    }
    if (!s.here || !s.near) return;
    this.pose.update(dt, {
      eye: this.nearest(s.folk), item: this.watched(s.thing), loud: s.loud ?? (this.says > 0 ? talkCurve(this.t) : 0), talking: this.says > 0,
      sinceHit: this.sinceHit, sinceSold: this.sinceSold, tale: this.tale > 0,
    });
    this.rig.bones.head.scale.multiplyScalar(headScale(this.mods, 'creature'));
    mesh.updateMatrixWorld(true);
    this.loose.update(dt);
  }

  lamp(stage, x, y, z, power, reach) {
    if (power < 0.05) return;
    eye.set(x, y, z);
    this.root.localToWorld(eye);
    const flicker = 1 + Math.sin(this.t * 11) * 0.03 + Math.sin(this.t * 23.7) * 0.02;
    stage.lights.ask(eye.x, eye.y, eye.z, '#ffb869', power * flicker, reach, 1.6);
  }

  nearest(folk) {
    let best = null;
    let d = 9;
    for (const p of folk) {
      const at = this.local(p);
      const far = Math.hypot(at.x, at.z);
      if (far >= d) continue;
      best = at;
      d = far;
    }
    // With nobody about he watches the door.
    return best ?? { x: -0.75 + Math.sin(this.t * 0.3) * 0.8, y: 1.7, z: 5 };
  }

  watched(thing) {
    if (!this.item) return null;
    const t = thing(this.item);
    if (!t) return null;
    return this.local(t);
  }

  // ---- what happens

  say(seconds) {
    this.says = seconds;
  }

  tell(seconds) {
    this.says = this.tale = seconds;
  }

  inspect(id) {
    this.item = id;
  }

  sold() {
    this.item = null;
    this.sinceSold = 0;
  }

  hit() {
    this.sinceHit = 0;
    this.pose.hit();
  }

  // The one time. Under it is nothing that belongs on a hand.
  gloveOff() {
    this.bare ??= spawnRig(creatureRig('rade', { bare: true }), this.solid);
    this.root.remove(this.rig.mesh);
    this.bare.mesh.position.copy(this.rig.mesh.position);
    this.root.add(this.bare.mesh);
    this.gloved ??= { rig: this.rig, pose: this.pose, loose: this.loose };
    this.rig = this.bare;
    this.pose = new VendorPose(this.rig);
    this.loose = new Loose(this.rig, this.rig.rig.limbs);
  }

  gloveOn() {
    if (!this.gloved) return;
    this.root.remove(this.rig.mesh);
    Object.assign(this, this.gloved);
    this.root.add(this.rig.mesh);
    this.gloved = null;
  }
}

const TOOL = { sharpen: 'whetstone' };
