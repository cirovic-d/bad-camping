import { DirectionalLight, Group, HemisphereLight, Mesh, PerspectiveCamera, PointLight, Quaternion, Scene, Vector3 } from 'three';
import { WEAPONS, gunStats, kin } from '../../data/weapons.js';
import { ITEMS } from '../../data/items.js';
import { armRig } from '../../models/camper/arms.js';
import { spawnRig } from '../../models/rig.js';
import { itemGeometry, gunPiece } from '../../models/items/index.js';
import { GUNS } from '../../models/items/guns.js';
import { worldMaterial } from '../render/material.js';
import { SMALL } from '../render/lightpool.js';
import { bump, clamp01, follow, lerp, smooth, Spring } from '../anim/ease.js';
import { RELOADS, afterShot, clearMoves } from '../anim/gunmoves.js';

// The player's own hands and what they hold. They live in a small scene of their own that is
// drawn on top of the world, in the camera's space: x right, y up, -z ahead.

const RIGHT_ELBOW = new Vector3(0.42, -0.62, 0.1);
const LEFT_ELBOW = new Vector3(-0.42, -0.62, 0.08);
const back = new Vector3(0, 0, 1);
const v = new Vector3();
const q = new Quaternion();

// Where a gun sits at rest and when aiming: the sight line goes through the middle.
const GUN_REST = {
  pistol: { at: [0.15, -0.165, -0.5], turn: [0.02, 0.06, 0] }, uzi: { at: [0.155, -0.17, -0.47], turn: [0.02, 0.07, 0] }, shotgun: { at: [0.14, -0.17, -0.42], turn: [0.03, 0.07, 0] },
  rifle: { at: [0.14, -0.175, -0.42], turn: [0.03, 0.06, 0] }, sniper: { at: [0.15, -0.205, -0.42], turn: [0.03, 0.06, 0] },
};
const GRIP_AT = 0.52; // how far from the eye the hands hold a load
const HALF_DEGREE = Math.PI / 360;
const ROOM = 0.115; // how far a thing in hand may reach to any side
const AIM_AHEAD = { pistol: -0.56, uzi: -0.5, shotgun: -0.44, rifle: -0.44, sniper: -0.4 };

export class Hands {
  constructor() {
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(56, 1, 0.02, 8);
    this.sun = new DirectionalLight(0xffffff, 1);
    this.hemi = new HemisphereLight(0xffffff, 0x888888, 1);
    this.glow = new PointLight(0xffa050, 0, 4, SMALL);
    this.scene.add(this.sun, this.sun.target, this.hemi, this.glow);
    this.skin = worldMaterial({ own: true, glow: true });
    this.root = new Group();
    this.item = new Group(); // turned and moved as the thing in hand
    this.item.rotation.order = 'YXZ';
    this.root.add(this.item);
    this.scene.add(this.root);
    this.pieces = {};
    this.lantern = new Mesh(itemGeometry('lantern'), this.skin);
    this.lantern.visible = false;
    this.root.add(this.lantern);
    this.arms = {};
    this.held = '';
    this.kind = 'none';
    this.moves = clearMoves({});
    this.show = 0; // 0 lowered, 1 up
    this.aim = 0;
    this.sprint = 0;
    this.charge = 0;
    this.eat = 0;
    this.work = 0;
    this.lanternUp = 0;
    this.phase = 0;
    this.t = 0;
    this.shotT = 9;
    this.stabT = 9;
    this.stabs = 0;
    this.throwT = 9;
    this.swayX = new Spring(90, 13);
    this.swayY = new Spring(90, 13);
    this.kick = new Spring(260, 19);
    this.dip = new Spring(150, 14);
    this.curl = { L: 0.2, R: 0.2 };
    this.rate = 1;
    this.rightAt = new Vector3();
    this.rightTurn = [0, 0, 0];
    this.leftAt = new Vector3();
    this.leftTurn = [0, 0, 0];
  }

  setLook(look) {
    const key = JSON.stringify(look);
    if (key === this.lookKey) return;
    this.lookKey = key;
    for (const side of ['L', 'R']) {
      if (this.arms[side]) this.root.remove(this.arms[side].mesh);
      const arm = spawnRig(armRig(look, side), this.skin);
      arm.mesh.castShadow = arm.mesh.receiveShadow = false;
      arm.mesh.frustumCulled = false;
      this.arms[side] = arm;
      this.root.add(arm.mesh);
    }
  }

  // what: { type, st, up, sharp } or null. kind: carry when both arms are full.
  setHeld(what, carrying) {
    const key = carrying ? 'carry' : what ? `${what.type}|${what.st ?? ''}|${what.up ? 1 : 0}` : '';
    if (key === this.held) return;
    this.held = key;
    this.item.clear();
    this.pieces = {};
    this.show = 0;
    this.eat = 0;
    this.type = carrying ? null : what?.type ?? null;
    this.kind = carrying ? 'carry' : !what ? 'none' : what.type === 'bayonet' ? 'knife' : WEAPONS[what.type] ? 'gun' : 'thing';
    if (this.kind === 'gun') this.buildGun(what);
    else if (this.type) this.item.add(this.mesh(itemGeometry(what.type, { st: what.st, up: what.up })));
    if (this.kind === 'thing') {
      // Big things are drawn a little smaller, or a garden gnome would hide the forest.
      const shape = halfSize(this.type);
      const k = Math.min(1, ROOM / Math.max(shape[0], shape[1], shape[2] * 0.3));
      this.shape = shape.map((n) => n * k);
      this.item.children[0].scale.setScalar(k);
    }
  }

  mesh(geometry) {
    const mesh = new Mesh(geometry, this.skin);
    mesh.frustumCulled = false;
    return mesh;
  }

  buildGun({ type, up }) {
    this.gun = GUNS[type];
    this.rate = gunStats({ type, up }).rate;
    for (const name of ['body', 'slide', 'mag']) {
      const geometry = gunPiece(type, name, up);
      if (!geometry) continue;
      const pivot = new Group();
      const [x, y, z] = PIVOTS[kin(type)]?.[name] ?? [0, 0, 0];
      pivot.userData.rest = [x, y, z];
      const mesh = this.mesh(geometry);
      mesh.position.set(-x, -y, -z);
      pivot.add(mesh);
      this.pieces[name] = pivot;
      this.item.add(pivot);
    }
  }

  // ---- moments

  shot(recoil) {
    this.shotT = 0;
    this.kick.kick(1.4 + recoil * 0.55);
  }

  stab() {
    this.stabT = 0;
    this.stabs++;
  }

  threw() {
    this.throwT = 0;
    this.show = 0.2;
  }

  landed(speed) {
    this.dip.kick(-Math.min(1.6, speed * 0.16));
  }

  // ---- every frame

  // s: speed, sprint, ground, crouch, aim, turnX, turnY (radians turned this frame), reload
  // (0 to 1, or -1), charge (0 to 1), eating, busy (cutting or helping), lantern, hidden,
  // grips and fov (see poseCarry)
  update(dt, s) {
    this.t += dt;
    this.shotT += dt;
    this.stabT += dt;
    this.throwT += dt;
    this.root.visible = !s.hidden;
    this.show = Math.min(1, this.show + dt * 4.2);
    this.aim = follow(this.aim, s.aim && this.kind === 'gun' && s.reload < 0 ? 1 : 0, 15, dt);
    this.sprint = follow(this.sprint, s.sprint && s.reload < 0 ? 1 : 0, 9, dt);
    this.charge = follow(this.charge, s.charge, 16, dt);
    this.eat = follow(this.eat, s.eating ? 1 : 0, 9, dt);
    this.work = follow(this.work, s.busy ? 1 : 0, 9, dt);
    this.lanternUp = follow(this.lanternUp, s.lantern && this.kind !== 'carry' && !(this.kind === 'gun') ? 1 : 0, 8, dt);
    this.phase += dt * s.speed * 1.9;
    const go = clamp01(s.speed / 3) * (s.ground ? 1 : 0.15);
    const calm = 1 - this.aim * 0.85;
    this.swayX.update(Math.max(-0.09, Math.min(0.09, s.turnX * 1.2)) * calm, dt);
    this.swayY.update(Math.max(-0.07, Math.min(0.07, s.turnY * 1.2)) * calm, dt);
    this.kick.update(0, dt);
    this.dip.update(s.ground ? 0 : 0.03, dt);
    const big = lerp(1, 1.7, this.sprint);
    const bobX = Math.sin(this.phase) * 0.011 * go * calm * big;
    const bobY = -Math.abs(Math.cos(this.phase)) * 0.013 * go * calm * big + Math.sin(this.t * 1.6) * 0.0022;
    this.root.position.set(bobX + this.swayX.at, bobY - this.swayY.at + this.dip.at - (1 - smooth(this.show)) * 0.42, 0);
    this.root.rotation.set(this.swayY.at * 0.6, this.swayX.at * 0.8, -this.swayX.at * 1.4 + bobX * 0.8);
    clearMoves(this.moves);
    if (this.kind === 'gun') this.poseGun(s);
    else if (this.kind === 'knife') this.poseKnife(s);
    else if (this.kind === 'thing') this.poseThing(s);
    else if (this.kind === 'carry') this.poseCarry(s);
    else this.poseEmpty(s);
    this.poseLantern();
    this.place('R', RIGHT_ELBOW, this.rightAt, this.rightTurn);
    this.place('L', LEFT_ELBOW, this.leftAt, this.leftTurn);
  }

  poseGun(s) {
    const { type, moves: o, gun } = this;
    const rest = GUN_REST[kin(type)];
    if (s.reload >= 0) RELOADS[kin(type)](o, s.reload);
    else afterShot(o, kin(type), this.shotT, this.rate);
    const a = smooth(this.aim);
    const run = this.sprint * (1 - a);
    const k = this.kick.at;
    this.item.position.set(
      lerp(rest.at[0], 0, a) + o.gun[0] - run * 0.05,
      lerp(rest.at[1], -gun.sight, a) + o.gun[1] - run * 0.05 + k * 0.012 * (1 - a * 0.6),
      lerp(rest.at[2], AIM_AHEAD[kin(type)], a) + o.gun[2] + k * 0.055,
    );
    this.item.rotation.set(lerp(rest.turn[0], 0, a) + o.turn[0] - run * 0.32 + k * 0.1 * (1 - a * 0.5), lerp(rest.turn[1], 0, a) + o.turn[1] + run * 0.62, o.turn[2] + run * 0.18);
    this.movePiece('slide', o.slide, o.slideTurn);
    this.movePiece('mag', o.mag, null);
    if (this.pieces.mag) this.pieces.mag.visible = o.magShown;
    this.item.updateMatrix();
    const [gx, gy, gz] = o.right ?? gun.grip;
    this.onItem(this.rightAt, gx + 0.034, gy + 0.0, gz + 0.082);
    this.rightTurn = [this.item.rotation.x + 0.12, this.item.rotation.y + 0.05, this.item.rotation.z + (o.right ? 0.5 : 0)];
    this.curl.R = o.right ? 0.9 : 1;
    const free = o.left ?? gun.hold;
    if (free) {
      const under = !o.left;
      this.onItem(this.leftAt, free[0] - (under ? 0.02 : 0.03), free[1] - (under ? 0.055 : 0.0), free[2] + (under ? 0.07 : 0.08));
      this.leftTurn = under ? [this.item.rotation.x + 0.1, this.item.rotation.y - 0.35, this.item.rotation.z + 1.25] : [this.item.rotation.x + 0.2, this.item.rotation.y - 0.3, this.item.rotation.z + 0.2];
      this.curl.L = o.left ? o.leftFist || 0.75 : 0.72;
    } else {
      // The free hand steadies the other one.
      this.onItem(this.leftAt, gun.grip[0] - 0.045, gun.grip[1] - 0.02, gun.grip[2] + 0.06);
      this.leftTurn = [this.item.rotation.x + 0.1, this.item.rotation.y - 0.38, this.item.rotation.z + 0.12];
      this.curl.L = 0.85;
    }
  }

  movePiece(name, [x, y, z], turn) {
    const p = this.pieces[name];
    if (!p) return;
    const [rx, ry, rz] = p.userData.rest;
    p.position.set(rx + x, ry + y, rz + z);
    if (turn) p.rotation.set(turn[0], turn[1], turn[2]);
  }

  // From the gun's own space into the space of the root.
  onItem(out, x, y, z) {
    out.set(x, y, z).applyMatrix4(this.item.matrix);
  }

  poseKnife(s) {
    const run = this.sprint;
    const side = this.stabs % 2 ? -1 : 1;
    const wind = bump(this.stabT, 0.05, 0.1);
    const cut = bump(this.stabT - 0.05, 0.09, 0.2);
    const saw = this.work * Math.sin(this.t * 13);
    const x = 0.17 - cut * (side > 0 ? 0.23 : 0.05) + wind * 0.05 * side - this.work * 0.1;
    const y = -0.175 + wind * 0.06 - cut * 0.02 - run * 0.03 - this.work * 0.08;
    const z = -0.45 - cut * 0.22 + wind * 0.07 - this.work * 0.05 + saw * 0.05;
    this.item.position.set(x, y, z);
    this.item.rotation.set(0.42 - cut * 0.5 - this.work * 1.05 - run * 0.25, 0.22 + cut * 0.55 * side - this.work * 0.2, -0.22 - cut * 0.9 * side);
    this.item.updateMatrix();
    this.onItem(this.rightAt, 0.028, 0.076, 0.012);
    this.rightTurn = [this.item.rotation.x - 1.42, this.item.rotation.y, this.item.rotation.z];
    this.curl.R = 1;
    if (this.work > 0.05) {
      this.leftAt.set(-0.1, -0.25 - 0.01 * saw, -0.48);
      this.leftTurn = [-0.75, -0.35, 0.9];
      this.curl.L = 0.45;
    } else this.restLeft(s);
  }

  poseThing(s) {
    const [hx, hy, hz] = this.shape;
    const c = smooth(this.charge);
    const out = bump(this.throwT, 0.06, 0.2);
    const chew = this.eat * (0.5 + 0.5 * Math.sin(this.t * 15));
    const heavy = clamp01((ITEMS[this.type].mass - 1) / 8);
    const flat = ITEMS[this.type].size === 'small'; // lies on the open palm
    const across = flat && hz > hx * 2.2 ? 0.75 : 0; // long thin things, so that one sees more than their end
    const tiny = flat ? Math.max(0, 0.04 - hy) * 0.8 : 0; // a ring would sink between the fingers
    const wide = Math.max(0, hx - 0.1);
    const x = 0.17 + wide * 0.4 + c * 0.03 - this.eat * 0.15;
    const y = -0.145 - Math.max(0, hy - 0.08) * 0.7 - heavy * 0.03 + c * 0.1 - this.eat * (0.04 - chew * 0.03);
    const z = -0.52 - wide * 0.5 - Math.max(0, hz - 0.15) * 0.3 + c * 0.16 - out * 0.3 + this.eat * 0.14;
    this.item.position.set(x, y + tiny, z);
    this.item.rotation.set(0.3 + c * 0.5 + this.eat * 0.6 - this.sprint * 0.2, -0.42 - across - c * 0.2 + this.eat * 0.5, c * 0.1);
    if (flat) {
      this.rightAt.set(x + 0.035, y - hy - 0.035, z + 0.1);
      this.rightTurn = [0.42 + c * 0.5, 0.22, -1.38];
      this.curl.R = hx > 0.07 ? 0.2 : 0.42;
    } else {
      this.rightAt.set(x + Math.min(0.17, hx * 0.8) + 0.025, y - hy * 0.55 - 0.01, z + 0.12);
      this.rightTurn = [0.35 + c * 0.55, 0.3, -0.6];
      this.curl.R = hx < 0.06 ? 0.85 : 0.5;
    }
    if (hx > 0.13 || heavy > 0.25) {
      this.leftAt.set(x - hx - 0.045, y - hy * 0.4, z + 0.13);
      this.leftTurn = [0.35 + c * 0.4, -0.2, 0.5];
      this.curl.L = 0.42;
    } else this.restLeft(s);
  }

  // The load itself is part of the world, which is seen through a wider lens than the hands.
  // They are put where they cover the same spot of the picture.
  poseCarry({ grips, fov }) {
    const c = smooth(this.charge);
    const lens = Math.tan(this.camera.fov * HALF_DEGREE) / Math.tan(fov * HALF_DEGREE);
    [this.leftAt, this.rightAt].forEach((at, i) => {
      const k = (GRIP_AT / Math.max(0.35, -grips[i].z)) * lens;
      const s = i ? 1 : -1;
      at.set(s * Math.min(0.44, Math.abs(grips[i].x) * k + 0.03), Math.max(-0.36, grips[i].y * k), -GRIP_AT + c * 0.05);
    });
    this.leftTurn = [0.3 + c * 0.2, -0.12, 0.32];
    this.rightTurn = [0.3 + c * 0.2, 0.12, -0.32];
    this.curl.L = this.curl.R = 0.3;
    this.item.position.set(0, -2, 0);
  }

  poseEmpty(s) {
    const pump = Math.sin(this.phase) * 0.05 * this.sprint;
    this.rightAt.set(0.27, -0.29 + pump + this.work * 0.05, -0.44 - this.work * 0.08);
    this.rightTurn = [0.35 - this.work * 0.7, 0.2 + this.work * 0.35, -0.25];
    this.curl.R = 0.45 + this.sprint * 0.4;
    this.restLeft(s, pump);
    if (this.work < 0.05) return;
    const push = Math.sin(this.t * 7) * 0.025 * this.work;
    this.rightAt.y += push;
    this.leftAt.set(-0.2, -0.25 + push, -0.52);
    this.leftTurn = [-0.35, -0.55, 0.3];
  }

  restLeft(s, pump = Math.sin(this.phase) * 0.05 * this.sprint) {
    // An idle hand stays out of the picture and only swings into it when running.
    this.leftAt.set(-0.28 + this.sprint * 0.02, -0.43 - pump + this.sprint * 0.16, -0.43);
    this.leftTurn = [0.4, -0.25, 0.25];
    this.curl.L = 0.4 + this.sprint * 0.45;
  }

  poseLantern() {
    const k = smooth(this.lanternUp);
    this.lantern.visible = k > 0.02;
    if (!this.lantern.visible) return;
    const swing = this.swayX.at * 3 + Math.sin(this.phase) * 0.12 + Math.sin(this.t * 1.7) * 0.03;
    const hx = -0.25;
    const hy = -0.045 - (1 - k) * 0.45;
    const hz = -0.56;
    this.leftAt.lerp(v.set(hx - 0.03, hy, hz + 0.1), k);
    this.leftTurn = [lerp(this.leftTurn[0], 0.15, k), lerp(this.leftTurn[1], -0.2, k), lerp(this.leftTurn[2], 0.15, k)];
    this.curl.L = lerp(this.curl.L, 1, k);
    this.lantern.rotation.set(0.05, 0.4, swing);
    this.lantern.position.set(hx + Math.sin(swing) * 0.17, hy - Math.cos(swing) * 0.17, hz);
  }

  place(side, elbow, at, turn) {
    const { bones } = this.arms[side];
    const s = side === 'R' ? 1 : -1;
    bones.hand.position.copy(at);
    bones.hand.rotation.set(turn[0], turn[1], turn[2]);
    bones.sleeve.position.copy(at);
    bones.sleeve.quaternion.copy(q.setFromUnitVectors(back, v.copy(elbow).sub(at).normalize()));
    const c = this.curl[side];
    bones.fingers.rotation.y = s * c * 1.35;
    bones.tips.rotation.y = s * c * 1.5;
    bones.thumb.rotation.set(-0.15 - c * 0.35, s * c * 0.55, s * c * 0.75);
    bones.thumb2.rotation.set(-c * 0.5, s * c * 0.5, 0);
  }

  // Light in the space of the eye. dir: toward the sun, in the world.
  light(stage, warm, warmPower) {
    const { sun, hemi } = stage;
    q.copy(stage.camera.quaternion).invert();
    this.sun.position.copy(sun.position).sub(sun.target.position).normalize().applyQuaternion(q);
    this.sun.color.copy(sun.color);
    this.sun.intensity = sun.intensity * 0.72;
    this.hemi.color.copy(hemi.color);
    this.hemi.groundColor.copy(hemi.groundColor);
    this.hemi.intensity = hemi.intensity * 1.05;
    this.hemi.position.set(0, 1, 0).applyQuaternion(q);
    this.glow.position.copy(warm);
    this.glow.intensity = warmPower;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  // The end of the barrel in the space of the overlay camera.
  muzzle(out) {
    this.item.updateWorldMatrix(true, false);
    return out.set(...(this.gun?.muzzle ?? [0, 0, -0.3])).applyMatrix4(this.item.matrixWorld);
  }
}

// Points around which the loose pieces of a gun turn.
const PIVOTS = { shotgun: { slide: [0, 0.02, -0.075] }, rifle: { slide: [0, 0.06, 0] }, sniper: { slide: [0, 0.062, 0] } };

function halfSize(type) {
  const s = ITEMS[type].shape;
  return s.r ? [s.r, s.r, s.r] : s;
}
