import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, Group, HalfFloatType, LinearFilter, Mesh, MeshLambertMaterial, RGBAFormat, DataUtils, Vector4 } from 'three';
import { MAP_SIZE, HALF, CRATER, SWAMP, LAKE, PLACES } from '../../data/map.js';
import { trailDistance } from '../../sim/world/trails.js';
import { forestDensity, strangeness } from '../../sim/world/scatter.js';
import { borderRise, basinDistance } from '../../sim/world/height.js';
import { noise2 } from '../../sim/world/noise.js';
import { smoothstep, clamp } from '../../sim/math.js';
import { faceNormals } from '../../models/mesher.js';
import { rgb, mix } from '../../models/palette.js';
import { shared, hazeChunk } from './shared.js';

const MAP_TEXELS = 512;

// One texel per 78 cm: distance to the nearest path, how deep in the forest, bare ground,
// and height. The ground's paint, the grass and the water all read this texture.
export function paintMap(terrain) {
  const data = new Uint16Array(MAP_TEXELS * MAP_TEXELS * 4);
  const f = DataUtils.toHalfFloat;
  for (let j = 0; j < MAP_TEXELS; j++) {
    for (let i = 0; i < MAP_TEXELS; i++) {
      const x = ((i + 0.5) / MAP_TEXELS) * MAP_SIZE - HALF;
      const z = ((j + 0.5) / MAP_TEXELS) * MAP_SIZE - HALF;
      const k = (j * MAP_TEXELS + i) * 4;
      data[k] = f(clamp(trailDistance(x, z), -3, 12));
      data[k + 1] = f(forestDensity(x, z));
      data[k + 2] = f(bareness(x, z));
      data[k + 3] = f(terrain.height(x, z));
    }
  }
  const tex = new DataTexture(data, MAP_TEXELS, MAP_TEXELS, RGBAFormat, HalfFloatType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const TRODDEN = [['camp', 9, 14], ['vendor', 5, 9], ['oldcamp', 4, 9], ['cave', 5, 11], ['wreck', 3, 8], ['altar', 3, 6], ['circle', 3, 7], ['jetty', 3, 7], ['ruin', 3, 7], ['stump', 2.5, 5]];

// Where many feet have been, and where nothing grows.
function bareness(x, z) {
  let b = 0;
  for (const [id, r0, r1] of TRODDEN) b = Math.max(b, smoothstep(r1, r0, Math.hypot(x - PLACES[id].x, z - PLACES[id].z)));
  const shore = basinDistance(LAKE, x, z);
  b = Math.max(b, smoothstep(1.2, 1.08, shore));
  b = Math.max(b, smoothstep(CRATER.rim * 1.15, CRATER.r * 0.9, Math.hypot(x - CRATER.x, z - CRATER.z)));
  return b;
}

export function buildGround(terrain, map) {
  const group = new Group();
  const chunks = 4;
  const facets = Math.round(terrain.side - 1);
  const size = facets / chunks;
  const material = groundMaterial(map);
  for (let cj = 0; cj < chunks; cj++) {
    for (let ci = 0; ci < chunks; ci++) {
      const mesh = new Mesh(chunkGeometry(terrain, facets, ci * size, cj * size, size), material);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      group.add(mesh);
    }
  }
  group.userData.material = material;
  return group;
}

function chunkGeometry(terrain, facets, i0, j0, n) {
  const pos = new Float32Array(n * n * 18);
  const col = new Float32Array(n * n * 18);
  let at = 0;
  for (let j = j0; j < j0 + n; j++) {
    for (let i = i0; i < i0 + n; i++) {
      const from = (j * facets + i) * 6;
      for (let t = 0; t < 2; t++) {
        const v = [0, 1, 2].map((k) => terrain.index[from + t * 3 + k]);
        const cx = (terrain.px[v[0]] + terrain.px[v[1]] + terrain.px[v[2]]) / 3;
        const cz = (terrain.pz[v[0]] + terrain.pz[v[1]] + terrain.pz[v[2]]) / 3;
        const c = facetColor(cx, cz, terrain, v, i + j * facets + t * 0.5);
        for (const k of v) {
          pos[at] = terrain.px[k];
          pos[at + 1] = terrain.py[k];
          pos[at + 2] = terrain.pz[k];
          col[at] = c[0];
          col[at + 1] = c[1];
          col[at + 2] = c[2];
          at += 3;
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(faceNormals(pos), 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

// The solid colour of one facet. Paths and leaf litter are painted over it in the shader.
function facetColor(x, z, terrain, [a, b, c], k) {
  const meadow = noise2(x / 27, z / 27, 501) * 0.5 + 0.5;
  let col = mix('grass', 'grassDry', smoothstep(0.35, 0.85, meadow) * 0.75);
  col = mix(col, '#7f9a5b', smoothstep(0.55, 0.1, meadow) * 0.6);
  const swamp = basinDistance(SWAMP, x, z);
  if (swamp < 1.4) col = mix(col, 'mud', smoothstep(1.4, 0.9, swamp) * 0.85);
  const lake = basinDistance(LAKE, x, z);
  if (lake < 1.25) col = mix(col, lake < 1.02 ? '#8d8d72' : 'sand', smoothstep(1.24, 1.1, lake));
  const odd = strangeness(x, z);
  if (odd > 0) {
    col = mix(col, '#6b6a78', smoothstep(0, 0.6, odd) * 0.75);
    col = mix(col, '#5a4a70', smoothstep(0.5, 1, odd) * 0.7);
  }
  // Steep facets are bare rock, whatever grows around them.
  const pa = [terrain.px[a], terrain.py[a], terrain.pz[a]];
  const pb = [terrain.px[b], terrain.py[b], terrain.pz[b]];
  const pc = [terrain.px[c], terrain.py[c], terrain.pz[c]];
  const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
  const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
  const ny = Math.abs(uz * vx - ux * vz);
  const len = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) || 1;
  const steep = 1 - ny / len;
  const stone = odd > 0.5 ? '#6f6580' : noise2(x / 14, z / 14, 77) > 0.1 ? 'rock' : 'rockCool';
  col = mix(col, stone, Math.max(smoothstep(0.16, 0.3, steep), smoothstep(1.2, 5, borderRise(x, z)) * smoothstep(0.08, 0.2, steep)));
  const tone = 0.955 + 0.09 * fract(Math.sin(k * 127.1) * 43758.5);
  return [col[0] * tone, col[1] * tone, col[2] * tone];
}

const fract = (v) => v - Math.floor(v);

function groundMaterial(map) {
  const material = new MeshLambertMaterial({ vertexColors: true });
  const c = (name) => new Vector4(...rgb(name), 1);
  const own = { tMap: { value: map }, uDirt: { value: c('dirt') }, uLitter: { value: c('litter') }, uLitterDark: { value: c('litterDark') }, uWet: { value: 0 } };
  material.userData.uniforms = own;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <fog_vertex>', 'vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${hazeChunk}\n${PAINT}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = paint(diffuseColor.rgb, vWorld);')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vWorld);');
  };
  return material;
}

// Paths, trodden earth and leaf litter with cut-out edges, like coloured paper.
const PAINT = /* glsl */ `
uniform sampler2D tMap;
uniform vec4 uDirt;
uniform vec4 uLitter;
uniform vec4 uLitterDark;
uniform float uWet;

float cellNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}

// Flat patches with straight sides, a few decimetres wide.
float patches(vec2 p) {
  vec2 q = vec2(p.x + p.y * 0.36, p.y - p.x * 0.29);
  vec2 cell = floor(q);
  vec2 f = fract(q);
  float side = step(f.x + f.y, 1.0);
  return fract(sin(dot(cell + side * 0.37, vec2(41.3, 289.1))) * 43758.5453);
}

vec3 paint(vec3 base, vec3 world) {
  vec4 m = texture2D(tMap, world.xz / 400.0 + 0.5);
  float n = cellNoise(world.xz * 0.9) * 0.6 + cellNoise(world.xz * 2.7) * 0.4;
  float spot = patches(world.xz * 1.9);
  float woods = smoothstep(0.30, 0.42, m.g + (n - 0.5) * 0.4);
  vec3 litter = mix(uLitter.rgb, uLitterDark.rgb, step(0.62, spot) * 0.7);
  litter = mix(litter, uLitter.rgb * vec3(1.35, 1.0, 0.7), step(0.9, spot));
  vec3 c = mix(base, litter, woods * 0.86);
  float edge = m.r + (n - 0.5) * 0.9;
  float path = smoothstep(0.16, 0.05, edge);
  float worn = smoothstep(0.5, 0.62, m.b + (n - 0.5) * 0.7);
  float bare = max(path, worn);
  vec3 dirt = uDirt.rgb * (0.94 + 0.12 * step(0.7, patches(world.xz * 1.3 + 7.0)));
  dirt *= 1.0 - 0.12 * smoothstep(0.35, 0.0, abs(edge + 0.02));
  c = mix(c, dirt, bare * step(-900.0, world.y));
  return c * (1.0 - uWet * 0.28);
}
`;

