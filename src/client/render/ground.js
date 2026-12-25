import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, Group, HalfFloatType, LinearFilter, Mesh, MeshLambertMaterial, RGBAFormat, DataUtils, Vector4 } from 'three';
import { MAP_SIZE, HALF, CRATER, SWAMP, LAKE, PLACES } from '../../data/map.js';
import { trailDistance } from '../../sim/world/trails.js';
import { forestDensity, strangeness } from '../../sim/world/scatter.js';
import { borderRise, basinDistance } from '../../sim/world/height.js';
import { noise2 } from '../../sim/world/noise.js';
import { smoothstep, clamp } from '../../sim/math.js';
import { faceNormals } from '../../models/shapes.js';
import { rgb, mix } from '../../models/palette.js';
import { shared, hazeChunk } from './shared.js';

const TEXEL = MAP_SIZE / 512;
export const VALLEY = { x: -HALF, z: -HALF, w: MAP_SIZE, d: MAP_SIZE };

// One texel per 78 cm: distance to the nearest path, how deep in the forest, bare ground,
// and height. The ground's paint, the grass and the water all read this texture.
export function paintMap(area, height) {
  const [cols, rows] = [Math.round(area.w / TEXEL), Math.round(area.d / TEXEL)];
  const data = new Uint16Array(cols * rows * 4);
  const f = DataUtils.toHalfFloat;
  const e = TEXEL;
  // Nothing grows on a wall.
  const wall = (x, z) => smoothstep(0.75, 1.15, Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e));
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = area.x + ((i + 0.5) / cols) * area.w;
      const z = area.z + ((j + 0.5) / rows) * area.d;
      const k = (j * cols + i) * 4;
      data[k] = f(clamp(trailDistance(x, z), -3, 12));
      data[k + 1] = f(forestDensity(x, z));
      data[k + 2] = f(Math.max(bareness(x, z), wall(x, z)));
      data[k + 3] = f(height(x, z));
    }
  }
  const tex = new DataTexture(data, cols, rows, RGBAFormat, HalfFloatType);
  tex.userData.area = area;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const TRODDEN = [['camp', 5.5, 13.5], ['vendor', 5, 9], ['oldcamp', 4, 9], ['cave', 5, 11], ['wreck', 3, 8], ['altar', 3, 6], ['circle', 3, 7], ['jetty', 3, 7], ['ruin', 3, 7], ['stump', 2.5, 5]];

// Where many feet have been, and where nothing grows.
function bareness(x, z) {
  let b = 0;
  for (const [id, r0, r1] of TRODDEN) b = Math.max(b, smoothstep(r1, r0, Math.hypot(x - PLACES[id].x, z - PLACES[id].z)));
  const shore = basinDistance(LAKE, x, z);
  b = Math.max(b, smoothstep(1.2, 1.08, shore));
  b = Math.max(b, smoothstep(CRATER.rim * 1.15, CRATER.r * 0.9, Math.hypot(x - CRATER.x, z - CRATER.z)));
  return b;
}

// land: what `carve` made, drawn as so many meshes across and along.
export function buildGround(land, map, across = 4, along = 4) {
  const group = new Group();
  const [w, d] = [land.cols / across, land.rows / along];
  const material = groundMaterial(map);
  for (let cj = 0; cj < along; cj++) {
    for (let ci = 0; ci < across; ci++) {
      const mesh = new Mesh(chunkGeometry(land, ci * w, cj * d, w, d), material);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      group.add(mesh);
    }
  }
  group.userData.material = material;
  return group;
}

function chunkGeometry(land, i0, j0, w, d) {
  const pos = new Float32Array(w * d * 18);
  const col = new Float32Array(w * d * 18);
  let at = 0;
  for (let j = j0; j < j0 + d; j++) {
    for (let i = i0; i < i0 + w; i++) {
      const from = (j * land.cols + i) * 6;
      for (let t = 0; t < 2; t++) {
        const v = [0, 1, 2].map((k) => land.index[from + t * 3 + k]);
        const cx = (land.px[v[0]] + land.px[v[1]] + land.px[v[2]]) / 3;
        const cz = (land.pz[v[0]] + land.pz[v[1]] + land.pz[v[2]]) / 3;
        const c = facetColor(cx, cz, land, v, i + j * land.cols + t * 0.5);
        for (const k of v) {
          pos[at] = land.px[k];
          pos[at + 1] = land.py[k];
          pos[at + 2] = land.pz[k];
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
function facetColor(x, z, { px, py, pz }, [a, b, c], k) {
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
  const ux = px[b] - px[a], uy = py[b] - py[a], uz = pz[b] - pz[a];
  const vx = px[c] - px[a], vy = py[c] - py[a], vz = pz[c] - pz[a];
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
  const { x, z, w, d } = map.userData.area;
  const own = { tMap: { value: map }, uArea: { value: new Vector4(x, z, w, d) }, uDirt: { value: c('dirt') }, uLitter: { value: c('litter') }, uLitterDark: { value: c('litterDark') }, uScrapA: { value: c('#b5713f') }, uScrapB: { value: c('#c59a50') }, uScrapC: { value: c('#7b5d42') }, uScrapD: { value: c('#a39a86') }, uBurnt: { value: c('#4d4353') }, uAsh: { value: c('#7c6c80') }, uCrater: { value: new Vector4(CRATER.x, CRATER.z, CRATER.r, CRATER.rim) }, uWet: { value: 0 } };
  material.userData.uniforms = own;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nvarying float vUp;')
      .replace('#include <fog_vertex>', 'vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvUp = normal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying float vUp;\n${hazeChunk}\n${PAINT}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = paint(diffuseColor.rgb, vWorld);')
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(0.1, 0.95, 0.74) * veins * (0.7 + 0.8 * uStrange);\n#include <opaque_fragment>')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vWorld);\ngl_FragColor.a = 1.0 - hazed;');
  };
  return material;
}

// Paths, trodden earth and leaf litter with cut-out edges, like coloured paper.
const PAINT = /* glsl */ `
uniform sampler2D tMap;
uniform vec4 uArea; // north-west corner and size of the piece of land that tMap covers
uniform vec4 uDirt;
uniform vec4 uLitter;
uniform vec4 uLitterDark;
uniform vec4 uScrapA;
uniform vec4 uScrapB;
uniform vec4 uScrapC;
uniform vec4 uScrapD;
uniform vec4 uBurnt;
uniform vec4 uAsh;
uniform vec4 uCrater;
uniform float uWet;
uniform float uStrange;
uniform float uTime;
float veins = 0.0;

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

// Single leaves, chips of wood and little stones, each one a small flat shape in its own cell.
vec4 scraps(vec2 p, float many) {
  vec2 cell = floor(p);
  float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  float k = fract(h * 57.31);
  float a = k * 6.28;
  vec2 q = fract(p) - 0.5 - (vec2(fract(h * 91.7), fract(h * 13.13)) - 0.5) * 0.5;
  q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
  float shape = step(abs(q.x) * (1.4 + k * 1.6) + abs(q.y), 0.13 + 0.12 * k);
  vec3 tone = k < 0.34 ? uScrapA.rgb : k < 0.62 ? uScrapB.rgb : k < 0.84 ? uScrapC.rgb : uScrapD.rgb;
  return vec4(tone * (0.85 + 0.3 * fract(h * 7.7)), shape * step(h, many));
}

// The crater: earth that was thrown outward in rays, burnt black at the bottom, with veins of
// light that creep up the slope from the stone.
vec3 burn(vec3 c, vec2 at, float n, float bit) {
  vec2 off = at - uCrater.xy;
  float d = length(off);
  if (d > uCrater.w * 1.6) return c;
  float turn = atan(off.y, off.x);
  float rays = cellNoise(vec2(turn * 5.1, 3.0)) * 0.65 + cellNoise(vec2(turn * 13.0, 9.0)) * 0.35;
  float reach = uCrater.w * (0.72 + rays * 0.72);
  vec3 scorched = mix(uBurnt.rgb, uAsh.rgb, smoothstep(0.25, 0.95, d / uCrater.w + (n - 0.5) * 0.5) * 0.8);
  scorched *= 0.86 + 0.26 * step(0.6, bit) - 0.16 * step(0.86, bit);
  c = mix(c, scorched, smoothstep(reach, reach * 0.62, d + (n - 0.5) * 5.0));
  float bent = turn * 1.4324 + 0.16 * sin(d * 0.55 + turn * 2.0) + 0.09 * sin(d * 1.3);
  float line = abs(fract(bent) - 0.5) * d / 1.4324;
  float fork = abs(fract(bent * 2.0 + 0.23 + 0.12 * sin(d * 0.8)) - 0.5) * d / 2.8648;
  float wide = 0.12 * smoothstep(uCrater.w * 0.86, 3.0, d + rays * 6.0);
  // From far away a vein is thinner than a point of the picture: then it gets wider and dimmer.
  float fine = max(wide, fwidth(line) * 1.1);
  float finer = max(wide * 0.7, fwidth(fork) * 1.1);
  veins = max(smoothstep(fine, fine * 0.35, line) * wide / fine, 0.8 * smoothstep(finer, finer * 0.3, fork) * step(6.0, d) * wide * 0.7 / finer) * step(0.004, wide);
  veins *= 0.55 + 0.45 * sin(d * 0.7 - uTime * 1.1);
  return mix(c, uBurnt.rgb * 0.55, smoothstep(wide * 3.0, wide, min(line, fork)) * step(0.004, wide) * 0.7);
}

vec3 paint(vec3 base, vec3 world) {
  vec4 m = texture2D(tMap, (world.xz - uArea.xy) / uArea.zw);
  float n = cellNoise(world.xz * 0.9) * 0.6 + cellNoise(world.xz * 2.7) * 0.4;
  float spot = patches(world.xz * 1.9);
  float level = smoothstep(0.62, 0.78, vUp); // leaves and dirt do not stay on steep rock
  float woods = smoothstep(0.30, 0.42, m.g + (n - 0.5) * 0.4) * level;
  vec3 litter = mix(uLitter.rgb, uLitterDark.rgb, step(0.62, spot) * 0.7);
  litter = mix(litter, uLitter.rgb * vec3(1.35, 1.0, 0.7), step(0.9, spot));
  vec3 c = mix(base, litter, woods * 0.86);
  float edge = m.r + (n - 0.5) * 0.9;
  float path = smoothstep(0.16, 0.05, edge);
  float worn = smoothstep(0.5, 0.62, m.b + (n - 0.5) * 0.7) * level;
  float bare = max(path, worn);
  float dry = cellNoise(world.xz * 0.23 + 31.0) * 0.65 + n * 0.35;
  vec3 dirt = uDirt.rgb * mix(vec3(0.86, 0.85, 0.86), vec3(1.13, 1.1, 1.02), smoothstep(0.3, 0.72, dry));
  dirt *= 0.97 + 0.07 * step(0.72, patches(world.xz * 1.3 + 7.0));
  dirt *= 1.0 - 0.12 * smoothstep(0.35, 0.0, abs(edge + 0.02));
  c = burn(mix(c, dirt, bare), world.xz, n, spot);
  // Nobody sweeps a forest. Far away the scraps would only flicker, so they fade.
  float close = smoothstep(30.0, 11.0, length(world - cameraPosition)) * level;
  if (close > 0.0) {
    float many = mix(0.1 + woods * 0.5, 0.1 + 0.42 * smoothstep(0.42, 0.75, cellNoise(world.xz * 0.5 + 9.0)), bare);
    vec4 big = scraps(world.xz * 2.6, many);
    vec4 small = scraps(world.xz * 5.1 + 17.0, many * 0.8);
    c = mix(c, small.rgb, small.a * close * 0.8);
    c = mix(c, big.rgb, big.a * close * 0.85);
  }
  return c * (1.0 - uWet * 0.28);
}
`;

