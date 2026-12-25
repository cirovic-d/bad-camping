import { bump, clamp01, ease, smooth } from './ease.js';

// Reloading and firing, as offsets for the gun, its loose pieces and the two hands. Every
// function fills `o` for a moment of the movement: t runs from 0 to 1 while reloading,
// since is seconds after the last shot.

export function clearMoves(o) {
  o.gun = [0, 0, 0];
  o.turn = [0, 0, 0];
  o.slide = [0, 0, 0];
  o.slideTurn = [0, 0, 0];
  o.mag = [0, 0, 0];
  o.magShown = true;
  o.left = null; // where the free hand goes, relative to the gun; null: where it always is
  o.right = null;
  o.leftFist = 0;
  return o;
}

const window01 = (t, a, b) => clamp01((t - a) / (b - a));
const hold = (t, a, b, c, d) => (t < b ? ease(a, b, t) : 1 - ease(c, d, t));

function magazine(o, t, from, tilt) {
  const up = hold(t, 0, 0.16, 0.84, 1);
  o.gun = [-0.03 * up, 0.05 * up, 0.04 * up];
  o.turn = [0.3 * up, 0.18 * up, tilt * up];
  const out = ease(0.14, 0.3, t);
  const back = ease(0.5, 0.68, t);
  const [x, y, z] = from;
  o.magShown = t < 0.34 || t > 0.46;
  const away = out - back;
  o.mag = [0.02 * away, -0.3 * away, 0.05 * away];
  o.left = [x + 0.02 * away - 0.03, y - 0.06 - 0.3 * away, z + 0.03 + 0.05 * away];
  o.leftFist = 0.7;
  if (t < 0.12) o.left = null;
  // A hearty slap, then the slide.
  const slap = bump(t - 0.66, 0.04, 0.08);
  o.gun[1] += slap * 0.035;
  const rack = bump(t - 0.8, 0.07, 0.05);
  o.slide = [0, 0, 0.05 * rack];
  if (t > 0.74) o.left = t < 0.93 ? [-0.03, 0.1, 0.03 + 0.05 * rack] : null;
}

function bolt(o, k, knob) {
  const lift = hold(k, 0, 0.22, 0.78, 1);
  const pull = hold(k, 0.2, 0.42, 0.52, 0.76);
  o.slide = [0, 0, 0.1 * pull];
  o.slideTurn = [0, 0, 0.95 * lift];
  o.right = [knob[0] + 0.02 - lift * 0.015, knob[1] + 0.01 + lift * 0.05, knob[2] + 0.05 + pull * 0.1];
}

export const RELOADS = {
  pistol: (o, t) => magazine(o, t, [0, -0.05, 0.045], -0.32),
  uzi: (o, t) => magazine(o, t, [0, -0.15, 0], -0.4),
  shotgun(o, t) {
    const open = hold(t, 0.06, 0.2, 0.76, 0.86);
    const up = hold(t, 0, 0.14, 0.86, 1);
    o.gun = [-0.05 * up, -0.02 * up, 0.05 * up];
    o.turn = [0.1 * up + bump(t - 0.86, 0.03, 0.09) * 0.12, 0.35 * up, -0.25 * up];
    o.slideTurn = [-0.62 * open, 0, 0];
    const feed = window01(t, 0.34, 0.7);
    if (t > 0.22 && t < 0.8) {
      const dip = Math.abs(Math.sin(feed * Math.PI * 2));
      o.left = [-0.06 - dip * 0.1, 0.05 - dip * 0.22, 0.0 + dip * 0.1];
      o.leftFist = 0.8;
    }
  },
  rifle(o, t) {
    const up = hold(t, 0, 0.12, 0.88, 1);
    o.gun = [-0.05 * up, 0.0, 0.03 * up];
    o.turn = [0.16 * up, 0.24 * up, -0.35 * up];
    const open = hold(t, 0.08, 0.2, 0.76, 0.9);
    o.slide = [0, 0, 0.1 * smooth(open)];
    o.slideTurn = [0, 0, 0.95 * Math.min(1, open * 2)];
    if (t > 0.22 && t < 0.74) {
      const push = Math.abs(Math.sin(window01(t, 0.22, 0.74) * Math.PI * 4));
      o.left = [-0.05, 0.13 - push * 0.045, 0.0];
      o.leftFist = 0.6;
    }
    if (t > 0.76) bolt(o, 0.5 + window01(t, 0.76, 0.92) * 0.5, [0.054, 0.033, 0.061]);
  },
  sniper(o, t) {
    const up = hold(t, 0, 0.12, 0.88, 1);
    o.gun = [-0.05 * up, -0.03 * up, 0.04 * up];
    o.turn = [0.12 * up, 0.28 * up, -0.4 * up];
    const open = hold(t, 0.1, 0.28, 0.7, 0.9);
    o.slide = [0, 0, 0.1 * smooth(open)];
    o.slideTurn = [0, 0, 0.95 * Math.min(1, open * 2)];
    if (t > 0.32 && t < 0.72) {
      const k = window01(t, 0.32, 0.72);
      o.left = [-0.06 - (1 - smooth(Math.min(1, k * 2))) * 0.1, 0.12 - (1 - smooth(Math.min(1, k * 2))) * 0.25, 0.03 - ease(0.6, 0.9, k) * 0.04];
      o.leftFist = 0.6;
    }
    if (t > 0.74) bolt(o, 0.5 + window01(t, 0.74, 0.92) * 0.5, [0.066, 0.026, 0.091]);
  },
};

const KNOBS = { rifle: [0.054, 0.033, 0.061], sniper: [0.066, 0.026, 0.091] };

// What a gun does by itself after a shot: a slide that jumps, a bolt that is worked by hand.
export function afterShot(o, type, since, rate) {
  if (type === 'pistol') o.slide = [0, 0, bump(since, 0.02, 0.07) * 0.045];
  else if (type === 'uzi') o.slide = [0, 0, bump(since, 0.015, 0.045) * 0.05];
  else if (KNOBS[type]) {
    const k = window01(since, rate * 0.3, rate * 0.94);
    if (k > 0 && k < 1) {
      bolt(o, k, KNOBS[type]);
      const up = hold(k, 0, 0.2, 0.8, 1);
      o.gun = [-0.01 * up, -0.012 * up, 0.02 * up];
      o.turn = [0.05 * up, 0.05 * up, -0.14 * up];
    }
  }
}
