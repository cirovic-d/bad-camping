import { Bone, Matrix4, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { Mesher } from './mesher.js';

// A creature is one mesh hung on a few bones. A spec has
//   bones: { name: [parent or null, [x, y, z] of the joint in the model] }
//   draw(m, b, look): draws the resting pose, facing +z, with b.name as bone numbers

const cache = new Map();

export function buildRig(key, spec, look = null) {
  if (cache.has(key)) return cache.get(key);
  const bones = { ...spec.bones };
  const names = Object.keys(bones);
  const b = Object.fromEntries(names.map((n, i) => [n, i]));
  const m = new Mesher(spec.seed ?? 11);
  // Bones that only the drawing knows of: lid0, lid1 and so on, one for every eye that blinks.
  m.joint = (kind, parent, at) => {
    const name = `${kind}${names.filter((n) => n.startsWith(kind)).length}`;
    bones[name] = [names[parent], at, 0.02];
    return names.push(name) - 1;
  };
  spec.draw(m, b, look);
  const geometry = m.build({ skinned: true });
  const n = geometry.attributes.position.count;
  if (!geometry.attributes.aGlow) geometry.setAttribute('aGlow', new geometry.attributes.position.constructor(new Float32Array(n), 1));
  geometry.computeBoundingSphere();
  const rig = { spec, bones, names, geometry, radius: geometry.boundingSphere.radius, center: geometry.boundingSphere.center.clone(), limbs: spec.limbs ?? {} };
  cache.set(key, rig);
  return rig;
}

// One living copy: its own bones, the shared shape.
export function spawnRig(rig, material) {
  const { names } = rig;
  const bones = names.map(() => new Bone());
  const at = {};
  names.forEach((name, i) => {
    const [parent, p] = rig.bones[name];
    const from = parent ? rig.bones[parent][1] : [0, 0, 0];
    bones[i].position.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]);
    bones[i].userData.rest = bones[i].position.clone();
    bones[i].rotation.order = 'YXZ';
    if (parent) bones[names.indexOf(parent)].add(bones[i]);
    at[name] = bones[i];
  });
  const mesh = new SkinnedMesh(rig.geometry, material);
  names.forEach((name, i) => {
    if (!rig.bones[name][0]) mesh.add(bones[i]);
  });
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(bones));
  // Only now, or the skeleton would take the small size for the full one.
  names.forEach((name, i) => bones[i].scale.setScalar(rig.bones[name][2] ?? 1));
  mesh.boundingSphere = new Sphere(rig.center.clone(), rig.radius * 1.7);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, bones: at, rig };
}

export const mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const flip = ([x, y, z]) => [-x, y, z];

// A two-part leg with a knee. name and `${name}2` are its bones.
export function drawLeg(m, b, name, { hip, knee, foot, r, color, low = color, sides = 6 }) {
  const up = b[name];
  const down = b[`${name}2`];
  m.color(color, 0.07).loft([
    { p: [hip[0] * 0.72, hip[1] + r[0] * 0.95, hip[2]], r: r[0] * 0.5, bone: [up, 0, 0] }, { p: hip, r: r[0], bone: [up, 0, 0] }, { p: mid(hip, knee), r: (r[0] + r[1]) * 0.52, bone: [up, 0, 0] }, { p: knee, r: r[1], bone: [up, down, 0.5] }, { p: mid(knee, foot), r: (r[1] + r[2]) * 0.48, bone: [down, 0, 0], c: low }, { p: foot, r: r[2], bone: [down, 0, 0], c: low },
  ], { sides, rough: 0.06, ref: [0, 0, 1] });
  m.bone(down);
}

// Swings a chain of loose ends: ears, tails, and every limb of something dead. Each end is a
// point in the world that is pulled down by its weight and back by its stiffness.
const pivot = new Vector3();
const rest = new Vector3();
const dir = new Vector3();
const down = new Vector3();
const inverse = new Matrix4();

export class Loose {
  // limbs: { boneName: { tip: [x, y, z] from the joint in the resting pose, stiff, drag, limit } }
  constructor(rig, limbs) {
    this.limbs = Object.entries(limbs).map(([name, l]) => ({
      bone: rig.bones[name], tip: new Vector3(...l.tip), long: Math.hypot(...l.tip), stiff: l.stiff ?? 60, drag: l.drag ?? 5, weight: l.weight ?? 9.8, limit: l.limit ?? 1.2,
      p: new Vector3(), v: new Vector3(), fresh: true,
    }));
  }

  // Call after the parents of the limbs were posed. ground(x, z) keeps ends out of the earth.
  update(dt, { stiff = 1, ground = null } = {}) {
    const step = Math.min(dt, 1 / 20);
    for (const l of this.limbs) {
      const { bone } = l;
      bone.parent.updateWorldMatrix(true, false);
      pivot.copy(bone.position).applyMatrix4(bone.parent.matrixWorld);
      const scale = bone.parent.matrixWorld.getMaxScaleOnAxis();
      rest.copy(l.tip).transformDirection(bone.parent.matrixWorld).multiplyScalar(l.long * scale).add(pivot);
      if (l.fresh || l.p.distanceToSquared(rest) > 9) {
        l.p.copy(rest);
        l.v.set(0, 0, 0);
        l.fresh = false;
      }
      l.v.addScaledVector(dir.copy(rest).sub(l.p), l.stiff * stiff * step);
      l.v.y -= l.weight * step;
      l.v.multiplyScalar(Math.exp(-l.drag * step));
      l.p.addScaledVector(l.v, step);
      this.keepInReach(l, scale, ground);
      this.point(l);
    }
  }

  keepInReach(l, scale, ground) {
    if (ground) {
      const y = ground(l.p.x, l.p.z) + 0.03;
      if (l.p.y < y) {
        l.p.y = y;
        l.v.multiplyScalar(0.5);
      }
    }
    dir.copy(l.p).sub(pivot);
    down.copy(rest).sub(pivot).normalize();
    const long = dir.length() || 1;
    dir.divideScalar(long);
    const cos = dir.dot(down);
    const least = Math.cos(l.limit);
    if (cos < least) {
      dir.addScaledVector(down, -cos).normalize().multiplyScalar(Math.sin(l.limit)).addScaledVector(down, least);
      l.v.multiplyScalar(0.8);
    }
    l.p.copy(pivot).addScaledVector(dir, l.long * scale);
  }

  point(l) {
    const { bone } = l;
    dir.copy(l.p).sub(pivot).normalize();
    // Into the parent's space, where the resting direction is known.
    down.copy(dir).applyMatrix4(inverse.copy(bone.parent.matrixWorld).setPosition(0, 0, 0).invert()).normalize();
    bone.quaternion.setFromUnitVectors(rest.copy(l.tip).normalize(), down);
  }

  forget() {
    for (const l of this.limbs) l.fresh = true;
  }
}
