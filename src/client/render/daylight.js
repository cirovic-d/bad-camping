import { Color, Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '../../sim/math.js';

// How the forest looks at every hour. Each row holds everything that changes with the time.
//
// at: minutes. sun: colour and strength of the sun or moon. sky/ground: light from above and
// below, with its strength. haze: colour, toward the sun, per metre. mist: density low down.
// top/horizon: the sky. grade: [exposure, saturation, contrast], cool: tint of the shadows,
// warm: tint of the lights. night: 0 to 1, for stars, windows and lamps.
const NIGHT = {
  sun: ['#a9c2f2', 1.15], sky: ['#6480b6', 1.35], ground: ['#3b4560', 0.95], haze: ['#22324f', '#3b557c', 0.0062], mist: 0.01,
  top: '#101d3a', horizon: '#2c4369', grade: [1.18, 0.9, 1.03], cool: '#10203f', warm: '#dfe9ff', night: 1,
};
const HOURS = [
  { at: 0, ...NIGHT },
  { at: 285, ...NIGHT },
  {
    at: 335, sun: ['#a9b4d8', 0.35], sky: ['#7e8db4', 1.3], ground: ['#55505e', 0.75], haze: ['#666e90', '#c08f8c', 0.0068], mist: 0.03,
    top: '#3d5380', horizon: '#c08a86', grade: [1.05, 0.95, 1.02], cool: '#1d2444', warm: '#ffe3d2', night: 0.6,
  },
  {
    at: 372, sun: ['#ffab73', 2.2], sky: ['#a7b3cf', 1.2], ground: ['#7d6558', 0.6], haze: ['#bfa9ab', '#ffd2a0', 0.006], mist: 0.034,
    top: '#6f93c0', horizon: '#f6c49a', grade: [1.08, 1.06, 1.02], cool: '#2a2b4a', warm: '#ffe6c8', night: 0.12,
  },
  {
    at: 450, sun: ['#ffdba8', 3.7], sky: ['#b9cfe4', 1.42], ground: ['#957f5e', 0.95], haze: ['#b4cdd8', '#ffe7bd', 0.0038], mist: 0.008,
    top: '#6aa2cf', horizon: '#d8e2da', grade: [1.14, 1.05, 1.02], cool: '#22304a', warm: '#fff0d8', night: 0,
  },
  {
    at: 720, sun: ['#fff0d2', 4.0], sky: ['#bcd8ee', 1.5], ground: ['#9a8761', 1.0], haze: ['#aecbd8', '#e9eedd', 0.0029], mist: 0.002,
    top: '#4f92cb', horizon: '#c9dfe4', grade: [1.12, 1.05, 1.0], cool: '#20344a', warm: '#fff6e4', night: 0,
  },
  {
    at: 990, sun: ['#ffe2ac', 3.9], sky: ['#bad0e4', 1.44], ground: ['#9d8259', 1.0], haze: ['#b6c9d2', '#ffe4b0', 0.0031], mist: 0.003,
    top: '#5a97c9', horizon: '#dfe0cf', grade: [1.13, 1.07, 1.02], cool: '#23304c', warm: '#fff0d2', night: 0,
  },
  {
    at: 1130, sun: ['#ffb364', 3.5], sky: ['#b0bcdc', 1.42], ground: ['#9b7868', 1.0], haze: ['#a9a6b8', '#ffc584', 0.0036], mist: 0.005,
    top: '#5784bb', horizon: '#eac39a', grade: [1.08, 1.14, 1.04], cool: '#2a2850', warm: '#ffe4bd', night: 0.05,
  },
  {
    at: 1178, sun: ['#ff8448', 2.2], sky: ['#a7a0c8', 1.35], ground: ['#8a6464', 0.8], haze: ['#86738f', '#ff9a5e', 0.0044], mist: 0.009,
    top: '#45589a', horizon: '#e08f6c', grade: [1.02, 1.14, 1.05], cool: '#2a2250', warm: '#ffd6b0', night: 0.35,
  },
  {
    at: 1212, sun: ['#b0708a', 0.25], sky: ['#7c85b5', 1.35], ground: ['#584c60', 0.8], haze: ['#4a4c74', '#94667c', 0.0058], mist: 0.012,
    top: '#232f58', horizon: '#80577a', grade: [1.08, 0.98, 1.04], cool: '#141a3a', warm: '#ffe0d8', night: 0.8,
  },
  { at: 1275, ...NIGHT },
  { at: 1440, ...NIGHT },
];

const color = (hex) => new Color(hex);
const rows = HOURS.map((h) => ({
  ...h, sunC: color(h.sun[0]), sunI: h.sun[1], skyC: color(h.sky[0]), skyI: h.sky[1], groundC: color(h.ground[0]), groundI: h.ground[1],
  hazeC: color(h.haze[0]), hazeS: color(h.haze[1]), hazeD: h.haze[2], topC: color(h.top), horizonC: color(h.horizon), coolC: color(h.cool), warmC: color(h.warm),
}));
const COLORS = ['sunC', 'skyC', 'groundC', 'hazeC', 'hazeS', 'topC', 'horizonC', 'coolC', 'warmC'];
const NUMBERS = ['sunI', 'skyI', 'groundI', 'hazeD', 'mist', 'night'];

const out = { dir: new Vector3(), moon: false, grade: [1, 1, 1], cover: 0 };
for (const k of COLORS) out[k] = new Color();

const grey = new Color();
const RAIN_SKY = new Color('#8b98a2');
const RAIN_NIGHT = new Color('#1b2433');

// cover: 0 clear to 1 rain. fog: 0 to 1, a foggy day.
export function daylightAt(minutes, cover = 0, fog = 0) {
  const t = ((minutes % 1440) + 1440) % 1440;
  let i = 1;
  while (rows[i].at < t) i++;
  const a = rows[i - 1];
  const b = rows[i];
  const k = (t - a.at) / (b.at - a.at || 1);
  for (const c of COLORS) out[c].lerpColors(a[c], b[c], k);
  for (const n of NUMBERS) out[n] = lerp(a[n], b[n], k);
  for (let g = 0; g < 3; g++) out.grade[g] = lerp(a.grade[g], b.grade[g], k);
  aim(t);
  dull(cover, fog);
  return out;
}

// The sun climbs quickly out of the east, so that the camp is bright by breakfast, and takes
// its time in the evening. The moon follows the same road at night.
function aim(t) {
  out.moon = t < 345 || t > 1212;
  const k = out.moon ? (((t - 1200 + 1440) % 1440) / 600) : (t - 352) / (1206 - 352);
  const swing = clamp(k, 0.02, 0.98) * Math.PI;
  const up = Math.sin(swing);
  const height = out.moon ? up * 0.85 : (k < 0.5 ? up ** 0.55 : up) * 0.98;
  out.dir.set(Math.cos(swing) * 0.92, Math.max(0.07, height), 0.42 + up * 0.18).normalize();
  const edge = out.moon ? smoothstep(1212, 1250, t < 400 ? 1440 : t) * smoothstep(345, 315, t > 1000 ? 0 : t) : 1;
  out.sunI *= edge;
}

function dull(cover, fog) {
  const grim = Math.max(cover, fog * 0.6);
  out.cover = cover;
  if (grim <= 0 && fog <= 0) return;
  grey.lerpColors(RAIN_SKY, RAIN_NIGHT, out.night);
  out.sunI *= 1 - grim * 0.72;
  out.skyI *= 1 - cover * 0.1;
  out.topC.lerp(grey, grim * 0.75);
  out.horizonC.lerp(grey, grim * 0.7);
  out.hazeC.lerp(grey, grim * 0.6);
  out.hazeS.lerp(grey, grim * 0.8);
  out.hazeD += cover * 0.003 + fog * 0.011;
  out.mist += fog * 0.05;
  out.grade[1] *= 1 - grim * 0.22;
}
