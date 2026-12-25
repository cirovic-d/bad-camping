import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { raycastWorld } from '../../sim/world/raycast.js';
import { clamp01, follow, followAngle, lerp, Spring } from '../anim/ease.js';

// The camera. Standing on two feet it is the player's own head: it bobs, dips after a jump,
// leans, is kicked by guns and shaken by anything large. After death it looks after friends.

const HEIGHT = { stand: 1.58, crouch: 1.05, down: 0.45, swim: 1.54 };
const v = new Vector3();
const w = new Vector3();
const q = new Quaternion();
const e = new Euler(0, 0, 0, 'YXZ');
const look = new Matrix4();
const UP = new Vector3(0, 1, 0);
const facing = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);

export class Eye {
  constructor(camera, world, settings) {
    this.camera = camera;
    this.world = world;
    this.settings = settings;
    this.camera.rotation.order = 'YXZ';
    this.height = HEIGHT.stand;
    this.phase = 0;
    this.go = 0;
    this.dip = new Spring(130, 13);
    this.kickX = new Spring(190, 17);
    this.kickY = new Spring(150, 14);
    this.tilt = new Spring(70, 11);
    this.trauma = 0;
    this.t = 0;
    this.fov = settings.fov;
    this.aim = 0;
    this.scope = 0;
    this.sway = { x: 0, y: 0 };
    this.breath = 1;
    this.leaning = 0;
    this.orbit = { yaw: 0, d: 3.4 };
    this.feet = { x: 0, y: 0, z: 0 };
  }

  // ---- things that move the head

  shake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  // Something large happens over there.
  shakeFrom(x, z, amount, reach) {
    const d = Math.hypot(x - this.camera.position.x, z - this.camera.position.z);
    if (d < reach) this.shake(amount * (1 - d / reach));
  }

  kick(up, side = (Math.random() - 0.5) * up * 0.5) {
    this.kickX.kick(up);
    this.kickY.kick(side);
  }

  // Hit by something that flew along dx, dz: the head goes with it and then finds its way back.
  stagger(dx, dz, yaw, v) {
    const side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
    const power = 0.6 + v;
    this.shake(0.25 + v * 0.4);
    this.tilt.kick(-side * 1.9 * power);
    this.kick(-ahead * 38 * power, -side * 26 * power);
    this.dip.kick(-1.7 * power);
  }

  landed(speed) {
    this.dip.kick(-Math.min(3.2, speed * 0.3));
  }

  // ---- own eyes

  // s: feet (x, y, z), yaw, pitch, state, crouch, speed, sprint, ground, swim, strafe,
  // aim (0..1 wish), zoom (of the gun in hand), scope (it has one), steady (holds breath)
  own(dt, s) {
    this.t += dt;
    Object.assign(this.feet, s.feet);
    const want = s.state === 'down' ? HEIGHT.down : s.swim ? HEIGHT.swim : s.crouch ? HEIGHT.crouch : HEIGHT.stand;
    this.height = follow(this.height, want, 13, dt);
    const bob = this.settings.bob;
    this.go = follow(this.go, s.ground && s.state === 'up' ? clamp01(s.speed / 4) : 0, 9, dt);
    this.phase += dt * s.speed * 1.9;
    this.dip.update(0, dt);
    this.kickX.update(0, dt);
    this.kickY.update(0, dt);
    this.tilt.update(-s.strafe * 0.018 - (s.turn ?? 0) * 0.12, dt);
    this.aim = follow(this.aim, s.aim, 14, dt);
    const calm = bob * (1 - this.aim * 0.8);
    const up = Math.abs(Math.sin(this.phase)) * 0.045 * this.go * calm * (s.sprint ? 1.35 : 1);
    const side = Math.cos(this.phase) * 0.022 * this.go * calm;
    const { camera } = this;
    const cos = Math.cos(s.yaw);
    const sin = Math.sin(s.yaw);
    camera.position.set(s.feet.x + cos * side, s.feet.y + this.height + up + this.dip.at * 0.09, s.feet.z - sin * side);
    this.stayAboveGround();
    this.breathe(dt, s);
    const crawl = s.state === 'down' ? Math.sin(this.t * 2.2) * 0.05 : 0;
    e.set(s.pitch + this.kickX.at * 0.02 + this.sway.y + this.dip.at * 0.012, s.yaw + this.kickY.at * 0.02 + this.sway.x, this.tilt.at + side * 0.12 + crawl, 'YXZ');
    camera.quaternion.setFromEuler(e);
    this.shudder(dt);
    const run = s.sprint ? 1.075 : 1;
    const zoom = lerp(1, s.zoom ?? 1, this.aim);
    this.setFov(dt, (this.settings.fov * lerp(run, 1, this.aim)) / zoom, s.scope && this.aim > 0.6 ? 30 : 11);
  }

  // The sniper's scope drifts in a slow eight. A held breath stops it, until there is none.
  breathe(dt, s) {
    const sway = s.scope ? s.sway * this.aim : 0;
    const steady = s.steady && this.breath > 0 && sway > 0;
    this.breath = Math.max(0, Math.min(1, this.breath + (steady ? -dt / 4 : dt / 5)));
    const k = sway * (steady ? 0.12 : this.breath < 0.15 ? 1.7 : 1) * 0.0075;
    this.sway.x = follow(this.sway.x, Math.sin(this.t * 0.9) * k + Math.sin(this.t * 2.3) * k * 0.3, 6, dt);
    this.sway.y = follow(this.sway.y, Math.sin(this.t * 1.8) * k * 0.6 + Math.cos(this.t * 2.9) * k * 0.25, 6, dt);
  }

  setFov(dt, fov, rate = 11) {
    this.fov = follow(this.fov, fov, rate, dt);
    if (Math.abs(this.camera.fov - this.fov) < 0.01) return;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  shudder(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const k = this.trauma * this.trauma * this.settings.shake;
    if (k < 0.0005) return;
    const n = (f, o) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 1.73 + o * 2.1) * 0.4;
    e.set(n(31, 0) * 0.05 * k, n(27, 2) * 0.05 * k, n(23, 4) * 0.07 * k);
    this.camera.quaternion.multiply(q.setFromEuler(e));
    this.camera.position.y += n(37, 1) * 0.05 * k;
  }

  stayAboveGround() {
    const p = this.camera.position;
    p.y = Math.max(p.y, this.world.height(p.x, p.z) + 0.16);
  }

  // ---- a body without a will

  // Rolls with the ragdoll. turn: how the body lies.
  tumble(dt, at, turn, eyeUp = 0.62) {
    this.t += dt;
    const { camera } = this;
    v.set(0, eyeUp, 0.12).applyQuaternion(q.copy(turn));
    w.set(at.x + v.x, at.y + 0.24 + v.y, at.z + v.z);
    camera.position.lerp(w, 1 - Math.exp(-dt * 26));
    this.stayAboveGround();
    q.multiply(facing);
    camera.quaternion.slerp(q, 1 - Math.exp(-dt * 12));
    this.shudder(dt);
    this.setFov(dt, this.settings.fov);
  }

  // On the back in a tent, looking at the cloth.
  bed(dt, tent) {
    this.t += dt;
    const { camera } = this;
    const fx = Math.sin(tent.yaw);
    const fz = Math.cos(tent.yaw);
    v.set(tent.x - fx * 0.85, tent.y + 0.42 + Math.sin(this.t * 1.1) * 0.01, tent.z - fz * 0.85);
    camera.position.lerp(v, 1 - Math.exp(-dt * 5));
    e.set(0.62 + Math.sin(this.t * 0.5) * 0.02, tent.yaw + Math.PI, Math.sin(this.t * 0.37) * 0.02, 'YXZ');
    camera.quaternion.slerp(q.setFromEuler(e), 1 - Math.exp(-dt * 5));
    this.setFov(dt, this.settings.fov);
  }

  // Over a friend's shoulder. yaw and pitch still turn the view.
  watch(dt, friend, yaw, pitch, up = 1.5, far = 3.4) {
    this.t += dt;
    const { camera } = this;
    this.orbit.yaw = followAngle(this.orbit.yaw, yaw, 18, dt);
    e.set(pitch * 0.7 - 0.08, this.orbit.yaw, 0, 'YXZ');
    q.setFromEuler(e);
    v.set(0, 0, 1).applyQuaternion(q);
    const { x, z } = friend;
    const y = friend.y + up;
    const hit = raycastWorld(this.world, x, y, z, v.x, v.y, v.z, far);
    const want = Math.max(0.7, (hit.hit ? hit.t : far) - 0.3);
    this.orbit.d = want < this.orbit.d ? want : follow(this.orbit.d, want, 3, dt);
    w.set(x + v.x * this.orbit.d, y + v.y * this.orbit.d, z + v.z * this.orbit.d);
    const leap = camera.position.distanceTo(w) > 12;
    camera.position.lerp(w, leap ? 1 : 1 - Math.exp(-dt * 14));
    this.stayAboveGround();
    camera.quaternion.slerp(q, leap ? 1 : 1 - Math.exp(-dt * 16));
    this.shudder(dt);
    this.setFov(dt, this.settings.fov);
  }

  // Bends over something and back again. to: { from, to, fov } or null.
  lean(dt, to) {
    if (to) this.leanTo = to;
    this.leaning = follow(this.leaning, to ? 1 : 0, 7, dt);
    if (this.leaning < 0.003 || !this.leanTo) return;
    const k = this.leaning * this.leaning * (3 - 2 * this.leaning);
    const { camera, leanTo } = this;
    look.lookAt(leanTo.from, leanTo.to, UP);
    q.setFromRotationMatrix(look);
    camera.position.lerp(leanTo.from, k);
    camera.quaternion.slerp(q, k);
    camera.fov = lerp(this.fov, leanTo.fov, k);
    camera.updateProjectionMatrix();
  }

  // Back behind the own eyes at once, after the world moved the player somewhere else.
  jump() {
    this.trauma = 0;
    for (const s of [this.dip, this.kickX, this.kickY, this.tilt]) s.at = s.v = 0;
  }
}
