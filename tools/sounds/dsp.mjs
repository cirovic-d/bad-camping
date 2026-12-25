import { spawnSync } from 'node:child_process';

// Small tools for cutting and bending recordings. Everything works on mono samples at RATE.
// ffmpeg only unpacks and packs the files.

export const RATE = 44100;
const kept = new Map();

// side: 0 left, 1 right, or nothing for both together.
export function decode(file, side) {
  const key = `${file}:${side ?? ''}`;
  if (kept.has(key)) return kept.get(key);
  const how = side === undefined ? ['-ac', '1'] : ['-af', `aformat=channel_layouts=stereo,pan=mono|c0=c${side}`];
  const out = spawnSync('ffmpeg', ['-v', 'error', '-i', file, ...how, '-f', 'f32le', '-ar', String(RATE), '-'], { maxBuffer: 1 << 30 });
  if (out.status !== 0) throw new Error(`Cannot read ${file}: ${out.stderr}`);
  const data = new Float32Array(out.stdout.buffer.slice(out.stdout.byteOffset, out.stdout.byteOffset + out.stdout.byteLength));
  kept.set(key, data);
  return data;
}

export const forget = () => kept.clear();

// right: the other channel of a wide sound.
export function encode(data, file, kbps = 80, right = null) {
  let all = data;
  if (right) {
    all = new Float32Array(data.length * 2);
    for (let i = 0; i < data.length; i++) [all[i * 2], all[i * 2 + 1]] = [data[i], right[i] ?? 0];
  }
  const out = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ac', right ? '2' : '1', '-ar', String(RATE), '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-map_metadata', '-1', file], { input: Buffer.from(all.buffer, all.byteOffset, all.byteLength), maxBuffer: 1 << 28 });
  if (out.status !== 0) throw new Error(`Cannot write ${file}: ${out.stderr}`);
}

// Loudness of short windows.
export function envelope(data, step = 0.005) {
  const n = Math.round(RATE * step);
  const out = new Float32Array(Math.floor(data.length / n));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let j = i * n; j < (i + 1) * n; j++) sum += data[j] * data[j];
    out[i] = Math.sqrt(sum / n);
  }
  return out;
}

// Moments where something begins: { at, peak }, seconds. gap: the least time between two.
export function onsets(data, { gap = 0.22, over = 0.18, floor = 0.004 } = {}) {
  const step = 0.005;
  const env = envelope(data, step);
  const loudest = env.reduce((a, b) => Math.max(a, b), 0);
  const found = [];
  let last = -9;
  for (let i = 3; i < env.length; i++) {
    const t = i * step;
    const before = (env[i - 1] + env[i - 2] + env[i - 3]) / 3;
    if (t - last < gap || env[i] < Math.max(floor, loudest * over) || env[i] < before * 1.7) continue;
    let peak = 0;
    for (let j = i; j < Math.min(env.length, i + gap / step); j++) peak = Math.max(peak, env[j]);
    found.push({ at: Math.max(0, t - 0.012), peak });
    last = t;
  }
  return found;
}

export const cut = (data, from, to) => data.slice(Math.max(0, Math.round(from * RATE)), Math.min(data.length, Math.round(to * RATE)));

// Faster and higher, or slower and deeper.
export function bend(data, rate) {
  if (rate === 1) return data;
  const out = new Float32Array(Math.floor(data.length / rate));
  for (let i = 0; i < out.length; i++) {
    const p = i * rate;
    const k = Math.floor(p);
    const t = p - k;
    const a = data[k - 1] ?? 0;
    const b = data[k] ?? 0;
    const c = data[k + 1] ?? 0;
    const d = data[k + 2] ?? 0;
    out[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  return out;
}

export const reverse = (data) => Float32Array.from(data).reverse();

function biquad(data, [b0, b1, b2, a1, a2]) {
  const out = new Float32Array(data.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    out[i] = y;
  }
  return out;
}

const corner = (hz, q) => {
  const w = (2 * Math.PI * Math.min(hz, RATE * 0.47)) / RATE;
  return { cos: Math.cos(w), al: Math.sin(w) / (2 * q) };
};

export function lowpass(data, hz, q = 0.707) {
  const { cos, al } = corner(hz, q);
  const a0 = 1 + al;
  return biquad(data, [(1 - cos) / 2 / a0, (1 - cos) / a0, (1 - cos) / 2 / a0, (-2 * cos) / a0, (1 - al) / a0]);
}

export function highpass(data, hz, q = 0.707) {
  const { cos, al } = corner(hz, q);
  const a0 = 1 + al;
  return biquad(data, [(1 + cos) / 2 / a0, -(1 + cos) / a0, (1 + cos) / 2 / a0, (-2 * cos) / a0, (1 - al) / a0]);
}

export function bell(data, hz, gainDb, q = 1) {
  const { cos, al } = corner(hz, q);
  const a = 10 ** (gainDb / 40);
  const a0 = 1 + al / a;
  return biquad(data, [(1 + al * a) / a0, (-2 * cos) / a0, (1 - al * a) / a0, (-2 * cos) / a0, (1 - al / a) / a0]);
}

export const drive = (data, k) => data.map((x) => Math.tanh(x * k) / Math.tanh(k));

export function fade(data, up = 0.004, down = 0.04) {
  const out = Float32Array.from(data);
  const a = Math.min(out.length, Math.round(up * RATE));
  const b = Math.min(out.length, Math.round(down * RATE));
  for (let i = 0; i < a; i++) out[i] *= i / a;
  for (let i = 0; i < b; i++) out[out.length - 1 - i] *= (i / b) ** 1.4;
  return out;
}

export function level(data, peak) {
  let top = 0;
  for (const x of data) top = Math.max(top, Math.abs(x));
  return top > 0 ? data.map((x) => (x * peak) / top) : data;
}

// Peaks are rounded off, not cut.
export const soft = (y) => (Math.abs(y) < 0.7 ? y : Math.sign(y) * (0.7 + 0.27 * Math.tanh((Math.abs(y) - 0.7) / 0.27)));

// Equally loud for the ear: the loudest moment of every short sound ends up the same.
export function even(data, target = 0.22) {
  const top = envelope(data, 0.04).reduce((a, b) => Math.max(a, b), 0);
  return top ? data.map((x) => soft((x * target) / top)) : data;
}

// What long sounds must be multiplied by to be equally loud on average.
export function average(data, rms) {
  const env = Array.from(envelope(data, 0.05)).sort((a, b) => a - b);
  return rms / (env[Math.floor(env.length * 0.6)] || 1);
}

// Adds a sound to a longer one. at: seconds.
export function lay(into, data, at = 0, gain = 1) {
  const from = Math.round(at * RATE);
  for (let i = 0; i < data.length && from + i < into.length; i++) if (from + i >= 0) into[from + i] += data[i] * gain;
  return into;
}

export const silence = (seconds) => new Float32Array(Math.round(seconds * RATE));

// The note a plucked or blown sound has, in hertz. sure: 0 to 1.
export function pitch(data, low = 60, high = 1500, from = 0.05) {
  const start = Math.round(RATE * from);
  const longest = Math.floor(RATE / low);
  const n = Math.min(4096, data.length - start - longest - 1);
  if (n < 512) return { hz: 0, sure: 0 };
  const score = new Float32Array(longest + 2);
  for (let lag = 1; lag <= longest; lag++) {
    let sum = 0;
    let ea = 0;
    let eb = 0;
    for (let i = start; i < start + n; i++) {
      sum += data[i] * data[i + lag];
      ea += data[i] ** 2;
      eb += data[i + lag] ** 2;
    }
    score[lag] = sum / Math.sqrt(ea * eb || 1);
  }
  // Every sound looks like itself a moment later. Wait until it no longer does.
  let first = Math.floor(RATE / high);
  while (first < longest && score[first] > 0.4) first++;
  let where = first;
  for (let lag = first; lag <= longest; lag++) if (score[lag] > score[where]) where = lag;
  const best = score[where];
  // The shortest repeat that is nearly as good is the note itself, not the octave below.
  for (let lag = first + 1; lag < where; lag++) {
    if (score[lag] > best * 0.9 && score[lag] >= score[lag - 1] && score[lag] >= score[lag + 1]) {
      where = lag;
      break;
    }
  }
  const [a, b, c] = [score[where - 1], score[where], score[where + 1] ?? 0];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  return { hz: RATE / (where + shift), sure: score[where] };
}
