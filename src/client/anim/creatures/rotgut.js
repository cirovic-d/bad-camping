import { Mesh } from 'three';
import { pieceGeometry } from '../../../models/creatures/index.js';
import { worldMaterial } from '../../render/material.js';
import { CreaturePose, bump, clamp01, ease, wave } from './base.js';

// Two metres of belly on two short legs. On all fours only when he is really angry.

export class RotgutPose extends CreaturePose {
  constructor(rig, view) {
    super(rig, view);
    this.log = new Mesh(pieceGeometry('log'), worldMaterial({ glow: true }));
    this.log.castShadow = true;
    this.log.visible = false;
    rig.mesh.add(this.log);
  }

  pose(dt, s) {
    this.waddle(dt);
    this.arms(s);
    this.down();
    this.sick();
    this.gut(s);
    if (this.act === 'intro') this.move('root', 0, (ease(0, 0.32, s.k) - 1) * 3.6, 0);
    if (this.w('dying') > 0.01) this.dies();
  }

  waddle(dt) {
    const all4 = this.w('charge');
    const go = clamp01(this.pace / 1.2) * (1 - all4);
    this.stride += dt * (0.42 + this.pace * 0.14) * (go > 0.03 ? 1 : 0);
    const p = this.stride;
    this.turn('root', 0, 0, wave(p) * 0.13 * go).move('root', wave(p) * 0.12 * go, Math.abs(Math.cos(p * 6.283)) * 0.1 * go, 0);
    this.turn('hips', 0.04, wave(p + 0.25) * 0.1 * go).turn('chest', 0.05 + Math.sin(this.t * 1.5) * 0.02, -wave(p + 0.25) * 0.2 * go);
    for (const [n, k] of [['L', 0], ['R', 0.5]]) {
      const swing = wave(p + k + 0.25) * go;
      this.turn(`leg${n}`, swing * 0.5).turn(`leg${n}2`, Math.max(0, Math.cos((p + k) * 6.283)) * 0.7 * go);
      this.turn(`arm${n}`, -swing * 0.42 + Math.sin(this.t * 1.4 + k * 5) * 0.04, 0, (n === 'L' ? 1 : -1) * 0.06).turn(`arm${n}2`, -0.2 - Math.max(0, -swing) * 0.3);
    }
    this.turn('head', 0.1 + Math.sin(this.t * 0.9) * 0.05, Math.sin(this.t * 0.6) * 0.22, wave(p) * -0.1 * go);
  }

  arms(s) {
    const { t } = this;
    const up = this.w('swipeup') * ease(0, 0.62, this.k('swipeup'));
    const cut = this.swung < 0.62 ? bump(this.swung, 0.1, 0.5) : 0;
    if (up > 0.01 || cut > 0) this.turn('chest', -0.1 * up + 0.3 * cut, 0.62 * up - 0.95 * cut).turn('armR', -2.3 * up - 1.1 * cut, 0.2 * up, -0.55 * up + 0.4 * cut).turn('armR2', -0.7 * up - 0.1 * cut).turn('handR', 0.6 * up - 0.5 * cut).turn('jaw', 0.4 * up).turn('head', 0, -0.4 * up + 0.5 * cut);

    // Both arms over the head with half a tree in them, and nothing in front of the belly.
    const lift = this.w('lift') * ease(0, 0.42, this.k('lift'));
    const heave = this.act === 'rest' && this.threw ? 0.9 * (1 - ease(0, 0.35, this.k('rest'))) : 0;
    const raise = Math.max(lift, heave * 0.6);
    if (raise > 0.01) {
      const shake = lift * this.shiver(16) * 0.04;
      this.turn('armL', -2.75 * raise + shake, 0, 0.2 * raise).turn('armR', -2.75 * raise - shake, 0, -0.2 * raise).turn('armL2', -0.3 * raise).turn('armR2', -0.3 * raise).turn('chest', -0.24 * lift + 0.5 * heave).turn('hips', -0.1 * lift).turn('head', 0.1 * lift);
    }
    if (this.act === 'lift') this.threw = true;
    else if (this.act !== 'rest') this.threw = false;
    this.log.visible = this.act === 'lift' && s.k > 0.2;
    if (this.log.visible) this.log.position.set(0, 0.55 + 3.35 * ease(0.2, 0.46, s.k), 1.05 - 0.75 * ease(0.2, 0.5, s.k));
    this.log.rotation.set(0, 0.06 * this.shiver(9), 0.05 * Math.sin(t * 7));

    const push = this.w('push');
    if (push > 0.01) {
      const k = this.k('push');
      const lean = push * (ease(0, 0.4, k) * 0.7 + ease(0.6, 1, k) * 0.5);
      this.turn('hips', 0.3 * lean).turn('armL', -1.5 * push, 0, -0.25 * push).turn('armR', -1.5 * push, 0, 0.25 * push).turn('armL2', 0.1 * push).turn('armR2', 0.1 * push).move('root', 0, 0, 0.35 * lean + this.shiver(14) * 0.03 * push).turn('head', -0.2 * push);
    }
    const roar = Math.max(this.w('roar') * (1 - ease(0.85, 1, this.k('roar'))), this.w('intro') * ease(0.3, 0.5, this.k('intro')) * (1 - ease(0.85, 1, this.k('intro'))));
    if (roar > 0.01) this.turn('chest', -0.32 * roar).turn('head', -0.35 * roar, this.shiver(14) * 0.05 * roar).turn('jaw', 0.75 * roar).turn('armL', -0.6 * roar, 0, 0.95 * roar).turn('armR', -0.6 * roar, 0, -0.95 * roar).turn('armL2', -0.75 * roar).turn('armR2', -0.75 * roar);
  }

  // Everything that brings his front end to the ground.
  down() {
    const { t } = this;
    const snort = this.w('snort') * ease(0, 0.6, this.k('snort'));
    const all4 = Math.max(this.w('charge'), snort * 0.85);
    if (all4 > 0.01) {
      const p = t * 2.3;
      const run = this.w('charge');
      this.turn('hips', 0.98 * all4 + wave(p) * 0.12 * run).move('root', 0, -0.12 * all4 + Math.abs(wave(p)) * 0.2 * run, -0.35 * all4).turn('chest', 0.24 * all4).turn('neck', -0.55 * all4).turn('head', -0.62 * all4, 0, this.shiver(12) * 0.04 * all4);
      this.turn('armL', (-1.25 + wave(p) * 0.7 * run) * all4).turn('armR', (-1.25 + wave(p + 0.12) * 0.7 * run + Math.sin(t * 10) * 0.3 * snort * (1 - run)) * all4).turn('armL2', 0.1 * all4).turn('armR2', 0.1 * all4);
      this.turn('legL', (-0.85 + wave(p + 0.5) * 0.7 * run) * all4).turn('legR', (-0.85 + wave(p + 0.6) * 0.7 * run) * all4).turn('jaw', 0.3 * all4);
    }
    const eat = this.w('eat');
    if (eat > 0.01) {
      // Sits down for it. Manners.
      const sit = eat * (1 - ease(0.92, 1, this.k('eat')));
      const bite = Math.sin(t * 7);
      this.move('root', 0, -0.52 * sit, -0.2 * sit).turn('legL', -1.25 * sit, 0, 0.3 * sit).turn('legR', -1.25 * sit, 0, -0.3 * sit).turn('hips', -0.08 * sit);
      this.turn('armL', (-1.35 + bite * 0.12) * sit, 0, -0.55 * sit).turn('armR', (-1.35 - bite * 0.12) * sit, 0, 0.55 * sit).turn('armL2', -1.25 * sit).turn('armR2', -1.25 * sit).turn('head', (0.32 + bite * 0.08) * sit).turn('jaw', (0.25 + Math.sin(t * 14) * 0.2) * sit);
    }
    const snack = this.w('snack');
    if (snack > 0.01) this.turn('armL', -1.1 * snack + Math.sin(t * 8) * 0.12 * snack).turn('armR', -1.1 * snack - Math.sin(t * 8) * 0.12 * snack).turn('head', 0.2 * snack).turn('jaw', 0.35 * snack).turn('hips', 0.14 * snack);
    const rest = this.w('rest') * (this.threw ? 0.5 : 1);
    if (rest > 0.01) this.turn('chest', (0.2 + Math.sin(t * 5) * 0.07) * rest).turn('armL', 0.1 * rest).turn('armR', 0.1 * rest).turn('head', 0.16 * rest).turn('jaw', (0.2 + Math.sin(t * 5) * 0.1) * rest);
  }

  sick() {
    const heave = this.w('heave');
    if (heave < 0.01) return;
    const k = this.k('heave');
    const back = ease(0, 0.6, k) * (1 - ease(0.8, 0.95, k));
    const out = ease(0.8, 0.95, k);
    this.turn('chest', (-0.3 * back + 0.7 * out) * heave).turn('head', (-0.4 * back + 0.35 * out) * heave).turn('jaw', (0.2 * back + 0.95 * out) * heave).turn('armL', -0.7 * heave, 0, -0.45 * heave).turn('armR', -0.7 * heave, 0, 0.45 * heave).turn('armL2', -1.1 * heave).turn('armR2', -1.1 * heave);
    if (out > 0.2 && this.act === 'heave') {
      const p = this.view.head();
      this.view.bursts.goo(p.x, p.y, p.z, 5, '#a6e06a');
    }
  }

  gut(s) {
    const { t } = this;
    const slosh = 1 + Math.sin(t * 2.6) * 0.03 + Math.abs(wave(this.stride)) * 0.03;
    const big = this.w('heave') * 0.16 * Math.abs(this.shiver(7)) + this.w('lift') * 0.07 + this.w('roar') * 0.06 + this.w('eat') * 0.05 * (1 + Math.sin(t * 7));
    this.b.belly.scale.set(slosh + big, 2 - slosh + big, slosh + big);
    this.turn('belly', 0, this.shiver(1.3) * 0.05, Math.sin(t * 1.9) * 0.05);
    this.b.head.scale.setScalar(s.boss.phase === 2 ? 1.05 + this.shiver(17) * 0.015 : 1);
  }

  dies() {
    const { t } = this;
    const k = this.k('dying');
    const w = this.w('dying');
    const reel = (1 - ease(0.2, 0.34, k)) * w;
    const fall = ease(0.24, 0.46, k) * w;
    this.turn('armL', -1.3 * reel + Math.sin(t * 13) * 0.4 * reel, 0, 0.9 * w).turn('armR', -1.3 * reel - Math.sin(t * 13) * 0.4 * reel, 0, -0.9 * w).turn('jaw', 0.6 * w).turn('head', -0.4 * w);
    this.turn('root', -1.42 * fall).move('root', 0, 0.75 * fall + bump(k - 0.44, 0.03, 0.08) * 0.35 - ease(0.8, 1, k) * 2.6, 0.3 * fall);
    this.turn('legL', -0.7 * fall + Math.sin(t * 11) * 0.2 * fall * (1 - ease(0.55, 0.7, k))).turn('legR', -0.55 * fall);
    this.b.belly.scale.multiplyScalar(1 - ease(0.5, 0.95, k) * 0.45);
  }
}
