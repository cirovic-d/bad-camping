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
export function drawGrid(geos, { cols = 8, cell = 200, yaw = 0.65, pitch = 0.42, fov = 24, bg = '#8fa68f', zoom = 1 } = {}) {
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
    const { center, radius } = g.boundingSphere;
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
