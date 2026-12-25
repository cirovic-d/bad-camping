import { TICK_RATE } from '../config.js';

const STEP = 1000 / TICK_RATE;
const MAX_CATCH_UP = 12; // ticks. After a long freeze time is lost instead of fast-forwarded.

// Calls `tick` 30 times a second on a fixed schedule. It may be pumped from anywhere: from
// the drawing loop while the page is visible, and from a worker when it is not, because
// browsers slow both timers and drawing in hidden tabs down to a crawl.
export class TickClock {
  constructor(tick, now = () => performance.now()) {
    this.tick = tick;
    this.now = now;
    this.next = now();
    this.busy = false;
    this.resting = null; // a question: does time stand still now?
  }

  pump() {
    if (this.busy) return;
    const now = this.now();
    if (this.resting?.()) {
      this.next = now + STEP;
      return;
    }
    this.busy = true;
    if (now - this.next > STEP * MAX_CATCH_UP) this.next = now - STEP;
    // One bad tick must not stop the clock for everybody.
    try {
      while (this.next <= now) {
        this.next += STEP;
        this.tick();
      }
    } finally {
      this.busy = false;
    }
  }

  // How far the moment lies between the last tick and the next one, from 0 to 1.
  alpha() {
    return Math.max(0, Math.min(1, 1 - (this.next - this.now()) / STEP));
  }
}

// A worker that does nothing but call back, even in a hidden tab.
export function startWorkerPump(onBeat) {
  const code = `setInterval(() => postMessage(0), ${STEP / 2});`;
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.onmessage = onBeat;
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
}
