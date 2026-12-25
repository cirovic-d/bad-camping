import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import { LAKE, SWAMP } from '../../data/map.js';
import { basinDistance } from '../../sim/world/height.js';
import { hash01 } from '../../sim/rng.js';
import { shared, hazeChunk } from './shared.js';

const VERTEX = /* glsl */ `
varying vec3 vWorld;
uniform float uTime;
uniform float uSwell;
void main() {
  vec3 p = position;
  float t = uTime * 0.9;
  p.y += (sin(p.x * 0.55 + t) * cos(p.z * 0.48 - t * 0.8) + 0.5 * sin(p.x * 1.1 - p.z * 0.9 + t * 1.6)) * uSwell;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

// Large flat facets that tilt with the swell, foam that follows the shore, and the sky in it.
const FRAGMENT = /* glsl */ `
varying vec3 vWorld;
uniform float uTime;
uniform sampler2D tMap;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSunColor;
uniform vec3 uSkyLight;
uniform float uMurk;
uniform float uSwell;
${hazeChunk}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec3 n = normalize(cross(dFdy(vWorld), dFdx(vWorld)));
  if (n.y < 0.0) n = -n;
  vec3 toEye = normalize(cameraPosition - vWorld);
  float ground = texture2D(tMap, vWorld.xz / 400.0 + 0.5).a;
  float depth = max(vWorld.y - ground, 0.0);
  float d = 1.0 - exp(-depth * uMurk);
  vec3 body = mix(uShallow, uDeep, d) * (uSkyLight + uSunColor * max(dot(n, uSunDir), 0.0) * 1.6);
  float grazing = pow(1.0 - max(dot(n, toEye), 0.0), 3.0);
  vec3 mirror = reflect(-toEye, n);
  mirror.y = abs(mirror.y);
  vec3 c = mix(body, hazeTint(normalize(mirror)), clamp(grazing * 0.85 + 0.12, 0.0, 1.0));
  float glint = pow(max(dot(mirror, uSunDir), 0.0), 90.0);
  c += uSunColor * glint * 3.0;
  float lap = sin(uTime * 0.8 + ground * 3.0) * 0.05;
  float foam = smoothstep(0.16 + lap, 0.10 + lap, depth);
  float ring = smoothstep(0.05, 0.02, abs(depth - 0.34 - lap * 1.6));
  c = mix(c, uFoam * (uSkyLight * 1.3 + uSunColor * 1.6), (foam * 0.75 + ring * 0.4) * step(0.02, uSwell));
  float alpha = clamp(0.5 + d * 0.62 + grazing * 0.3 + foam, 0.0, 0.97);
  gl_FragColor = vec4(applyHaze(c, vWorld), alpha);
}`;

export class Water {
  constructor(scene, map) {
    this.lake = this.make(LAKE, 1.13, map, { shallow: '#6fa79a', deep: '#2f5f73', foam: '#e9efe6', murk: 0.85, swell: 0.035 });
    this.swamp = this.make(SWAMP, 1.3, map, { shallow: '#7c7a45', deep: '#4b5134', foam: '#8d9a5c', murk: 2.6, swell: 0.008 });
    scene.add(this.lake, this.swamp);
  }

  make(basin, reach, map, look) {
    const uniforms = UniformsUtils.merge([UniformsLib.common, {}]);
    Object.assign(uniforms, {
      uTime: shared.uTime, uSunDir: shared.uSunDir, uSunColor: shared.uSunColor, uHaze: shared.uHaze, uHazeColor: shared.uHazeColor, uHazeSun: shared.uHazeSun, uHazeTop: shared.uHazeTop,
      tMap: { value: map }, uShallow: { value: new Color(look.shallow) }, uDeep: { value: new Color(look.deep) }, uFoam: { value: new Color(look.foam) },
      uSkyLight: { value: new Color(1, 1, 1) }, uMurk: { value: look.murk }, uSwell: { value: look.swell },
    });
    const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false });
    const mesh = new Mesh(surface(basin, reach), material);
    mesh.renderOrder = 2;
    return mesh;
  }

  update(day) {
    for (const { material } of [this.lake, this.swamp]) material.uniforms.uSkyLight.value.copy(day.skyC).multiplyScalar(day.skyI * 0.42);
  }
}

// An uneven net of triangles over the basin.
function surface(basin, reach) {
  const step = 2.6;
  const nx = Math.ceil((basin.rx * reach * 2.5) / step);
  const nz = Math.ceil((basin.rz * reach * 2.5) / step);
  const pos = [];
  const at = (i, j) => [
    basin.x + (i - nx / 2 + (hash01(i, j, 31) - 0.5) * 0.7) * step, basin.level, basin.z + (j - nz / 2 + (hash01(i, j, 32) - 0.5) * 0.7) * step,
  ];
  const inside = (p) => basinDistance(basin, p[0], p[2]) < reach;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      if (inside(a) || inside(b) || inside(c)) pos.push(...a, ...c, ...b);
      if (inside(b) || inside(c) || inside(d)) pos.push(...b, ...c, ...d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  return g;
}
