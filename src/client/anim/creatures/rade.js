import { Group, Mesh } from 'three';
import { TENDRIL } from '../../../models/creatures/rade.js';
import { itemGeometry } from '../../../models/items/index.js';
import { worldMaterial } from '../../render/material.js';
import { CreaturePose, bump, clamp01, ease, follow, wave } from './base.js';

// Uncle Rade without his counter. He walks like himself and fights like all the others.

const JOINT = 0.58;
const ORBIT = ['boot', 'bucket', 'toaster', 'frying_pan', 'cone', 'gnome', 'boot', 'bucket', 'frying_pan'];

export class RadePose extends CreaturePose {
  constructor(rig, view) {
    super(rig, view);
    this.depth = 0;
    this.stretch = 1;
    this.fold = 0;
    this.ring = new Group();
    const solid = worldMaterial({ glow: true });
    for (const type of ORBIT) this.ring.add(new Mesh(itemGeometry(type), solid));
    this.ring.visible = false;
    rig.mesh.add(this.ring);
  }

  pose(dt, s) {
    this.stand();
    this.stroll(dt);
    this.earth(dt, s);
    this.borrowed();
    this.own();
    this.wings(dt, s);
    this.tendril(dt, s);
    this.face(s);
    this.juggle(s);
    if (this.w('dying') > 0.01) this.dies();
  }

  // Bent like a question mark, except when he is angry.
  stand() {
    const { t } = this;
    const tall = this.w('intro') * ease(0.15, 0.6, this.k('intro')) + this.w('gather') * 0.9 + this.w('swipeup') * 0.5;
    const stoop = 1 - clamp01(tall);
    this.turn('hips', 0.2 * stoop).turn('chest', 0.3 * stoop + Math.sin(t * 1.4) * 0.02).turn('neck', 0.4 * stoop).turn('head', -0.75 * stoop);
    for (const n of ['L', 'R']) this.turn(`leg${n}`, -0.42 * stoop).turn(`leg${n}2`, 0.5 * stoop);
    this.move('root', 0, -0.09 * stoop, 0);
    this.turn('armR', -0.25, 0, -0.08).turn('armR2', -0.5).turn('armL', -0.15, 0, 0.1).turn('armL2', -0.3);
  }

  stroll(dt) {
    const four = this.w('charge');
    const go = clamp01(this.pace / 1.4) * (1 - four) * (1 - this.w('leap')) * (1 - this.w('dive'));
    this.stride += dt * (0.35 + this.pace * 0.17) * (go > 0.03 ? 1 : 0);
    const p = this.stride;
    for (const [n, k] of [['L', 0], ['R', 0.5]]) {
      this.turn(`leg${n}`, wave(p + k + 0.25) * 0.62 * go).turn(`leg${n}2`, Math.max(0, Math.cos((p + k) * 6.283)) * 1.0 * go);
      this.turn(`arm${n}`, -wave(p + k + 0.25) * 0.5 * go);
    }
    this.move('root', 0, Math.abs(wave(p)) * 0.13 * go, 0).turn('root', 0, 0, wave(p) * 0.05 * go).turn('chest', 0, wave(p + 0.25) * 0.16 * go).turn('head', wave(p * 2) * 0.05 * go);
  }

  earth(dt, s) {
    const { t } = this;
    const under = s.boss.hidden || this.act === 'ridge' || this.act === 'tremble';
    // Only his hat goes on above the ground.
    const goal = under ? 3.02 : this.act === 'dig' ? ease(0.4, 1, s.k) * 3.02 : this.act === 'stuck' ? 0.9 * (1 - ease(0.86, 1, s.k)) : 0;
    this.depth += (goal - this.depth) * (1 - Math.exp(-(goal > this.depth ? 9 : 14) * dt));
    this.move('root', 0, -this.depth, 0);
    const dig = this.w('dig');
    if (dig > 0.01) this.turn('chest', 0.5 * dig).turn('armR', (-0.8 + Math.sin(t * 24) * 0.7) * dig).turn('armL', (-0.8 - Math.sin(t * 24) * 0.7) * dig).turn('head', 0.3 * dig);
    if (this.w('tremble') > 0.01) this.move('root', this.shiver(35) * 0.06, 0, this.shiver(31, 2) * 0.06).turn('hat', this.shiver(27) * 0.2);
    const stuck = this.w('stuck') * (1 - ease(0.88, 1, this.k('stuck')));
    if (stuck > 0.01) this.turn('hips', -0.45 * stuck).turn('chest', -0.45 * stuck, 0, Math.sin(t * 5) * 0.12 * stuck).turn('armR', (-1.6 + Math.sin(t * 12) * 0.6) * stuck, 0, -0.4 * stuck).turn('armL', (-1.6 - Math.sin(t * 12) * 0.6) * stuck, 0, 0.4 * stuck).turn('head', 0.3 * stuck, Math.sin(t * 4) * 0.4 * stuck);
  }

  borrowed() {
    const { t } = this;
    const crouch = this.w('crouch') * ease(0, 0.6, this.k('crouch'));
    if (crouch > 0.01) this.move('root', 0, -0.62 * crouch, 0).turn('legL', -1.05 * crouch).turn('legR', -1.05 * crouch).turn('legL2', 1.7 * crouch).turn('legR2', 1.7 * crouch).turn('hips', 0.35 * crouch).turn('armR', 0.9 * crouch).turn('armL', 0.9 * crouch).turn('head', -0.3 * crouch);
    const leap = this.w('leap');
    if (leap > 0.01) {
      const tuck = ease(0.5, 0.95, this.k('leap')) * leap;
      this.turn('legL', 0.7 * (leap - tuck) - 0.9 * tuck).turn('legR', 0.3 * (leap - tuck) - 0.7 * tuck).turn('legL2', 0.9 * leap).turn('legR2', 1.1 * leap).turn('armR', -2.6 * leap + 1.2 * tuck).turn('armL', -2.6 * leap + 1.2 * tuck).turn('hips', 0.2 * leap);
    }
    // He goes down on his hands, and the coat follows like a tail.
    const paw = this.w('paw') * ease(0, 0.6, this.k('paw'));
    const run = this.w('charge');
    const four = Math.max(paw, run);
    if (four > 0.01) {
      const p = t * 2.6;
      this.turn('hips', 1.05 * four + wave(p) * 0.14 * run).move('root', 0, -0.42 * four + Math.abs(wave(p)) * 0.22 * run, -0.3 * four).turn('chest', 0.1 * four).turn('neck', -0.7 * four).turn('head', -0.35 * four, 0, this.shiver(13) * 0.06 * four);
      this.turn('armR', (-1.2 + wave(p) * 0.8 * run + Math.sin(t * 11) * 0.4 * paw * (1 - run)) * four).turn('armL', (-1.2 + wave(p + 0.14) * 0.8 * run) * four).turn('legL', (-0.7 + wave(p + 0.5) * 0.8 * run) * four).turn('legR', (-0.7 + wave(p + 0.6) * 0.8 * run) * four).turn('legL2', 0.7 * four).turn('legR2', 0.7 * four);
    }
    const skid = this.w('skid');
    if (skid > 0.01) this.turn('hips', -0.3 * skid).turn('legL', -0.6 * skid).turn('legR', -0.4 * skid).turn('armR', -0.7 * skid).turn('armL', -0.7 * skid);
  }

  own() {
    const { t } = this;
    const dig = this.w('rummage');
    if (dig > 0.01) {
      // Goes through his own pockets, then the other ones.
      const k = this.k('rummage');
      const out = ease(0.72, 1, k);
      const find = dig * (1 - out);
      this.turn('armR', (-0.75 + Math.sin(t * 16) * 0.2) * find - 2.3 * out * dig, 0, 0.55 * find).turn('armR2', (-1.6 + Math.sin(t * 16) * 0.25) * find - 0.3 * out * dig).turn('head', 0.55 * find, -0.3 * find).turn('chest', 0.15 * find - 0.3 * out * dig, 0.4 * out * dig);
    }
    const cut = this.swung < 0.62 ? bump(this.swung, 0.1, 0.5) : 0;
    const up = this.w('swipeup') * ease(0, 0.6, this.k('swipeup'));
    if (up > 0.01 || cut > 0) this.turn('chest', -0.1 * up + 0.25 * cut, -0.7 * up + 0.95 * cut).turn('armL', -2.5 * up - 1.3 * cut, 0, 0.5 * up - 0.3 * cut).turn('armR', 0.3 * up);
    const tired = this.w('tired') * (1 - ease(0.9, 1, this.k('tired')));
    if (tired > 0.01) {
      const pant = Math.sin(t * 6);
      this.move('root', 0, -0.3 * tired, 0).turn('legL', -0.65 * tired).turn('legR', -0.65 * tired).turn('legL2', 1.05 * tired).turn('legR2', 1.05 * tired).turn('hips', 0.18 * tired).turn('chest', (-0.32 + pant * 0.07) * tired).turn('head', (0.12 + pant * 0.06) * tired, 0, 0.12 * tired).turn('armR', -0.5 * tired, 0, -0.5 * tired).turn('armR2', -0.5 * tired).turn('jaw', 0.1 * tired);
    }
    const reach = this.w('reach');
    if (reach > 0.01) {
      const back = reach * ease(0, 0.6, this.k('reach'));
      this.turn('chest', -0.1 * back, 0.75 * back).turn('armL', 1.25 * back, 0, 0.35 * back).turn('armR', -0.9 * back).turn('head', 0, -0.65 * back);
    }
    const lash = this.view.tongue;
    if (lash && lash.t < 0.55) {
      const go = 1 - ease(0.3, 0.55, lash.t);
      this.turn('chest', 0.1 * go, -0.35 * go).turn('armL', -1.45 * go, 0, 0);
    }
    const gather = this.w('gather') * ease(0, 0.4, this.k('gather'));
    if (gather > 0.01) this.turn('armR', -0.9 * gather, 0, -1.35 * gather).turn('armR2', -0.5 * gather + this.shiver(15) * 0.05).turn('armL', -0.9 * gather, 0, 1.35 * gather).turn('chest', -0.25 * gather).turn('head', -0.35 * gather, 0, this.shiver(9) * 0.08 * gather).move('root', 0, 0.12 * gather, 0);
  }

  // The coat makes good wings.
  wings(dt, s) {
    const { act } = s;
    const { t } = this;
    const up = act === 'glide' || act === 'climb' || act === 'eyes' || act === 'dive' ? 1 : 0;
    this.fold = follow(this.fold, up, 7, dt);
    const f = this.fold;
    if (f < 0.01) return;
    const flap = Math.sin(t * (act === 'climb' ? 15 : 6)) * (act === 'climb' ? 0.4 : 0.16);
    const dive = this.w('dive');
    this.turn('armR', -0.2 * f, 0, (-1.45 + flap) * f * (1 - dive * 0.6)).turn('armL', -0.2 * f, 0, (1.45 - flap) * f * (1 - dive * 0.6)).turn('legL', 0.75 * f).turn('legR', 0.62 * f).turn('hips', (0.35 + dive * 0.7) * f).turn('head', -(0.3 + dive * 0.5) * f).turn('legL2', 0.4 * f).turn('legR2', 0.5 * f);
    this.size('coatB', 1 + 0.9 * f, 1, 1).size('coatF', 1 + 0.5 * f, 1, 1);
    const g = this.w('grounded');
    if (g > 0.01) this.turn('chest', 0.3 * g, 0, Math.sin(t * 3) * 0.15 * g);
  }

  tendril(dt, s) {
    const { t } = this;
    const lash = this.view.tongue;
    const out = lash ? (lash.t < 0.1 ? ease(0, 0.1, lash.t) : 1 - ease(0.26, 0.55, lash.t)) : 0;
    const goal = lash && out > 0 ? Math.max(1, (lash.len - 1.3) / (JOINT * (TENDRIL - 0.4))) : 1;
    this.stretch = out > 0 ? 1 + (goal - 1) * out : follow(this.stretch, 1, 9, dt);
    const coil = this.w('reach') * ease(0, 0.6, this.k('reach')) * (1 - out);
    const wild = this.w('tired') * 0.4 + this.w('gather') + 0.35;
    for (let i = 0; i < TENDRIL; i++) {
      const bone = this.b[`t${i}`];
      if (i) bone.position.x = JOINT * this.stretch;
      const sway = Math.sin(t * 2.3 - i * 0.85) * 0.24 * wild;
      const idle = i === 0 ? -1.25 : i < 3 ? 0.12 : 0.5;
      bone.rotation.set(0, Math.cos(t * 1.7 - i * 0.7) * 0.26 * wild * (1 - out) + coil * 0.5, (idle + sway) * (1 - out) + (i === 0 ? -1.5 * out : 0) + coil * (i ? 0.75 : 0.2), 'YXZ');
    }
  }

  face(s) {
    const { b, t } = this;
    const mad = clamp01((s.boss.phase - 1) / 2);
    const laugh = this.w('intro') * ease(0.35, 0.5, this.k('intro')) + this.w('gather') + this.w('crouch') * 0.7;
    const open = clamp01(laugh * (0.6 + Math.abs(Math.sin(t * 11)) * 0.5) + this.w('tired') * (0.35 + Math.sin(t * 6) * 0.2) + mad * 0.15 + this.w('charge') * 0.6);
    this.move('jaw', 0, -open * 0.1, 0).size('jaw', 1, 1 + open * 0.7, 1);
    const wide = 1.12 + mad * 0.3 + this.w('eyes') * 0.7;
    b.eyeL.scale.set(wide, wide * (1 - this.blink(0) * 0.92), wide);
    b.eyeR.scale.set(wide * 1.08, wide * 1.08 * (1 - this.blink(1) * 0.92), wide);
    this.turn('head', Math.sin(t * 0.8) * 0.04, Math.sin(t * 0.6) * 0.12, Math.sin(t * 0.47) * 0.16 + mad * this.shiver(16) * 0.05);
    this.move('brows', 0, 0.02 * Math.sin(t * 2) + open * 0.03, 0);
  }

  // Everything that was ever sold to him, waiting for a sign.
  juggle(s) {
    const g = this.w('gather') * ease(0.05, 0.5, this.k('gather'));
    this.ring.visible = this.act === 'gather' && s.k > 0.04;
    if (!this.ring.visible) return;
    const { t } = this;
    this.ring.children.forEach((mesh, i) => {
      const a = (i / ORBIT.length) * 6.283 + t * 2.6 + this.k('gather') * 3;
      const r = 2.2 - 0.9 * ease(0.6, 1, this.k('gather'));
      mesh.position.set(Math.cos(a) * r, 0.2 + g * (1.5 + Math.sin(t * 4 + i) * 0.35), Math.sin(a) * r);
      mesh.rotation.set(t * 3 + i, t * 2 + i * 2, 0);
    });
  }

  // He sits down, like somebody who has been standing in a shop for a very long time.
  dies() {
    const { t } = this;
    const k = this.k('dying');
    const w = this.w('dying');
    const sway = (1 - ease(0.2, 0.35, k)) * w;
    const sit = ease(0.18, 0.42, k) * w;
    const bow = ease(0.5, 0.72, k) * w;
    this.turn('root', 0, 0, Math.sin(t * 7) * 0.1 * sway).move('root', 0, -0.74 * sit - ease(0.86, 1, k) * 2.2, 0);
    this.turn('legL', -0.95 * sit).turn('legR', -0.95 * sit).turn('legL2', 2.2 * sit).turn('legR2', 2.2 * sit).turn('hips', 0.1 * sit + 0.3 * bow).turn('chest', 0.35 * bow).turn('neck', 0.5 * bow).turn('head', 0.55 * bow);
    this.turn('armR', -0.5 * sit).turn('armL', -0.3 * sit);
    this.move('hat', 0, 0, 0.12 * bow).turn('hat', 0.5 * bow);
    this.b.eyeL.scale.y *= 1 - bow * 0.8;
    this.b.eyeR.scale.y *= 1 - bow * 0.85;
  }
}
