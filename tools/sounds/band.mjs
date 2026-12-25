import { bend, cut, envelope, fade, highpass, lay, lowpass, onsets, RATE, silence } from './dsp.mjs';
import { source } from './cook.mjs';

// A small band made of single notes from real recordings: a guitar, a thumb piano, blown
// bottles, a djembe and things you can knock on. Notes are bent to the pitch that is needed.

const NAMES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export const key = (name) => NAMES[name.slice(0, -1)] + 12 * (Number(name.at(-1)) + 1);

// [note, recording, second it starts at, how far it is out of tune in cents]
const GUITAR = [
  ['E2', '1563', 22.82, 1], ['F2', '1563', 1.04, 3], ['B2', '1563', 3.04, -5], ['G2', '1563', 1.7, 10], ['C3', '1563', 19.97, 1],
  ['D3', '1563', 4.36, 10], ['E3', '1563', 18.42, -14], ['F3', '1563', 17.85, -10], ['G3', '1564', 5.08, 1], ['A3', '1563', 16.66, -2], ['B3', '1563', 16.05, -12],
  ['C4', '1563', 15.43, -4], ['D4', '1563', 8.88, 2], ['E4', '1563', 14.28, 12], ['F4', '1563', 13.68, 15], ['G4', '1564', 8.81, 0], ['A4', '1565', 9.32, 5], ['B4', '1563', 11.88, 8],
];
const SANZA = [
  ['C3', '0470', 0.61, -29], ['C3', '0470', 2.73, -30], ['D3', '0470', 9.39, -44], ['D3', '0470', 18.13, -44], ['F3', '0470', 20.24, -44], ['F3', '0470', 22.06, -43],
  ['G3', '0470', 27.61, -29], ['A3', '0470', 34.48, -24], ['A3', '0470', 38.33, -25], ['C4', '0470', 40.19, -9], ['C4', '0470', 42, -10], ['C4', '0470', 43.94, -10],
  ['D4', '0470', 51.29, 13], ['D4', '0470', 53.03, 13], ['F4', '0470', 58.38, -2], ['F4', '0470', 61.74, -2], ['G4', '0470', 65.31, -5], ['G4', '0470', 69.34, -4],
  ['A4', '0470', 73.28, 36], ['A4', '0470', 83.22, 34], ['C5', '0470', 88.79, 20],
];
const BOTTLES = [['A#3', '1945', 0.12, 2], ['A#3', '1946', 0.14, 2], ['A#3', '1943', 0.2, -16]];
const HORNS = [['G#4', '1048', 0.07, -5], ['G#4', '1049', 2.12, -8]];

const nearest = (list, note, turn) => {
  const gap = (n) => Math.abs(key(n[0]) + n[3] / 100 - note);
  const best = Math.min(...list.map(gap));
  const good = list.filter((n) => gap(n) < best + 0.6);
  return good[turn % good.length];
};
const rateTo = (note, [name, , , cents]) => 2 ** ((note - key(name) - cents / 100) / 12);

// Notes were played harder or softer. Here all of them start out equal.
function same(data) {
  const top = envelope(data.subarray(0, RATE >> 1), 0.02).reduce((a, b) => Math.max(a, b), 0) || 1;
  return data.map((x) => (x * 0.2) / top);
}

// Keeps a plucked note ringing: its last part is repeated while it dies away.
function ring(data, seconds, half) {
  const need = Math.round(seconds * RATE);
  const out = silence(seconds);
  const w = Math.round(0.03 * RATE);
  const end = data.length - 1;
  const shortest = Math.round(0.16 * RATE);
  const longest = Math.min(Math.round(0.3 * RATE), end - w - Math.round(0.12 * RATE));
  let jump = shortest;
  let best = -1;
  for (let lag = shortest; lag < longest; lag++) {
    let sum = 0;
    let ea = 0;
    let eb = 0;
    for (let i = 0; i < w; i += 2) {
      const a = data[end - w + i];
      const b = data[end - w + i - lag];
      sum += a * b;
      ea += a * a;
      eb += b * b;
    }
    const score = sum / Math.sqrt(ea * eb || 1);
    if (score > best) [best, jump] = [score, lag];
  }
  // How much quieter it gets in one jump, so that the repeats go on dying evenly.
  const power = (from) => {
    let sum = 0;
    for (let i = from; i < from + jump; i++) sum += data[i] ** 2;
    return Math.sqrt(sum / jump);
  };
  const step = Math.min(0.96, power(end - jump) / (power(Math.max(0, end - jump * 2)) || 1));
  for (let i = 0; i < Math.min(need, end - w); i++) out[i] = data[i];
  let at = end - w;
  let gain = 1;
  while (at < need) {
    const next = gain * step;
    for (let i = 0; i < jump + w && at + i < need; i++) {
      const old = i < w ? data[end - w + i] * gain * Math.cos((i / w) * Math.PI * 0.5) ** 2 : 0;
      const now = data[end - w - jump + i] * next * (i < w ? Math.sin((i / w) * Math.PI * 0.5) ** 2 : 1);
      if (i < jump) out[at + i] = old + now;
    }
    at += jump;
    gain = next;
  }
  for (let i = 0; i < need; i++) out[i] *= 0.5 ** (i / RATE / half);
  return out;
}

let turn = 0;

export function guitar(note, seconds, { mute = false } = {}) {
  const from = nearest(GUITAR, note, 0);
  const raw = same(bend(cut(source(from[1]), from[2] + 0.004, from[2] + (from[2] > 22 ? 1.4 : 0.52)), rateTo(note, from)));
  if (mute) return fade(lowpass(raw, 1500), 0.002, 0.12);
  return fade(ring(raw, Math.min(4.5, seconds + 0.9), 1.5), 0.002, 0.5);
}

export function sanza(note, seconds) {
  const from = nearest(SANZA, note, turn++);
  return fade(same(bend(cut(source(from[1]), from[2] + 0.002, from[2] + 1.75), rateTo(note, from))), 0.002, Math.min(0.9, 0.3 + seconds * 0.3));
}

export function bottle(note, seconds) {
  const from = nearest(BOTTLES, note, turn++);
  const rate = rateTo(note, from);
  const long = Math.min(2.6, seconds * rate);
  const raw = same(bend(cut(source(from[1]), from[2], from[2] + long), rate));
  return fade(lowpass(raw, 900), Math.min(0.9, seconds * 0.3), Math.min(1.4, seconds * 0.45));
}

export function horn(note, seconds) {
  const from = nearest(HORNS, note, turn++);
  const rate = rateTo(note, from);
  return fade(lowpass(same(bend(cut(source(from[1]), from[2], from[2] + Math.min(1.1, seconds * rate)), rate)), 700), seconds * 0.2, seconds * 0.4);
}

const hitsOf = new Map();
function hit(id, i, long, over = 0.2) {
  if (!hitsOf.has(id)) hitsOf.set(id, onsets(source(id), { over }));
  const list = hitsOf.get(id);
  const { at } = list[i % list.length];
  return same(cut(source(id), at + 0.006, at + long));
}

// Things to hit. rate below 1 makes them bigger.
export const DRUMS = {
  djembe: (i, rate = 1) => fade(bend(hit('0561', i, 0.7), rate), 0.001, 0.25),
  deep: (i, rate = 0.5) => fade(lowpass(bend(hit('0561', i, 1), rate), 260), 0.002, 0.5),
  body: (i, rate = 0.5) => fade(lowpass(bend(hit('1044', i, 0.6), rate), 180), 0.002, 0.3),
  knock: (i, rate = 1) => fade(bend(hit('0374', i, 0.18), rate), 0.001, 0.08),
  stick: (i, rate = 1.5) => fade(highpass(bend(hit('0095', i, 0.12), rate), 500), 0.001, 0.05),
  bones: (i, rate = 1) => fade(bend(hit('0596', i, 0.2, 0.4), rate), 0.001, 0.08),
  shake: (i, rate = 1.4) => fade(highpass(bend(hit('2889', i, 0.14), rate), 1800), 0.004, 0.06),
  steel: (i, rate = 0.4) => fade(bend(hit('0403', i, 0.5), rate), 0.002, 0.5),
};

// Two channels that sounds are laid into.
export class Tape {
  constructor(seconds) {
    this.left = silence(seconds);
    this.right = silence(seconds);
  }

  // pan: -1 left, 1 right
  add(data, at, gain = 1, pan = 0) {
    lay(this.left, data, at, gain * Math.cos(((pan + 1) * Math.PI) / 4) * 1.2);
    lay(this.right, data, at, gain * Math.sin(((pan + 1) * Math.PI) / 4) * 1.2);
  }

  each(change) {
    this.left = change(this.left, 0);
    this.right = change(this.right, 1);
    return this;
  }

  // Folds what rings on after the end back to the start, for music that goes round.
  round(seconds) {
    const n = Math.round(seconds * RATE);
    return this.each((side) => {
      const out = side.slice(0, n);
      for (let i = n; i < side.length; i++) out[i - n] += side[i];
      return out;
    });
  }

  // A small wooden room around the band.
  room(wet = 0.2, size = 1) {
    return this.each((side, k) => {
      const out = Float32Array.from(side);
      const dark = lowpass(highpass(side, 160), 3400);
      [0.0297, 0.0371, 0.0411, 0.0437].forEach((time, j) => {
        const n = Math.round((time + k * 0.0009) * size * RATE);
        const line = new Float32Array(side.length);
        const back = 0.001 ** ((time * size) / (1.4 * size));
        let last = 0;
        for (let i = 0; i < side.length; i++) {
          const old = i >= n ? line[i - n] : 0;
          last = old * 0.7 + last * 0.3;
          line[i] = dark[i] + last * back;
          out[i] += old * wet * (j % 2 ? -0.5 : 0.5);
        }
      });
      return out;
    });
  }
}

// 'E4:2 C4 | A3:3' : notes with their length in beats, 1 if not given. - is a pause, x + y sound together.
export function read(text) {
  let beat = 0;
  const notes = [];
  for (const part of text.split(/\s+/)) {
    if (!part || part === '|') continue;
    const [names, long = '1'] = part.split(':');
    if (names !== '-') for (const name of names.split('+')) notes.push({ beat, note: key(name), long: Number(long) });
    beat += Number(long);
  }
  return { notes, beats: beat };
}
