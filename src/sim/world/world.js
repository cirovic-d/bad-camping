import { PLACES, LAKE, SWAMP, HALF } from '../../data/map.js';
import { LAYOUT, TENT_SPOTS, TENT_CHEST, TENT_COOLER, BAIT_SPOTS } from '../../data/layout.js';
import { PROPS } from '../../data/props.js';
import { Terrain } from './terrain.js';
import { Colliders } from './colliders.js';
import { scatterTrees, scatterRocks, scatterLogs, forestDensity } from './scatter.js';
import { basinDistance, borderRise } from './height.js';
import { trailAt } from './trails.js';

let shared = null;

// Terrain and scatter never change, so every world in the process shares one copy.
function sharedGround() {
  if (!shared) {
    const terrain = new Terrain();
    shared = { terrain, trees: scatterTrees(terrain), rocks: scatterRocks(terrain), logs: scatterLogs(terrain) };
  }
  return shared;
}

export const NO_WATER = -1000;

const near = (basin, x, z) => Math.abs(x - basin.x) < basin.rx * 1.6 && Math.abs(z - basin.z) < basin.rz * 1.6;

export function waterLevel(x, z) {
  if (near(LAKE, x, z) && basinDistance(LAKE, x, z) < 1.12) return LAKE.level;
  if (near(SWAMP, x, z) && basinDistance(SWAMP, x, z) < 1.3) return SWAMP.level;
  return NO_WATER;
}

// Turns a point in a prop's own space into the world.
export function toWorld(origin, lx, lz) {
  const s = origin.s ?? 1;
  const c = Math.cos(origin.yaw ?? 0) * s;
  const n = Math.sin(origin.yaw ?? 0) * s;
  return { x: origin.x + lx * c + lz * n, z: origin.z - lx * n + lz * c };
}

// The static world plus the switches that change during a game: tents, the hut door,
// fallen trees and the road block.
export class World {
  constructor() {
    const ground = sharedGround();
    this.terrain = ground.terrain;
    this.trees = ground.trees;
    this.rocks = ground.rocks;
    this.logs = ground.logs;
    this.colliders = new Colliders();
    this.props = [];
    this.tents = [];
    this.treeColliders = [];
    this.beast = { on: false, x: 0, z: 0, r: 0, y0: 0, y1: 0 }; // the creature takes up room too
    this.addPlaces();
    this.addTents();
    this.addScatter();
  }

  addPlaces() {
    for (const id in LAYOUT) {
      const place = PLACES[id];
      for (const item of LAYOUT[id]) {
        const x = place.x + item.x;
        const z = place.z + item.z;
        const y = item.y ?? this.terrain.height(x, z);
        const prop = { p: item.p, place: id, x, y, z, yaw: item.yaw ?? 0, s: item.s ?? 1 };
        this.props.push(prop);
        const solids = this.addSolids(prop, PROPS[item.p]);
        if (item.p === 'hut') this.hut = prop;
        if (item.p === 'roadblock') this.roadSolids = solids;
      }
    }
    this.door = this.addShape(this.hut, PROPS.hut.door.box, null, 'wood', 'door');
  }

  addTents() {
    TENT_SPOTS.forEach((spot, i) => {
      const x = PLACES.camp.x + spot.x;
      const z = PLACES.camp.z + spot.z;
      const tent = { index: i, x, z, y: this.terrain.height(x, z), yaw: spot.yaw, s: 1, solids: [] };
      const chest = toWorld(tent, TENT_CHEST.x, TENT_CHEST.z);
      const cooler = toWorld(tent, TENT_COOLER.x, TENT_COOLER.z);
      tent.chest = { ...chest, y: this.terrain.height(chest.x, chest.z), yaw: spot.yaw + TENT_CHEST.yaw };
      tent.cooler = { ...cooler, y: this.terrain.height(cooler.x, cooler.z), yaw: spot.yaw + TENT_COOLER.yaw };
      tent.solids.push(...this.addSolids(tent, PROPS.tent), ...this.addSolids(tent.chest, PROPS.chest));
      tent.solids.push(...this.addSolids(tent.cooler, PROPS.cooler));
      this.tents.push(tent);
      this.setTent(i, false);
    });
  }

  addScatter() {
    for (const t of this.trees) {
      const col = this.colliders.addCylinder({ x: t.x, z: t.z, r: t.r, y0: t.y - 1, y1: t.y + 9, tag: 'tree' });
      col.tree = t.id;
      this.treeColliders.push(col);
    }
    for (const r of this.rocks) {
      this.colliders.addCylinder({ x: r.x, z: r.z, r: r.s * 0.92, y0: r.y - 1, y1: r.y + r.s * 0.95, mat: 'rock' });
    }
    for (const l of this.logs) this.addSolids(l, PROPS.fallenlog);
  }

  addSolids(origin, def) {
    return def.solid.map((shape) => this.addShape(origin, shape.box, shape.cyl, def.mat));
  }

  addShape(origin, box, cyl, mat, tag = null) {
    const s = origin.s ?? 1;
    const [lx, lz] = box ?? cyl;
    const at = toWorld(origin, lx, lz);
    if (cyl) {
      const [, , r, y0, y1] = cyl;
      return this.colliders.addCylinder({ ...at, r: r * s, y0: origin.y + y0 * s, y1: origin.y + y1 * s, mat, tag });
    }
    const [, , hx, hz, y0, y1, yaw = 0] = box;
    return this.colliders.addBox({
      ...at, hx: hx * s, hz: hz * s, yaw: (origin.yaw ?? 0) + yaw, y0: origin.y + y0 * s, y1: origin.y + y1 * s, mat, tag,
    });
  }

  setTent(index, up) {
    for (const col of this.tents[index].solids) col.on = up;
  }

  baitSpot(id) {
    const place = PLACES[id];
    const spot = BAIT_SPOTS[id];
    const prop = this.props.find((p) => p.place === id);
    // Spots inside turned buildings turn with them.
    const at = id === 'tower' || id === 'ruin' || id === 'giant' || id === 'wreck'
      ? toWorld({ x: place.x, z: place.z, yaw: prop.yaw }, spot.x, spot.z)
      : { x: place.x + spot.x, z: place.z + spot.z };
    const base = id === 'jetty' || id === 'boat' ? prop.y : this.terrain.height(at.x, at.z);
    const exit = spot.exit && { x: place.x + spot.exit.x, z: place.z + spot.exit.z };
    return { x: at.x, y: base + spot.y, z: at.z, r: spot.r, exit };
  }

  height(x, z) {
    return this.terrain.height(x, z);
  }

  waterDepth(x, z) {
    const level = waterLevel(x, z);
    return level === NO_WATER ? 0 : Math.max(0, level - this.terrain.height(x, z));
  }

  surfaceAt(x, z, y) {
    if (Math.abs(x) > HALF || Math.abs(z) > HALF) return 'rock';
    if (y < waterLevel(x, z) - 0.04) return 'water';
    if (borderRise(x, z) > 4) return 'rock';
    if (trailAt(x, z) > 0.45) return 'dirt';
    return forestDensity(x, z) > 0.42 ? 'leaves' : 'grass';
  }
}
