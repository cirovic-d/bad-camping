import { AdditiveBlending, CylinderGeometry, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';
import { CRATER } from '../../data/map.js';
import { shared } from './shared.js';

// The light over the crater: a pale column that can be seen from the hills at night, and a
// lamp that breathes beside the stone. Nobody at the hut wants to talk about it.

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uPower;
uniform vec3 uFoot;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  float turn = vUv.x * 6.2831853;
  float veil = 0.55 + 0.25 * sin(turn * 3.0 + uTime * 0.13) + 0.2 * sin(turn * 7.0 - uTime * 0.21 + vUv.y * 4.0);
  vec3 out_ = normalize(vec3(vWorld.x - uFoot.x, 0.0, vWorld.z - uFoot.z));
  vec3 eye = normalize(vec3(cameraPosition.x - vWorld.x, 0.0, cameraPosition.z - vWorld.z));
  float round_ = pow(abs(dot(out_, eye)), 1.6);
  float fade = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 2.2);
  float away = smoothstep(16.0, 46.0, length(cameraPosition.xz - uFoot.xz));
  vec3 tone = mix(vec3(0.12, 0.85, 0.7), vec3(0.42, 0.24, 0.85), smoothstep(0.05, 0.7, vUv.y));
  gl_FragColor = vec4(tone * veil * round_ * fade * away * uPower, 1.0);
}`;

const TALL = 95;

export class Afterglow {
  constructor(scene, world) {
    this.foot = new Vector3(CRATER.x, world.height(CRATER.x, CRATER.z), CRATER.z);
    this.uniforms = { uTime: shared.uTime, uPower: { value: 0 }, uFoot: { value: this.foot } };
    const material = new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide });
    this.column = new Mesh(new CylinderGeometry(21, 8, TALL, 24, 1, true).translate(0, TALL / 2, 0), material);
    this.column.position.copy(this.foot);
    scene.add(this.column);
  }

  update(day) {
    this.night = day.night;
    this.uniforms.uPower.value = 0.3 * day.night * (1 - day.cover * 0.6);
    this.column.visible = day.night > 0.02;
  }

  // near: 0 far away, 1 beside the stone.
  light(lights, near) {
    if (near <= 0) return;
    const breath = 0.8 + 0.4 * shared.uStrange.value;
    lights.ask(this.foot.x + 1.6, this.foot.y + 6.5, this.foot.z + 2, '#4fe0c4', (30 + this.night * 65) * breath, 34, 3);
  }
}
