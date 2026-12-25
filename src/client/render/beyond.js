import { HALF, PLACES } from '../../data/map.js';
import { carve } from '../../sim/world/terrain.js';
import { rawHeight } from '../../sim/world/height.js';
import { plantTrees } from '../../sim/world/scatter.js';
import { buildGround, paintMap } from './ground.js';

// The land behind the southern edge of the map. Only the forest road goes there, round a
// bend. Nobody can follow it, but from the road block one looks straight into it.

const FIRST = [45, 128]; // the cell of the ground where it begins, see `carve`
const SIZE = [48, 30];
const TREES = [[34, 67], [93, 115]];
const SEEN_FROM = 190; // metres to the road block. The rock hides it from everywhere else.

export class Beyond {
  constructor(scene) {
    const land = carve(...FIRST, ...SIZE);
    const last = land.px.length - 1;
    const area = { x: land.px[0], z: HALF, w: land.px[last] - land.px[0], d: land.pz[last] - HALF };
    this.ground = buildGround(land, paintMap(area, rawHeight), 2, 1);
    scene.add(this.ground);
  }

  look(x, z) {
    this.ground.visible = Math.hypot(x - PLACES.road.x, z - PLACES.road.z) < SEEN_FROM;
  }
}

export const treesBeyond = () => plantTrees(...TREES, (x, z) => rawHeight(x, z) - 0.3);

// The road's height on both sides of the edge.
export const roadHeight = (world, x, z) => (z > HALF ? rawHeight(x, z) : world.height(x, z));
