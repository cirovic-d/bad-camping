// The one hand-composed map. x grows to the east, z grows to the south, all in metres.
// Place names come from strings.js under `places`.

export const MAP_SIZE = 400;
export const HALF = MAP_SIZE / 2;
export const MAP_SEED = 7741;
export const SOUTH_END = 179; // the road goes on round a bend, but nobody gets further

// r: radius kept clear of trees. flat: radius levelled for building. h: ground height there.
export const PLACES = {
  camp: { x: 0, z: 4, r: 19, flat: 17, h: 3.2 },
  vendor: { x: 42, z: -32, r: 12, flat: 10, h: 3.9 },
  stump: { x: -60, z: -40, r: 16, flat: 13, h: 4.2 },
  oak: { x: -62, z: 56, r: 15, flat: 9, h: 5.6 },
  swamp: { x: -128, z: 28, r: 20, flat: 0 },
  altar: { x: -136, z: 20, r: 7, flat: 5, h: 1.55, bait: true },
  lake: { x: 122, z: 6, r: 38, flat: 0 },
  jetty: { x: 88, z: 10, r: 9, flat: 5, h: 1.5 },
  boat: { x: 112, z: 32, r: 9, flat: 0 },
  cave: { x: -36, z: -152, r: 13, flat: 13, h: 5.4 },
  ridge: { x: 40, z: -112, r: 12, flat: 6, h: 16.5 },
  tower: { x: 104, z: 104, r: 14, flat: 9, h: 9.6 },
  circle: { x: 40, z: 118, r: 16, flat: 13, h: 5.0 },
  oldcamp: { x: -146, z: -66, r: 14, flat: 11, h: 4.6 },
  giant: { x: -104, z: -120, r: 15, flat: 8, h: 5.2 },
  lightning: { x: -126, z: 122, r: 14, flat: 9, h: 6.4 },
  ruin: { x: -60, z: 142, r: 13, flat: 10, h: 4.8 },
  wreck: { x: 152, z: 146, r: 13, flat: 10, h: 4.4 },
  crater: { x: 142, z: -142, r: 30, flat: 0 },
  road: { x: 4, z: 166, r: 9, flat: 0 },
};

export const HILLS = [
  { x: 104, z: 104, rx: 40, rz: 40, h: 5 },
  { x: 40, z: -114, rx: 52, rz: 20, h: 12.5 },
  { x: 72, z: -118, rx: 26, rz: 15, h: 6 },
  { x: -36, z: -182, rx: 44, rz: 22, h: 9 },
  { x: -170, z: -140, rx: 50, rz: 40, h: 7 },
  { x: -96, z: 92, rx: 34, rz: 26, h: 5 },
  { x: 168, z: 74, rx: 26, rz: 30, h: 6 },
  { x: -20, z: -74, rx: 26, rz: 18, h: 3.5 },
  { x: 60, z: 58, rx: 24, rz: 22, h: 3.6 },
  { x: -170, z: 170, rx: 50, rz: 44, h: 6 },
];

export const LAKE = { x: 122, z: 6, rx: 36, rz: 35, level: 0.8, depth: 3.1 };
export const SWAMP = { x: -128, z: 28, rx: 34, rz: 31, level: 1.0 };
export const CRATER = { x: 142, z: -142, r: 22, rim: 31, depth: 7.5, rimHeight: 3.4 };

// width in metres. The road is wide and rutted, the rest are footpaths.
export const TRAILS = [
  { w: 1.5, pts: [[9, -5], [20, -13], [30, -17], [37, -24]] },
  { w: 1.4, pts: [[-12, -4], [-24, -16], [-36, -30], [-50, -37]] },
  { w: 1.2, pts: [[-70, -46], [-92, -50], [-116, -60], [-136, -64]] },
  { w: 1.2, pts: [[-64, -52], [-76, -74], [-84, -96], [-96, -112]] },
  { w: 1.1, pts: [[-94, -128], [-76, -140], [-56, -142], [-42, -144]] },
  { w: 1.1, pts: [[-28, -142], [-8, -134], [12, -124], [28, -114]] },
  { w: 1.2, pts: [[45, -43], [54, -64], [50, -84], [44, -101]] },
  { w: 1.1, pts: [[52, -112], [74, -122], [96, -128], [114, -134]] },
  { w: 1.4, pts: [[14, 4], [34, 2], [56, 8], [72, 6], [84, 10]] },
  { w: 1.4, pts: [[-11, 13], [-26, 26], [-40, 42], [-53, 50]] },
  { w: 1.1, pts: [[-73, 53], [-90, 46], [-102, 36], [-113, 28]] },
  { w: 1.1, pts: [[-62, 68], [-54, 92], [-62, 114], [-60, 131]] },
  { w: 1.1, pts: [[-71, 144], [-90, 138], [-104, 128], [-117, 123]] },
  { w: 3.0, road: true, pts: [[3, 20], [-5, 44], [-2, 76], [7, 108], [5, 140], [4, 166], [5, 184], [10, 204], [22, 222], [40, 236], [62, 244], [92, 248]] },
  { w: 1.2, pts: [[8, 112], [18, 118], [28, 118]] },
  { w: 1.2, pts: [[53, 116], [70, 108], [84, 110], [95, 106]] },
  { w: 1.1, pts: [[113, 110], [126, 124], [136, 138], [144, 143]] },
  { w: 1.1, pts: [[106, 93], [112, 78], [108, 60], [111, 43]] },
  { w: 1.1, pts: [[82, 2], [72, -14], [58, -26], [50, -30]] },
];

// Signs at the forks. Each arm points at a place.
export const SIGNS = [
  { x: 10.5, z: -8.5, arms: ['vendor'], big: true },
  { x: -13.5, z: -7, arms: ['stump', 'cave'] },
  { x: 16, z: 6.5, arms: ['lake', 'tower'] },
  { x: -13, z: 16.5, arms: ['oak', 'swamp'] },
  { x: 7, z: 24, arms: ['road', 'circle'] },
  { x: -71.5, z: -50, arms: ['oldcamp', 'giant'] },
  { x: 48.5, z: -45, arms: ['ridge'] },
  { x: -73.5, z: 50.5, arms: ['swamp', 'ruin'] },
  { x: 10.5, z: 108.5, arms: ['circle', 'tower', 'road'] },
  { x: 57, z: -110, arms: ['crater'], faded: true },
  { x: 115.5, z: 113, arms: ['wreck', 'lake'] },
  { x: -71, z: 139, arms: ['lightning'] },
  { x: -41, z: -140.5, arms: ['cave', 'ridge'] },
  { x: 82, z: 14.5, arms: ['jetty', 'vendor'] },
];

// Where rabbits vanish underground.
export const BURROWS = [
  [-40, -58], [-78, -30], [-30, -48], [20, -52], [66, -6], [30, 40], [-34, 70], [-80, 72],
  [58, 132], [22, 134], [-128, -50], [-160, -82], [-84, -104], [70, 80], [-44, 124], [88, 128],
  [8, -92], [-92, 16], [-10, 88], [120, 86],
];
