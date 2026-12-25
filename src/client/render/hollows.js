import { AddEquation, CustomBlending, DstColorFactor, Vector2, Vector4, ZeroFactor } from 'three';
import { pass, target } from './post.js';

// Soft shade where things meet: under eaves, between roots, where a boot stands in the grass.
// It is worked out from the depth of the finished picture at half size (scalable ambient
// obscurance) and then multiplied onto the picture, before the player's own hands are drawn.
// Things too thin or too clear for it, such as grass and water, write 0 into the picture's alpha,
// and the further something is lost in the haze, the less it writes.

const SHADE = /* glsl */ `
uniform sampler2D tDepth;
uniform sampler2D tScene;
uniform vec4 uLens; // near, far, half width and half height of the view at one metre
uniform vec2 uGrid; // points of the depth picture
uniform vec2 uTexel;
varying vec2 vUv;
const float REACH = 0.85;
const int TAPS = 10;

// Where in front of the eye the depth picture has something. The place is taken from the point
// that is really read, or flat ground would shade itself in stripes.
vec3 spot(vec2 uv) {
  uv = (floor(uv * uGrid + 0.01) + 0.5) / uGrid;
  float d = uLens.x * uLens.y / (uLens.y - texture2D(tDepth, uv).x * (uLens.y - uLens.x));
  return vec3((uv * 2.0 - 1.0) * uLens.zw * d, -d);
}

// Sixteen different turns in every block of four by four, which the smoothing then averages.
float weave(vec2 p) {
  p = floor(p);
  return fract(p.x * 0.5 + p.y * p.y * 0.75);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 nearer(vec3 a, vec3 b) {
  return abs(a.z) < abs(b.z) ? a : b;
}

void main() {
  vec3 p = spot(vUv);
  float dist = -p.z;
  float solid = min(texture2D(tScene, vUv).a, 1.0);
  if (dist > 58.0 || solid < 0.02) {
    gl_FragColor = vec4(1.0);
    return;
  }
  vec3 dx = nearer(spot(vUv + vec2(uTexel.x, 0.0)) - p, p - spot(vUv - vec2(uTexel.x, 0.0)));
  vec3 dy = nearer(spot(vUv + vec2(0.0, uTexel.y)) - p, p - spot(vUv - vec2(0.0, uTexel.y)));
  vec3 n = normalize(cross(dx, dy));
  // Every block turns and reaches a little differently from the next, or legs and posts would
  // leave the edges of their copies on the ground.
  float own = hash(floor(gl_FragCoord.xy * 0.25));
  float turn = weave(gl_FragCoord.xy * 0.5) * 0.25 + weave(gl_FragCoord.xy) + own * 0.0625;
  float start = fract(turn * 7.0 + own);
  vec2 reach = min(vec2(REACH / dist) / (uLens.zw * 2.0), vec2(0.13));
  float sum = 0.0;
  for (int i = 0; i < TAPS; i++) {
    float k = (float(i) + start) / float(TAPS);
    float a = k * 18.85 + turn * 6.2831853;
    vec2 there = vUv + vec2(cos(a), sin(a)) * reach * k;
    vec3 v = spot(there) - p;
    float vv = dot(v, v);
    float room = max(REACH * REACH - vv, 0.0) * smoothstep(0.1, 0.5, texture2D(tScene, there).a);
    sum += room * room * room * max((dot(v, n) - 0.012 - dist * 0.0016) / (vv + 0.02), 0.0);
  }
  float full = REACH * REACH * REACH * REACH * REACH * REACH * float(TAPS);
  float light = max(0.0, 1.0 - sum * 3.6 / full);
  gl_FragColor = vec4(mix(1.0, light, solid * smoothstep(56.0, 26.0, dist)), dist / 60.0, 0.0, 1.0);
}`;

// Evens out the grain, but never across the edge of a thing. The second time it reaches wider
// close to the eye, where the shade itself is wide.
const SMOOTH = /* glsl */ `
uniform sampler2D tMap;
uniform vec2 uTexel;
uniform float uWide;
varying vec2 vUv;
void main() {
  vec2 here = texture2D(tMap, vUv).rg;
  float gap = mix(1.0, uWide, smoothstep(0.2, 0.05, here.g));
  float sum = 0.0;
  float all = 0.0;
  for (int y = 0; y < 4; y++) {
    for (int x = 0; x < 4; x++) {
      vec2 there = texture2D(tMap, vUv + (vec2(float(x), float(y)) - 1.5) * gap * uTexel).rg;
      float w = max(0.02, 1.0 - abs(there.g - here.g) * 60.0 / (0.15 + here.g * 4.0));
      sum += there.r * w;
      all += w;
    }
  }
  gl_FragColor = vec4(sum / all, here.g, 0.0, 1.0);
}`;

const LAY = /* glsl */ `
uniform sampler2D tMap;
uniform float uDepth;
varying vec2 vUv;
void main() {
  float light = texture2D(tMap, vUv).r;
  gl_FragColor = vec4(mix(vec3(0.20, 0.23, 0.36), vec3(1.0), mix(1.0, light, uDepth)), 1.0);
}`;

export class Hollows {
  constructor() {
    this.lens = new Vector4();
    this.shade = pass(SHADE, { tDepth: { value: null }, tScene: { value: null }, uLens: { value: this.lens }, uTexel: { value: new Vector2() }, uGrid: { value: new Vector2() } });
    this.smooth = pass(SMOOTH, { tMap: { value: null }, uTexel: { value: new Vector2() }, uWide: { value: 1 } });
    this.lay = pass(LAY, { tMap: { value: null }, uDepth: { value: 1 } });
    Object.assign(this.lay, { transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: ZeroFactor });
  }

  resize(width, height) {
    this.dispose();
    const [w, h] = [width >> 1, height >> 1];
    this.rough = target(w, h);
    this.fine = target(w, h);
    this.shade.uniforms.uGrid.value.set(width, height);
    for (const m of [this.shade, this.smooth]) m.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  dispose() {
    this.rough?.dispose();
    this.fine?.dispose();
  }

  // run: draws a full-screen pass into a target. Leaves the shaded picture in `main`.
  draw(run, main, camera) {
    const tall = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
    this.lens.set(camera.near, camera.far, tall * camera.aspect, tall);
    this.shade.uniforms.tDepth.value = main.depthTexture;
    this.shade.uniforms.tScene.value = main.texture;
    run(this.shade, this.rough);
    this.even(run, this.rough, this.fine, 1);
    this.even(run, this.fine, this.rough, 4);
    this.lay.uniforms.tMap.value = this.rough.texture;
    run(this.lay, main);
  }

  even(run, from, to, wide) {
    this.smooth.uniforms.tMap.value = from.texture;
    this.smooth.uniforms.uWide.value = wide;
    run(this.smooth, to);
  }
}
