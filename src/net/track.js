import { TAU } from '../sim/math.js';

const KEEP = 6;
const HOLD = 3; // ticks. Longer silence means the thing stood still.

// The last few known states of one moving thing, for drawing it smoothly a moment later.
// The first `angles` values are angles and turn the short way round.
export class Track {
  constructor(size, angles = 0) {
    this.size = size;
    this.angles = angles;
    this.ticks = new Float64Array(KEEP).fill(-1);
    this.values = new Float32Array(KEEP * size);
    this.count = 0;
    this.out = new Float32Array(size);
  }

  get newest() {
    return this.count ? this.ticks[this.count - 1] : -1;
  }

  // values: angles first, then the rest.
  push(tick, values) {
    if (tick <= this.newest) return;
    if (this.count && tick - this.newest > HOLD) this.repeatLast(tick - 2);
    this.append(tick, values);
  }

  repeatLast(tick) {
    const from = (this.count - 1) * this.size;
    this.append(tick, this.values.subarray(from, from + this.size));
  }

  append(tick, values) {
    if (this.count === KEEP) {
      this.values.copyWithin(0, this.size);
      this.ticks.copyWithin(0, 1);
      this.count--;
    }
    const at = this.count * this.size;
    for (let i = 0; i < this.size; i++) this.values[at + i] = values[i];
    if (this.count) {
      for (let i = 0; i < this.angles; i++) {
        const before = this.values[at - this.size + i];
        let d = (values[i] - before) % TAU;
        if (d > Math.PI) d -= TAU;
        if (d < -Math.PI) d += TAU;
        this.values[at + i] = before + d;
      }
    }
    this.ticks[this.count++] = tick;
  }

  // Forgets the past, for a jump to somewhere else.
  reset(tick, values) {
    this.count = 0;
    this.append(tick, values);
  }

  sample(tick) {
    const { out, size, ticks, values, count } = this;
    if (!count) return out;
    let i = count - 1;
    while (i > 0 && ticks[i - 1] > tick) i--;
    const b = i * size;
    if (i === 0 || tick >= ticks[i]) {
      for (let k = 0; k < size; k++) out[k] = values[b + k];
      return out;
    }
    const a = b - size;
    const t = Math.max(0, (tick - ticks[i - 1]) / (ticks[i] - ticks[i - 1]));
    for (let k = 0; k < size; k++) out[k] = values[a + k] + (values[b + k] - values[a + k]) * t;
    return out;
  }
}
