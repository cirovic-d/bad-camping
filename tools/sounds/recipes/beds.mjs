import { bend, cut, fade, highpass, lay, lowpass, reverse, silence } from '../dsp.mjs';
import { source } from '../cook.mjs';
import { DRUMS, Tape, bottle, horn, key } from '../band.mjs';

// Long sounds that go round: the air of the valley at every hour, water, fire and worse.

// Pieces of long recordings, both sides, laid over one another.
// [recording, from, gain, { lp, hp, rate }]
const air = (seconds, ...layers) => () => {
  const tape = new Tape(0.1);
  return tape.each((_, side) => {
    const out = silence(seconds);
    for (const [id, from, gain = 1, { lp, hp, rate = 1 } = {}] of layers) {
      let part = bend(cut(source(id, side), from, from + seconds * rate + 0.1), rate);
      if (lp) part = lowpass(part, lp);
      if (hp) part = highpass(part, hp);
      lay(out, part, 0, gain);
    }
    return out;
  });
};

function crater() {
  const tape = new Tape(30);
  for (let t = 0, i = 0; t < 26; t += 4.4, i++) {
    tape.add(bottle(key('F1') + [0, 1, 0, 6, 0, 1][i % 6], 7), t, 0.5, i % 2 ? 0.5 : -0.5);
    tape.add(horn(key('F1') - 5, 6), t + 1.5, 0.5, i % 2 ? -0.5 : 0.5);
    tape.add(fade(reverse(bend(cut(source('0040'), 0.1, 2.4), 0.45)), 2, 0.4), t + 0.7, 1.6, Math.sin(i * 2.1) * 0.8);
  }
  return tape.room(0.4, 2);
}

function belly() {
  const tape = new Tape(24);
  const beat = cut(source('0218'), 0.02, 0.62);
  for (let t = 0; t < 23; t += 0.98) tape.add(lowpass(bend(beat, 0.8), 200), t, 1.4);
  const parts = [['1280', 0, 2.2], ['3177', 0.1, 3], ['0150', 5.4, 7], ['3178', 0.2, 1.9], ['1281', 0, 0.8], ['0150', 11.5, 13.2], ['1280', 0.1, 2]];
  parts.forEach(([id, from, to], i) => tape.add(lowpass(bend(cut(source(id), from, to), 0.62), 1300), i * 3.3 + 0.4, 0.5, Math.sin(i * 1.7) * 0.6));
  return tape.room(0.3, 0.7);
}

function rumble() {
  const tape = new Tape(9);
  tape.add(lowpass(bend(cut(source('1441'), 62, 66), 0.44), 340), 0, 1.6);
  tape.add(lowpass(bend(cut(source('0580'), 1, 6), 0.55), 700), 0, 1);
  for (let i = 0; i < 26; i++) tape.add(DRUMS.body(i, 0.7 + (i % 4) * 0.1), i * 0.34, 0.4 + (i % 3) * 0.15, Math.sin(i * 2.4) * 0.6);
  return tape;
}

export const BEDS = {
  bed_dawn: { loud: 0.055, wide: true, make: [air(44, ['0222', 12, 1], ['0904', 60, 0.5]), air(44, ['0222', 80, 1], ['0904', 110, 0.5])] },
  bed_day: { loud: 0.05, wide: true, make: [air(44, ['3085', 4, 1], ['0904', 40, 1]), air(44, ['3085', 50, 1], ['0904', 150, 1]), air(44, ['0100', 6, 3], ['0904', 90, 0.8])] },
  bed_dusk: { loud: 0.045, wide: true, make: [air(34, ['1020', 1, 0.25], ['0905', 80, 1.6], ['0315', 4, 0.12])] },
  bed_night: { loud: 0.045, wide: true, make: [air(28, ['0555', 0.6, 1], ['0315', 40, 0.08]), air(28, ['0555', 0.6, 0.9, { rate: 0.94 }], ['1020', 3, 0.06])] },
  wind: { loud: 0.055, wide: true, make: [air(40, ['0904', 62, 1, { lp: 5200 }], ['0659', 10, 1]), air(40, ['0904', 170, 1, { lp: 5200 }], ['0659', 62, 1])] },
  wind_creak: { loud: 0.05, wide: true, make: [air(40, ['1051', 18, 1, { lp: 4600 }])] },
  rain: { loud: 0.06, wide: true, make: [air(36, ['0820', 60, 0.6], ['0124', 1, 1])] },
  lake: { loud: 0.05, make: [air(38, ['0691', 60, 1, { lp: 3600 }], ['0823', 20, 0.18, { lp: 900 }])] },
  swamp: { loud: 0.05, make: [air(34, ['0997', 1, 1], ['0691', 10, 0.4, { lp: 1200 }])] },
  fire: { loud: 0.05, make: [air(36, ['0030', 6, 1.6], ['0031', 6, 1.2]), air(34, ['0987', 2, 1])] },
  sizzle: { loud: 0.07, make: [air(16, ['0314', 2.2, 1], ['0144', 0.5, 0.25, { rate: 0.7 }])] },
  flies: { loud: 0.07, make: [air(30, ['0822', 8, 1])] },
  crater: { loud: 0.09, wide: true, make: crater },
  belly: { loud: 0.1, make: belly },
  ridge: { loud: 0.13, make: rumble },
};
