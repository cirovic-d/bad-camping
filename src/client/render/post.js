import { Color, DepthTexture, HalfFloatType, LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { Hollows } from './hollows.js';

// Everything between the drawn world and the screen: soft bloom, a colour grade for the
// hour, a vignette, and the few full-screen moods (hurt, asleep, swallowed, night eyes).

const LEVELS = 5;

const FULL = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const DOWN = /* glsl */ `
uniform sampler2D tMap;
uniform vec2 uTexel;
uniform float uCut;
varying vec2 vUv;
vec3 pick(vec2 o) {
  vec3 c = min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(24.0));
  if (uCut <= 0.0) return c;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(uCut, uCut * 1.9, l);
}
void main() {
  vec3 c = pick(vec2(0.0)) * 0.25;
  c += (pick(vec2(1.0, 1.0)) + pick(vec2(-1.0, 1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, -1.0))) * 0.125;
  c += (pick(vec2(2.0, 0.0)) + pick(vec2(-2.0, 0.0)) + pick(vec2(0.0, 2.0)) + pick(vec2(0.0, -2.0))) * 0.0625;
  gl_FragColor = vec4(c, 1.0);
}`;

const UP = /* glsl */ `
uniform sampler2D tMap;
uniform sampler2D tBase;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tMap, vUv).rgb * 0.25;
  for (int i = 0; i < 4; i++) {
    float a = 0.785398 + float(i) * 1.570796;
    c += texture2D(tMap, vUv + vec2(cos(a), sin(a)) * uTexel * 1.4).rgb * 0.1875;
  }
  gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c * 0.85, 1.0);
}`;

const FINISH = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform float uBloom;
uniform vec3 uGrade; // exposure, saturation, contrast
uniform vec3 uCool;
uniform vec3 uWarm;
uniform float uAspect;
uniform float uHurt;
uniform float uBlack;
uniform float uBelly;
uniform float uNightEyes;
uniform float uPale;
uniform float uTime;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// Leaves middle tones alone and rolls bright ones off softly, so colours stay solid.
vec3 shoulder(vec3 c) {
  vec3 x = max(c - 0.62, 0.0);
  return min(c, vec3(0.62)) + 0.38 * (1.0 - exp(-x / 0.38));
}

vec3 toScreen(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec2 uv = vUv;
  if (uBelly > 0.0) uv += vec2(sin(uv.y * 9.0 + uTime * 2.1), cos(uv.x * 8.0 + uTime * 1.7)) * 0.02 * uBelly;
  vec3 c = texture2D(tScene, uv).rgb;
  c += texture2D(tBloom, uv).rgb * uBloom;
  c *= uGrade.x;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (uNightEyes > 0.0) {
    // Sharper than any eye: what differs from its surroundings gets an outline of its own.
    vec2 px = 2.2 / vec2(textureSize(tScene, 0));
    vec3 sum = texture2D(tScene, vUv + px).rgb + texture2D(tScene, vUv - px).rgb + texture2D(tScene, vUv + vec2(px.x, -px.y)).rgb + texture2D(tScene, vUv + vec2(-px.x, px.y)).rgb;
    float sharp = max(l + (l - dot(sum, vec3(0.2126, 0.7152, 0.0722)) * 0.25) * 1.2, l * 0.4) * 2.4;
    vec3 seen = vec3(0.4, 1.0, 0.7) * sharp / (sharp + 0.7);
    c = mix(c, seen, uNightEyes);
    l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  }
  c = mix(vec3(l), c, uGrade.y * (1.0 - uPale * 0.8));
  c = shoulder(c);
  // Contrast is applied to what the eye sees, not to raw light, or nights would go black.
  c = (sqrt(max(c, 0.0)) - 0.42) * uGrade.z + 0.42;
  c = max(c, 0.0) * max(c, 0.0);
  float bright = smoothstep(0.0, 0.7, l);
  c += uCool * 0.16 * (1.0 - bright);
  c *= mix(vec3(1.0), uWarm, bright * 0.55);
  vec2 d = (vUv - 0.5) * vec2(uAspect / 1.55, 1.0);
  float edge = smoothstep(0.42, 0.98, length(d) * 1.18);
  c *= 1.0 - edge * 0.42;
  c = mix(c, vec3(0.42, 0.03, 0.02), uHurt * smoothstep(0.22, 0.78, length(d)) * 0.85);
  c *= 1.0 - uBlack;
  vec3 s = toScreen(clamp(c, 0.0, 1.0));
  gl_FragColor = vec4(s + (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 160.0, 1.0);
}`;

export const target = (w, h, options) => new WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...options });

export const pass = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new Scene();
    this.quad = new Mesh(new PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.down = pass(DOWN, { tMap: { value: null }, uTexel: { value: new Vector2() }, uCut: { value: 0 } });
    this.up = pass(UP, { tMap: { value: null }, tBase: { value: null }, uTexel: { value: new Vector2() } });
    this.finish = pass(FINISH, {
      tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.55 }, uGrade: { value: new Vector3(1, 1, 1) }, uCool: { value: new Color(0, 0, 0) },
      uWarm: { value: new Color(1, 1, 1) }, uAspect: { value: 1 }, uHurt: { value: 0 }, uBlack: { value: 0 }, uBelly: { value: 0 }, uNightEyes: { value: 0 },
      uPale: { value: 0 }, uTime: { value: 0 },
    });
    this.bloom = true;
    this.black = target(1, 1);
    this.hollows = new Hollows();
  }

  get mood() {
    return this.finish.uniforms;
  }

  resize(width, height, { samples, bloom, hollows }) {
    this.dispose();
    this.bloom = bloom;
    this.shaded = hollows;
    this.main = target(width, height, { samples, depthBuffer: true, magFilter: LinearFilter, minFilter: samples ? LinearFilter : NearestFilter });
    if (hollows) {
      this.main.depthTexture = new DepthTexture(width, height, UnsignedIntType);
      this.hollows.resize(width, height);
    }
    this.steps = [];
    this.sums = [];
    for (let i = 1; i <= LEVELS; i++) {
      const w = width >> i;
      const h = height >> i;
      this.steps.push(target(w, h));
      if (i < LEVELS) this.sums.push(target(w, h));
    }
    this.mood.uAspect.value = width / height;
  }

  dispose() {
    this.main?.depthTexture?.dispose();
    this.main?.dispose();
    this.hollows.dispose();
    for (const t of [...(this.steps ?? []), ...(this.sums ?? [])]) t.dispose();
  }

  run(material, to) {
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  // Draws the scene into our own target and finishes it onto the canvas.
  render(scene, camera, time, overlay = null) {
    const { renderer, main, steps, sums } = this;
    renderer.setRenderTarget(main);
    renderer.render(scene, camera);
    renderer.autoClear = false;
    if (this.shaded) this.hollows.draw((material, to) => this.run(material, to), main, camera);
    if (overlay) {
      renderer.setRenderTarget(main);
      renderer.clearDepth();
      renderer.render(overlay.scene, overlay.camera);
    }
    renderer.autoClear = true;
    if (this.bloom) {
      let from = main;
      steps.forEach((to, i) => {
        this.down.uniforms.tMap.value = from.texture;
        this.down.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
        this.down.uniforms.uCut.value = i === 0 ? 0.85 : 0;
        this.run(this.down, to);
        from = to;
      });
      for (let i = LEVELS - 2; i >= 0; i--) {
        this.up.uniforms.tMap.value = from.texture;
        this.up.uniforms.tBase.value = steps[i].texture;
        this.up.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
        this.run(this.up, sums[i]);
        from = sums[i];
      }
    }
    const f = this.mood;
    f.tScene.value = main.texture;
    f.tBloom.value = this.bloom ? sums[0].texture : this.black.texture;
    f.uTime.value = time % 100;
    this.run(this.finish, null);
  }
}
