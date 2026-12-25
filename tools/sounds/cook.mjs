import { fileURLToPath } from 'node:url';
import { bend, cut, decode, drive, fade, highpass, lay, lowpass, onsets, reverse, silence } from './dsp.mjs';

// Recipes are made of layers. A layer is a function (i, n) that gives the i-th of n variations,
// cut out of a real recording. Options every layer knows:
//   rate   speed and pitch, a number or [from, to] spread over the variations
//   gain   loudness, at: seconds after the start, rev: backwards
//   lp, hp dull or thin it, drive: rougher, up, down: seconds of fading in and out

export const used = new Set();
const ROOT = new URL('../../.cache/sounds/', import.meta.url);

export function source(id, side) {
  used.add(id);
  const path = /^\d{4}$/.test(id) ? `${id}.mp3` : id === 'wolf_monster_6' ? `${id}.mp3` : `creature80/${id}.ogg`;
  return decode(fileURLToPath(new URL(path, ROOT)), side);
}

const spread = (v, i) => (Array.isArray(v) ? v[0] + (v[1] - v[0]) * ((i * 0.618 + 0.13) % 1) : v);

export function bent(data, i, { rate = 1, rev, lp, hp, drive: rough, up = 0.003, down = 0.05, gain = 1 } = {}) {
  let out = rev ? reverse(data) : data;
  out = bend(out, spread(rate, i));
  if (hp) out = highpass(out, hp);
  if (lp) out = lowpass(out, spread(lp, i));
  if (rough) out = drive(out, rough);
  out = fade(out, up, down);
  return gain === 1 ? out : out.map((x) => x * gain);
}

const layer = (get, o = {}) => (i, n) => ({ data: bent(get(i, n), i, o), at: spread(o.at ?? 0, i) });

// Pieces [from, to] of one recording, in seconds.
export const cuts = (id, list, o) => layer((i) => cut(source(id), ...list[i % list.length]), o);

// Whole short recordings, one for each variation.
export const whole = (ids, o) => layer((i) => trim(source([ids].flat()[i % [ids].flat().length])), o);

// Single hits found in a recording of many: steps, knocks, clicks. long: seconds of each.
export function hits(id, long, o = {}) {
  return layer((i, n) => {
    const list = usual(id, o);
    const stride = Math.max(1, Math.floor(list.length / n));
    const k = ((o.from ?? 0) + i * stride) % list.length;
    const all = source(id);
    return cut(all, list[k].at, list[k].at + long);
  }, o);
}

// Leaves out the ones that are much quieter or louder than the rest.
const found = new Map();
function usual(id, { gap = 0.22, over = 0.18, floor = 0.004 }) {
  const key = `${id} ${gap} ${over}`;
  if (!found.has(key)) {
    const list = onsets(source(id), { gap, over, floor });
    const mid = list.map((o) => o.peak).sort((a, b) => a - b)[list.length >> 1];
    const good = list.filter((o) => o.peak > mid * 0.55 && o.peak < mid * 2.4);
    if (!good.length) throw new Error(`Nothing to cut in ${id}`);
    found.set(key, good);
  }
  return found.get(key);
}

// A different recording for each variation.
export const each = (...layers) => (i, n) => layers[i % layers.length](Math.floor(i / layers.length) + (i % layers.length), n);

// One layer several times in a row: [[seconds, loudness, index step], …].
export const times = (get, list) => list.map(([at, gain = 1, step = 0]) => (i, n) => {
  const part = get(i + step, n);
  return { data: gain === 1 ? part.data : part.data.map((x) => x * gain), at: part.at + at };
});

function trim(data) {
  let from = 0;
  while (from < data.length && Math.abs(data[from]) < 0.01) from++;
  return data.subarray(Math.max(0, from - 90));
}

// Puts the layers of one variation together.
export function mix(parts, i, n) {
  const made = parts.flat().map((get) => get(i, n));
  const long = Math.max(...made.map(({ data, at }) => at + data.length / 44100));
  const out = silence(long + 0.01);
  for (const { data, at } of made) lay(out, data, at);
  return out;
}
