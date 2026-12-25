import { Color, DataUtils, DirectionalLight, Euler, HalfFloatType, HemisphereLight, Mesh, OrthographicCamera, Quaternion, Scene, Vector3, WebGLRenderTarget } from 'three';
import { itemGeometry } from '../models/items/index.js';
import { worldMaterial } from '../client/render/material.js';
import { WEAPONS } from '../data/weapons.js';

// Pictures of things for the pockets: the real models, photographed once and cut out with a
// white edge, like stickers.

const SIZE = 144;
const EDGE = 5;
const v = new Vector3();
const q = new Quaternion();
const before = new Color();

export class Stickers {
  constructor(renderer) {
    this.renderer = renderer;
    this.made = new Map();
    this.scene = new Scene();
    const sun = new DirectionalLight('#fff1d6', 2.6);
    sun.position.set(-1.2, 2, 2.2);
    this.scene.add(sun, new HemisphereLight('#dfe9f5', '#8f8068', 1.9));
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    this.camera.position.z = 8;
    this.mesh = new Mesh(undefined, worldMaterial({ own: true }));
    this.scene.add(this.mesh);
  }

  // Gives the address of a picture for a stack: { type, st, up }.
  get({ type, st = '', up = false }) {
    const key = `${type}|${st}|${up ? 1 : 0}`;
    if (!this.made.has(key)) this.made.set(key, this.make(type, st, up));
    return this.made.get(key);
  }

  make(type, st, up) {
    const { mesh, renderer } = this;
    mesh.geometry = itemGeometry(type, { st, up });
    this.pose(type);
    const target = new WebGLRenderTarget(SIZE, SIZE, { type: HalfFloatType, samples: 4 });
    const last = renderer.getRenderTarget();
    renderer.getClearColor(before);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    const raw = new Uint16Array(SIZE * SIZE * 4);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, raw);
    renderer.setRenderTarget(last);
    renderer.setClearColor(before, alpha);
    target.dispose();
    return cutOut(raw);
  }

  // Turns the thing so that one sees most of it, and long things lie across.
  pose(type) {
    const { mesh } = this;
    const g = mesh.geometry;
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(v);
    const { x, y, z } = size;
    const gun = !!WEAPONS[type];
    const long = Math.max(x, y, z) / Math.max(1e-6, Math.min(Math.max(x, y), Math.max(y, z), Math.max(x, z)));
    if (gun || type === 'bayonet') mesh.rotation.set(0, -Math.PI / 2 + 0.22, 0);
    else if (z > x && z > y && long > 1.35) mesh.rotation.set(0, Math.PI / 2 - 0.35, 0);
    else mesh.rotation.set(0, 0.55, 0);
    const lean = gun || type === 'bayonet' ? 0.42 : long > 1.6 && y < z ? 0.55 : 0;
    mesh.quaternion.premultiply(q.setFromEuler(new Euler(gun ? 0.12 : y < Math.max(x, z) * 0.35 ? 0.95 : 0.36, 0, 0)));
    mesh.quaternion.premultiply(q.setFromAxisAngle(new Vector3(0, 0, 1), lean));
    this.fit(g);
  }

  fit(g) {
    const { mesh } = this;
    const p = g.attributes.position;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyQuaternion(mesh.quaternion);
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    }
    const half = (Math.max(x1 - x0, y1 - y0) / 2) * (SIZE / (SIZE - EDGE * 2 - 4));
    mesh.scale.setScalar(1 / half);
    mesh.position.set(-(x0 + x1) / 2 / half, -(y0 + y1) / 2 / half, 0);
  }
}

const canvasOf = () => Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });

function cutOut(raw) {
  const plain = canvasOf();
  const g = plain.getContext('2d');
  const image = g.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const from = ((SIZE - 1 - y) * SIZE + x) * 4;
      const to = (y * SIZE + x) * 4;
      const a = DataUtils.fromHalfFloat(raw[from + 3]);
      if (a <= 0.01) continue;
      for (let c = 0; c < 3; c++) image.data[to + c] = 255 * toScreen(DataUtils.fromHalfFloat(raw[from + c]) / a);
      image.data[to + 3] = 255 * a;
    }
  }
  g.putImageData(image, 0, 0);
  const edge = canvasOf();
  const e = edge.getContext('2d');
  for (let i = 0; i < 20; i++) e.drawImage(plain, Math.cos(i * 0.314) * EDGE, Math.sin(i * 0.314) * EDGE);
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = '#f6efdf';
  e.fillRect(0, 0, SIZE, SIZE);
  e.globalCompositeOperation = 'source-over';
  e.drawImage(plain, 0, 0);
  return edge.toDataURL();
}

const toScreen = (v) => Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
