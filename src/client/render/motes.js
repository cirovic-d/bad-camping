import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OctahedronGeometry, ShaderMaterial, Vector3, Vector4 } from 'three';
import { CRATER, LAKE } from '../../data/map.js';
import { smoothstep } from '../../sim/math.js';
import { hash01 } from '../../sim/rng.js';
import { shared, hazeChunk } from './shared.js';

// What floats in the air: dust in the sun, fireflies at night, spores near the crater, and
// leaves that let go. All of it lives in a box that travels with the viewer and wraps round
// at its sides, so it costs two draw calls and nothing has to be born or to die.

const HEAD = /* glsl */ `
attribute vec4 aSpot; // place inside the box, and a number of its own
uniform sampler2D tMap;
uniform vec3 uEye;
uniform float uReach;
uniform float uTime;
uniform vec4 uWind;
uniform vec4 uCrater; // x, z, where the strangeness begins and where it is complete
uniform float uWater;

vec2 place(vec2 drift) {
  vec2 at = aSpot.xz * 2.0 * uReach + drift;
  return uEye.xz + mod(at - uEye.xz + uReach, 2.0 * uReach) - uReach;
}
float floorAt(vec2 at) {
  return max(texture2D(tMap, at / 400.0 + 0.5).a, uWater);
}
float near(vec3 at) {
  float d = length(at - uEye);
  return smoothstep(uReach, uReach * 0.72, d) * smoothstep(0.5, 1.4, d);
}
`;

const GLOW = /* glsl */ `
${HEAD}
uniform float uFireflies;
uniform float uDust;
uniform vec3 uSunDir;
varying vec3 vGlow;

void main() {
  float own = aSpot.w;
  float b = fract(own * 17.31);
  float c = fract(own * 71.7);
  float t = uTime * (0.6 + b * 0.8) + own * 90.0;
  bool dust = own < 0.42;
  vec2 at = place(dust ? uWind.xy * uTime * 0.5 * uWind.z : vec2(uTime * 0.09, uTime * 0.05));
  at += vec2(sin(t * 0.7) + 0.5 * sin(t * 1.9), cos(t * 0.6) + 0.5 * cos(t * 1.5)) * (dust ? 0.25 : 0.55);
  float odd = smoothstep(uCrater.z, uCrater.w, length(at - uCrater.xy));
  float climb = fract(aSpot.y + uTime * 0.018 * (0.5 + b));
  float size;
  float up;
  if (dust) {
    up = 0.4 + aSpot.y * 4.5 + sin(t * 0.5) * 0.3;
    size = 0.015 * uDust * (1.0 - odd);
    vGlow = vec3(1.0, 0.92, 0.72);
  } else if (c < odd) {
    // Spores rise slowly out of the ground and go out high up.
    up = climb * 7.0;
    size = (0.02 + 0.03 * b) * sin(climb * 3.14159);
    vGlow = (b < 0.62 ? vec3(0.1, 0.75, 0.56) : vec3(0.46, 0.2, 0.86)) * 2.1;
  } else {
    float blink = smoothstep(0.1, 0.75, sin(t * 1.1) + 0.35 * sin(t * 2.7));
    up = 0.35 + aSpot.y * aSpot.y * 2.6 + sin(t * 0.8) * 0.2;
    size = 0.036 * blink * step(b, uFireflies * 0.6) * (1.0 - odd);
    vGlow = vec3(0.8, 0.86, 0.2) * 3.4;
  }
  vec3 root = vec3(at.x, floorAt(at) + up, at.y);
  if (dust) vGlow *= 0.5 + 1.9 * pow(max(dot(normalize(root - uEye), uSunDir), 0.0), 4.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(root + position * size * near(root), 1.0);
}`;

const GLOW_PAINT = /* glsl */ `
varying vec3 vGlow;
void main() {
  gl_FragColor = vec4(vGlow, 0.0);
}`;

const LEAF = /* glsl */ `
${HEAD}
uniform vec3 uRed;
uniform vec3 uGold;
varying vec3 vWorld;
varying vec3 vTone;

void main() {
  float own = aSpot.w;
  float b = fract(own * 17.31);
  float down = fract(aSpot.y - uTime * 0.045 * (0.8 + b * 0.5));
  float t = uTime * (1.1 + b) + own * 50.0;
  vec2 at = place(uWind.xy * (1.0 - down) * 4.0 * uWind.z + floor(aSpot.y - uTime * 0.045 * (0.8 + b * 0.5)) * 7.7);
  at += vec2(sin(t), cos(t * 0.83)) * 0.5;
  float woods = smoothstep(0.12, 0.4, texture2D(tMap, at / 400.0 + 0.5).g);
  vec3 root = vec3(at.x, floorAt(at) + down * 9.0, at.y);
  float turn = t * 1.6;
  float roll = sin(t * 1.3) * 1.1;
  vec3 p = position;
  p.yz = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p.yz;
  p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
  p *= (0.1 + 0.07 * b) * woods * near(root) * smoothstep(0.0, 0.04, down) * smoothstep(1.0, 0.9, down);
  vWorld = root + p;
  vTone = mix(uRed, uGold, step(0.5, fract(own * 5.3))) * (0.75 + 0.4 * abs(cos(roll)));
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const LEAF_PAINT = /* glsl */ `
uniform vec3 uLight;
varying vec3 vWorld;
varying vec3 vTone;
${hazeChunk}
void main() {
  gl_FragColor = vec4(applyHaze(vTone * uLight, vWorld), 0.0);
}`;

const leafShape = () => {
  const v = [[0, 0, -0.55], [0.3, 0.05, 0], [-0.3, 0.05, 0], [0, 0, 0.6]];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([v[0], v[2], v[1], v[1], v[2], v[3]].flat()), 3));
  return g;
};

function many(shape, n, salt) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', shape.attributes.position);
  g.setIndex(shape.index);
  g.setAttribute('aSpot', new InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, (_, i) => hash01(i >> 2, (i & 3) + salt))), 4));
  g.instanceCount = n;
  return g;
}

export class Motes {
  constructor(scene, map) {
    this.own = {
      tMap: { value: map }, uEye: { value: new Vector3() }, uReach: { value: 24 }, uWater: { value: LAKE.level },
      uCrater: { value: new Vector4(CRATER.x, CRATER.z, 88, 30) },
      uFireflies: { value: 0 }, uDust: { value: 1 }, uLight: { value: new Color(1, 1, 1) },
      uRed: { value: new Color('#b4552f') }, uGold: { value: new Color('#cf9a3c') },
    };
    const uniforms = { ...shared, ...this.own };
    this.glow = new Mesh(many(new OctahedronGeometry(1, 0), 520, 7), new ShaderMaterial({ uniforms, vertexShader: GLOW, fragmentShader: GLOW_PAINT }));
    this.leaves = new Mesh(many(leafShape(), 150, 70), new ShaderMaterial({ uniforms, vertexShader: LEAF, fragmentShader: LEAF_PAINT, side: DoubleSide }));
    for (const mesh of [this.glow, this.leaves]) {
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
  }

  // day: from daylight.js. minutes: the hour, for the fireflies go to bed after midnight.
  update(day, minutes) {
    const { uFireflies, uDust, uLight } = this.own;
    const late = smoothstep(1200, 1250, minutes) + smoothstep(170, 60, minutes);
    uFireflies.value = Math.min(1, late) * (1 - day.cover);
    uDust.value = Math.min(1, day.sunI / 3) * (1 - day.night);
    uLight.value.copy(day.skyC).multiplyScalar(day.skyI * 0.32).add(shared.uSunColor.value);
  }

  follow(x, y, z) {
    this.own.uEye.value.set(x, y, z);
  }
}
