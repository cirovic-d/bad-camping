// What stands where. Coordinates are relative to the place, so a place can be moved in map.js.
// p: prop from props.js, x/z in metres, yaw in radians, s: scale.

export const TENT_SPOTS = [
  { x: -8.6, z: -3.6, yaw: 1.17 },
  { x: -4.2, z: -8.6, yaw: 0.46 },
  { x: 2.6, z: -9.2, yaw: -0.27 },
  { x: 9.2, z: -4.0, yaw: -1.16 },
];
export const TENT_CHEST = { x: -1.75, z: 1.1, yaw: 0.25 };
export const TENT_COOLER = { x: 1.7, z: 1.15, yaw: -0.3 };

export const HUT_YAW = -0.56;

const ring = (n, r, start, make) =>
  Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return make(i, Math.sin(a) * r, Math.cos(a) * r, a);
  });

export const LAYOUT = {
  camp: [
    { p: 'firepit', x: 0, z: 0 },
    { p: 'logseat', x: -1.45, z: -2.35, yaw: 0.55 },
    { p: 'logseat', x: 1.5, z: -2.3, yaw: -0.58 },
    { p: 'logseat', x: -2.85, z: 0.75, yaw: 1.62 },
    { p: 'logseat', x: 2.9, z: 0.6, yaw: -1.7 },
    { p: 'logseat', x: -0.3, z: 2.8, yaw: 3.2 },
    { p: 'van', x: 7.2, z: 9.6, yaw: 2.5 },
    { p: 'trophypost', x: -7.8, z: 4.6, yaw: 1.0 },
    { p: 'noticeboard', x: -4.6, z: 8.4, yaw: 2.65 },
    { p: 'mirror', x: -10.6, z: 0.9, yaw: 1.5 },
    { p: 'radio', x: 3.5, z: 2.3, yaw: -2.2 },
    { p: 'camptable', x: 9.6, z: 3.2, yaw: 1.3 },
    { p: 'woodpile', x: -2.0, z: -5.4, yaw: 0.3, s: 0.9 },
    { p: 'lightpole', x: 5.0, z: 5.2 },
    { p: 'lightpole', x: -6.9, z: 0.6 },
    { p: 'lightpole', x: 6.4, z: -6.6 },
  ],
  vendor: [
    { p: 'hut', x: 0, z: 0, yaw: HUT_YAW },
    { p: 'barrel', x: 3.0, z: 4.6 },
    { p: 'barrel', x: 3.9, z: 4.0, s: 0.85 },
    { p: 'crate', x: -5.6, z: 1.8, yaw: 0.4 },
    { p: 'crate', x: -5.5, z: 0.7, yaw: 0.1, s: 0.8 },
  ],
  stump: [
    { p: 'giantstump', x: 0, z: 0 },
    { p: 'logpile', x: -7.5, z: 4.5, yaw: 0.7 },
    { p: 'smallstump', x: 5.2, z: -3.8 },
    { p: 'smallstump', x: 7.6, z: 2.2, s: 1.2 },
    { p: 'smallstump', x: -4.8, z: -5.6, s: 0.8 },
    { p: 'smallstump', x: -8.6, z: -2.4, s: 1.3 },
    { p: 'smallstump', x: 2.4, z: 6.8 },
    { p: 'smallstump', x: -2.6, z: 8.2, s: 0.9 },
    { p: 'smallstump', x: 4.4, z: -9.2, s: 1.1 },
    { p: 'fallenlog', x: 8.8, z: -6.4, yaw: 0.9 },
  ],
  oak: [
    { p: 'hangingoak', x: 0, z: 0 },
    { p: 'boulder', x: 6.5, z: -3.0, s: 0.7 },
  ],
  altar: [{ p: 'altar', x: 0, z: 0, yaw: 1.3 }],
  jetty: [
    { p: 'jetty', x: 9.4, z: 0, y: 1.42 },
    { p: 'crate', x: -1.6, z: 3.0, yaw: 0.3 },
    { p: 'barrel', x: -0.6, z: 3.7 },
  ],
  boat: [{ p: 'rowboat', x: 0, z: 0, y: 0.75, yaw: 0.7 }],
  cave: [
    { p: 'cave', x: 0, z: -5.5 },
    { p: 'slab', x: 0.6, z: -12.6 },
    { p: 'boulder', x: 7.6, z: 4.4, s: 1.2 },
    { p: 'boulder', x: -8.4, z: 5.8, s: 0.8 },
  ],
  ridge: [
    { p: 'slab', x: 0, z: 0, s: 1.25 },
    { p: 'cairn', x: 2.8, z: -1.2 },
    { p: 'deadtree', x: -4.2, z: 0.8 },
    { p: 'boulder', x: 7.5, z: 1.8, s: 0.9 },
    { p: 'boulder', x: -8.8, z: -1.4, s: 1.1 },
  ],
  tower: [
    { p: 'watchtower', x: 0, z: 0, yaw: 0.35 },
    { p: 'crate', x: 4.6, z: 0.5 },
  ],
  circle: [
    ...ring(9, 8.4, 0.2, (i, x, z, a) => ({ p: ['menhir', 'menhirtall', 'menhir', 'menhirfallen'][(i * 7) % 4], x, z, yaw: a })),
    { p: 'slab', x: 0, z: 0, s: 1.4 },
  ],
  oldcamp: [
    { p: 'coldfire', x: 0, z: 0 },
    { p: 'torntent', x: -5.2, z: -2.6, yaw: 1.0 },
    { p: 'torntent', x: 1.6, z: -5.8, yaw: -0.2 },
    { p: 'torntent', x: 5.6, z: 1.4, yaw: -1.7 },
    { p: 'logseat', x: 0.4, z: 2.7, yaw: 3.0 },
    { p: 'crate', x: -3.2, z: 3.6, yaw: 0.6 },
  ],
  giant: [{ p: 'gianttree', x: 0, z: 0, yaw: 0.42 }],
  lightning: [
    { p: 'splittree', x: 0, z: 0 },
    { p: 'boulder', x: -5.4, z: 3.6, s: 0.8 },
  ],
  ruin: [
    { p: 'ruin', x: 0, z: 0, yaw: 0.5 },
    { p: 'crate', x: 4.8, z: 3.0, yaw: 0.2 },
  ],
  wreck: [
    { p: 'wreck', x: 0, z: 0, yaw: 0.9 },
    { p: 'barrel', x: 3.4, z: -2.4 },
  ],
  crater: [{ p: 'meteor', x: 0, z: 0, s: 1.45 }],
  // The big boulder closes the one spot where a slope leads up to the top of the trunks.
  road: [{ p: 'roadblock', x: 0, z: 0, yaw: 0.12 }, { p: 'boulder', x: -7.3, z: -0.6, y: 5.9, s: 3.2, yaw: 2.6 }, { p: 'boulder', x: -4.6, z: -5.2, s: 0.9 }],
};

// Natural spots where bait can lie. y is the height of the surface above the ground. A creature
// that comes for bait in a narrow place walks out to `exit` first.
export const BAIT_SPOTS = {
  stump: { x: 0, z: 0, y: 0.92, r: 1.7 },
  circle: { x: 0, z: 0, y: 0.48, r: 1.5 },
  oldcamp: { x: 0, z: 0, y: 0.16, r: 1.4 },
  altar: { x: 0, z: 0, y: 0.85, r: 1.4 },
  jetty: { x: 15.6, z: 0, y: 0, r: 1.8 },
  boat: { x: 0, z: 0, y: 0.35, r: 1.9 },
  oak: { x: 0.9, z: 1.7, y: 0.1, r: 1.5 },
  ridge: { x: 0, z: 0, y: 0.42, r: 1.5 },
  cave: { x: 0.6, z: -12.6, y: 0.34, r: 1.6, exit: { x: 0.2, z: 3.4 } },
  wreck: { x: 2.4, z: 1.2, y: 0.1, r: 1.6 },
  giant: { x: 5.6, z: 0.4, y: 0.1, r: 1.7 },
  tower: { x: 0.9, z: -0.9, y: 6.4, r: 1.6 },
  lightning: { x: 0.3, z: 1.5, y: 0.1, r: 1.4 },
  ruin: { x: 0.1, z: -1.2, y: 0.1, r: 1.5 },
};
