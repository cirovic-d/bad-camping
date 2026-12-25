// Every item in the game. To add one: add an entry here, a name in lang/en.js and a model
// function with the same key in src/models/items/. Nothing else needs to change.
//
// kind   part | meat | junk | weapon | legend | trophy | page
// size   small and medium go in a pocket slot, big is carried in both hands
// stack  how many share one slot (default 1)
// mass   kilograms, decides throwing distance and how hard it hits
// shape  half extents of the box used for physics [x, y, z], or { r } for a ball
// noise  metres at which animals hear it land. sound: key in sounds.js played on impact

const part = (price, mass, shape, extra) => ({ kind: 'part', size: 'small', stack: 16, price, mass, shape, ...extra });
const meat = (animal, price, mass, shape) => ({ kind: 'meat', animal, size: 'small', stack: 4, price, mass, shape });
const junk = (price, mass, shape, extra) => ({ kind: 'junk', size: 'medium', price, mass, shape, ...extra });
const gun = (weapon, mass, shape) => ({ kind: 'weapon', weapon, size: 'medium', mass, shape, keep: true });
const trophy = (boss, shape) => ({ kind: 'trophy', boss, size: 'medium', price: 0, mass: 3, shape, keep: true, unsellable: true });
const legend = (animal, shape) => ({ kind: 'legend', animal, size: 'medium', price: 0, mass: 1, shape, keep: true, unsellable: true });

export const ITEMS = {
  rabbit_foot: part(6, 0.1, [0.035, 0.035, 0.09]),
  rabbit_pelt: part(11, 0.3, [0.14, 0.04, 0.16], { stack: 6 }),
  frog_eye: part(5, 0.05, { r: 0.045 }),
  frog_legs: part(9, 0.1, [0.07, 0.03, 0.1], { stack: 8 }),
  pheasant_feather: part(10, 0.03, [0.02, 0.02, 0.24]),
  fox_tail: part(27, 0.3, [0.06, 0.06, 0.22], { stack: 4 }),
  fox_pelt: part(32, 0.6, [0.2, 0.05, 0.22], { stack: 4 }),
  antler: part(39, 1.4, [0.16, 0.08, 0.3], { stack: 3, size: 'medium' }),
  deer_hide: part(37, 1.6, [0.26, 0.07, 0.26], { stack: 3, size: 'medium' }),
  boar_tusk: part(29, 0.3, [0.03, 0.05, 0.11], { stack: 8 }),
  boar_hide: part(34, 1.8, [0.26, 0.07, 0.24], { stack: 3, size: 'medium' }),
  wolf_fang: part(24, 0.1, [0.025, 0.03, 0.07]),
  wolf_pelt: part(46, 1.2, [0.24, 0.06, 0.26], { stack: 3, size: 'medium' }),
  owl_feather: part(12, 0.03, [0.025, 0.02, 0.18]),
  owl_claw: part(17, 0.08, [0.04, 0.03, 0.06]),
  bat_wing: part(7, 0.05, [0.12, 0.02, 0.08], { stack: 8 }),

  rabbit_meat: meat('rabbit', 11, 0.6, [0.08, 0.05, 0.11]),
  frog_meat: meat('frog', 6, 0.2, [0.06, 0.04, 0.07]),
  pheasant_meat: meat('pheasant', 16, 0.7, [0.09, 0.07, 0.12]),
  fox_meat: meat('fox', 15, 1, [0.09, 0.06, 0.13]),
  deer_meat: meat('deer', 29, 2.2, [0.13, 0.08, 0.18]),
  boar_meat: meat('boar', 32, 2.6, [0.14, 0.09, 0.17]),
  wolf_meat: meat('wolf', 18, 1.6, [0.1, 0.07, 0.16]),
  owl_meat: meat('owl', 10, 0.5, [0.08, 0.06, 0.1]),
  bat_meat: meat('bat', 4, 0.1, [0.05, 0.03, 0.06]),

  phone: junk(17, 0.5, [0.05, 0.03, 0.1], { size: 'small', noise: 14, sound: 'phone' }),
  wallet: junk(22, 0.2, [0.07, 0.02, 0.06], { size: 'small', noise: 4, sound: 'thud_soft' }),
  shovel: junk(20, 2, [0.1, 0.04, 0.62], { noise: 14, sound: 'metal_tool' }),
  television: junk(67, 14, [0.36, 0.28, 0.26], { size: 'big', noise: 26, sound: 'tv_crash' }),
  gold_coin: junk(49, 0.05, [0.035, 0.012, 0.035], { size: 'small', stack: 8, noise: 5, sound: 'coin' }),
  ring: junk(59, 0.02, [0.025, 0.015, 0.025], { size: 'small', stack: 4, noise: 3, sound: 'coin' }),
  gnome: junk(32, 3, [0.13, 0.26, 0.13], { noise: 12, sound: 'ceramic' }),
  boot: junk(7, 0.8, [0.07, 0.14, 0.15], { noise: 6, sound: 'thud_soft' }),
  toaster: junk(24, 2, [0.16, 0.11, 0.1], { noise: 18, sound: 'toaster' }),
  trumpet: junk(41, 1.2, [0.09, 0.09, 0.27], { noise: 30, sound: 'trumpet' }),
  cone: junk(11, 1.5, [0.16, 0.24, 0.16], { noise: 8, sound: 'plastic' }),
  bowling_ball: junk(29, 7, { r: 0.13 }, { noise: 16, sound: 'bowling' }),
  alarm_clock: junk(21, 0.5, [0.09, 0.1, 0.05], { size: 'small', noise: 32, sound: 'alarm' }),
  rubber_duck: junk(13, 0.2, [0.07, 0.07, 0.09], { size: 'small', noise: 20, sound: 'duck' }),
  frying_pan: junk(18, 1.6, [0.15, 0.03, 0.27], { noise: 22, sound: 'pan' }),
  teapot: junk(26, 1.1, [0.15, 0.1, 0.1], { noise: 12, sound: 'ceramic' }),
  guitar: junk(51, 2, [0.19, 0.06, 0.5], { noise: 26, sound: 'guitar' }),
  tire: junk(15, 9, [0.32, 0.1, 0.32], { size: 'big', noise: 10, sound: 'tire' }),
  typewriter: junk(46, 6, [0.2, 0.11, 0.2], { size: 'big', noise: 18, sound: 'typewriter' }),
  camera: junk(35, 0.7, [0.09, 0.07, 0.07], { size: 'small', noise: 6, sound: 'camera' }),
  bucket: junk(10, 1, [0.14, 0.15, 0.14], { noise: 20, sound: 'bucket' }),
  dentures: junk(16, 0.1, [0.045, 0.03, 0.04], { size: 'small', noise: 7, sound: 'teeth' }),

  pistol: gun('pistol', 1, [0.03, 0.08, 0.12]),
  shotgun: gun('shotgun', 3.2, [0.04, 0.08, 0.45]),
  uzi: gun('uzi', 2.6, [0.04, 0.12, 0.2]),
  rifle: gun('rifle', 3.6, [0.04, 0.09, 0.55]),
  sniper: gun('sniper', 5, [0.05, 0.11, 0.65]),

  trophy_rabbit: trophy('rabbit', [0.12, 0.3, 0.12]),
  trophy_frog: trophy('frog', [0.2, 0.16, 0.2]),
  trophy_deer: trophy('deer', [0.3, 0.26, 0.14]),
  trophy_bear: trophy('bear', [0.22, 0.2, 0.2]),
  trophy_owl: trophy('owl', [0.2, 0.2, 0.16]),

  unicorn_horn: legend('unicorn', [0.04, 0.04, 0.3]),
  centaur_shoe: legend('centaur', [0.1, 0.02, 0.1]),
  cerberus_paw: legend('cerberus', [0.12, 0.08, 0.14]),

  page: { kind: 'page', size: 'small', price: 0, mass: 0.02, shape: [0.1, 0.01, 0.13], unsellable: true, keep: true },
};

export const JUNK = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'junk');
export const MEATS = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'meat');
export const PARTS = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'part');

export const HEAL = { raw: 5, cooked: 35, burnt: 10 };
export const MEAT_PRICE = { raw: 1, cooked: 1.25, burnt: 0.3 };
export const SPOILED_PRICE = 1;

// Seconds on the grill until meat is cooked, and until it is burnt.
export const COOK_TIME = 14;
export const BURN_TIME = 26;

// How it feels to carry. Whatever takes both hands says so, however little it weighs.
export const weightClass = (mass, bothHands) => (bothHands ? 'huge' : mass < 0.4 ? 'light' : mass < 2.5 ? 'handy' : 'heavy');

// What one unit sells for, given its condition.
export function itemPrice(stack) {
  const def = ITEMS[stack.type];
  if (def.kind === 'meat') {
    if (stack.st === 'spoiled') return SPOILED_PRICE;
    return Math.max(1, Math.round(def.price * MEAT_PRICE[stack.st ?? 'raw']));
  }
  return def.price ?? 0;
}
