import { Group, Matrix4, Mesh, Vector3 } from 'three';
import { PLACES, SIGNS } from '../../data/map.js';
import { LAYOUT } from '../../data/layout.js';
import { STR } from '../../data/strings.js';
import { Mesher } from '../../models/mesher.js';
import { PROP_MODELS } from '../../models/props/index.js';
import { tent, chest, chestLid, cooler, coolerLid, TENT_COLORS } from '../../models/props/camp.js';
import { hutWindows, hutDoor, hutLamp } from '../../models/props/hut.js';
import { van } from '../../models/props/van.js';
import { rootknot, roadblock } from '../../models/props/ruins.js';
import { signpost, armPlace, ARM_SIZE } from '../../models/props/signs.js';
import { worldMaterial, dialMaterial } from './material.js';
import { Lettering } from './lettering.js';

// All the fixed things people built or left. Everything in one place is one mesh. What
// changes during the game (tents, lids, the hut door, roots, the van) stands on its own.

const LIVE = new Set(['van', 'roadblock']);

export class Scenery {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.solid = worldMaterial({ glow: true, wind: true });
    this.still = worldMaterial({ glow: true });
    this.lids = [];
    this.tents = [];
    this.buildPlaces();
    this.buildSigns();
    this.buildTents();
    this.buildHut();
    this.buildRoad();
    const vanAt = world.props.find((p) => p.p === 'van');
    this.van = this.mesh(this.draw(van, 31), vanAt);
  }

  draw(fn, seed, options) {
    const m = new Mesher(seed);
    fn(m, options);
    const g = m.build();
    this.fill(g);
    return g;
  }

  // Shared materials expect glow and sway on every mesh, even where both are zero.
  fill(g) {
    const n = g.attributes.position.count;
    for (const name of ['aGlow', 'aSway']) if (!g.attributes[name]) g.setAttribute(name, new (g.attributes.position.constructor)(new Float32Array(n), 1));
  }

  mesh(geometry, at = null, material = this.solid, parent = this.scene) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (at) {
      mesh.position.set(at.x, at.y, at.z);
      mesh.rotation.y = at.yaw ?? 0;
      mesh.scale.setScalar(at.s ?? 1);
    }
    parent.add(mesh);
    return mesh;
  }

  buildPlaces() {
    let seed = 40;
    for (const id in LAYOUT) {
      const origin = PLACES[id];
      const m = new Mesher(seed++);
      for (const p of this.world.props) {
        if (p.place !== id || LIVE.has(p.p)) continue;
        m.at([p.x - origin.x, p.y, p.z - origin.z], [0, p.yaw, 0], p.s, () => PROP_MODELS[p.p](m));
      }
      if (id === 'camp') this.stringLights(m, origin);
      if (!m.triangles) continue;
      const g = m.build();
      this.fill(g);
      this.mesh(g, { x: origin.x, y: 0, z: origin.z });
    }
    this.buildLogs();
  }

  buildLogs() {
    const m = new Mesher(77);
    for (const l of this.world.logs) m.at([l.x, l.y, l.z], [0, l.yaw, 0], l.s ?? 1, () => PROP_MODELS.fallenlog(m));
    if (!m.triangles) return;
    const g = m.build();
    this.fill(g);
    this.mesh(g).castShadow = false;
  }

  // Bulbs on a sagging cable between the poles at camp. They come on in the evening.
  stringLights(m, origin) {
    const poles = this.world.props.filter((p) => p.p === 'lightpole');
    this.bulbs = [];
    const top = (p) => [p.x - origin.x, p.y + 2.78, p.z - origin.z];
    const order = [poles[1], poles[2], poles[0]];
    for (let i = 1; i < order.length; i++) {
      const a = top(order[i - 1]);
      const b = top(order[i]);
      const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.75, a[2] + (b[2] - a[2]) * t];
      m.color('ink', 0.02).stick(Array.from({ length: 9 }, (_, k) => at(k / 8)), 0.012, 0.012, { sides: 3 });
      for (let k = 1; k < 8; k++) {
        const [x, y, z] = at(k / 8);
        this.bulbs.push([x + origin.x, y - 0.09, z + origin.z]);
      }
    }
  }

  buildSigns() {
    const names = STR.places;
    const letters = new Lettering(SIGNS.flatMap((s) => s.arms.map((id) => names[id])));
    const m = new Mesher(91);
    const place = new Matrix4();
    for (const s of SIGNS) {
      const y = this.world.height(s.x, s.z);
      // A plank points along its own +x, which is yaw 0 for a target to the east.
      const arms = s.arms.map((id) => ({ yaw: Math.atan2(-(PLACES[id].z - s.z), PLACES[id].x - s.x), faded: s.faded }));
      m.at([s.x, y, s.z], [0, 0, 0], 1, () => signpost(m, { arms, big: s.big }));
      const k = s.big ? 1.25 : 1;
      s.arms.forEach((id, i) => {
        const { y: up, tilt } = armPlace(i, s.big);
        for (const side of [1, -1]) {
          place.makeTranslation(s.x, y + up, s.z).multiply(new Matrix4().makeRotationY(arms[i].yaw)).multiply(new Matrix4().makeRotationZ(tilt)).multiply(new Matrix4().makeScale(k, k, k));
          place.multiply(new Matrix4().makeTranslation(ARM_SIZE.long * 0.45, 0, 0.11 + 0.036 * side));
          if (side < 0) place.multiply(new Matrix4().makeRotationY(Math.PI));
          letters.add(names[id], place, 1.28, 0.24, Vector3);
        }
      });
    }
    const g = m.build();
    this.fill(g);
    this.mesh(g);
    const words = new Mesh(letters.geometry(), letters.material());
    words.receiveShadow = true;
    this.scene.add(words);
    this.letters = letters;
  }

  buildTents() {
    this.world.tents.forEach((t, i) => {
      const group = new Group();
      this.scene.add(group);
      this.mesh(this.draw(tent, 50 + i, { player: i }), t, this.still, group);
      this.mesh(this.draw(chest, 60 + i, { player: i }), t.chest, this.still, group);
      this.mesh(this.draw(cooler, 70 + i, { player: i }), t.cooler, this.still, group);
      const lid = (fn, at, up, back, seed) => {
        const hinge = new Group();
        hinge.position.set(at.x, at.y, at.z);
        hinge.rotation.y = at.yaw;
        const mesh = this.mesh(this.draw(fn, seed, { player: i }), { x: 0, y: up, z: back }, this.still, hinge);
        group.add(hinge);
        this.lids[`${fn === chestLid ? 'chest' : 'cooler'}${i}`] = { mesh, open: 0, want: 0 };
      };
      lid(chestLid, t.chest, 0.4, -0.3, 80 + i);
      lid(coolerLid, t.cooler, 0.39, -0.28, 90 + i);
      group.visible = false;
      this.tents.push(group);
    });
  }

  buildHut() {
    const { hut } = this.world;
    this.windows = dialMaterial();
    this.lamp = dialMaterial();
    this.mesh(this.draw(hutWindows, 5), hut, this.windows).castShadow = false;
    this.mesh(this.draw(hutLamp, 6), hut, this.lamp).castShadow = false;
    const hinge = new Group();
    hinge.position.set(hut.x, hut.y, hut.z);
    hinge.rotation.y = hut.yaw;
    this.door = this.mesh(this.draw(hutDoor, 7), { x: -2.15, y: 0, z: 3.15 }, this.still, hinge);
    this.scene.add(hinge);
    this.doorAt = 0;
  }

  buildRoad() {
    const at = this.world.props.find((p) => p.p === 'roadblock');
    this.road = new Group();
    this.road.position.set(at.x, at.y, at.z);
    this.road.rotation.y = at.yaw;
    this.scene.add(this.road);
    this.trunks = this.mesh(this.draw(roadblock, 8), null, this.still, this.road);
    this.knots = Array.from({ length: 5 }, (_, i) => {
      const alive = this.mesh(this.draw(rootknot, 100 + i, { i }), null, this.still, this.road);
      const dead = this.mesh(this.draw(rootknot, 100 + i, { i, withered: true }), null, this.still, this.road);
      dead.visible = false;
      return { alive, dead };
    });
  }

  // ---- what the game changes

  showTents(count) {
    this.tents.forEach((g, i) => (g.visible = i < count));
  }

  // n trophies hang: n knots have withered. At five the road is open.
  showRoad(n) {
    this.knots.forEach((k, i) => {
      k.alive.visible = i >= n;
      k.dead.visible = i < n && n < 5;
    });
    this.trunks.visible = n < 5;
  }

  openLid(name, open) {
    if (this.lids[name]) this.lids[name].want = open ? 1 : 0;
  }

  // light: 0 to 1, how bright the lamp in the hut burns. open: the door.
  update(dt, { hutLight = 1, open = true, evening = 0 } = {}) {
    for (const key in this.lids) {
      const lid = this.lids[key];
      if (Math.abs(lid.want - lid.open) < 0.001) continue;
      lid.open += (lid.want - lid.open) * Math.min(1, dt * 9);
      lid.mesh.rotation.x = -lid.open * 1.75;
    }
    this.doorAt += ((open ? 1 : 0) - this.doorAt) * Math.min(1, dt * 3.5);
    this.door.rotation.y = -this.doorAt * 1.9;
    this.windows.userData.dial.value = hutLight * (0.35 + evening * 1.5);
    this.lamp.userData.dial.value = hutLight * (1.2 + evening * 1.8);
  }
}

export const tentColor = (i) => TENT_COLORS[i].cloth;
