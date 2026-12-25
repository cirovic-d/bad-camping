import { bend, cut, drive, fade, highpass, lay, lowpass, reverse, RATE, silence } from '../dsp.mjs';
import { source } from '../cook.mjs';
import { DRUMS, Tape, bottle, guitar, horn, key, read, sanza } from '../band.mjs';

// All music of the game. A slow, slightly crooked camp fire waltz, and drums for bad evenings.

const CHORDS = {
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'], F: ['F2', 'F3', 'A3', 'C4', 'F4'], C: ['C3', 'G3', 'C4', 'E4', 'G4'], E: ['E2', 'E3', 'G#3', 'B3', 'E4'],
  Dm: ['D3', 'A3', 'D4', 'F4', 'A4'], G: ['G2', 'D3', 'G3', 'B3', 'G4'], Em: ['E2', 'E3', 'G3', 'B3', 'E4'],
};
const VERSE = 'Am Am F F C C E E Am Am F Dm Am E Am Am';
const TUNE = `E4:2 C4 | A3:3 | A3 C4 D4 | C4:3 | E4:2 G4 | E4:3 | D4 C4 B3 | G#3:3 |
  E4:2 C4 | A4:3 | G4 F4 E4 | D4:2 F4 | E4:2 C4 | B3:2 G#3 | A3:3 | -:3`;
const BRIDGE = 'F F C C Dm Dm Am Am F F C G E E Am Am';
const ANSWER = `C5:2 A4 | F4:3 | E4 G4 C5 | G4:3 | F4:2 A4 | D4:3 | E4 C4 A3 | A3:3 |
  A4 C5 A4 | F4:3 | G4:2 E4 | D4:3 | E4 F4 E4 | G#3:3 | A3:3 | -:3`;

// Small human mistakes in time and strength, the same ones every time.
let seed = 7;
const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const slip = (much = 0.012) => (luck() - 0.5) * 2 * much;

function strum(tape, chords, start, beat, { soft = 1, busy = false } = {}) {
  chords.split(' ').forEach((name, bar) => {
    const [low, ...high] = CHORDS[name].map(key);
    const at = start + bar * 3 * beat;
    const root = bar % 2 && low > key('A2') ? low - 5 : low;
    tape.add(guitar(root, beat * 2.6), at + slip(), 0.55 * soft, -0.15);
    if (busy) [0, 1, 2, 3, 2, 1].slice(1).forEach((k, i) => tape.add(guitar(high[k], beat * 1.2), at + (i + 1) * beat * 0.5 + slip(), (0.2 + luck() * 0.08) * soft, 0.1));
    else for (const b of [1, 2]) [0, 1, 2].forEach((k) => tape.add(guitar(high[k], beat * 0.9), at + b * beat + k * 0.017 + slip(), (0.17 + luck() * 0.06) * soft, 0.12));
  });
}

function sing(tape, text, start, beat, play, gain, pan) {
  for (const { beat: b, note, long } of read(text).notes) tape.add(play(note, long * beat), start + b * beat + slip(0.018), gain * (0.88 + luck() * 0.2), pan);
}

function pads(tape, chords, start, beat, gain) {
  const names = chords.split(' ');
  for (let bar = 0; bar < names.length; bar += 2) {
    const [root, fifth] = CHORDS[names[bar]].map(key);
    const at = start + bar * 3 * beat;
    tape.add(bottle(root < key('G2') ? root + 12 : root, beat * 6.4), at, gain, -0.5);
    tape.add(bottle(fifth, beat * 6.2), at + beat * 0.4, gain * 0.7, 0.5);
  }
}

function theme() {
  const beat = 60 / 82;
  const verse = 48 * beat;
  const tape = new Tape(verse * 2 + 9);
  strum(tape, VERSE, 0, beat);
  sing(tape, TUNE, 0, beat, guitar, 0.62, 0.22);
  strum(tape, BRIDGE, verse, beat, { soft: 0.85, busy: true });
  sing(tape, ANSWER, verse, beat, sanza, 0.42, 0.45);
  pads(tape, BRIDGE, verse, beat, 0.07);
  return tape.room(0.26, 1.2).round(verse * 2);
}

// The same song for the ride home: everyone plays.
function credits() {
  const beat = 60 / 104;
  const verse = 48 * beat;
  const tape = new Tape(verse * 3 + 8);
  [VERSE, BRIDGE, VERSE].forEach((chords, k) => {
    strum(tape, chords, k * verse, beat, { busy: k === 1 });
    if (k) pads(tape, chords, k * verse, beat, 0.08);
    for (let bar = 0; bar < 16; bar++) {
      const at = k * verse + bar * 3 * beat;
      if (k) tape.add(DRUMS.djembe(bar, 0.8), at + slip(), 0.4, -0.2);
      if (k) for (const b of [1, 2]) tape.add(DRUMS.shake(bar + b), at + b * beat + slip(), 0.5, 0.4);
      if (k === 2) tape.add(DRUMS.knock(bar, 1.2), at + 2.5 * beat + slip(), 0.22, 0.5);
    }
  });
  sing(tape, TUNE, 0, beat, guitar, 0.6, 0.2);
  sing(tape, ANSWER, verse, beat, sanza, 0.45, 0.4);
  sing(tape, TUNE, verse * 2, beat, guitar, 0.55, 0.2);
  sing(tape, TUNE, verse * 2, beat, (note, long) => sanza(note + 12 > key('E5') ? note : note + 12, long), 0.25, -0.4);
  return tape.room(0.2);
}

// An old radio: thin, a little too loud for its speaker, out of tune with itself.
function wireless(tape, seconds) {
  const both = tape.left.map((x, i) => (x + tape.right[i]) * 0.5);
  const thin = drive(lowpass(highpass(both, 420, 0.9), 2600, 0.9), 2.4);
  const out = silence(seconds);
  for (let i = 0; i < out.length; i++) {
    const p = i + Math.sin(i / RATE / 0.52) * 60 + Math.sin(i / RATE / 0.083) * 4 + 70;
    const k = Math.floor(p);
    out[i] = (thin[k] ?? 0) * (1 - (p - k)) + (thin[k + 1] ?? 0) * (p - k);
  }
  for (let t = 0, i = 0; t < seconds; i++) {
    const noise = highpass(source(i % 2 ? '0313' : '0312'), 700);
    const part = fade(noise, 0.5, 0.5);
    lay(out, part, t, 0.09);
    t += part.length / RATE - 0.5;
  }
  return out;
}

function waltz() {
  const beat = 60 / 132;
  const verse = 48 * beat;
  const tape = new Tape(verse * 2 + 4);
  [VERSE, BRIDGE].forEach((chords, k) => {
    strum(tape, chords, k * verse, beat);
    for (let bar = 0; bar < 16; bar++) {
      tape.add(DRUMS.deep(bar, 0.7), (k * 48 + bar * 3) * beat, 0.5);
      for (const b of [1, 2]) tape.add(DRUMS.stick(bar + b), (k * 48 + bar * 3 + b) * beat + slip(), 0.2, 0.3);
    }
  });
  sing(tape, TUNE, 0, beat, (n, s) => sanza(n, s), 0.5, 0.2);
  sing(tape, ANSWER, verse, beat, (n, s) => guitar(n > key('B4') ? n - 12 : n, s), 0.6, 0);
  return wireless(tape, verse * 2);
}

function shuffle() {
  const beat = 60 / 108;
  const bars = 16;
  const tape = new Tape(bars * 4 * beat + 4);
  const walk = 'A2 C3 D3 E3 | G3 E3 D3 C3 | A2 C3 D3 E3 | G3 A3 G3 E3 | D3 F3 G3 A3 | C4 A3 G3 F3 | A2 C3 D3 E3 | E2 G2 A2 -';
  for (const from of [0, 32]) sing(tape, walk, from * beat, beat, (n) => guitar(n, 0.3, { mute: true }), 0.9, -0.1);
  sing(tape, '-:4 | -:2 A4 C5 | A4:1.5 G4:0.5 E4:2 | -:4 | F4 A4 C5 A4 | F4:3 D4 | E4:1.5 G4:0.5 E4:2 | -:4', 32 * beat, beat, sanza, 0.55, 0.3);
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4 * beat;
    [0, 2.5].forEach((b) => tape.add(DRUMS.djembe(bar + b * 2, 0.75), at + b * beat + slip(), 0.5));
    [1, 3].forEach((b) => tape.add(DRUMS.knock(bar + b), at + b * beat + slip(), 0.4, 0.2));
    for (let b = 0; b < 4; b++) tape.add(DRUMS.shake(bar * 4 + b), at + (b + 0.66) * beat + slip(), 0.4, -0.3);
  }
  return wireless(tape, bars * 4 * beat);
}

// Low voices under a fight. note is where they sit.
function drone(tape, note, seconds, gain) {
  for (let t = 0, i = 0; t < seconds; t += 5.5, i++) {
    tape.add(bottle(key(note), 7.5), t, gain, i % 2 ? 0.3 : -0.3);
    tape.add(horn(key(note) - 12 + (i % 4 === 3 ? 1 : 0), 7), t + 1.2, gain * 1.2, i % 2 ? -0.4 : 0.4);
  }
}

// steps: sixteen per bar. 'X' strong, 'x' soft, '.' nothing.
function beat16(tape, bars, step, pattern, drum, gain, pan = 0) {
  for (let bar = 0; bar < bars; bar++) {
    const row = pattern[bar % pattern.length];
    [...row].forEach((c, i) => {
      if (c !== '.') tape.add(drum(bar * 5 + i), (bar * 16 + i) * step + slip(0.006), gain * (c === 'X' ? 1 : 0.5) * (0.85 + luck() * 0.3), pan);
    });
  }
}

function fightOne() {
  const step = 60 / 96 / 4;
  const bars = 14;
  const long = bars * 16 * step;
  const tape = new Tape(long + 6);
  drone(tape, 'A1', long, 0.22);
  beat16(tape, bars, step, ['X.....x.X.......', 'X.....x.X...x...', 'X.....x.X.......', 'X..x..x.X..xx.x.'], DRUMS.deep, 1.1);
  beat16(tape, bars, step, ['....x.......x...', '....x..x....x..x'], (i) => DRUMS.djembe(i, 0.9), 0.34, -0.35);
  beat16(tape, bars, step, ['x.x...x.x.x...x.', 'x.x...x.x..x..x.'], (i) => DRUMS.stick(i), 0.12, 0.5);
  beat16(tape, bars, step, ['................', '..............x.', '................', '............x.xx'], (i) => DRUMS.bones(i, 0.8), 0.5, 0.4);
  const low = (note) => fade(drive(guitar(note - 12, 0.3, { mute: true }), 2), 0.002, 0.1);
  for (let bar = 2; bar < bars; bar++) sing(tape, bar % 4 === 3 ? 'A2:0.5 - A2:0.5 A#2 A2' : 'A2:0.5 - A2:0.5 C3 -', bar * 16 * step, step * 4, low, 0.5, 0.1);
  return tape.room(0.3, 1.8).round(long);
}

function fightTwo() {
  const step = 60 / 126 / 4;
  const bars = 16;
  const long = bars * 16 * step;
  const tape = new Tape(long + 6);
  drone(tape, 'A1', long, 0.2);
  drone(tape, 'D#2', long, 0.09);
  beat16(tape, bars, step, ['X..x..X...x.X...', 'X..x..X.x...X.x.', 'X..x..X...x.X...', 'X.xX..X.x.xxX.xx'], DRUMS.deep, 1.1);
  beat16(tape, bars, step, ['..x...x...x...x.', '..x.x.x...x.x.x.'], (i) => DRUMS.djembe(i, 1.1), 0.36, -0.4);
  beat16(tape, bars, step, ['x.xxx.xxx.xxx.xx'], (i) => DRUMS.stick(i, 1.7), 0.13, 0.5);
  beat16(tape, bars, step, ['....X.......X...'], (i) => DRUMS.knock(i, 0.6), 0.6, 0.15);
  beat16(tape, bars, step, ['................', '................', '................', '........X.......'], (i) => DRUMS.steel(i, 0.3), 0.3, -0.2);
  const low = (note) => fade(drive(guitar(note - 12, 0.3, { mute: true }), 3), 0.002, 0.08);
  for (let bar = 0; bar < bars; bar++) sing(tape, ['A2 A2:0.5 A2:0.5 C3 A2', 'A2 A2:0.5 A2:0.5 D#3 D3', 'A2 A2:0.5 A2:0.5 C3 A2', 'G2 G2:0.5 A2:0.5 A#2 G#2'][bar % 4], bar * 16 * step, step * 4, low, 0.5, 0.1);
  for (const bar of [3, 7, 11, 15]) tape.add(fade(drive(horn(key('A2'), 2.2), 4), 0.05, 1.2), bar * 16 * step, 0.5);
  return tape.room(0.28, 1.6).round(long);
}

// For the one who has been sitting in the hut all along. His song, taken apart.
function fightLast() {
  const step = 60 / 88 / 4;
  const bars = 16;
  const long = bars * 16 * step;
  const tape = new Tape(long + 8);
  drone(tape, 'A1', long, 0.24);
  drone(tape, 'A#1', long, 0.1);
  beat16(tape, bars, step, ['X..X....X..x....', 'X..X....X...x.x.', 'X..X....X..x....', 'X..X..X.X.x.xxxx'], DRUMS.body, 1.2);
  beat16(tape, bars, step, ['X..X....X..x....', 'X..X....X...x.x.'], DRUMS.deep, 0.8);
  beat16(tape, bars, step, ['....X..x....X...', '....X..x....X.xx'], (i) => DRUMS.djembe(i, 0.8), 0.42, -0.3);
  beat16(tape, bars, step, ['x...x.x.x...x.x.'], (i) => DRUMS.bones(i, 1.1), 0.36, 0.5);
  beat16(tape, bars, step, ['................', '..............X.'], (i) => DRUMS.steel(i, 0.25), 0.3, 0.3);
  const sour = (note, seconds) => bend(sanza(note, seconds), 0.985);
  sing(tape, 'E4:4 C4:2 A3:6 -:4 A3:2 C4:2 D#4:2 C4:6 -:4', 0, step * 4, sour, 0.4, 0.35);
  sing(tape, 'E4:4 C4:2 A3:6 -:4 D#4:2 C4:2 B3:2 G#3:6 -:4', 32 * step * 4, step * 4, sour, 0.4, -0.35);
  const laugh = reverse(bend(cut(source('2094'), 0.2, 2.4), 0.45));
  tape.add(fade(lowpass(laugh, 1600), 1, 0.4), 12 * 16 * step, 0.25, -0.5);
  return tape.room(0.34, 2).round(long);
}

export const MUSIC = {
  theme: { loud: 0.085, make: theme, wide: true },
  credits: { loud: 0.09, make: credits, wide: true },
  radio_1: { loud: 0.13, make: waltz },
  radio_2: { loud: 0.13, make: shuffle },
  fight_1: { loud: 0.1, make: fightOne, wide: true },
  fight_2: { loud: 0.11, make: fightTwo, wide: true },
  fight_3: { loud: 0.11, make: fightLast, wide: true },
};
