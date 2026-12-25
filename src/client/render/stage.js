import { DirectionalLight, HemisphereLight, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { Post } from './post.js';
import { QUALITY } from './quality.js';
import { LightPool } from './lightpool.js';
import { daylightAt } from './daylight.js';
import { shared } from './shared.js';

export const SHADOW_LAYER = 1; // simple stand-ins that only the sun sees

// The renderer, the camera, the sun and the final picture.
export class Stage {
  constructor(canvas, settings) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(72, 1, 0.06, 900);
    this.scene.add(this.camera);
    this.sun = new DirectionalLight(0xffffff, 1);
    this.sun.shadow.camera.layers.enable(SHADOW_LAYER);
    this.hemi = new HemisphereLight(0xffffff, 0x888888, 1);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.lights = new LightPool(this.scene);
    this.post = new Post(this.renderer);
    this.time = 0;
    this.day = null;
    this.focus = new Vector3();
    this.stats = { calls: 0, triangles: 0 };
    this.apply(settings);
  }

  // Takes over quality settings. Rebuilds only what they change.
  apply(settings) {
    const q = QUALITY[settings.quality] ?? QUALITY.medium;
    this.quality = q;
    this.settings = settings;
    const shadows = settings.shadows !== false;
    this.renderer.shadowMap.enabled = shadows;
    this.sun.castShadow = shadows;
    const { shadow } = this.sun;
    if (shadow.mapSize.x !== q.shadow) {
      shadow.mapSize.set(q.shadow, q.shadow);
      shadow.map?.dispose();
      shadow.map = null;
    }
    const a = q.shadowArea;
    Object.assign(shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 1, far: 260 });
    shadow.camera.updateProjectionMatrix();
    shadow.radius = 1.7;
    shadow.bias = -0.0006;
    shadow.normalBias = 0.05;
    this.lights.resize(q.lights);
    this.resize();
  }

  resize() {
    const { innerWidth: w, innerHeight: h } = window;
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * this.quality.scale * (this.settings.renderScale ?? 1);
    this.renderer.setPixelRatio(1);
    const pw = Math.max(2, Math.round(w * ratio));
    const ph = Math.max(2, Math.round(h * ratio));
    this.renderer.setSize(pw, ph, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.resize(pw, ph, { samples: this.quality.samples, bloom: this.quality.bloom });
  }

  // Sets sun, sky light, haze and grade for a moment of the day.
  setDaylight(minutes, cover, fog) {
    const d = daylightAt(minutes, cover, fog);
    this.day = d;
    this.sun.color.copy(d.sunC);
    this.sun.intensity = d.sunI;
    this.hemi.color.copy(d.skyC);
    this.hemi.groundColor.copy(d.groundC).multiplyScalar(d.groundI / Math.max(0.01, d.skyI));
    this.hemi.intensity = d.skyI;
    shared.uSunDir.value.copy(d.dir);
    shared.uSunColor.value.copy(d.sunC).multiplyScalar(d.sunI * 0.32);
    shared.uHazeColor.value.copy(d.hazeC);
    shared.uHazeSun.value.copy(d.hazeS);
    shared.uHazeTop.value.lerpColors(d.horizonC, d.topC, 0.35);
    shared.uHaze.value.set(d.hazeD, d.mist, 0.16, 3.2);
    const { mood } = this.post;
    mood.uGrade.value.set(...d.grade);
    mood.uCool.value.copy(d.coolC);
    mood.uWarm.value.copy(d.warmC);
    mood.uBloom.value = 0.42 + d.night * 0.35;
    return d;
  }

  // Keeps the shadow map around the viewer, moving in whole texels so that edges stay still.
  aimSun(x, y, z) {
    const { shadow } = this.sun;
    const texel = (this.quality.shadowArea * 2) / this.quality.shadow;
    const step = texel * 8;
    this.focus.set(Math.round(x / step) * step, Math.round(y / step) * step, Math.round(z / step) * step);
    this.sun.target.position.copy(this.focus);
    this.sun.position.copy(this.focus).addScaledVector(shared.uSunDir.value, 130);
    this.sun.target.updateMatrixWorld();
    shadow.camera.updateProjectionMatrix();
  }

  // overlay: { scene, camera } drawn on top, such as the player's own hands.
  render(dt, overlay = null) {
    this.time += dt;
    shared.uTime.value = this.time;
    this.renderer.info.reset();
    this.post.render(this.scene, this.camera, this.time, overlay);
    this.stats.calls = this.renderer.info.render.calls;
    this.stats.triangles = this.renderer.info.render.triangles;
  }
}
