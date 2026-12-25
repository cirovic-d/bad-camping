// The forest answers: a few late, dull copies from different sides. Made of delays only.

// [seconds later, how loud, side from -1 to 1]
export const FOREST = { taps: [[0.17, 0.34, -0.7], [0.31, 0.27, 0.8], [0.52, 0.2, -0.3], [0.83, 0.14, 0.55], [1.27, 0.09, -0.85], [1.9, 0.05, 0.2]], dull: 1900, again: 0.18 };
export const CLOSE = { taps: [[0.043, 0.12, -0.5], [0.079, 0.1, 0.6], [0.131, 0.075, -0.2], [0.227, 0.05, 0.4]], dull: 3200, again: 0 };

export function echoes(ctx, out, { taps, dull, again }) {
  const input = ctx.createGain();
  for (const [time, loud, side] of taps) {
    const delay = ctx.createDelay(2.5);
    delay.delayTime.value = time;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = dull * (1.25 - time * 0.4);
    const gain = ctx.createGain();
    gain.gain.value = loud;
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    input.connect(delay).connect(filter).connect(gain).connect(pan).connect(out);
    if (!again) continue;
    const back = ctx.createGain();
    back.gain.value = again;
    filter.connect(back).connect(delay);
  }
  return input;
}
