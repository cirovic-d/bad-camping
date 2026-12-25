import { Color, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { Mesher } from '../../models/mesher.js';
import { smooth } from '../anim/ease.js';

// The campfire: pointed, crooked leaves of light. Tall red ones stand outside, orange ones
// between them, and a low yellow heart in the middle. A colour further in is drawn as if it
// stood nearer (front, in metres), so that the heart shows from every side.

const LAYERS = [
  { n: 5, ring: 0.19, tall: 0.94, wide: 0.95, front: 0, color: '#e4421b', light: 1.2 },
  { n: 5, ring: 0.12, tall: 0.7, wide: 0.78, front: 0.2, color: '#ff8a26', light: 1.25 },
  { n: 3, ring: 0.05, tall: 0.44, wide: 0.66, front: 0.36, color: '#ffd86a', light: 1.6 },
];
// Bits of flame that tear themselves off and die in the air.
const BITS = 3;

const m = new Matrix4();
const q = new Quaternion();
const e = new Euler(0, 0, 0, 'YXZ');
const p = new Vector3();
const s = new Vector3();

export class Flames {
  constructor(parent) {
    this.tongues = LAYERS.flatMap((layer, k) => Array.from({ length: layer.n }, (_, i) => {
      const a = (i / layer.n) * Math.PI * 2 + k * 0.8;
      const seed = (i * 0.618 + k * 0.37) % 1;
      return { ...layer, x: Math.cos(a) * layer.ring, z: Math.sin(a) * layer.ring, a, seed, tall: layer.tall * (0.8 + seed * 0.34), pace: 0.9 + ((i * 7 + k * 3) % 5) * 0.17 };
    }));
    this.bits = Array.from({ length: BITS }, (_, i) => ({ ...LAYERS[i % 2], seed: i / BITS, pace: 0.8 + i * 0.13, a: i * 2.1 }));
    const all = [...this.tongues, ...this.bits];
    const shape = flameShape();
    shape.setAttribute('aFront', new InstancedBufferAttribute(Float32Array.from(all, (f) => f.front), 1));
    this.mesh = new InstancedMesh(shape, flameMaterial(), all.length);
    all.forEach((f, i) => this.mesh.setColorAt(i, new Color(f.color).multiplyScalar(f.light)));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }

  // heat: 0 to 1, how well the fire burns.
  update(t, heat) {
    this.mesh.visible = heat > 0.02;
    if (!this.mesh.visible) return;
    this.tongues.forEach((f, i) => {
      // It climbs slowly and drops back quickly.
      const beat = (t * f.pace + f.seed) % 1;
      const lick = beat < 0.68 ? smooth(beat / 0.68) : 1 - smooth((beat - 0.68) / 0.32);
      const sway = Math.sin(t * 2.6 + f.seed * 19);
      // Leaning in over the middle, for that is where the air rises, but now and then one breaks out.
      e.set(-0.1 + sway * 0.12, Math.PI / 2 - f.a, Math.sin(t * 1.9 + f.seed * 31) * 0.17);
      p.set(f.x, 0.07, f.z);
      s.set(f.wide * (1.06 - lick * 0.16), f.tall * (0.62 + lick * 0.5), f.wide * (1.06 - lick * 0.16)).multiplyScalar(heat);
      this.mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e), s));
    });
    this.bits.forEach((f, i) => {
      const way = (t * f.pace + f.seed) % 1;
      e.set(Math.sin(t * 3 + i) * 0.3, f.a + t * 1.4, 0.2);
      p.set(Math.cos(f.a + Math.floor(t * f.pace + f.seed) * 2.4) * 0.1, 0.66 + way * 0.55, Math.sin(f.a + i) * 0.1);
      s.setScalar(heat * 0.2 * Math.sin(way * Math.PI) ** 0.7 + 0.001);
      this.mesh.setMatrixAt(this.tongues.length + i, m.compose(p, q.setFromEuler(e), s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function flameShape() {
  // Paler at the foot, darker at the tip; the instance brings the colour itself.
  return new Mesher(5).color('#ffffff', 0.07).loft([
    { p: [0, -0.03, 0], r: [0.1, 0.09], c: '#ffffff' }, { p: [0.005, 0.16, 0.01], r: [0.175, 0.15], c: '#ffffff' }, { p: [0.035, 0.36, 0.02], r: [0.15, 0.125], c: '#fdf0ea' },
    { p: [0.02, 0.56, -0.01], r: [0.092, 0.08], c: '#f6dcd2' }, { p: [-0.035, 0.78, 0], r: [0.045, 0.04], c: '#eec4b6' }, { p: [0.03, 1, 0.02], r: 0.003, c: '#e6b0a0' },
  ], { sides: 6, rough: 0.1, ref: [0, 0, 1] }).build();
}

function flameMaterial() {
  const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFront;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1.0 - aFront / max(length(mvPosition.xyz), 1.0)), 1.0);
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;`);
  };
  return material;
}
