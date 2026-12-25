import { newBody, copyBody, stepBody, moveMods } from '../sim/movement.js';

const MAX_HISTORY = 90;
const CLOSE_ENOUGH = 0.03; // metres
const TELEPORT = 4;

// Moves the own body at once and corrects it when the host disagrees.
export class Predictor {
  constructor(world) {
    this.world = world;
    this.body = newBody(0, 0, 0);
    this.before = newBody(0, 0, 0);
    this.mods = moveMods();
    this.history = [];
    this.error = { x: 0, y: 0, z: 0 }; // what is still being smoothed away
    this.warp = -1;
    this.corrections = 0;
  }

  step(input) {
    copyBody(this.body, this.before);
    if (this.mods.mode === 'none') return;
    stepBody(this.body, input, this.mods, this.world);
    this.history.push({ input, x: this.body.x, y: this.body.y, z: this.body.z });
    if (this.history.length > MAX_HISTORY) this.history.shift();
  }

  // own: what the host says about the body after input `seq`. Returns true after a jump.
  correct(own) {
    const { history, body } = this;
    const jumped = this.warp >= 0 && own.warp !== this.warp;
    this.warp = own.warp;
    Object.assign(this.mods, own.mods);
    let at = null;
    while (history.length && history[0].input.seq <= own.seq) at = history.shift();
    if (this.mods.mode === 'none' || jumped) {
      history.length = 0;
      Object.assign(body, own.body);
      copyBody(body, this.before);
      this.clearError();
      return jumped;
    }
    if (at && Math.hypot(at.x - own.body.x, at.y - own.body.y, at.z - own.body.z) < CLOSE_ENOUGH) return false;
    if (!at && history.length) return false; // nothing new to compare with
    this.replay(own);
    return false;
  }

  replay(own) {
    const { history, body, before, error } = this;
    const { x, y, z } = body;
    Object.assign(body, own.body);
    copyBody(body, before);
    for (const h of history) {
      copyBody(body, before);
      stepBody(body, h.input, this.mods, this.world);
      h.x = body.x;
      h.y = body.y;
      h.z = body.z;
    }
    const d = Math.hypot(x - body.x, y - body.y, z - body.z);
    if (d > TELEPORT) return this.clearError();
    if (d > CLOSE_ENOUGH) this.corrections++;
    error.x += x - body.x;
    error.y += y - body.y;
    error.z += z - body.z;
  }

  clearError() {
    this.error.x = this.error.y = this.error.z = 0;
  }

  // Lets the visible error fade. Call once per drawn frame.
  settle(dt) {
    const k = Math.exp(-dt * 11);
    this.error.x *= k;
    this.error.y *= k;
    this.error.z *= k;
  }

  // Where the feet are drawn, `alpha` of the way from the last tick to this one.
  view(alpha, out) {
    const { before, body, error } = this;
    out.x = before.x + (body.x - before.x) * alpha + error.x;
    out.y = before.y + (body.y - before.y) * alpha + error.y;
    out.z = before.z + (body.z - before.z) * alpha + error.z;
    return out;
  }
}
