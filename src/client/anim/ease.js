// Small helpers for motion.

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const ease = (a, b, v) => smooth(clamp01((v - a) / (b - a)));
export const wave = (t) => Math.sin(t * Math.PI * 2);

// Moves a value toward another, the same at any frame rate.
export const follow = (from, to, rate, dt) => to + (from - to) * Math.exp(-rate * dt);

export function followAngle(from, to, rate, dt) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d * (1 - Math.exp(-rate * dt));
}

// A quick rise and a slow fall after a moment `t` seconds ago.
export const bump = (t, up, down) => (t < 0 ? 0 : t < up ? smooth(t / up) : t < up + down ? 1 - smooth((t - up) / down) : 0);

// Something that is pulled to a place and overshoots.
export class Spring {
  constructor(stiff = 120, drag = 12, at = 0) {
    this.stiff = stiff;
    this.drag = drag;
    this.at = at;
    this.v = 0;
  }

  update(to, dt) {
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = Math.min(dt, 0.1) / steps;
    for (let i = 0; i < steps; i++) {
      this.v += ((to - this.at) * this.stiff - this.v * this.drag) * h;
      this.at += this.v * h;
    }
    return this.at;
  }

  kick(v) {
    this.v += v;
  }
}
