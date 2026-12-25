import { CRATER } from '../../data/map.js';
import { Stage } from './stage.js';
import { Sky } from './sky.js';
import { buildGround, paintMap, VALLEY } from './ground.js';
import { Beyond, treesBeyond } from './beyond.js';
import { buildForest } from './forest.js';
import { Grass } from './grass.js';
import { buildDecor, buildRocks } from './decor.js';
import { Water } from './water.js';
import { Scenery } from './scenery.js';
import { Motes } from './motes.js';
import { Afterglow } from './afterglow.js';
import { shared } from './shared.js';
import { follow } from '../anim/ease.js';

// The whole valley on the screen: sky, ground, plants, water and buildings.

const WEATHER = { clear: [0, 0], cloudy: [0.75, 0], rain: [1, 0.35], fog: [0.35, 1] };
const pause = () => new Promise((done) => setTimeout(done, 0));

export class Landscape {
  // Builds in steps, so that the loading screen can move. onStep gets a share from 0 to 1.
  static async build(canvas, settings, world, onStep = () => {}) {
    const land = new Landscape(canvas, settings, world);
    const steps = ['addGround', 'addForest', 'addPlants', 'addBuildings'];
    for (let i = 0; i < steps.length; i++) {
      land[steps[i]]();
      onStep((i + 1) / steps.length);
      await pause();
    }
    land.applySettings(settings);
    return land;
  }

  constructor(canvas, settings, world) {
    this.world = world;
    this.stage = new Stage(canvas, settings);
    this.scene = this.stage.scene;
    this.sky = new Sky(this.scene);
    this.cover = 0;
    this.fog = 0;
    this.hush = 0; // 0 to 1: the wind holds its breath
    this.clock = 0;
    this.skyT = 9;
    this.fallen = [];
  }

  addGround() {
    const { terrain } = this.world;
    this.map = paintMap(VALLEY, (x, z) => terrain.height(x, z));
    this.scene.add(buildGround(terrain, this.map));
    this.beyond = new Beyond(this.scene);
    this.water = new Water(this.scene, this.map);
  }

  addForest() {
    // Those beyond the edge come last: a tree is felled by its place in the list.
    this.forest = buildForest(this.scene, [...this.world.trees, ...treesBeyond()]);
    this.rocks = buildRocks(this.scene, this.world.rocks);
  }

  addPlants() {
    this.decor = buildDecor(this.scene, this.world);
    this.grass = new Grass(this.scene, this.map);
    this.motes = new Motes(this.scene, this.map);
    this.afterglow = new Afterglow(this.scene, this.world);
  }

  addBuildings() {
    this.scenery = new Scenery(this.scene, this.world);
  }

  applySettings(settings) {
    this.settings = settings;
    this.stage.apply(settings);
    const { quality } = this.stage;
    this.view = quality.view * (settings.viewDistance ?? 1);
    this.grass.resize(quality);
    for (const s of [this.forest, this.rocks, this.decor]) s.last.x = 1e9;
  }

  setTreesDown(ids) {
    const next = new Set(ids);
    for (const id of this.fallen) if (!next.has(id)) this.forest.hide(id, false);
    for (const id of next) this.forest.hide(id, true);
    this.fallen = [...next];
  }

  // walkers: [{ x, y, z, r }] that push the grass aside.
  setWalkers(walkers) {
    const list = shared.uWalkers.value;
    for (let i = 0; i < list.length; i++) {
      const w = walkers[i];
      if (w) list[i].set(w.x, w.y, w.z, w.r);
      else list[i].set(0, -999, 0, 0);
    }
  }

  // s: minutes, weather, hush, hutLight, hutOpen, trophies
  update(dt, s) {
    const { stage } = this;
    this.clock += dt;
    const [cover, fog] = WEATHER[s.weather] ?? WEATHER.clear;
    this.cover = follow(this.cover, cover, s.sudden ? 1e3 : 0.25, dt);
    this.fog = follow(this.fog, fog, s.sudden ? 1e3 : 0.2, dt);
    this.hush = follow(this.hush, s.hush ?? 0, 1.2, dt);
    shared.uWind.value.z = (0.55 + this.cover * 0.65) * (1 - this.hush * 0.97);
    shared.uStrange.value = 0.5 + 0.5 * Math.sin(this.clock * 1.3);
    const minutes = s.night ? 1380 : s.minutes;
    const day = stage.setDaylight(minutes, this.cover, this.fog);
    this.skyT += dt;
    if (this.skyT > 0.1 || s.sudden) {
      this.skyT = 0;
      this.sky.update(day, this.clock);
      this.water.update(day);
      this.motes.update(day, minutes % 1440);
      this.afterglow.update(day);
    }
    this.day = day;
    this.scenery.update(dt, { hutLight: s.hutLight, open: s.hutOpen, evening: day.night });
    return day;
  }

  // Everything that depends on where the eye is. Call after the camera was placed.
  look() {
    const { camera, quality } = this.stage;
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    const [x, y, z] = [e[12], e[13], e[14]];
    const flat = Math.hypot(e[8], e[10]) || 1;
    const fx = -e[8] / flat;
    const fz = -e[10] / flat;
    this.sky.group.position.set(x, 0, z);
    this.stage.aimSun(x + fx * quality.shadowArea * 0.35, this.world.height(x, z), z + fz * quality.shadowArea * 0.35);
    const reach = this.stage.settings.shadows === false ? 0 : quality.shadowArea * 1.25;
    this.forest.update(camera, this.levels(quality.trees, this.view), reach);
    this.rocks.update(camera, [this.view * 0.6], reach);
    this.decor.update(camera, [quality.decor], reach * 0.55);
    this.grass.follow(x, z, fx, fz);
    this.beyond.look(x, z);
    this.motes.follow(x + fx * 9, y, z + fz * 9);
    this.nearCrater = Math.max(0, 1 - Math.hypot(x - CRATER.x, z - CRATER.z) / 95);
    this.afterglow.light(this.stage.lights, this.nearCrater);
    this.stage.lights.settle({ x, y, z });
  }

  levels([near, middle], far) {
    if (this.levelKey !== far) {
      this.levelKey = far;
      this.treeLevels = [near, Math.min(middle, far), far];
    }
    return this.treeLevels;
  }

  render(dt, overlay) {
    this.stage.render(dt, overlay);
  }
}
