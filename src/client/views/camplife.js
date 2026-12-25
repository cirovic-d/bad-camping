import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry, Quaternion, Vector3 } from 'three';
import { PLACES } from '../../data/map.js';
import { LAYOUT } from '../../data/layout.js';
import { RIDDLE_IDS } from '../../data/riddles.js';
import { COOK_TIME, BURN_TIME } from '../../data/items.js';
import { itemGeometry } from '../../models/items/index.js';
import { Mesher } from '../../models/mesher.js';
import { TROPHY_HOOKS } from '../../models/props/camp.js';
import { worldMaterial } from '../render/material.js';
import { follow, ease } from '../anim/ease.js';

// What lives at camp: the fire, meat on the grill, light bulbs, trophies on the post.

const TONGUES = 9;
const RAW = new Color('#ffffff');
const BROWN = new Color('#a06a3c');
const m = new Matrix4();
const q = new Quaternion();
const up = new Vector3(0, 1, 0);
const p = new Vector3();
const s = new Vector3();

export class CampLife {
  constructor(scene, world, bursts, bulbs) {
    this.bursts = bursts;
    this.world = world;
    const { x, z } = PLACES.camp;
    this.at = { x, y: world.height(x, z), z };
    this.root = new Group();
    this.root.position.set(x, this.at.y, z);
    scene.add(this.root);
    this.heat = 0;
    this.t = 0;
    this.smokeT = 0;
    this.addFlames();
    this.addGrill();
    this.addBulbs(scene, bulbs);
    this.addTrophies(scene);
    this.evening = 0;
  }

  // Tongues of flame: crooked leaves of light that lick upward, one inside the other.
  addFlames() {
    this.flames = new InstancedMesh(flameShape(), new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), TONGUES);
    this.flames.frustumCulled = false;
    this.root.add(this.flames);
    this.coals = new Mesh(coalShape(), worldMaterial({ glow: true, dial: true, own: true }));
    this.root.add(this.coals);
  }

  addGrill() {
    this.pieces = Array.from({ length: 4 }, (_, i) => {
      const mesh = new Mesh(undefined, worldMaterial({ glow: true, own: true }));
      mesh.position.set(-0.32 + (i % 2) * 0.6, 0.65, -0.16 + Math.floor(i / 2) * 0.4);
      mesh.rotation.y = i * 2.1;
      mesh.visible = false;
      mesh.castShadow = true;
      this.root.add(mesh);
      return { mesh, key: '' };
    });
  }

  addBulbs(scene, bulbs) {
    this.bulbs = bulbs;
    this.bulbMesh = new InstancedMesh(new OctahedronGeometry(0.055, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bulbs.length);
    bulbs.forEach(([x, y, z], i) => this.bulbMesh.setMatrixAt(i, m.makeScale(0.85, 1.25, 0.85).setPosition(x, y, z)));
    this.bulbMesh.computeBoundingSphere();
    scene.add(this.bulbMesh);
    this.bulbColor = new Color();
  }

  addTrophies(scene) {
    const post = LAYOUT.camp.find((o) => o.p === 'trophypost');
    const x = PLACES.camp.x + post.x;
    const z = PLACES.camp.z + post.z;
    this.post = new Group();
    this.post.position.set(x, this.world.height(x, z), z);
    this.post.rotation.y = post.yaw ?? 0;
    scene.add(this.post);
    this.hung = {};
    RIDDLE_IDS.forEach((id, i) => {
      const mesh = new Mesh(itemGeometry(`trophy_${id}`), worldMaterial({ glow: true }));
      const [hx, hy] = TROPHY_HOOKS[i];
      mesh.position.set(hx, hy - 0.26, 0.38);
      mesh.scale.setScalar(1.15);
      mesh.castShadow = true;
      mesh.visible = false;
      this.post.add(mesh);
      this.hung[id] = { mesh, y: hy - 0.26, t: 9 };
    });
  }

  showTrophies(hung, fresh = null) {
    for (const id in this.hung) this.hung[id].mesh.visible = !!hung[id];
    if (fresh) this.hung[fresh].t = 0;
  }

  // Shows the meat. t: seconds on the fire when the host said so; it browns on from there.
  setGrill(grill) {
    this.grill = grill.map((g, i) => (g ? { ...g, now: this.grill?.[i]?.type === g.type ? Math.max(g.t, this.grill[i].now) : g.t } : null));
  }

  // s: lit, evening (0..1), near (0..1 how much of this is worth doing), stage, bright (bulbs)
  update(dt, state) {
    this.t += dt;
    this.heat = follow(this.heat, state.lit ? 1 : 0, state.lit ? 1.6 : 4, dt);
    this.evening = follow(this.evening, state.dark ? 0 : state.evening, 1.5, dt);
    this.licks();
    this.coals.material.userData.dial.value = this.heat * (1.3 + Math.sin(this.t * 7) * 0.2 + Math.sin(this.t * 13.7) * 0.15);
    this.glow(state.stage, state.soft ?? 1);
    this.cook(dt);
    for (const id in this.hung) this.swing(dt, this.hung[id]);
    if (state.far > 60) return;
    this.smokeT -= dt;
    if (this.smokeT > 0) return;
    this.smokeT = 0.085;
    this.puff(state.far, state.calm);
  }

  licks() {
    const { t, heat } = this;
    this.flames.visible = heat > 0.02;
    for (let i = 0; i < TONGUES; i++) {
      const a = i * 2.4;
      const r = i === 0 ? 0 : 0.1 + (i % 3) * 0.07;
      const beat = 0.5 + 0.5 * Math.sin(t * (5.1 + (i % 4) * 1.3) + i * 1.9);
      const tall = heat * (i === 0 ? 1.05 : 0.5 + (i % 3) * 0.16) * (0.72 + beat * 0.42);
      q.setFromAxisAngle(up, a + t * (i % 2 ? 0.7 : -0.5));
      p.set(Math.cos(a) * r + Math.sin(t * 3.1 + i) * 0.025, 0.1, Math.sin(a) * r + Math.cos(t * 2.7 + i) * 0.025);
      s.set(heat * (0.62 + (i % 2) * 0.2) * (1.12 - beat * 0.22), tall, heat * 0.72);
      this.flames.setMatrixAt(i, m.compose(p, q, s));
    }
    this.flames.instanceMatrix.needsUpdate = true;
  }

  glow(stage, soft) {
    const { t, heat, at, evening } = this;
    if (heat > 0.05) {
      const flicker = 1 + Math.sin(t * 9.1) * 0.07 + Math.sin(t * 17.3 + 1) * 0.05 + Math.sin(t * 4.3) * 0.05;
      stage.lights.ask(at.x + Math.sin(t * 6) * 0.05, at.y + 1.35, at.z, '#ff9444', heat * flicker * soft * (10 + evening * 30), 11 + evening * 11, 3, 4.5);
    }
    this.bulbMesh.material.color.copy(this.bulbColor.set('#8b7a5c').lerp(LIT, evening));
    if (evening < 0.1) return;
    for (const k of [3, 10]) {
      const b = this.bulbs[k];
      if (b) stage.lights.ask(b[0], b[1] - 0.2, b[2], '#ffc476', evening * 6, 9, 0.8);
    }
  }

  cook(dt) {
    this.pieces.forEach((piece, i) => {
      const g = this.grill?.[i];
      piece.mesh.visible = !!g;
      if (!g) {
        piece.key = '';
        return;
      }
      if (this.heat > 0.5) g.now += dt;
      const key = `${g.type}|${g.st}`;
      if (piece.key !== key) {
        piece.key = key;
        piece.mesh.geometry = itemGeometry(g.type, { st: g.st });
      }
      // It darkens little by little, so that a careful cook can see the moment coming.
      const [from, to] = g.st === 'raw' ? [COOK_TIME * 0.25, COOK_TIME] : [COOK_TIME + 3, BURN_TIME];
      piece.mesh.material.color.copy(RAW).lerp(BROWN, g.st === 'burnt' ? 0 : ease(from, to, g.now) * 0.8);
      // Right under the firelight its colour would drown.
      piece.mesh.material.color.multiplyScalar(1 / (1 + this.heat * (0.35 + this.evening * 1.6)));
      piece.mesh.position.y = 0.65 + Math.abs(Math.sin(this.t * 13 + i * 2)) * 0.004 * this.heat;
    });
  }

  swing(dt, h) {
    if (!h.mesh.visible) return;
    h.t += dt;
    h.mesh.rotation.z = Math.sin(this.t * 1.1 + h.y * 5) * 0.03 + Math.sin(h.t * 7) * 0.5 * Math.exp(-h.t * 1.6);
  }

  // calm: no smoke in front of the faces in the lobby.
  puff(far, calm) {
    const { bursts, at, heat } = this;
    if (heat > 0.4) {
      if (Math.random() < 0.5) bursts.ember(at.x, at.y + 0.5, at.z);
      if (!calm && Math.random() < 0.3) bursts.smoke(at.x, at.y + 1.15, at.z, '#77736f', 0.22);
    } else if (heat > 0.03 || Math.random() < 0.12) bursts.smoke(at.x, at.y + 0.3, at.z, '#6e6a68', 0.3);
    if (far > 25) return;
    this.grill?.forEach((g, i) => {
      if (!g || heat < 0.4 || Math.random() > (g.st === 'burnt' ? 0.6 : 0.16 + g.now * 0.008)) return;
      const { x, z } = this.pieces[i].mesh.position;
      bursts.smoke(at.x + x, at.y + 0.7, at.z + z, g.st === 'burnt' ? '#2f2b2a' : '#c9c2ba', 0.13);
    });
  }

  // A shower of sparks: somebody lit the fire, or threw something into it.
  crackle(n = 14) {
    const { x, y, z } = this.at;
    this.bursts.sparks(x, y + 0.4, z, n, 2.2);
  }
}

const LIT = new Color('#ffd58c').multiplyScalar(1.9);

function flameShape() {
  const mesher = new Mesher(5);
  mesher.color('#ffe28a', 0).loft([
    { p: [0, -0.04, 0], r: [0.13, 0.1], c: '#ff7a1e' }, { p: [0.01, 0.16, 0.01], r: [0.2, 0.16], c: '#ffb52e' }, { p: [0.05, 0.42, 0], r: [0.13, 0.11], c: '#ffcf4a' }, { p: [-0.02, 0.7, 0.03], r: [0.06, 0.05], c: '#ff9a2a' }, { p: [0.04, 0.95, 0.01], r: 0.008, c: '#e8431c' },
  ], { sides: 6, rough: 0.12, ref: [0, 0, 1] });
  const g = mesher.build();
  const c = g.attributes.color;
  for (let i = 0; i < c.array.length; i++) c.array[i] *= 1.75;
  return g;
}

function coalShape() {
  const mesher = new Mesher(9);
  mesher.color('#ff6a2a', 0.12).emit(1);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39;
    const r = 0.07 + (i / 16) * 0.38;
    mesher.blob([Math.cos(a) * r, 0.07, Math.sin(a) * r], [0.055, 0.04, 0.05], { detail: 0, lump: 0.2 });
  }
  return mesher.build();
}
