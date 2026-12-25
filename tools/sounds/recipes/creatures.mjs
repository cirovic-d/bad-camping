import { cuts, each, hits, times, whole } from '../cook.mjs';

// The six. Real animals and people, slowed down, turned around and laid over one another.

const cat = (o) => whole(['1881', '1882', '1883', '1884'], o);
const earth = (o) => hits('0085', 0.4, { lp: 1400, rate: 0.6, ...o });
const boom = (o) => hits('1044', 0.5, { lp: 130, rate: 0.6, down: 0.3, ...o });
const pops = (o) => each(whole('1707', o), whole('1708', o), whole('1709', o), whole('1710', o));
const crack = (o) => each(cuts('1408', [[0.2, 0.8]], o), cuts('1409', [[0.08, 0.7]], o), cuts('1300', [[0.14, 0.8]], o));
const leaves = (o) => times(hits('2889', 0.5, o), [[0], [0.14, 0.8, 1], [0.3, 0.9, 2], [0.47, 0.6, 3]]);

export const CREATURES = {
  // Lucky
  lucky_scream: { loud: 0.32, parts: [whole(['1212', '1214', '1213', '1215'], { rate: [0.62, 0.7], drive: 2.4, down: 0.5 }), whole(['1213', '1215', '1212', '1214'], { rate: 0.4, gain: 0.5, lp: 1800, at: 0.1, down: 0.8 }), cat({ rate: 0.6, gain: 0.6 })] },
  lucky_squeal: { loud: 0.27, parts: [whole(['1215', '1212', '1214', '1213'], { rate: [1, 1.2], drive: 2, down: 0.3 }), cat({ rate: 0.9, gain: 0.4 })] },
  lucky_dig: { loud: 0.26, parts: [times(hits('1084', 0.5, { over: 0.1, rate: 0.75 }), [[0], [0.24, 0.9, 1], [0.46, 1, 2], [0.7, 0.9, 3], [0.92, 0.8, 4]]), times(earth({}), [[0.1], [0.4, 0.9, 1], [0.8, 0.9, 2]])] },
  lucky_rumble: { loud: 0.28, parts: [cuts('1441', [[62, 64.4], [65, 67.4], [73, 75.4], [87, 89.4]], { rate: 0.42, lp: 420, up: 0.5, down: 1.6 }), cuts('0580', [[1, 3], [5, 7], [9, 11]], { rate: 0.4, lp: 500, gain: 0.7, up: 0.4, down: 1.4 })] },
  lucky_thump: { loud: 0.3, parts: [times(hits('1044', 0.3, { lp: 240, rate: 0.8 }), [[0], [0.21, 0.95, 1], [0.4, 1, 2]]), times(hits('2889', 0.2, { lp: 2400 }), [[0, 0.6], [0.21, 0.6, 1], [0.4, 0.6, 2]])] },
  lucky_rattle: { loud: 0.24, parts: [times(cuts('0596', [[3.84, 4.2], [6.92, 7.2], [23.59, 23.9], [25, 25.3], [26.49, 26.8]], { rate: [1, 1.3] }), [[0], [0.12, 0.8, 1], [0.24, 0.9, 2], [0.4, 0.7, 3]]), leaves({ gain: 0.7 })] },

  // Mother Croak
  croak_call: { loud: 0.34, parts: [whole(['1338', '1709', '1708'], { rate: [0.34, 0.4], drive: 1.8, lp: 2400, down: 0.4 }), cuts('0819', [[8.82, 9.1], [6.4, 6.7], [8.5, 8.8]], { rate: 0.3, gain: 0.9, lp: 1800 }), cuts('0242', [[0.5, 1.2], [2.7, 3.4], [1.55, 2.2]], { rate: 0.45, gain: 0.6, at: 0.2, lp: 1500 })] },
  croak_blast: { loud: 0.46, parts: [cuts('0242', [[0.5, 1.4], [2.7, 3.6]], { rate: 0.4, drive: 3, lp: 3000, down: 0.9 }), whole(['1338', '1338'], { rate: 0.28, gain: 0.9, drive: 2, down: 0.7 }), cuts('0819', [[8.82, 9.1], [6.4, 6.7]], { rate: 0.2, gain: 1, lp: 1300 }), boom({ gain: 1.6 }), whole(['roar_02', 'monster_04'], { rate: 0.5, gain: 0.6, drive: 2 })] },
  croak_inhale: { loud: 0.27, parts: [cuts('1246', [[0.3, 3.4], [0.9, 3.8]], { rate: 0.6, lp: 2600, up: 0.7, down: 0.4 }), cuts('1345', [[1.5, 3], [3.8, 5.2]], { rev: true, rate: 0.45, gain: 0.7, up: 0.6 })] },
  croak_swell: { loud: 0.26, parts: [whole(['1280', '3177'], { rate: [0.62, 0.72], down: 0.5 }), whole('1281', { rate: 0.5, at: 0.6, gain: 0.8 }), cuts('0554', [[1, 2.6], [7, 8.6]], { rate: 0.5, gain: 1.4, lp: 1500 })] },
  sac_pop: { loud: 0.4, parts: [pops({ rate: 0.8, gain: 0.8 }), whole(['1520', '1519', '1521'], { rate: 0.75, gain: 0.8 }), whole(['2593', '2596', '2594'], { rate: 0.6, gain: 0.9 }), whole('roar_01', { rate: 0.6, gain: 0.7, at: 0.15 })] },
  tongue: { loud: 0.3, parts: [whole(['1795', '1796'], { rate: [1.1, 1.3] }), hits('0597', 0.16, { at: 0.22 }), whole(['spit_01', 'spit_02', 'spit_03'], { at: 0.24, rate: 0.8 })] },
  gulp: { loud: 0.28, parts: [cuts('0150', [[5.45, 6], [6, 6.5], [11.66, 12.3]], { rate: 0.7 }), whole(['burble_01', 'burble_02'], { rate: 0.6, at: 0.1, gain: 0.8 }), whole(['1281', '3176'], { rate: 0.8, at: 0.3, gain: 0.6 })] },
  splat: { loud: 0.28, parts: [whole(['1530', '1531', '1532', '1533'], { rate: [0.62, 0.8], lp: 5200 }), whole(['2593', '2594', '2595', '2596'], { rate: 0.8, gain: 0.8 }), hits('0597', 0.14, { gain: 0.5, lp: 1800 })] },
  spit: { loud: 0.25, parts: [whole(['spit_01', 'spit_02', 'spit_03'], { rate: [0.7, 0.85] }), pops({ rate: 1.1, gain: 0.5 }), hits('0572', 0.4, { at: 0.08, gain: 0.5 })] },

  // The Crown
  crown_call: { loud: 0.32, parts: [cuts('3618', [[1.25, 4.4]], { rate: [0.52, 0.6], down: 1.4 }), cuts('3618', [[1.3, 4.2]], { rev: true, rate: 0.4, gain: 0.45, at: 0.5, lp: 1800, up: 1.2, down: 1.6 }), cuts('3617', [[0.58, 1.6], [2.68, 3.8]], { rate: 0.45, gain: 0.4, at: 1.2 })] },
  crown_paw: { loud: 0.27, parts: [times(earth({ rate: 0.8, lp: 2600 }), [[0], [0.42, 1, 1], [0.86, 1, 2]]), times(hits('0610', 0.16, { lp: 1200, rate: 0.6 }), [[0.02], [0.44, 1, 1], [0.88, 1, 2]])] },
  crown_snort: { loud: 0.28, parts: [whole(['1543', '0285', '0286', '0287'], { rate: [0.62, 0.72], down: 0.4 }), whole(['0287', '1543', '0285', '0286'], { rate: 0.5, gain: 0.5, at: 0.12 })] },
  crown_charge: { loud: 0.3, parts: [cuts('0611', [[1, 4.2], [5, 8.2]], { rate: 0.82, lp: 2600, up: 0.1, down: 1 }), whole(['1543', '0286'], { rate: 0.6, gain: 0.7 }), boom({ gain: 0.6 })] },
  antlers_stick: { loud: 0.4, parts: [cuts('1441', [[76.7, 78], [78.7, 80]], { down: 0.6 }), crack({ gain: 1.2, rate: 0.7 }), hits('0374', 0.4, { rate: 0.5, lp: 900, gain: 1.2 }), cuts('0904', [[13.2, 14.8]], { gain: 0.5, at: 0.1, up: 0.1, down: 0.8 })] },
  ghosts: { loud: 0.24, parts: [cuts('3617', [[0.58, 1.6], [4.56, 5.6]], { rev: true, rate: 0.6, up: 0.4, down: 0.5, lp: 3000 }), cuts('0040', [[0.1, 5], [2, 6.7]], { rate: 0.6, gain: 4, up: 0.5, down: 2 }), whole(['1945', '1946'], { rate: 0.7, gain: 0.4, up: 0.8, down: 1.6, lp: 900 })] },
  ghost_gone: { loud: 0.2, parts: [hits('0573', 0.8, { rev: true, rate: 0.8, up: 0.2, down: 0.1 }), cuts('0040', [[0.15, 2], [2.1, 4]], { at: 0.3, gain: 3, rate: 1.3, down: 1 })] },

  // Rotgut
  rotgut_roar: { loud: 0.42, parts: [cat({ rate: [0.34, 0.4], drive: 2.6, down: 0.9 }), whole(['2110', '2111'], { rate: 0.6, gain: 0.3, lp: 1500, down: 1.5 }), whole(['roar_02', 'roar_03', 'monster_04', 'monster_07'], { rate: 0.55, drive: 2, gain: 0.7, at: 0.08 }), boom({ gain: 0.6 })] },
  rotgut_growl: { loud: 0.26, parts: [cat({ rate: [0.42, 0.5], lp: 1500, down: 0.5 }), cuts('2109', [[0, 1.4], [1.2, 2.7]], { rate: 0.6, gain: 0.7, lp: 1700, down: 0.6 })] },
  rotgut_grunt: { loud: 0.28, parts: [cuts('1658', [[0.05, 0.5], [0.89, 1.3], [2.07, 2.5]], { rate: [0.42, 0.5], drive: 1.6 }), whole(['troll_01', 'troll_02', 'troll_03'], { rate: 0.6, gain: 0.7 })] },
  rotgut_gurgle: { loud: 0.27, parts: [whole(['3177', '1280'], { rate: 0.5, down: 0.6 }), cuts('0150', [[5.4, 7], [11.6, 13]], { rate: 0.55, gain: 0.6 }), whole(['cough_01', 'cough_03'], { rate: 0.5, at: 0.7, gain: 0.8, drive: 1.6 })] },
  log_lands: { loud: 0.38, parts: [cuts('1441', [[77, 78.4], [76.2, 77.4], [78.4, 79.8]], { rate: 0.85, down: 0.7 }), boom({ gain: 1.2 })] },

  // The Quiet
  quiet_screech: { loud: 0.4, parts: [cuts('1400', [[0.79, 2], [5.49, 6.7], [10.13, 11.3], [15.04, 16.2]], { rate: [0.72, 0.8], drive: 2.6, down: 0.6 }), cuts('1400', [[5.49, 6.7], [15.04, 16.2]], { rate: 0.4, gain: 0.7, drive: 2, at: 0.05 }), whole(['scream_01', 'scream_02'], { rate: 0.7, gain: 0.5, at: 0.05 })] },
  quiet_eyes: { loud: 0.22, parts: [cuts('1763', [[0.15, 2.4], [5.2, 7]], { rev: true, rate: 0.55, up: 0.6, down: 0.6 }), whole(['1946', '1945'], { rate: 0.42, gain: 0.5, up: 0.8, down: 1.4, lp: 700 })] },
  quiet_inhale: { loud: 0.27, parts: [cuts('1345', [[1.5, 3.2], [3.8, 5.4], [8.5, 10]], { rev: true, rate: 0.5, up: 0.8, down: 0.1 }), cuts('1400', [[0.79, 2], [10.13, 11.3]], { rev: true, rate: 0.4, gain: 0.6, at: 0.6, up: 1, down: 0.06, lp: 3000 })] },
  quiet_ruffle: { loud: 0.24, parts: [cuts('0476', [[3.38, 4.4], [5.98, 7.4], [0.24, 1.5]], { rate: 0.6, down: 0.5 }), hits('0671', 0.4, { gain: 0.5, rate: 0.7, at: 0.1 })] },
  quiet_dive: { loud: 0.32, parts: [whole(['1795', '1796'], { rate: 0.34, up: 0.1, down: 0.5 }), hits('0573', 0.8, { rate: 0.4, gain: 0.8, at: 0.2, up: 0.1, down: 0.4 }), cuts('0476', [[0.24, 1.4], [6, 7.2]], { rate: 0.5, gain: 0.5 })] },

  // The last one
  rade_scream: { loud: 0.42, parts: [cuts('2107', [[0, 2], [4.5, 6.4]], { rate: 0.62, drive: 3, down: 0.8 }), whole(['scream_02', 'scream_01'], { rate: 0.45, gain: 0.8, drive: 2 }), cat({ rate: 0.4, gain: 0.7, at: 0.1 }), cuts('3618', [[2, 4]], { rate: 0.5, gain: 0.5, at: 0.3, down: 1 })] },
  rade_laugh: { loud: 0.3, parts: [whole(['2098', '2093', '2097', '2095'], { rate: [0.56, 0.66], drive: 1.5, down: 0.8 }), whole(['2094', '2096', '2092', '2098'], { rev: true, rate: 0.5, gain: 0.35, lp: 1800, up: 0.4, down: 0.4 })] },
  rade_stretch: { loud: 0.28, parts: [cuts('0554', [[1, 3.6], [6, 8.4], [12, 14.4]], { rate: 0.55, gain: 2, lp: 2600 }), times(crack({ rate: 0.8 }), [[0.2], [0.55, 0.8, 1], [0.95, 1, 2]]), cuts('1639', [[1.8, 2.8], [6.9, 8]], { rate: 0.6, gain: 0.6, at: 0.3 })] },
  rade_rummage: { loud: 0.27, parts: [times(each(hits('1104', 0.5, { gain: 1.6 }), hits('0576', 0.3)), [[0], [0.3, 1, 1], [0.62, 0.9, 2]]), times(each(hits('0403', 0.3, { rate: 0.8, gain: 0.35 }), hits('0543', 0.3, { gain: 0.4, over: 0.3 })), [[0.22], [0.7, 0.8, 1]]), whole(['2096', '2092'], { rate: 0.7, gain: 0.3 })] },
  laid: { loud: 0.27, parts: [hits('0576', 0.4, { lp: 1200 }), cuts('0580', [[0.25, 2.2], [9, 11]], { rate: 0.55, gain: 0.7, lp: 1200, down: 1.4 }), whole(['1946', '1945'], { rev: true, rate: 0.4, gain: 0.4, up: 1.2, down: 0.1, lp: 800 })] },
  glove: { loud: 0.27, parts: [whole('0271', { rate: 0.35, gain: 0.5 }), cuts('0671', [[12.3, 13.4], [18.1, 19.1]], { rate: 0.6, at: 0.5, gain: 0.8 }), times(crack({ rate: 0.7, gain: 0.8 }), [[0.9], [1.3, 1, 1], [1.7, 1, 2]]), whole('1338', { rate: 0.3, at: 1.9, gain: 0.5, lp: 900 })] },

  // All of them
  slam: { loud: 0.46, parts: [boom({ gain: 2 }), hits('1022', 0.6, { rate: 0.5, gain: 0.9 }), cuts('1441', [[76.7, 77.7], [77.6, 78.6], [78.7, 79.7]], { rate: 0.6, lp: 900, gain: 0.8, down: 0.6 }), earth({ gain: 1.2, at: 0.05 })] },
  burst: { loud: 0.44, parts: [boom({ gain: 1.6 }), times(earth({ gain: 1.4 }), [[0], [0.1, 1, 1], [0.24, 1, 2], [0.4, 0.8, 3], [0.6, 0.6, 4]]), hits('1022', 0.5, { rate: 0.8, gain: 0.5, at: 0.3 }), whole(['1795', '1796'], { rate: 0.5, gain: 0.7 })] },
  foe_dies: { loud: 0.36, parts: [cuts('2106', [[7.6, 9.8]], { rate: 0.45, down: 2, lp: 2200 }), whole(['1280', '3177'], { rate: 0.4, at: 1.2, gain: 0.7, down: 1.4 }), boom({ at: 2.7, gain: 1.6 }), leaves({ at: 2.75, gain: 0.8 })] },
};
