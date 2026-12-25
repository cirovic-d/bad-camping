import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial, Vector2, Vector4 } from 'three';
import { shared, hazeChunk, windChunk } from './shared.js';
import { hash01 } from '../../sim/rng.js';
import { rgb } from '../../models/palette.js';

// A carpet of grass that follows the viewer. Tufts stand on a fixed pattern in the world and
// wrap around at the edge of the carpet, so only a circle around the viewer exists at all.

const VERTEX_HEAD = /* glsl */ `
attribute vec3 aSpot; // x, z inside the carpet, random
attribute float aTip;
uniform sampler2D tMap;
uniform vec2 uCenter;
uniform float uArea;
uniform vec4 uWalkers[8];
uniform vec4 uGreen;
uniform vec4 uGold;
varying vec3 vWorld;
varying float vTip;
varying vec3 vTone;
${windChunk}
`;

const VERTEX_BODY = /* glsl */ `
vec2 size = vec2(uArea * 2.0);
vec2 at = aSpot.xy * size;
at = uCenter + mod(at - uCenter + uArea, size) - uArea;
vec4 m = texture2D(tMap, at / 400.0 + 0.5);
float away = length(at - uCenter) / uArea;
float grow = smoothstep(0.02, 0.5, m.r + (aSpot.z - 0.5) * 0.7);
grow *= smoothstep(0.62, 0.3, m.b + (aSpot.z - 0.5) * 0.35);
float woods = smoothstep(0.28, 0.5, m.g);
grow *= 1.0 - woods * step(0.16, aSpot.z);
grow *= smoothstep(1.0, 0.8, away);
float tall = 0.65 + 0.75 * fract(aSpot.z * 17.31);
float meadow = sin(at.x * 0.11 + 2.0) * cos(at.y * 0.09) * 0.5 + 0.5;
tall *= 0.75 + meadow * 0.75;
grow *= step(0.05, grow);
float turn = aSpot.z * 43.0;
vec2 dir = vec2(cos(turn), sin(turn));
vec3 p = transformed;
p.xz = mat2(dir.x, dir.y, -dir.y, dir.x) * p.xz;
p *= grow;
p.y *= tall;
vec3 root = vec3(at.x, m.a, at.y);
vec3 push = windAt(root, aTip * aTip * 0.16);
float bend = aTip * aTip;
for (int i = 0; i < 8; i++) {
  vec2 off = root.xz - uWalkers[i].xz;
  float d = length(off);
  float near = smoothstep(uWalkers[i].w, uWalkers[i].w * 0.25, d) * step(abs(root.y - uWalkers[i].y), 1.6);
  push.xz += (off / max(d, 0.05)) * near * bend * 0.42;
  push.y -= near * bend * 0.3 * p.y;
}
transformed = root + p + push;
vTip = aTip;
vec3 tone = mix(uGreen.rgb, uGold.rgb, smoothstep(0.25, 0.95, meadow * 0.7 + aSpot.z * 0.45));
vTone = tone * mix(0.62, 1.22, aTip) * (0.9 + 0.2 * fract(aSpot.z * 7.7));
`;

export class Grass {
  constructor(scene, map) {
    this.scene = scene;
    this.uniforms = {
      tMap: { value: map }, uCenter: { value: new Vector2() }, uArea: { value: 30 }, uGreen: { value: new Vector4(...rgb('grass'), 1) }, uGold: { value: new Vector4(...rgb('grassDry'), 1) },
    };
    this.material = this.makeMaterial();
    this.mesh = null;
  }

  // count: tufts. area: radius of the carpet in metres.
  resize(count, area) {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
    }
    this.uniforms.uArea.value = area;
    this.mesh = new Mesh(tuftGeometry(count), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
  }

  follow(x, z) {
    this.uniforms.uCenter.value.set(x, z);
  }

  makeMaterial() {
    const material = new MeshLambertMaterial({ side: DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
        // Grass is lit like the ground it stands on, otherwise every blade flickers.
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`)
        .replace('#include <fog_vertex>', 'vWorld = transformed;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nvarying float vTip;\nvarying vec3 vTone;\nuniform float uLeafLight;\nuniform vec3 uSunColor;\n${hazeChunk}`)
                .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vTone;')
        .replace('#include <opaque_fragment>', `
          outgoingLight += diffuseColor.rgb * uSunColor * pow(max(dot(normalize(vWorld - cameraPosition), uSunDir), 0.0), 3.0) * uLeafLight * vTip;
          #include <opaque_fragment>`)
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vWorld);');
    };
    return material;
  }
}

// One tuft: three to five bent blades.
function tuftGeometry(count) {
  const pos = [];
  const tip = [];
  const blades = 5;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * 6.28 + hash01(b, 1) * 0.8;
    const lean = 0.1 + hash01(b, 2) * 0.13;
    const h = 0.3 + hash01(b, 3) * 0.24;
    const w = 0.028 + hash01(b, 4) * 0.014;
    const cx = Math.cos(a) * 0.055;
    const cz = Math.sin(a) * 0.055;
    const sx = -Math.sin(a) * w;
    const sz = Math.cos(a) * w;
    const lx = Math.cos(a) * lean;
    const lz = Math.sin(a) * lean;
    const p0 = [cx - sx, -0.06, cz - sz];
    const p1 = [cx + sx, -0.06, cz + sz];
    const p2 = [cx + lx * 0.4 - sx * 0.8, h * 0.6, cz + lz * 0.4 - sz * 0.8];
    const p3 = [cx + lx * 0.4 + sx * 0.8, h * 0.6, cz + lz * 0.4 + sz * 0.8];
    const p4 = [cx + lx, h, cz + lz];
    for (const [q, t] of [[p0, 0], [p1, 0], [p3, 0.6], [p0, 0], [p3, 0.6], [p2, 0.6], [p2, 0.6], [p3, 0.6], [p4, 1]]) {
      pos.push(...q);
      tip.push(t);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  // three.js switches to computed facets when a shape has no normals, so give it some.
  g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aTip', new BufferAttribute(new Float32Array(tip), 1));
  const spots = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // A shuffled grid is more even than pure chance and still shows no rows.
    const side = Math.ceil(Math.sqrt(count));
    spots[i * 3] = ((i % side) + hash01(i, 7)) / side;
    spots[i * 3 + 1] = (Math.floor(i / side) + hash01(i, 8)) / side;
    spots[i * 3 + 2] = hash01(i, 9);
  }
  g.setAttribute('aSpot', new InstancedBufferAttribute(spots, 3));
  g.instanceCount = count;
  return g;
}
