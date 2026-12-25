// Development only: a grid of models under plain light. window.grid(list of names, options)
import { AmbientLight, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, WebGLRenderer, Color, Vector3, SRGBColorSpace } from 'three';
import { itemGeometry } from '../src/models/items/index.js';
import { ITEMS } from '../src/data/items.js';
const canvas = document.getElementById('c');
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = SRGBColorSpace;
const mat = new MeshLambertMaterial({ vertexColors: true });
mat.onBeforeCompile = (s) => {
  s.vertexShader = 'attribute float aGlow; varying float vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aGlow;');
  s.fragmentShader = 'varying float vG;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vG;');
};
export function drawGrid(geos, { cols = 8, cell = 200, yaw = 0.65, pitch = 0.42, fov = 24, bg = '#8fa68f', zoom = 1, at = null, size = null } = {}) {
  const rows = Math.ceil(geos.length / cols);
  renderer.setPixelRatio(1);
  renderer.setSize(cols * cell, rows * cell);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color(bg));
  geos.forEach((g, i) => {
    const scene = new Scene();
    scene.add(new HemisphereLight('#c9dcee', '#8a7c5c', 1.5));
    const sun = new DirectionalLight('#fff0d2', 2.9);
    sun.position.set(-0.7, 1, 0.75);
    scene.add(sun);
    scene.add(new Mesh(g, mat));
    g.computeBoundingSphere();
    let { center, radius } = g.boundingSphere;
    if (at) center = new Vector3(...at);
    if (size) radius = size;
    const cam = new PerspectiveCamera(fov, 1, 0.01, 500);
    const d = (radius / Math.sin((fov * Math.PI) / 360)) * 0.92 / zoom;
    cam.position.set(center.x + Math.sin(yaw) * Math.cos(pitch) * d, center.y + Math.sin(pitch) * d, center.z + Math.cos(yaw) * Math.cos(pitch) * d);
    cam.lookAt(center);
    const x = (i % cols) * cell;
    const y = (rows - 1 - Math.floor(i / cols)) * cell;
    renderer.setViewport(x, y, cell, cell);
    renderer.setScissor(x, y, cell, cell);
    renderer.render(scene, cam);
  });
  return geos.map((g) => g.attributes.position.count / 3);
}
window.items = (filter, options) => {
  const names = filter === 'all' ? Object.keys(ITEMS) : filter;
  return drawGrid(names.map((n) => { const [type, st] = n.split(':'); return itemGeometry(type, { st, up: st === 'up' }); }), options).map((t, i) => `${names[i]} ${t}`).join(', ');
};
window.geos = async (path, names, options, call = null) => {
  const mod = await import(/* @vite-ignore */ path);
  const list = names.map((n) => (call ? mod[call](n) : mod[n]()));
  return drawGrid(list, options).join(', ');
};
window.drawGrid = drawGrid;
window.ready = true;
window.animals = async (names, options) => {
  const { animalRig } = await import('../src/models/animals/index.js');
  return drawGrid(names.map((n) => animalRig(n, options?.look ?? 0).geometry), options).map((t, i) => `${names[i]} ${t}`).join(', ');
};
window.campers = async (list, options) => {
  const { camperRig } = await import('../src/models/camper/index.js');
  return drawGrid(list.map(([color, outfit, hat, face]) => camperRig({ color, outfit, hat, face }).geometry), options).join(', ');
};
// A row of moments from one animal's motion.
window.motion = async (type, { state = 'walk', speed = 1, n = 8, step = 0.09, warm = 1.5, cell = 240, yaw = 1.3, pitch = 0.12, at = null, size = null, y = 0 } = {}) => {
  const { animalRig } = await import('../src/models/animals/index.js');
  const { spawnRig, Loose } = await import('../src/models/rig.js');
  const { AnimalPose } = await import('../src/client/anim/animals.js');
  const skin = mat.clone();
  skin.onBeforeCompile = mat.onBeforeCompile;
  const rig = spawnRig(animalRig(type, 0), skin);
  const pose = new AnimalPose(type, rig, 0.4);
  const limbs = Object.fromEntries(Object.entries(rig.rig.limbs).filter(([, l]) => !l.dead));
  const loose = new Loose(rig, limbs);
  const go = (dt) => { pose.update(dt, { state, speed, yaw: 0, y }); rig.mesh.updateMatrixWorld(true); loose.update(dt); rig.mesh.updateMatrixWorld(true); };
  for (let t = 0; t < warm; t += 1 / 60) go(1 / 60);
  renderer.setSize(n * cell, cell);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color('#8fa68f'));
  for (let i = 0; i < n; i++) {
    const scene = new Scene();
    scene.add(new HemisphereLight('#c9dcee', '#8a7c5c', 1.5));
    const sun = new DirectionalLight('#fff0d2', 2.9);
    sun.position.set(-0.7, 1, 0.75);
    scene.add(sun, rig.mesh);
    const c = at ? new Vector3(...at) : rig.rig.center;
    const r = size ?? rig.rig.radius;
    const cam = new PerspectiveCamera(24, 1, 0.01, 500);
    const d = (r / Math.sin((24 * Math.PI) / 360)) * 0.92;
    cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d);
    cam.lookAt(c);
    renderer.setViewport(i * cell, 0, cell, cell);
    renderer.setScissor(i * cell, 0, cell, cell);
    renderer.render(scene, cam);
    for (let t = 0; t < step - 1e-6; t += step / 4) go(step / 4);
  }
  return 'ok';
};

// Campers in many poses. list: [{ look, s: state for CamperPose, held }]
window.poses = async (list, { cols = 6, cell = 320, yaw = 0.6, pitch = 0.1, at = [0, 0.95, 0], size = 1.15, warm = 1.1 } = {}) => {
  const { camperRig } = await import('../src/models/camper/index.js');
  const { spawnRig } = await import('../src/models/rig.js');
  const { CamperPose } = await import('../src/client/anim/camper.js');
  const rows = Math.ceil(list.length / cols);
  renderer.setSize(cols * cell, rows * cell);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color('#8fa68f'));
  list.forEach((one, i) => {
    const l = one.look ?? [i % 6, i % 6, i % 6, i % 6];
    const rig = spawnRig(camperRig({ color: l[0], outfit: l[1], hat: l[2], face: l[3] }), mat);
    const pose = new CamperPose(rig, i * 0.31);
    const s = { state: 'up', speed: 0, forward: 1, pitch: 0, ground: true, progress: 0, held: one.held, ...one.s };
    if (one.s?.sleep) pose.sleep(1);
    else for (let t = 0; t < (one.warm ?? warm); t += 1 / 60) { pose.update(1 / 60, s); pose.settle(1 / 60); }
    if (one.held) pose.hold.add(new Mesh(itemGeometry(one.held), mat));
    const scene = new Scene();
    scene.add(new HemisphereLight('#c9dcee', '#8a7c5c', 1.5));
    const sun = new DirectionalLight('#fff0d2', 2.9);
    sun.position.set(-0.7, 1, 0.75);
    scene.add(sun, rig.mesh);
    const c = new Vector3(...at);
    const cam = new PerspectiveCamera(24, 1, 0.01, 500);
    const d = (size / Math.sin((24 * Math.PI) / 360)) * 0.92;
    const w = one.yaw ?? yaw;
    cam.position.set(c.x + Math.sin(w) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(w) * Math.cos(pitch) * d);
    cam.lookAt(c);
    const x = (i % cols) * cell;
    const y = (rows - 1 - Math.floor(i / cols)) * cell;
    renderer.setViewport(x, y, cell, cell);
    renderer.setScissor(x, y, cell, cell);
    renderer.render(scene, cam);
  });
  return 'ok';
};
// First-person hands. list: [{ look, held: { type, st, up }, s, warm, act }]
window.hands = async (list, { cols = 4, w = 480, h = 300 } = {}) => {
  const { Hands } = await import('../src/client/views/hands.js');
  const { Vector3: V } = await import('three');
  const rows = Math.ceil(list.length / cols);
  renderer.setSize(cols * w, rows * h);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color('#8fa68f'));
  list.forEach((one, i) => {
    const hands = new Hands();
    const l = one.look ?? [i % 6, i % 6, 0, 0];
    hands.setLook({ color: l[0], outfit: l[1], hat: 0, face: 0 });
    hands.setHeld(one.held ?? null, one.carry);
    hands.sun.position.set(-0.6, 1, 0.5);
    hands.sun.intensity = 2.6;
    hands.hemi.intensity = 1.5;
    hands.resize(w / h);
    const s = { speed: 0, sprint: false, ground: true, aim: false, turnX: 0, turnY: 0, reload: -1, charge: 0, eating: false, busy: false, lantern: false, ...one.s };
    for (let t = 0; t < 1.2; t += 1 / 60) hands.update(1 / 60, s);
    if (one.act) hands[one.act](one.power ?? 1);
    for (let t = 0; t < (one.after ?? 0); t += 1 / 60) hands.update(1 / 60, s);
    const x = (i % cols) * w;
    const y = (rows - 1 - Math.floor(i / cols)) * h;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.render(hands.scene, hands.camera);
  });
  return 'ok';
};
window.creatures = async (list, options) => {
  const { creatureRig } = await import('../src/models/creatures/index.js');
  return drawGrid(list.map(([type, look]) => creatureRig(type, look ?? null).geometry), options).join(', ');
};

// Moments of a creature's act: acts([{ type, act, k, since, phase, speed, tongue }], options)
window.acts = async (list, { cols = 4, cell = 400, yaw = 0.7, pitch = 0.14, at = [0, 1.6, 0], size = 3.2 } = {}) => {
  const { creatureRig } = await import('../src/models/creatures/index.js');
  const { spawnRig, Loose } = await import('../src/models/rig.js');
  const { POSES } = await import('../src/client/anim/creatures/index.js');
  const { shared } = await import('../src/client/render/shared.js');
  void shared;
  renderer.setSize(cols * cell, Math.ceil(list.length / cols) * cell);
  renderer.setScissorTest(true);
  renderer.setClearColor(new Color('#8fa68f'));
  const none = () => {};
  const bursts = new Proxy({}, { get: () => none });
  list.forEach((one, i) => {
    const rig = spawnRig(creatureRig(one.type, one.type === 'rade' ? { bare: true } : null), mat);
    rig.mesh.frustumCulled = false;
    const view = { tongue: null, bursts, head: () => new Vector3() };
    const pose = new POSES[one.type](rig, view);
    rig.mesh.traverse((o) => { if (o.isMesh && o !== rig.mesh) o.material = o.material.transparent ? new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: o.material.opacity }) : mat; });
    const loose = new Loose(rig, rig.rig.limbs);
    const dt = 1 / 60;
    const boss = { x: 0, y: 0, z: 0, yaw: 0, phase: one.phase ?? 1, hidden: false, act: one.act, dur: 1 };
    const warm = 60;
    const dur = one.dur ?? 1.2;
    const n = Math.round((dur * one.k) / dt);
    for (let j = 0; j < warm + n; j++) {
      const own = j >= warm;
      boss.z -= (one.speed ?? 0) * dt;
      if (one.tongue && j >= warm + n - Math.round(one.tongue.t / dt)) view.tongue = { ...one.tongue, t: (view.tongue?.t ?? 0) + dt };
      const act = own ? one.act : one.before ?? 'none';
      pose.update(dt, { boss, act, k: own ? (j - warm) / (dur / dt) : 0, since: 0, ground: 0, eye: { x: 0, y: 0, z: 5 } });
      if (one.swing !== undefined && j === warm + n - Math.round(one.swing / dt)) pose.strike();
      rig.mesh.updateMatrixWorld(true);
      loose.update(dt);
    }
    const scene = new Scene();
    scene.add(new HemisphereLight('#c9dcee', '#8a7c5c', 1.5));
    const sun = new DirectionalLight('#fff0d2', 2.9);
    sun.position.set(-0.7, 1, 0.75);
    scene.add(sun, rig.mesh);
    const c = new Vector3(...(one.at ?? at));
    const cam = new PerspectiveCamera(24, 1, 0.01, 500);
    const d = ((one.size ?? size) / Math.sin((24 * Math.PI) / 360)) * 0.92;
    const y = one.yaw ?? yaw;
    cam.position.set(c.x + Math.sin(y) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(y) * Math.cos(pitch) * d);
    cam.lookAt(c);
    const row = Math.ceil(list.length / cols) - 1 - Math.floor(i / cols);
    renderer.setViewport((i % cols) * cell, row * cell, cell, cell);
    renderer.setScissor((i % cols) * cell, row * cell, cell, cell);
    renderer.render(scene, cam);
  });
  return 'ok';
};
