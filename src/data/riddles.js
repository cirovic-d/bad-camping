// The five riddles and their allowed answers. Each new game rolls one value from each list.
// Words live in lang/en-stories.js. item is an item type, or 'spoiled' for any spoiled meat.
export const RIDDLES = {
  rabbit: { item: 'rabbit_foot', species: 'rabbit', count: [10, 14], spots: ['stump', 'circle', 'oldcamp'], hour: 'midnight', after: 0 },
  frog: { item: 'frog_eye', species: 'frog', count: [5, 8], spots: ['altar', 'jetty', 'boat'], hour: 'dusk', after: 0 },
  deer: { item: 'antler', species: 'deer', count: [3, 5], spots: ['oak', 'circle', 'ridge'], hour: 'dawn', after: 0 },
  bear: { item: 'spoiled', species: 'boar', count: [4, 6], spots: ['cave', 'wreck', 'giant'], hour: 'noon', after: 2 },
  owl: { item: 'owl_feather', species: 'owl', count: [6, 9], spots: ['tower', 'lightning', 'ruin'], hour: 'deepnight', after: 2 },
};
export const RIDDLE_IDS = Object.keys(RIDDLES);

// Start of each time window in minutes after midnight. Every window is one in-game hour long.
export const HOURS = { midnight: 0, deepnight: 120, dawn: 360, noon: 720, dusk: 1170 };
export const WINDOW = 60;
export const CALL_RANGE = 40; // metres within which a living player must wait

export const LEGENDS = {
  unicorn: { drop: 'unicorn_horn', pageSpots: ['tower', 'ruin'], from: 300, to: 450 },
  centaur: { drop: 'centaur_shoe', pageSpots: ['oldcamp', 'lightning'], from: 1110, to: 1230, quiet: 180 },
  cerberus: { drop: 'cerberus_paw', pageSpots: ['cave', 'wreck'], from: 1260, to: 300 },
};
export const LEGEND_IDS = Object.keys(LEGENDS);
export const PAGES_AFTER = 3; // trophies
