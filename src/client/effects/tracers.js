import { BoxGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';

// Bullets as short streaks of light that race to where they hit.

const MAX = 40;
const SPEED = 260;
const from = new Vector3();
const dir = new Vector3();
const at = new Vector3();
const scale = new Vector3();
const forward = new Vector3(0, 0, 1);
const q = new Quaternion();
const m = new Matrix4();

export class Tracers {
  constructor(scene) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xfff0b8, toneMapped: false }), MAX);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.list = [];
  }

  add(x, y, z, tx, ty, tz) {
    const long = Math.hypot(tx - x, ty - y, tz - z);
    if (long < 2) return;
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ x, y, z, dx: (tx - x) / long, dy: (ty - y) / long, dz: (tz - z) / long, long, t: 0 });
  }

  update(dt) {
    let n = 0;
    this.list = this.list.filter((s) => {
      const head = Math.min(s.long, 1 + s.t * SPEED);
      const tail = Math.max(0, head - 5.5);
      s.t += dt;
      if (tail >= s.long - 0.6) return false;
      const mid = (head + tail) / 2;
      dir.set(s.dx, s.dy, s.dz);
      at.copy(from.set(s.x, s.y, s.z)).addScaledVector(dir, mid);
      m.compose(at, q.setFromUnitVectors(forward, dir), scale.set(0.014, 0.014, head - tail));
      m.toArray(this.mesh.instanceMatrix.array, n++ * 16);
      return true;
    });
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
