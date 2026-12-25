import { Group, Vector3 } from 'three';
import { PLACES } from '../../data/map.js';
import { Particles } from '../effects/particles.js';
import { Bursts } from '../effects/bursts.js';
import { AnimalsView } from '../views/animals.js';
import { CampersView } from '../views/campers.js';
import { CampLife } from '../views/camplife.js';
import { ease, follow } from '../anim/ease.js';

// The camp while nobody plays: early morning behind the main menu, the evening before the
// trip behind the lobby. Coordinates are relative to the fire.

export const VIEWS = {
  menu: { minutes: 418, weather: 'clear', eye: [-6.7, 1.6, 2.6], look: [5, 2.75, -0.2], fov: 58, sway: 1, fire: 1, tents: 4 },
  lobby: { minutes: 1194, weather: 'clear', eye: [0.1, 1.95, 6.1], look: [0.5, 0.95, -2.4], fov: 50, sway: 0.45, fire: 1, tents: 1 },
};
// Where the party sits: round the fire, all faces toward whoever looks on.
export const SEATS = [[-1.02, -2.6], [1.08, -2.57], [-1.88, -2.08], [1.92, -2.02]];
// Animals cross behind the tents or right through the camp: [from, to]
const WALKS = [
  { type: 'deer', from: [24, -13], to: [-20, -15], speed: 1.5 },
  { type: 'fox', from: [17, 1.5], to: [-15, -11], speed: 1.9 },
  { type: 'rabbit', from: [9, 7.5], to: [-13, -4], speed: 1.7 },
  { type: 'boar', from: [-17, -13], to: [23, -11], speed: 1.3 },
  { type: 'pheasant', from: [12, 3], to: [-9, -13], speed: 0.9 },
];
const at = new Vector3();
const from = new Vector3();

export class MenuScene {
  constructor(land, settings) {
    this.land = land;
    this.layer = new Group();
    land.scene.add(this.layer);
    const { world } = land;
    this.particles = new Particles(this.layer, world);
    this.bursts = new Bursts(this.particles, settings);
    this.animals = new AnimalsView(this.layer, world);
    this.crowd = new CampersView(this.layer, world);
    this.camp = new CampLife(this.layer, world, this.bursts, land.scenery.bulbs);
    this.mirror = { animals: new Map() };
    this.t = 0;
    this.wait = 5;
    this.walk = 0;
    this.view = null;
    this.party = [];
    this.loud = () => 0;
    this.close = 0; // 1: the camera sits right in front of one camper
    this.closeTo = null;
    land.setTreesDown([]);
    land.scenery.showRoad(0);
  }

  // name: 'menu' or 'lobby'
  show(name) {
    if (this.name === name) return;
    this.name = name;
    this.view = VIEWS[name];
    this.sudden = true;
    this.mirror.animals.clear();
    this.wait = 4;
    this.land.scenery.showTents(name === 'menu' ? 4 : Math.max(1, this.party.length));
  }

  // players: [{ id, look, online }], in the order of their tents
  setParty(players) {
    // Whoever sat there before is already in view.
    this.party = players.map((p, i) => ({ ...p, seen: this.party[i]?.id === p.id ? this.party[i].seen : 0 }));
    this.crowd.setLooks(players, -1);
    if (this.name === 'lobby') this.land.scenery.showTents(Math.max(1, players.length));
  }

  update(dt) {
    this.t += dt;
    const { land, view } = this;
    const { camera } = land.stage;
    this.frameIn(dt, camera, view);
    camera.updateMatrixWorld();
    const night = land.day?.night ?? 0;
    this.camp.update(dt, { lit: view.fire > 0, evening: ease(0.2, 0.7, night), far: 8, stage: land.stage, calm: this.name === 'lobby', soft: (this.name === 'lobby' ? 0.72 : 1) * (1 - this.close * 0.72) });
    this.party.forEach((p, i) => this.sit(dt, i, p));
    this.wander(dt);
    this.animals.update(dt, this.mirror, camera.position);
    this.particles.update(dt);
    land.setWalkers([]);
    land.update(dt, { minutes: view.minutes, weather: view.weather, hush: 0, hutLight: 1, hutOpen: true, sudden: this.sudden });
    land.look();
    this.sudden = false;
  }

  // Face to face with the camper in seat closeTo, a little to the side of the fire.
  moveClose(camera, x, y, z) {
    if (this.closeTo !== null) this.seat = SEATS[this.closeTo];
    const [sx, sz] = this.seat;
    const k = this.close * this.close * (3 - 2 * this.close);
    const long = Math.hypot(sx, sz);
    const [ax, az] = [-sx / long, -sz / long];
    camera.position.lerp(from.set(x + sx + ax * 2.05 + az * 0.7, y + 1.3, z + sz + az * 2.05 - ax * 0.7), k);
    at.lerp(from.set(x + sx - az * 0.62, y + 0.92, z + sz + ax * 0.62), k);
  }

  // Where somebody's name goes, or null.
  headOf(i, out) {
    const p = this.party[i];
    if (!p) return null;
    const [sx, sz] = SEATS[i];
    const { x, z } = PLACES.camp;
    return out.set(x + sx, this.land.world.height(x + sx, z + sz) + 1.35, z + sz);
  }

  frameIn(dt, camera, view) {
    const { x, z } = PLACES.camp;
    const y = this.land.world.height(x, z);
    const { t } = this;
    const k = view.sway;
    camera.rotation.order = 'YXZ';
    camera.position.set(x + view.eye[0] + Math.sin(t * 0.13) * 0.34 * k, y + view.eye[1] + Math.sin(t * 0.21 + 1) * 0.09 * k, z + view.eye[2] + Math.cos(t * 0.11) * 0.22 * k);
    at.set(x + view.look[0] + Math.sin(t * 0.1 + 2) * 0.5 * k, y + view.look[1] + Math.sin(t * 0.17) * 0.12 * k, z + view.look[2]);
    this.close = follow(this.close, this.closeTo === null ? 0 : 1, 4, dt);
    if (this.close > 0.01) this.moveClose(camera, x, y, z);
    camera.lookAt(at);
    // Narrow windows see as much to the sides as wide ones.
    const fov = camera.aspect < 1.6 ? (2 * Math.atan((Math.tan((view.fov * Math.PI) / 360) * 1.6) / camera.aspect) * 180) / Math.PI : view.fov;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  sit(dt, i, p) {
    const here = this.name === 'lobby';
    const { x, z } = PLACES.camp;
    const [sx, sz] = SEATS[i];
    const px = x + sx;
    const pz = z + sz;
    p.seen = follow(p.seen ?? 0, 1, 3, dt);
    // Everyone looks at the fire, at a friend, or at whoever came last.
    const turn = Math.sin(this.t * 0.23 + i * 2.4) * 0.5 + Math.sin(this.t * 0.61 + i) * 0.12;
    this.crowd.update(dt, i, {
      x: px, y: this.land.world.height(px, pz) - 0.02 - (1 - p.seen) * 0.9, z: pz, yaw: Math.atan2(sx, sz), pitch: -0.12 + Math.sin(this.t * 0.31 + i * 1.7) * 0.1, headTurn: turn, visible: here, sitting: true, state: 'up',
      speed: 0, forward: 1, ground: true, crouch: false, loud: this.loud(i), scared: 0, asleep: false, limp: null,
    });
  }

  wander(dt) {
    if (this.name !== 'menu') return;
    const a = this.mirror.animals.get(1);
    if (!a) {
      this.wait -= dt;
      if (this.wait <= 0) this.sendOne();
      return;
    }
    const { x, z } = PLACES.camp;
    const { to, speed } = a.walk;
    const dx = x + to[0] - a.x;
    const dz = z + to[1] - a.z;
    const left = Math.hypot(dx, dz);
    // Half way it notices that somebody is watching.
    const half = left / a.long;
    const stops = half < 0.55 && a.stare > 0;
    if (stops) a.stare -= dt;
    a.state = stops ? 'alert' : 'walk';
    a.speed = follow(a.speed, stops ? 0 : speed, 4, dt);
    a.yaw = Math.atan2(-dx, -dz);
    a.x += (dx / left) * a.speed * dt;
    a.z += (dz / left) * a.speed * dt;
    a.y = this.land.world.height(a.x, a.z);
    if (left > 0.6) return;
    this.mirror.animals.delete(1);
    this.wait = 14 + Math.random() * 16;
  }

  sendOne() {
    const walk = WALKS[this.walk++ % WALKS.length];
    const { x, z } = PLACES.camp;
    const [fx, fz] = walk.from;
    this.mirror.animals.set(1, {
      id: 1, type: walk.type, size: 1, look: this.walk * 37, x: x + fx, y: this.land.world.height(x + fx, z + fz), z: z + fz, yaw: Math.atan2(fx - walk.to[0], fz - walk.to[1]), state: 'walk', speed: walk.speed, gone: false,
      walk, long: Math.hypot(walk.to[0] - fx, walk.to[1] - fz), stare: 2.6,
    });
  }

  dispose() {
    this.land.scene.remove(this.layer);
  }
}
