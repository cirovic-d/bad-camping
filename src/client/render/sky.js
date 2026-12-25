import { BackSide, BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { Mesher } from '../../models/mesher.js';
import { faceNormals } from '../../models/shapes.js';
import { hash01 } from '../../sim/rng.js';
import { noise2 } from '../../sim/world/noise.js';
import { shared, hazeChunk } from './shared.js';

const DOME = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uDisc;
uniform float uNight;
uniform float uCover;
uniform float uMoon;
uniform float uTime;
${hazeChunk}

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float stars(vec3 d) {
  vec3 q = d * 90.0;
  vec3 cell = floor(q);
  float h = hash(cell);
  if (h < 0.978) return 0.0;
  vec3 at = cell + 0.5 + (vec3(hash(cell + 1.7), hash(cell + 3.1), hash(cell + 5.3)) - 0.5) * 0.6;
  float size = 0.12 + 0.22 * hash(cell + 9.0);
  float twinkle = 0.7 + 0.3 * sin(uTime * (1.0 + h * 3.0) + h * 90.0);
  return smoothstep(size, size * 0.4, length(q - at)) * twinkle;
}

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.75, up), 0.62));
  float toSun = max(dot(d, uSunDir), 0.0);
  c = mix(c, uHazeSun, pow(toSun, 7.0) * 0.55 * (1.0 - uMoon * 0.6) * (1.0 - uCover));
  c += stars(d) * uNight * (1.0 - uCover) * smoothstep(0.02, 0.2, d.y) * vec3(0.95, 0.97, 1.0);
  // The disc has flat sides, like everything here.
  vec3 side = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.1)));
  vec3 upv = cross(side, uSunDir);
  vec2 q = vec2(dot(d, side), dot(d, upv));
  float ang = atan(q.y, q.x);
  float r = length(q) * (1.0 + 0.035 * cos(ang * 9.0 + 0.7));
  float size = mix(0.047, 0.052, uMoon);
  float disc = smoothstep(size, size * 0.94, r) * step(0.0, dot(d, uSunDir)) * (1.0 - uCover);
  vec3 face = uDisc;
  if (uMoon > 0.5) {
    // Two tired eyes and a mouth. From most places it only looks like craters.
    float m = smoothstep(0.011, 0.009, length(q - vec2(-0.017, 0.010))) + smoothstep(0.009, 0.007, length(q - vec2(0.019, 0.013))) + smoothstep(0.012, 0.010, length((q - vec2(0.002, -0.018)) * vec2(0.75, 1.5)));
    face *= 1.0 - 0.32 * clamp(m, 0.0, 1.0);
  }
  c = mix(c, face, disc);
  float haze = exp(-max(d.y, 0.0) * 9.0);
  c = mix(c, hazeTint(vec3(d.x, 0.0, d.z)), haze * 0.85);
  gl_FragColor = vec4(c, 1.0);
}`;

const FAR_VERTEX = /* glsl */ `
attribute vec3 color;
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vN;
void main() {
  vColor = color;
#ifdef USE_INSTANCING
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalize(mat3(instanceMatrix) * normal);
#else
  vec4 w = modelMatrix * vec4(position, 1.0);
  vN = normal;
#endif
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FAR_FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vN;
uniform vec3 uLight;
uniform vec3 uShade;
uniform float uMist;
${hazeChunk}
void main() {
  float l = dot(normalize(vN), uSunDir) * 0.5 + 0.5;
  vec3 c = vColor * mix(uShade, uLight, smoothstep(0.25, 0.95, l));
  vec3 dir = normalize(vWorld - cameraPosition);
  gl_FragColor = vec4(mix(c, hazeTint(vec3(dir.x, dir.y * 0.35, dir.z)), uMist), 1.0);
}`;

const UP = new Vector3(0, 1, 0);

// Sky dome, sun, moon, stars, slow clouds and the mountains behind the valley.
export class Sky {
  constructor(scene) {
    this.group = new Group();
    scene.add(this.group);
    this.uniforms = {
      uTop: { value: new Color() }, uHorizon: { value: new Color() }, uDisc: { value: new Color() }, uNight: { value: 0 }, uCover: { value: 0 }, uMoon: { value: 0 },
      uTime: shared.uTime, uHaze: shared.uHaze, uHazeColor: shared.uHazeColor, uHazeSun: shared.uHazeSun, uHazeTop: shared.uHazeTop, uSunDir: shared.uSunDir,
    };
    const dome = new Mesh(new SphereGeometry(1, 32, 20), new ShaderMaterial({ vertexShader: DOME, fragmentShader: SKY, uniforms: this.uniforms, side: BackSide, depthWrite: false, depthTest: false }));
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);
    this.addMountains();
    this.addClouds();
  }

  farMaterial(mist) {
    const uniforms = {
      uLight: { value: new Color() }, uShade: { value: new Color() }, uMist: { value: mist },
      uHaze: shared.uHaze, uHazeColor: shared.uHazeColor, uHazeSun: shared.uHazeSun, uHazeTop: shared.uHazeTop, uSunDir: shared.uSunDir,
    };
    return new ShaderMaterial({ vertexShader: FAR_VERTEX, fragmentShader: FAR_FRAGMENT, uniforms });
  }

  addMountains() {
    const near = new Mesh(ridge(330, 62, 34, 3, '#5d7a63', '#6f8a6b', 91), this.farMaterial(0.5));
    const far = new Mesh(ridge(520, 150, 92, 5, '#7c8796', '#eef0ee', 17), this.farMaterial(0.66));
    this.mountains = [near, far];
    this.group.add(far, near);
  }

  addClouds() {
    const material = this.farMaterial(0.28);
    this.cloudMaterial = material;
    this.clouds = [3, 8, 21].map((seed) => {
      const mesh = new InstancedMesh(cloudShape(seed), material, 7);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
    this.m = new Matrix4();
    this.q = new Quaternion();
    this.v = new Vector3();
    this.s = new Vector3();
  }

  update(day, time) {
    const u = this.uniforms;
    u.uTop.value.copy(day.topC);
    u.uHorizon.value.copy(day.horizonC);
    u.uMoon.value = day.moon ? 1 : 0;
    u.uNight.value = day.night;
    u.uCover.value = Math.min(1, day.cover);
    if (day.moon) u.uDisc.value.set(0.92, 0.95, 0.86).multiplyScalar(1.25);
    else u.uDisc.value.copy(day.sunC).multiplyScalar(3.2);
    for (const { material } of this.mountains) this.light(material, day, 1);
    this.light(this.cloudMaterial, day, 1.25);
    this.drift(time, day.cover);
  }

  light(material, day, k) {
    const { uLight, uShade } = material.uniforms;
    uLight.value.copy(day.sunC).multiplyScalar(Math.min(1.1, day.sunI * 0.34) * k).add(day.skyC.clone().multiplyScalar(0.28 * k));
    uShade.value.copy(day.skyC).multiplyScalar(0.42 * k);
  }

  drift(time, cover) {
    this.clouds.forEach((mesh, c) => {
      for (let i = 0; i < mesh.count; i++) {
        const h = hash01(c, i, 5);
        const angle = h * 6.28 + time * 0.0016 * (0.6 + hash01(c, i, 6));
        const r = 330 + hash01(c, i, 7) * 330;
        const size = 20 + hash01(c, i, 8) * 26 + cover * 18;
        this.v.set(Math.cos(angle) * r, r * (0.2 + hash01(c, i, 9) * 0.34) - cover * 20, Math.sin(angle) * r);
        // Always shows its broad side.
        this.q.setFromAxisAngle(UP, Math.atan2(-Math.cos(angle), -Math.sin(angle)) + (hash01(c, i, 4) - 0.5) * 0.7);
        this.s.set(size * 1.25, size * (0.95 + cover * 0.1), size);
        mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.s));
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}

// A heap of round lumps on a flat bottom, the highest one a little off the middle.
function cloudShape(seed) {
  const m = new Mesher(seed);
  m.color('#ffffff', 0.02);
  const n = 6 + (seed % 3);
  const peak = m.r(0.22);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const r = 0.16 + 0.42 * Math.max(0, 1 - Math.abs(t - peak) * 1.7);
    m.blob([t * 2.6, r * 0.5, m.r(0.2)], [r * 1.2, r, r * 1.05], { detail: 1, lump: 0.09, squash: 0.5 });
  }
  m.blob([peak * 2.6 + 0.16, 0.62, 0.05], [0.42, 0.4, 0.4], { detail: 1, lump: 0.09 });
  return m.build();
}

// A ring of faceted peaks. Rows run from the foot to the crest and down again.
function ridge(radius, height, rough, rows, low, high, seed) {
  const n = 96;
  const p = [];
  const col = [];
  const a = new Color(low);
  const b = new Color(high);
  const at = (i, j) => {
    const t = ((i % n) / n) * Math.PI * 2;
    const crest = height + noise2(Math.cos(t) * 5, Math.sin(t) * 5, seed) * rough + noise2(Math.cos(t) * 14, Math.sin(t) * 14, seed + 1) * rough * 0.5;
    const k = j / rows;
    const r = radius + k * height * 0.9 + (hash01(i % n, j, seed) - 0.5) * 16;
    return [Math.cos(t) * r, Math.max(-20, k ** 1.25 * crest + (hash01(i % n, j, seed + 2) - 0.5) * rough * 0.24 * k) - (j === 0 ? 30 : 0), Math.sin(t) * r];
  };
  const face = (...pts) => {
    const y = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
    const c = a.clone().lerp(b, Math.min(1, Math.max(0, (y / height - (rows > 3 ? 0.72 : 0.1)) * (rows > 3 ? 6 : 1))));
    const s = 0.93 + hash01(p.length, 3, seed) * 0.14;
    for (const q of pts) {
      p.push(...q);
      col.push(c.r * s, c.g * s, c.b * s);
    }
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows; j++) {
      face(at(i, j), at(i, j + 1), at(i + 1, j));
      face(at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
    }
  }
  const g = new BufferGeometry();
  const pos = new Float32Array(p);
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(faceNormals(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  return g;
}
