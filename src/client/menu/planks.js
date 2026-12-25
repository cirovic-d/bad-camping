import { Color, DirectionalLight, Group, HemisphereLight, Matrix4, Mesh, PerspectiveCamera, PointLight, Quaternion, Scene, Vector3 } from 'three';
import { Mesher } from '../../models/mesher.js';
import { plankShape } from '../../models/props/signs.js';
import { worldMaterial } from '../render/material.js';
import { Lettering } from '../render/lettering.js';
import { SMALL } from '../render/lightpool.js';
import { clamp01, follow, Spring } from '../anim/ease.js';

// Menus made of wood. The planks are real models in a small scene of their own, drawn on top
// of the world and lit by the same sun. An invisible button lies over each of them, so that
// mouse, keyboard and screen readers all find it.
//
// Measures: the screen is 1 high. x counts from its left edge, y from its middle upward.

const FOV = 40;
const FAR = 0.5 / Math.tan((FOV * Math.PI) / 360);
const FIRE = new Color('#ff8a3c').multiplyScalar(1.25);
const PLAIN = new Color('#ffffff');
const q = new Quaternion();
const v = new Vector3();

export class Planks {
  // host: the element the buttons go into. onSound: (name) => void.
  constructor(host, onSound) {
    this.host = host;
    this.onSound = onSound;
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(FOV, 1, 0.1, 10);
    this.camera.position.z = FAR;
    this.sun = new DirectionalLight(0xffffff, 1);
    this.hemi = new HemisphereLight(0xffffff, 0x888888, 1);
    this.glow = new PointLight('#ff9a4a', 0, 5, SMALL);
    this.scene.add(this.sun, this.sun.target, this.hemi, this.glow);
    this.root = new Group();
    this.scene.add(this.root);
    this.list = [];
    this.key = '';
    this.t = 0;
  }

  // planks: [{ id, word, x, y, long, high, yaw, tilt, tone, off, still, right }]
  //   right: x counts from the right edge, and the arrow points left. still: not a button.
  // post: { x, top }, what they are nailed to. board: { x, y, w, h } from the right edge, for
  // paper notes; its element follows it.
  show(planks, { post = null, board = null, carved = false } = {}) {
    const key = JSON.stringify([planks, post, board && [board.x, board.y, board.w, board.h]]);
    if (key === this.key) return;
    this.clear();
    this.key = key;
    const letters = new Lettering(planks.map((p) => p.word), { carved });
    this.paint = letters.material();
    Object.assign(this.paint, { alphaTest: 0, transparent: true });
    this.sheet = letters.texture;
    planks.forEach((p, i) => this.add(p, i, letters));
    if (post) this.addPost(post);
    if (board) this.addBoard(board);
    this.aspect = 0;
  }

  add(p, i, letters) {
    const { long = 0.42, high = 0.082, tone = i % 2 ? 'plank' : 'plankWhite' } = p;
    const m = new Mesher(300 + i * 7 + p.word.length);
    // Modelled at the size of a real sign, then made small, so that nails and grain fit.
    const k = high / 0.3;
    m.at([0, 0, 0], [0, 0, 0], k, () => plankShape(m, { long: long / k, tone, worn: 0.08 }));
    const material = worldMaterial({ own: true });
    const mesh = new Mesh(m.build(), material);
    const turn = new Group();
    const flip = p.right ? Math.PI : 0;
    turn.add(mesh);
    mesh.rotation.y = flip;
    const words = this.word(p.word, letters, long, high, k, p.right);
    turn.add(words);
    this.root.add(turn);
    const button = document.createElement(p.still ? 'div' : 'button');
    button.className = 'plank';
    button.dataset.id = p.id;
    button.textContent = p.word;
    const plank = { ...p, long, high, turn, mesh, material, button, words, over: false, heat: 0, swing: new Spring(120, 9), come: 1, wait: i * 0.05, off: !!p.off };
    button.disabled = plank.off;
    this.host.append(button);
    this.list.push(plank);
    if (p.still) return;
    const enter = (yes) => () => this.hover(plank, yes);
    button.addEventListener('pointerenter', enter(true));
    button.addEventListener('pointerleave', enter(false));
    button.addEventListener('focus', enter(true));
    button.addEventListener('blur', enter(false));
    button.addEventListener('click', () => this.press(plank));
  }

  word(text, letters, long, high, k, right) {
    letters.pos.length = letters.uv.length = letters.nor.length = 0;
    // Every plank gets a mesh of its own that shares the one sheet of words.
    const shape = Object.assign(Object.create(Lettering.prototype), letters, { pos: [], uv: [], nor: [] });
    const wide = high * 0.86 * (512 / 96);
    const free = long - high * 0.95;
    const size = Math.min(1, free / this.width(letters, text, high * 0.86));
    const x = long * 0.46 * (right ? -1 : 1);
    shape.add(text, new Matrix4().makeTranslation(x, -high * 0.03, 0.036 * k), wide * size, high * 0.86 * size, Vector3);
    return new Mesh(shape.geometry(), this.paint);
  }

  width(letters, text, high) {
    const g = letters.canvas.getContext('2d');
    return (Math.min(482, letters.measure(g, text)) / 96) * high;
  }

  addPost({ x, top }) {
    const m = new Mesher(17);
    m.color('woodGrey', 0.09).loft([{ p: [0, -0.75, 0], r: 0.036 }, { p: [0.006, -0.2, 0], r: 0.031 }, { p: [-0.004, top, 0], r: 0.026 }], { sides: 7, rough: 0.07, ref: [0, 0, 1] });
    m.color('plank', 0.06).loft([{ p: [-0.004, top, 0], r: 0.037 }, { p: [-0.004, top + 0.03, 0], r: 0.006 }], { sides: 7, ref: [0, 0, 1] });
    this.post = new Mesh(m.build(), worldMaterial({}));
    this.postX = x;
    this.root.add(this.post);
  }

  addBoard(board) {
    const { w, h } = board;
    const m = new Mesher(23);
    m.color('woodDark', 0.08);
    for (const s of [-1, 1]) m.box([s * w * 0.41, -0.06, -0.035], [0.035, h + 0.2, 0.03], { rough: 0.02 });
    const rows = Math.round(h / 0.088);
    for (let i = 0; i < rows; i++) m.color(['plank', 'woodGrey', 'plankWhite'][(i * 2) % 3], 0.08).box([m.r(0.008), h / 2 - (i + 0.5) * (h / rows), 0], [w * (1 + m.r(0.012)), (h / rows) * 0.95, 0.026], { rough: 0.02 });
    m.color('ink', 0.02);
    for (let i = 0; i < rows; i++) for (const s of [-1, 1]) m.box([s * w * 0.41, h / 2 - (i + 0.5) * (h / rows) + m.r(0.012), 0.014], [0.007, 0.007, 0.004], { rough: 0 });
    this.board = new Mesh(m.build(), worldMaterial({}));
    this.board.rotation.z = 0.006;
    this.boardAt = board;
    this.root.add(this.board);
  }

  clear() {
    this.board?.geometry.dispose();
    this.board = null;
    for (const p of this.list) {
      p.button.remove();
      p.mesh.geometry.dispose();
      p.words.geometry.dispose();
      p.material.dispose();
    }
    this.sheet?.dispose();
    this.root.clear();
    this.list = [];
    this.post = null;
    this.key = '';
  }

  get empty() {
    return !this.list.length;
  }

  hover(plank, yes) {
    if (plank.off || plank.over === yes) return;
    plank.over = yes;
    if (!yes) return;
    plank.swing.kick(1.6);
    this.onSound('ui_over');
  }

  press(plank) {
    if (plank.off) return;
    plank.swing.kick(-5);
    plank.heat = 1.6;
    this.onSound('ui_press');
    this.onPress?.(plank.id);
  }

  // Turns a plank on or off without building everything again.
  enable(id, yes) {
    const p = this.list.find((o) => o.id === id);
    if (!p || p.off === !yes) return;
    p.off = !yes;
    p.button.disabled = !yes;
    if (!yes) p.over = false;
  }

  // Follows the size of the window.
  place(aspect) {
    if (this.aspect === aspect) return;
    this.aspect = aspect;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    // Narrow windows get smaller planks instead of cut ones.
    const k = Math.min(1, aspect / 1.35);
    this.root.scale.setScalar(k);
    const edge = aspect / 2 / k;
    if (this.post) this.post.position.set(this.postX - edge, 0, -0.03);
    if (this.board) this.placeBoard(edge, k);
    for (const p of this.list) {
      const x = p.right ? edge - p.x : p.x - edge;
      p.turn.position.set(x, p.y, 0);
      const a = this.toScreen(v.set((x + (p.right ? -p.long : -p.high * 0.6)) * k, (p.y + p.high * 0.62) * k, 0));
      const b = this.toScreen(v.set((x + (p.right ? p.high * 0.6 : p.long)) * k, (p.y - p.high * 0.62) * k, 0));
      Object.assign(p.button.style, { left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${(b.x - a.x) * 100}%`, height: `${(b.y - a.y) * 100}%` });
    }
  }

  // The element with the notes covers exactly the boards.
  placeBoard(edge, k) {
    const { x, y, w, h, node } = this.boardAt;
    this.board.position.set(edge - x - w / 2, y, -0.05);
    if (!node) return;
    const a = this.toScreen(v.set((edge - x - w) * k, (y + h / 2) * k, -0.05));
    const b = this.toScreen(v.set((edge - x) * k, (y - h / 2) * k, -0.05));
    Object.assign(node.style, { left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${(b.x - a.x) * 100}%`, height: `${(b.y - a.y) * 100}%` });
  }

  toScreen(p) {
    p.project(this.camera);
    return { x: p.x * 0.5 + 0.5, y: 0.5 - p.y * 0.5 };
  }

  // stage: whose light falls on the wood. warm: how much of the fire reaches it.
  update(dt, stage, warm = 0) {
    this.t += dt;
    this.place(stage.camera.aspect);
    for (const p of this.list) {
      p.wait -= dt;
      if (p.wait < 0) p.come = follow(p.come, 0, 7, dt);
      p.heat = follow(p.heat, p.over ? 1 : 0, p.over ? 12 : 6, dt);
      const side = p.right ? 1 : -1;
      p.swing.update(p.over ? 0.42 : 0, dt);
      p.turn.rotation.set(0, (p.yaw ?? 0) + side * (p.swing.at + p.come * 1.5), (p.tilt ?? 0) + Math.sin(this.t * 1.1 + p.y * 30) * 0.004 + p.heat * 0.012);
      p.turn.visible = p.wait < 0;
      p.material.color.lerpColors(PLAIN, FIRE, clamp01(p.heat));
      if (p.off) p.material.color.setScalar(0.62);
      p.material.userData.flash.value = Math.max(0, p.heat - 1) * 0.3;
    }
    this.light(stage, warm);
  }

  // Never darker than an evening, or nobody could read the wood at night.
  light(stage, warm) {
    q.copy(stage.camera.quaternion).invert();
    const { sun, hemi } = stage;
    this.sun.position.copy(sun.position).sub(sun.target.position).normalize().applyQuaternion(q);
    // From the front rather than from behind, where flat wood would stay black.
    this.sun.position.z = Math.abs(this.sun.position.z) + 0.5;
    // Half as red as the evening, so that weathered wood stays grey.
    this.sun.color.copy(sun.color).lerp(PLAIN, 0.5);
    this.sun.intensity = Math.max(1.3, sun.intensity * 0.6);
    this.hemi.color.copy(hemi.color);
    this.hemi.groundColor.copy(hemi.groundColor);
    this.hemi.intensity = Math.max(1.25, hemi.intensity);
    this.glow.position.set(0.9, -0.5, 0.7);
    this.glow.intensity = warm * (0.9 + Math.sin(this.t * 9) * 0.06 + Math.sin(this.t * 17) * 0.04);
  }
}
