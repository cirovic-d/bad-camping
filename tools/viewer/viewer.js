import { Box3, Color, DirectionalLight, GridHelper, HemisphereLight, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { ANIMALS } from '../../src/data/animals.js';
import { ITEMS } from '../../src/data/items.js';
import { WEAPONS } from '../../src/data/weapons.js';
import { AnimalPose } from '../../src/client/anim/animals.js';
import { ANIMAL_MODELS, animalRig } from '../../src/models/animals/index.js';
import { CREATURE_MODELS, creatureRig } from '../../src/models/creatures/index.js';
import { camperRig } from '../../src/models/camper/index.js';
import { randomLook } from '../../src/models/camper/looks.js';
import { itemGeometry } from '../../src/models/items/index.js';
import { Loose, spawnRig } from '../../src/models/rig.js';

// One model at a time on a turntable, for whoever is making a new one. Run `npm run dev` and
// open /tools/viewer/. Saving a model file reloads the page and shows the same model again.

const canvas = document.querySelector('canvas');
const label = document.querySelector('p');
const list = document.querySelector('nav');
const renderer = new WebGLRenderer({ canvas, antialias: true });
const camera = new PerspectiveCamera(26, 1, 0.01, 400);
const scene = new Scene();
scene.background = new Color('#93a78f');
const sun = new DirectionalLight('#fff0d2', 2.9);
sun.position.set(-0.7, 1, 0.75);
const metres = new GridHelper(20, 20, '#5f7360', '#7f947c'); // one square is one metre
scene.add(sun, new HemisphereLight('#c9dcee', '#8a7c5c', 1.5), metres);

// Vertex colours, and `emit` parts shine by themselves.
const material = new MeshLambertMaterial({ vertexColors: true });
material.onBeforeCompile = (s) => {
  s.vertexShader = `attribute float aGlow; varying float vGlow;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;')}`;
  s.fragmentShader = `varying float vGlow;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlow;')}`;
};

const GROUPS = {
  item: Object.keys(ITEMS),
  gun: Object.keys(WEAPONS).map((w) => `${w}+`), // with the upgrade fitted
  animal: Object.keys(ANIMAL_MODELS),
  creature: Object.keys(CREATURE_MODELS),
  camper: ['anybody'],
};
const MAKE = {
  item: (name) => new Mesh(itemGeometry(name), material),
  gun: (name) => new Mesh(itemGeometry(name.slice(0, -1), { up: true }), material),
  creature: (name) => spawnRig(creatureRig(name), material).mesh,
  camper: () => spawnRig(camperRig(randomLook()), material).mesh,
  animal(name) {
    const rig = spawnRig(animalRig(name), material);
    const limbs = Object.fromEntries(Object.entries(rig.rig.limbs).filter(([, l]) => !l.dead));
    const loose = new Loose(rig, limbs);
    const pose = new AnimalPose(name, rig, 0.4);
    move = (dt) => {
      pose.update(dt, { state: walking ? 'walk' : 'idle', speed: walking ? ANIMALS[name].walk : 0, yaw: 0 });
      rig.mesh.updateMatrixWorld(true);
      loose.update(dt);
    };
    return rig.mesh;
  },
};

let model = null;
let move = null;
let walking = true;
let turn = 0.65;
let tilt = 0.3;
let zoom = 1;
let held = false;
const middle = new Vector3();
let size = 1;

function show() {
  const [group, name] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (!GROUPS[group]?.includes(name)) return void (location.hash = 'item/television');
  if (model) scene.remove(model);
  move = null;
  model = MAKE[group](name);
  scene.add(model);
  const box = new Box3().setFromBufferAttribute(model.geometry.attributes.position);
  const half = box.getSize(new Vector3()).multiplyScalar(0.5);
  box.getCenter(middle);
  size = half.length();
  metres.position.y = Math.min(0, box.min.y);
  const facets = model.geometry.attributes.position.count / 3;
  label.textContent = `${name}: half width, height, length [${half.toArray().map((v) => v.toFixed(2)).join(', ')}], ${facets} triangles. Drag to turn, wheel to come closer, space to walk or stand.`;
  for (const a of list.querySelectorAll('a')) a.classList.toggle('on', a.hash === location.hash);
}

for (const [group, names] of Object.entries(GROUPS)) {
  const title = document.createElement('b');
  title.textContent = group;
  list.append(title, ...names.map((name) => Object.assign(document.createElement('a'), { textContent: name.replaceAll('_', ' '), href: `#${group}/${name}` })));
}

addEventListener('hashchange', show);
addEventListener('keydown', (e) => e.code === 'Space' && (walking = !walking));
addEventListener('pointerup', () => (held = false));
canvas.addEventListener('pointerdown', () => (held = true));
canvas.addEventListener('wheel', (e) => (zoom = Math.min(4, Math.max(0.3, zoom * Math.exp(-e.deltaY * 0.001)))), { passive: true });
canvas.addEventListener('pointermove', (e) => {
  if (!held) return;
  turn -= e.movementX * 0.008;
  tilt = Math.min(1.5, Math.max(-0.4, tilt + e.movementY * 0.006));
});

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!held) turn += dt * 0.35;
  move?.(dt);
  const { clientWidth: w, clientHeight: h } = canvas;
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const d = (size / Math.sin((13 * Math.PI) / 180) / zoom) * 1.05;
  camera.position.set(middle.x + Math.sin(turn) * Math.cos(tilt) * d, middle.y + Math.sin(tilt) * d, middle.z + Math.cos(turn) * Math.cos(tilt) * d);
  camera.lookAt(middle);
  renderer.render(scene, camera);
});
show();
