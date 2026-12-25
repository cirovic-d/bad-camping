import { Matrix4, Quaternion, Vector3 } from 'three';

// Bends an arm of two bones so that the wrist reaches a point.

const d = new Vector3();
const pole = new Vector3();
const upper = new Vector3();
const lower = new Vector3();
const restUp = new Vector3();
const restLow = new Vector3();
const q = new Quaternion();

export class Arm {
  constructor(up, low, wrist) {
    this.up = up;
    this.low = low;
    this.restUp = low.userData.rest.clone();
    this.restLow = wrist.clone();
    this.a = this.restUp.length();
    this.b = this.restLow.length();
  }

  // target and elbow (a direction the elbow prefers) are in the space of the arm's parent.
  reach(target, elbow) {
    const { up, low, a, b } = this;
    d.copy(target).sub(up.position);
    const dist = Math.min(Math.max(d.length(), Math.abs(a - b) + 0.02), (a + b) * 0.998);
    d.normalize();
    pole.copy(elbow).addScaledVector(d, -elbow.dot(d));
    if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0);
    pole.normalize();
    const cos = (a * a + dist * dist - b * b) / (2 * a * dist);
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    upper.copy(d).multiplyScalar(cos).addScaledVector(pole, sin);
    lower.copy(d).multiplyScalar(dist).addScaledVector(upper, -a).normalize();
    up.quaternion.setFromUnitVectors(restUp.copy(this.restUp).normalize(), upper);
    lower.applyQuaternion(q.copy(up.quaternion).invert());
    low.quaternion.setFromUnitVectors(restLow.copy(this.restLow).normalize(), lower);
  }
}

// The turn that makes a model whose axes are `x`, `y`, `z` stand the way three vectors say.
const m = new Matrix4();
export const basis = (x, y, z, out) => out.setFromRotationMatrix(m.makeBasis(x, y, z));
