// Solid shapes of the fixed scenery, in each prop's own space (front is +z).
// box: [x, z, halfX, halfZ, bottom, top, yaw?]   cyl: [x, z, radius, bottom, top]
// mat: what bullets and feet sound like.

const box = (...b) => ({ box: b });
const cyl = (...c) => ({ cyl: c });

export const PROPS = {
  tent: { mat: 'cloth', solid: [box(0, 0, 1.15, 1.6, 0, 1.55)] },
  chest: { mat: 'wood', solid: [box(0, 0, 0.5, 0.3, 0, 0.55)] },
  cooler: { mat: 'metal', solid: [box(0, 0, 0.42, 0.28, 0, 0.5)] },
  firepit: { mat: 'rock', solid: [cyl(0, 0, 0.72, 0, 0.4)] },
  logseat: { mat: 'wood', solid: [box(0, 0, 1.0, 0.24, 0, 0.42)] },
  van: { mat: 'metal', solid: [box(0, 0.1, 1.02, 2.35, 0.25, 2.1), box(0, -2.3, 0.95, 0.5, 0.25, 1.2)] },
  trophypost: { mat: 'wood', solid: [cyl(0, 0, 0.24, 0, 3.6)] },
  noticeboard: { mat: 'wood', solid: [box(0, 0, 1.15, 0.12, 0, 2.2)] },
  mirror: { mat: 'wood', solid: [cyl(0, 0, 0.14, 0, 1.9)] },
  radio: { mat: 'wood', solid: [box(0, 0, 0.3, 0.24, 0, 0.45)] },
  camptable: { mat: 'wood', solid: [box(0, 0, 0.85, 0.45, 0, 0.78)] },
  woodpile: { mat: 'wood', solid: [box(0, 0, 0.9, 0.45, 0, 0.75)] },
  lightpole: { mat: 'wood', solid: [cyl(0, 0, 0.07, 0, 2.8)] },
  signpost: { mat: 'wood', solid: [cyl(0, 0, 0.12, 0, 2.6)] },
  bigsign: { mat: 'wood', solid: [cyl(0, 0, 0.18, 0, 3.0)] },

  hut: {
    mat: 'wood',
    solid: [
      box(0, 0, 4.1, 3.3, -1.0, 0.18),
      box(-3.0, 3.15, 1.0, 0.12, 0, 2.9),
      box(1.35, 3.15, 2.65, 0.12, 0, 2.9),
      box(0, -3.15, 4.0, 0.12, 0, 3.1),
      box(-3.95, 0, 0.12, 3.2, 0, 3.0),
      box(3.95, 0, 0.12, 3.2, 0, 3.0),
      box(-1.2, -0.45, 2.7, 0.36, 0.18, 1.22),
      box(1.55, -1.8, 0.12, 1.35, 0.18, 1.22),
      box(2.3, 2.62, 1.35, 0.4, 0.18, 1.08),
      box(-1.65, 4.0, 1.1, 0.7, -0.5, 0.1),
    ],
    // Shut at night. The rules switch this one on and off.
    door: box(-1.65, 3.15, 0.5, 0.1, 0, 2.5),
  },

  giantstump: { mat: 'wood', solid: [cyl(0, 0, 1.75, 0, 0.92)] },
  smallstump: { mat: 'wood', solid: [cyl(0, 0, 0.42, 0, 0.5)] },
  logpile: { mat: 'wood', solid: [box(0, 0, 1.9, 0.8, 0, 1.1)] },
  hangingoak: { mat: 'wood', solid: [cyl(0, 0, 1.25, 0, 14)] },
  altar: { mat: 'rock', solid: [box(0, 0, 0.95, 0.6, 0, 0.85), cyl(-2.1, -1.0, 0.42, 0, 3.0), cyl(0.2, -2.2, 0.45, 0, 3.7), cyl(2.3, -0.8, 0.4, 0, 2.6)] },
  jetty: { mat: 'wood', solid: [box(0, 0, 8.0, 1.15, -4, 0)] },
  rowboat: { mat: 'wood', solid: [box(0, 0, 0.72, 1.7, -0.6, 0.35)] },
  cave: {
    mat: 'rock',
    solid: [
      box(-5.4, -4.5, 1.6, 6.5, -1, 7), box(5.4, -4.5, 1.6, 6.5, -1, 7), box(0, -11.4, 5.5, 1.6, -1, 7),
      cyl(-5.6, 2.4, 1.6, -1, 5), cyl(5.8, 2.6, 1.7, -1, 5.5),
    ],
  },
  slab: { mat: 'rock', solid: [cyl(0, 0, 0.85, 0, 0.34)] },
  cairn: { mat: 'rock', solid: [cyl(0, 0, 0.55, 0, 1.5)] },
  deadtree: { mat: 'wood', solid: [cyl(0, 0, 0.42, 0, 7)] },
  watchtower: { mat: 'wood', solid: towerSolids() },
  menhir: { mat: 'rock', solid: [box(0, 0, 0.62, 0.36, 0, 3.0)] },
  menhirtall: { mat: 'rock', solid: [box(0, 0, 0.7, 0.42, 0, 4.0)] },
  menhirfallen: { mat: 'rock', solid: [box(0, 0, 0.62, 1.6, 0, 0.62)] },
  torntent: { mat: 'cloth', solid: [box(0, 0, 1.0, 1.4, 0, 0.7)] },
  coldfire: { mat: 'rock', solid: [cyl(0, 0, 0.7, 0, 0.16)] },
  gianttree: {
    mat: 'wood',
    solid: [box(-3.0, 0, 7.0, 1.35, 0, 2.7), box(9.5, 0, 2.6, 1.1, 0, 2.2), cyl(-11.2, 0, 2.6, 0, 5.2)],
  },
  splittree: { mat: 'wood', solid: [cyl(0, 0, 0.95, 0, 9)] },
  ruin: {
    mat: 'rock',
    solid: [
      box(-3.4, 0, 0.25, 2.7, 0, 1.9), box(0, -2.7, 3.6, 0.25, 0, 2.2), box(3.4, -1.4, 0.25, 1.4, 0, 1.2),
      box(-2.0, 2.7, 1.5, 0.25, 0, 0.9), box(0.4, -2.2, 0.95, 0.45, 0, 4.2),
    ],
  },
  wreck: { mat: 'metal', solid: [box(0, 0, 1.15, 2.9, 0, 2.2)] },
  meteor: { mat: 'rock', solid: [cyl(0, 0, 2.6, -2, 3.4)] },
  roadblock: {
    mat: 'wood',
    solid: [box(0, 0, 9.5, 1.5, -1, 3.4), box(-1.5, 3.0, 9.0, 1.2, -1, 2.6)],
  },
  boulder: { mat: 'rock', solid: [cyl(0, 0, 1.0, -0.4, 1.15)] },
  fallenlog: { mat: 'wood', solid: [box(0, 0, 2.3, 0.34, -0.2, 0.62)] },
  crate: { mat: 'wood', solid: [box(0, 0, 0.42, 0.42, 0, 0.8)] },
  barrel: { mat: 'wood', solid: [cyl(0, 0, 0.36, 0, 0.95)] },
};

// Four legs, a platform at 6.4 m, a rail, and one steep stair of steps you can really climb.
function towerSolids() {
  const top = 6.4;
  const solids = [
    cyl(-1.9, -1.9, 0.2, 0, top), cyl(1.9, -1.9, 0.2, 0, top), cyl(-1.9, 1.9, 0.2, 0, top), cyl(1.9, 1.9, 0.2, 0, top),
    box(0, 0, 2.2, 2.2, top - 0.25, top),
    box(0, -2.15, 2.2, 0.07, top, top + 1.0), box(-2.15, 0, 0.07, 2.2, top, top + 1.0),
    box(0.5, 2.15, 1.7, 0.07, top, top + 1.0), box(2.15, 0, 0.07, 2.2, top, top + 1.0),
  ];
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const y = ((i + 1) / steps) * top;
    solids.push(box(-1.75, 2.45 + (steps - 1 - i) * 0.44, 0.5, 0.26, y - 0.4, y));
  }
  return solids;
}
