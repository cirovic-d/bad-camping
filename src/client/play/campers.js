import { Quaternion, Vector3 } from 'three';
import { ITEMS } from '../../data/items.js';
import { follow } from '../anim/ease.js';

// Moves the campers' bodies: friends from what the host says, the own one from the own feet.

const SMOOTH = 22;
const v = new Vector3();

export class Campers {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.eyes = []; // where everybody's eyes are, for Uncle Rade to look into
    this.walkers = [];
    this.carry = { position: new Vector3(), quaternion: new Quaternion() };
    this.carriedAt = (i) => this.carryPoint(i);
  }

  at(i) {
    return (this.list[i] ??= { x: 0, y: 0, z: 0, speed: 0, forward: 1, limp: new Quaternion(), pose: {}, eye: { x: 0, y: 0, z: 0 }, walker: { x: 0, y: 0, z: 0, r: 0.75 }, loud: 0, wasLimp: false, fresh: true, headYaw: 0 });
  }

  turnOf(i) {
    return this.at(i).limp;
  }

  update(dt) {
    const { game } = this;
    const { mirror, index } = game;
    this.eyes.length = 0;
    this.walkers.length = 0;
    for (const p of mirror.players) {
      if (!p?.last) continue;
      this.updateOne(dt, p, p.index === index);
    }
    this.carryFriend();
  }

  updateOne(dt, p, own) {
    const { game } = this;
    const { last } = p;
    const s = this.at(p.index);
    const body = own ? game.client.predictor.body : null;
    const standing = last.state === 'up' || last.state === 'down';
    const from = own && standing ? game.feet : p;
    if (s.fresh || Math.hypot(from.x - s.x, from.z - s.z) > 6) Object.assign(s, { x: from.x, y: from.y, z: from.z, fresh: false });
    this.measure(dt, s, from, own ? game.controls.yaw : p.yaw, body);
    s.x = from.x;
    s.y = from.y;
    s.z = from.z;
    this.turnLimp(dt, s, last);
    const { pose } = s;
    const yaw = own && standing ? game.controls.yaw : p.yaw;
    Object.assign(pose, last);
    Object.assign(pose, {
      x: s.x, y: s.y, z: s.z, yaw, pitch: own ? game.controls.pitch : p.pitch, visible: last.state !== 'inside', limp: last.limp ? s.limp : null, asleep: last.state === 'bed' || !last.online,
      heldSt: last.held === 'bayonet' && game.state.rules?.golden ? 'golden' : last.heldSt, speed: s.speed, forward: s.forward, carry: last.carry > 0, eating: last.progress > 0 && last.held?.endsWith('_meat'), scared: this.fear(last), loud: this.loudness(dt, s, p, own),
    });
    if (own && body) Object.assign(pose, { crouch: body.crouch, ground: body.ground, swim: body.swimming, aim: game.wantsAim });
    if (last.state === 'bed') this.layDown(pose, p);
    game.crowd.update(dt, p.index, pose);
    this.remember(s, p, last, own);
  }

  measure(dt, s, from, yaw, body) {
    if (dt <= 0) return;
    const vx = body ? body.vx : (from.x - s.x) / dt;
    const vz = body ? body.vz : (from.z - s.z) / dt;
    const speed = Math.hypot(vx, vz);
    s.speed = body ? speed : follow(s.speed, Math.min(9, speed), 12, dt);
    if (speed < 0.3) return;
    const ahead = (-Math.sin(yaw) * vx - Math.cos(yaw) * vz) / speed;
    s.forward = follow(s.forward, ahead, 9, dt);
  }

  turnLimp(dt, s, last) {
    if (!last.q) {
      s.wasLimp = false;
      return;
    }
    const { x, y, z, w } = last.q;
    TURN.set(x, y, z, w).normalize();
    if (s.wasLimp) s.limp.slerp(TURN, 1 - Math.exp(-SMOOTH * dt));
    else s.limp.copy(TURN);
    s.wasLimp = true;
  }

  fear(last) {
    const { boss } = this.game.mirror;
    const hurt = last.hp < 40 ? 0.5 : 0;
    if (!boss) return hurt;
    const d = Math.hypot(boss.x - last.x, boss.z - last.z);
    return Math.max(hurt, d < 30 ? 1 - d / 40 : 0);
  }

  // A mouth follows the line itself, which is quicker than word from the host.
  loudness(dt, s, p, own) {
    const { voice } = this.game;
    const now = own ? voice.heard : Math.max(voice.levelOf(p.index), voice.levelOf(p.index) > 0 ? 0 : p.last.loud);
    s.loud = follow(s.loud, now, 24, dt);
    return s.loud;
  }

  layDown(pose, p) {
    const tents = this.game.world.tents;
    let tent = tents[p.index];
    for (const t of tents) if (Math.hypot(t.x - p.x, t.z - p.z) < Math.hypot(tent.x - p.x, tent.z - p.z)) tent = t;
    pose.x = tent.x;
    pose.y = tent.y + 0.05;
    pose.z = tent.z;
    pose.yaw = tent.yaw;
  }

  remember(s, p, last, own) {
    const up = last.state === 'up' ? (last.crouch ? 1.1 : 1.6) : 0.5;
    Object.assign(s.eye, { x: s.x, y: s.y + up, z: s.z });
    if (last.online && last.state !== 'dead') this.eyes.push(s.eye);
    Object.assign(s.walker, { x: s.x, y: s.y, z: s.z, r: last.state === 'up' ? 0.75 : 1.15 });
    if (this.walkers.length < 8) this.walkers.push(s.walker);
    if (own) return;
    if (last.lantern && last.online) this.lantern(s);
  }

  lantern(s) {
    const { x, y, z } = s;
    if (this.game.darkArea(x, z)) return;
    this.game.stage.lights.ask(x, y + 0.95, z, '#ffb768', 9, 13, 1.4);
  }

  // ---- things in both arms

  carryPoint(i) {
    const { game, carry } = this;
    if (i !== game.index) return game.crowd.carryPoint(i, carry);
    // The own load is held where the own eyes can see it.
    const { yaw, pitch } = game.controls;
    const reach = 0.86;
    carry.position.set(game.feet.x - Math.sin(yaw) * reach, game.feet.y + 1.02 + Math.max(-0.12, Math.min(0.35, pitch * 0.45)) + game.deeds.power * 0.18, game.feet.z - Math.cos(yaw) * reach);
    carry.quaternion.setFromAxisAngle(UP, yaw);
    return carry;
  }

  // Where the own hands take hold of the load, in the space of the eye: [left, right].
  grips() {
    const { game } = this;
    const [half, low] = loadSize(game.mirror.things.get(game.me.last.carry));
    const { position } = this.carryPoint(game.index);
    const { yaw } = game.controls;
    GRIPS.forEach((g, i) => {
      const side = i ? half : -half;
      g.set(position.x + Math.cos(yaw) * side + Math.sin(yaw) * 0.06, position.y - low, position.z - Math.sin(yaw) * side + Math.cos(yaw) * 0.06);
      g.applyMatrix4(game.stage.camera.matrixWorldInverse);
    });
    return GRIPS;
  }

  carryFriend() {
    const { game } = this;
    for (const p of game.mirror.players) {
      const id = p?.last?.carry ?? 0;
      if (id < 1 || id > 4 || !this.list[id - 1]) continue;
      const at = this.carryPoint(p.index);
      if (!at) continue;
      const s = this.at(id - 1);
      s.limp.copy(at.quaternion).multiply(LYING);
      Object.assign(s.pose, { x: at.position.x, y: at.position.y - 0.32, z: at.position.z, limp: s.limp });
      game.crowd.update(0, id - 1, s.pose);
    }
  }

  // Where a friend's voice comes from.
  mouthOf(i, out) {
    const s = this.list[i];
    if (!s) return false;
    const at = this.game.crowd.headPoint(i, v);
    if (!at) return false;
    out.x = at.x;
    out.y = at.y;
    out.z = at.z;
    return true;
  }
}

const GRIPS = [new Vector3(), new Vector3()];

// Half the width of what lies in both arms, and how far under its middle one holds it.
function loadSize(thing) {
  if (!thing) return [0.26, 0.1]; // a friend
  if (thing.kind === 'carcass') return [Math.min(0.3, 0.16 + thing.size * 0.1), 0.05];
  const { shape } = ITEMS[thing.stack.type];
  return shape.r ? [shape.r, shape.r * 0.4] : [shape[0], shape[1] * 0.45];
}

const TURN = new Quaternion();
const UP = new Vector3(0, 1, 0);
const LYING = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
