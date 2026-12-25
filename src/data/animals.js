// Every ordinary animal. To add one that behaves like an existing one: copy an entry, pick a
// `brain` from src/sim/animals/, add its name, meat and parts in lang/en.js and items.js, and a
// model in src/models/animals/. It sounds like the animal whose brain it has.
//
// size scales the model. body/head: spheres that bullets test [up, forward, radius].
// see/hear: metres. hear multiplies the loudness radius. active: when it is about.
// count: how many the map keeps. group: how many appear together. where: see population.js.

export const ANIMALS = {
  rabbit: {
    hp: 15, brain: 'rabbit', walk: 1.6, run: 6.6, mass: 2, body: [0.17, 0, 0.21], head: [0.33, 0.2, 0.12],
    see: 13, hear: 1.0, active: 'day', count: 16, group: [1, 3], where: 'meadow',
    meat: ['rabbit_meat', 1], parts: ['rabbit_foot', 'rabbit_pelt'],
  },
  frog: {
    hp: 5, brain: 'frog', walk: 1.4, run: 3.6, mass: 0.4, body: [0.1, 0, 0.17], head: [0.15, 0.12, 0.1],
    see: 6, hear: 0.6, active: 'any', count: 15, group: [1, 3], where: 'shore',
    meat: ['frog_meat', 1], parts: ['frog_eye', 'frog_legs'],
  },
  pheasant: {
    hp: 12, brain: 'pheasant', walk: 1.1, run: 9, mass: 1.4, body: [0.28, 0, 0.22], head: [0.52, 0.2, 0.1],
    see: 8, hear: 0.7, active: 'day', count: 7, group: [1, 2], where: 'grass',
    meat: ['pheasant_meat', 1], parts: ['pheasant_feather'],
  },
  fox: {
    hp: 35, brain: 'fox', walk: 1.7, run: 6.0, mass: 7, body: [0.36, 0, 0.26], head: [0.5, 0.45, 0.16],
    see: 18, hear: 1.1, active: 'any', count: 5, group: [1, 1], where: 'forest',
    meat: ['fox_meat', 1], parts: ['fox_tail', 'fox_pelt'],
  },
  deer: {
    hp: 80, brain: 'deer', walk: 1.3, run: 8.6, mass: 70, body: [1.0, 0, 0.44], head: [1.72, 0.72, 0.22],
    see: 24, hear: 1.1, active: 'day', count: 11, group: [3, 4], where: 'glade',
    meat: ['deer_meat', 3], parts: ['antler', 'deer_hide'],
  },
  boar: {
    hp: 120, brain: 'boar', walk: 1.2, run: 6.4, mass: 90, body: [0.58, 0, 0.42], head: [0.55, 0.62, 0.26],
    see: 13, hear: 0.8, active: 'any', count: 5, group: [1, 2], where: 'forest',
    meat: ['boar_meat', 3], parts: ['boar_tusk', 'boar_hide'], attack: { damage: 18, reach: 1.3, windup: 0.55, knock: 7 },
  },
  wolf: {
    hp: 60, brain: 'wolf', walk: 1.9, run: 6.3, mass: 40, body: [0.66, 0, 0.34], head: [0.86, 0.6, 0.18],
    see: 26, hear: 1.3, active: 'night', count: 6, group: [2, 3], where: 'forest',
    meat: ['wolf_meat', 2], parts: ['wolf_fang', 'wolf_pelt'], attack: { damage: 12, reach: 1.5, windup: 0.5, knock: 2 },
  },
  owl: {
    hp: 15, brain: 'owl', walk: 0, run: 7.0, mass: 1.6, body: [0.24, 0, 0.21], head: [0.46, 0.04, 0.16],
    see: 9, hear: 0.45, active: 'night', count: 8, group: [1, 1], where: 'perch',
    meat: ['owl_meat', 1], parts: ['owl_feather', 'owl_claw'],
  },
  bat: {
    hp: 5, brain: 'bat', walk: 3.2, run: 5.0, mass: 0.1, body: [0, 0, 0.2], head: [0.05, 0.08, 0.08],
    see: 3, hear: 0.3, active: 'night', count: 8, group: [2, 3], where: 'lights',
    meat: ['bat_meat', 1], parts: ['bat_wing'],
  },

  // The three legends. They never wander in by themselves, see src/sim/legends.js.
  unicorn: {
    hp: 60, brain: 'unicorn', walk: 1.1, run: 10.5, mass: 90, body: [1.05, 0, 0.46], head: [1.8, 0.8, 0.24],
    see: 15, hear: 1.0, active: 'legend', count: 0, group: [1, 1], where: 'shore', legend: 'unicorn_horn', meat: ['deer_meat', 0], parts: [],
  },
  centaur: {
    hp: 620, brain: 'centaur', walk: 1.4, run: 7.4, mass: 160, body: [1.05, 0, 0.55], head: [2.3, 0.62, 0.26],
    see: 15, hear: 0.6, active: 'legend', count: 0, group: [1, 1], where: 'glade', legend: 'centaur_shoe', meat: ['deer_meat', 0], parts: [],
    attack: { damage: 24, reach: 3.0, windup: 0.85, knock: 6 },
  },
  cerberus: {
    hp: 1150, brain: 'cerberus', walk: 1.6, run: 6.6, mass: 220, body: [1.1, 0, 0.75], head: [1.5, 1.05, 0.42],
    see: 24, hear: 1.0, active: 'legend', count: 0, group: [1, 1], where: 'crater', legend: 'cerberus_paw', meat: ['wolf_meat', 0], parts: [],
    attack: { damage: 22, reach: 2.6, windup: 0.8, knock: 6 },
  },
};

export const ANIMAL_IDS = Object.keys(ANIMALS).filter((id) => !ANIMALS[id].legend);
