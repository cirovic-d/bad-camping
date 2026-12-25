import { treeGeometry, TREE_VARIANTS } from '../../models/trees.js';
import { TREE_KINDS } from '../../sim/world/scatter.js';
import { worldMaterial } from './material.js';
import { ScatterView } from './scatter.js';

// All the trees of the map, straight from the rules' own list.
export function buildForest(scene, trees) {
  const leafy = worldMaterial({ wind: true, leafy: true });
  const soft = worldMaterial({ wind: true, leafy: true, soft: true });
  const bare = worldMaterial({});
  const odd = worldMaterial({ wind: true, glow: true });
  const kinds = [];
  TREE_KINDS.forEach((name, kind) => {
    const material = name === 'dead' ? bare : name === 'strange' ? odd : leafy;
    for (let v = 0; v < TREE_VARIANTS; v++) {
      kinds.push({ shapes: [0, 1, 2].map((detail) => treeGeometry(kind, v, detail)), material, near: material === leafy ? soft : null, shadow: true });
    }
  });
  const things = trees.map((t) => ({
    kind: t.kind * TREE_VARIANTS + (t.variant < 0.5 ? 0 : 1), x: t.x, y: t.y, z: t.z, yaw: t.yaw, s: t.s, sy: 0.9 + ((t.variant * 7.3) % 1) * 0.25,
  }));
  return new ScatterView(scene, kinds, things);
}
