import { Mesh, Vector3 } from 'three';
import { pieceGeometry } from '../../../models/creatures/index.js';
import { worldMaterial } from '../../render/material.js';
import { CreaturePose, bump, clamp01, ease, follow, lerp, wave } from './base.js';

const v = new Vector3();

export class CroakPose extends CreaturePose {
  constructor(rig, view) {
    super(rig, view);
    const solid = worldMaterial({ glow: true });
    this.sac = new Mesh(pieceGeometry('sac'), worldMaterial({ glow: true, see: 0.62, depthWrite: true }));
    this.inside = new Mesh(pieceGeometry('sacInside'), solid);
    this.sac.renderOrder = 2;
    rig.bones.sac.add(this.sac, this.inside);
    this.tongue = new Mesh(pieceGeometry('tongue'), solid);
    this.tip = new Mesh(pieceGeometry('tongueTip'), solid);
    this.tongue.visible = this.tip.visible = false;
    rig.mesh.add(this.tongue, this.tip);
    this.full = 0.7;
    this.long = 0;
  }

  pose(dt, s) {
    const { t } = this;
    this.crawl(dt);
    this.legs();
    this.mouth(dt, s);
    this.throat(dt, s);
    this.eyes(dt, s);
    const intro = this.act === 'intro' ? ease(0, 0.4, s.k) : 1;
    this.move('root', 0, (intro - 1) * 3.2, 0);
    const breath = 1 + Math.sin(t * 1.7) * 0.014;
    this.b.body.scale.set(breath, breath, breath);
    if (this.w('dying') > 0.01) this.dies();
  }

  crawl(dt) {
    const go = this.gait(dt, [['legFL', 0, false], ['legFR', 0.5, false], ['legBL', 0.55, true], ['legBR', 0.05, true]], { rate: 0.35 + this.pace * 0.4, reach: 0.26, lift: 0.3, bend: 0.25 });
    this.turn('body', 0, wave(this.stride) * 0.06 * go, wave(this.stride) * 0.05 * go);
  }

  legs() {
    const crouch = this.w('crouch') * ease(0, 0.6, this.k('crouch'));
    if (crouch > 0.01) {
      this.move('root', 0, -0.34 * crouch, -0.2 * crouch).turn('body', -0.14 * crouch).turn('head', -0.12 * crouch);
      for (const [n, s] of [['L', 1], ['R', -1]]) this.turn(`legB${n}`, -0.25 * crouch, 0, 0.2 * s * crouch).turn(`legF${n}`, 0.2 * crouch, 0, 0.25 * s * crouch);
    }
    const leap = this.w('leap');
    if (leap > 0.01) {
      const k = this.k('leap');
      const out = leap * (1 - ease(0.5, 0.92, k));
      const tuck = leap * ease(0.55, 1, k);
      this.turn('body', -0.42 * out + 0.3 * tuck);
      for (const [n, s] of [['L', 1], ['R', -1]]) this.turn(`legB${n}`, 0.9 * out, -0.7 * s * out).turn(`legB${n}2`, 1.7 * out).turn(`legF${n}`, 0.8 * out - 0.5 * tuck, 0, 0.35 * s * out);
    }
  }

  mouth(dt, s) {
    const { t } = this;
    const gape = this.w('gape') * ease(0, 0.55, this.k('gape'));
    const lash = this.view.tongue;
    const out = lash && lash.t < 0.3 ? 1 : 0;
    const hang = this.w('tongueout') * (1 - ease(0.8, 0.95, this.k('tongueout')));
    const chew = this.w('chew') * Math.max(0, Math.sin(t * 6.5)) * 0.24;
    const gag = this.w('gag') * (0.55 + Math.sin(t * 13) * 0.16);
    const roar = this.w('intro') * ease(0.35, 0.5, this.k('intro')) * (1 - ease(0.8, 1, this.k('intro')));
    const croak = this.w('rest') * (1 - ease(0, 0.4, this.k('rest'))) * 0.3;
    const open = Math.min(0.92, gape * 0.78 + out * 0.5 + hang * 0.5 + chew + gag + roar * 0.7 + croak);
    this.turn('jaw', open * 0.72).turn('head', -open * 0.36 + gag * 0.5 + this.w('chew') * Math.sin(t * 6.5) * 0.03);
    this.turn('body', -gape * 0.1 + this.w('gag') * (0.12 + Math.sin(t * 13) * 0.05));
    this.turn('jaw', 0, 0, this.w('chew') * Math.sin(t * 3.25) * 0.06);
    this.lick(dt, lash, hang, s);
  }

  // Out like a whip. If it caught nobody it lies there for a while, and that is a chance.
  lick(dt, lash, hang, s) {
    const { tongue, tip } = this;
    if (lash && lash.t < 0.09) this.long = lash.len * ease(0, 0.09, lash.t);
    else if (hang > 0.05) this.long = follow(this.long, Math.max(3.4, (lash?.len ?? 6) * 0.72), 3, dt);
    else this.long = follow(this.long, 0, 13, dt);
    const show = this.long > 0.25;
    tongue.visible = tip.visible = show;
    if (!show) return;
    this.mesh.updateMatrixWorld(true);
    this.b.jaw.getWorldPosition(v);
    this.mesh.worldToLocal(v);
    const droop = hang > 0.05 ? Math.min(1.35, 1.35 * (this.w('tongueout') * 1.2)) : 0;
    const z = v.z + 0.7;
    const y = v.y + 0.12;
    tongue.position.set(0, y, z);
    const drop = Math.atan2(droop * 0.92, this.long);
    tongue.rotation.set(drop, Math.sin(this.t * 5) * 0.03 * hang, 0);
    tongue.scale.set(1 + hang * 0.2, 1, this.long);
    tip.position.set(Math.sin(this.t * 5) * 0.03 * hang * this.long, y - Math.sin(drop) * this.long, z + Math.cos(drop) * this.long);
    tip.rotation.set(drop * 0.4 + Math.sin(this.t * 8) * 0.1 * hang, 0, 0);
  }

  throat(dt, s) {
    const { t, b } = this;
    const { act } = s;
    let goal = 0.62 + Math.sin(t * 2.2) * 0.05;
    if (act === 'swell') goal = lerp(0.7, 1.75, ease(0, 0.9, s.k)) + this.shiver(24) * 0.03;
    if (act === 'chew') goal = 1.2 + Math.sin(t * 6.5) * 0.06;
    if (act === 'gag') goal = 0.5 + Math.abs(this.shiver(9)) * 0.14;
    if (act === 'crouch') goal = 0.85;
    if (act === 'dying') goal = 0.3;
    this.full = follow(this.full, goal, act === 'swell' ? 7 : 9, dt);
    const f = this.full;
    // Somebody inside pushes back.
    const pushX = act === 'chew' ? this.shiver(7, 1) * 0.07 : 0;
    const pushY = act === 'chew' ? this.shiver(8.3, 4) * 0.07 : 0;
    b.sac.scale.set(f * (1.06 + pushX), f * (0.98 + pushY), f);
    this.move('sac', 0, -0.12 * (f - 0.7), 0.2 * (f - 0.7));
    this.inside.rotation.set(Math.sin(t * 0.9) * 0.1, t * 0.05, Math.sin(t * 1.3) * 0.12);
    const s1 = this.w('swell') * ease(0, 0.8, this.k('swell'));
    this.turn('body', -0.2 * s1).turn('head', -0.14 * s1).move('root', 0, 0.1 * s1, 0);
    for (const [n, side] of [['L', 1], ['R', -1]]) this.turn(`legF${n}`, 0.15 * s1, 0, -0.12 * side * s1);
  }

  eyes(dt, s) {
    const { t } = this;
    // All of them stare when the tongue is about to come.
    const aim = clamp01(this.w('gape') * 1.4 + this.w('swell'));
    const roam = 1 - aim;
    this.turn('eyeL', wave(t * 0.21) * 0.3 * roam, wave(t * 0.16) * 0.55 * roam - 0.3 * aim).turn('eyeR', wave(t * 0.27 + 0.3) * 0.3 * roam, wave(t * 0.13 + 0.4) * 0.55 * roam + 0.3 * aim);
    ['e0', 'e1', 'e2'].forEach((e, i) => this.turn(e, wave(t * (0.23 + i * 0.07) + i) * 0.5 * roam + 0.5 * aim, wave(t * (0.17 + i * 0.05)) * 0.6 * roam));
    const shut = (i) => Math.max(this.blink(i), this.w('chew') * 0.55, this.w('leap') * 0.5);
    this.turn('lidL', -0.25 + shut(0) * 1.5 - aim * 0.4).turn('lidR', 0.05 + shut(1) * 1.3 - aim * 0.4);
  }

  dies() {
    const k = this.k('dying');
    const w = this.w('dying');
    const flat = ease(0.1, 0.5, k) * w;
    this.turn('jaw', 0.55 * w).turn('head', -0.25 * w * (1 - flat) + 0.2 * flat).turn('body', 0, 0, Math.sin(this.t * 9) * 0.05 * (1 - flat));
    this.b.body.scale.set(1 + flat * 0.18, 1 - flat * 0.42, 1 + flat * 0.08);
    this.move('root', 0, -0.3 * flat - ease(0.78, 1, k) * 1.9, 0);
    for (const [n, s] of [['L', 1], ['R', -1]]) this.turn(`legF${n}`, 0, 0, 0.7 * s * flat).turn(`legB${n}`, 0.5 * flat, 0, 0.3 * s * flat);
    this.turn('lidL', 1.1 * flat).turn('lidR', 1.1 * flat);
  }
}
