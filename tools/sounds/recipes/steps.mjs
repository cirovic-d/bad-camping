import { cuts, each, hits, whole, times } from '../cook.mjs';

// Feet, bodies and breath.

export const STEPS = {
  step_grass: { loud: 0.15, parts: [each(hits('0854', 0.3, { lp: 7000 }), hits('0855', 0.34, { lp: 6500 }))] },
  step_leaves: { loud: 0.17, parts: [each(hits('2889', 0.36), hits('0137', 0.4)), hits('0085', 0.16, { lp: 420, gain: 0.7 })] },
  step_dirt: { loud: 0.15, parts: [hits('0510', 0.26, { lp: 3000, rate: 0.92 }), hits('0854', 0.2, { lp: 900, gain: 0.8 })] },
  step_rock: { loud: 0.14, parts: [each(hits('0606', 0.26, { lp: 5200 }), hits('0839', 0.24, { lp: 5000 }))] },
  step_wood: { loud: 0.17, parts: [each(hits('0165', 0.3), hits('1515', 0.3), hits('1845', 0.34))] },
  step_water: { loud: 0.18, parts: [whole(['1529', '1531', '1532', '1533', '1530'], { rate: [0.95, 1.2], lp: 7500, down: 0.2 }), hits('0495', 0.3, { gain: 0.6 })] },
  swim: { loud: 0.18, parts: [whole(['1532', '1530', '1531', '1529'], { rate: [0.62, 0.78], lp: 4200, up: 0.03, down: 0.3 })] },
  hoof: { loud: 0.18, parts: [hits('0610', 0.2, { lp: 3600, rate: [0.86, 1] }), hits('0085', 0.18, { lp: 700, gain: 0.6 })] },
  bush: { loud: 0.17, parts: [cuts('0137', [[0.2, 1], [2, 2.9], [4, 4.7], [5.6, 6.5], [7.4, 8.1]], { rate: [1.15, 1.4], up: 0.05, down: 0.3 }), hits('0013', 0.4, { gain: 2, up: 0.05, down: 0.2 })] },
  bush_twig: { loud: 0.18, parts: [each(hits('1299', 0.3), cuts('1300', [[0.16, 0.5]]), hits('1301', 0.3))] },

  pain: { loud: 0.24, parts: [whole(['hurt_01', 'hurt_02', 'hurt_03', 'hurt_04', 'hurt_05'], { rate: [0.86, 0.94] })] },
  gasp: { loud: 0.2, parts: [cuts('1103', [[1.3, 2.7], [2.85, 4.2], [5.8, 7], [12.65, 13.4]], { up: 0.02, down: 0.2 })] },
  breath: { loud: 0.14, parts: [cuts('1103', [[1.35, 2.75], [4.2, 5.75], [7, 8.3], [11.2, 12.6], [12.7, 14]], { up: 0.06, down: 0.3 })] },
  tumble: { loud: 0.26, parts: [whole(['2452', '2453', '2454', '2455', '2456']), hits('1104', 0.6, { gain: 1.4, down: 0.3 })] },
  down: { loud: 0.26, parts: [whole(['2456', '2454', '2453']), cuts('1405', [[1.9, 3.6]], { at: 0.5, gain: 0.5, down: 0.6, rate: [0.86, 0.98] })] },
  died: { loud: 0.24, parts: [whole(['2455', '2452'], { rate: 0.72, lp: 2600 }), cuts('1404', [[2.5, 5]], { at: 0.55, gain: 0.6, rate: 0.78, down: 1.2 })] },
  cloth: { loud: 0.13, parts: [each(hits('1104', 0.5, { up: 0.02, down: 0.2 }), hits('0013', 0.34, { up: 0.01, down: 0.12 }))] },
  bonk: { loud: 0.26, parts: [hits('0374', 0.2, { lp: 1900, rate: [0.8, 0.95] }), hits('0597', 0.16, { gain: 0.3 })] },
  yawn: { loud: 0.18, parts: [cuts('1406', [[0.9, 5]], { rate: [0.92, 1.06], down: 0.5 })] },
  morning: { loud: 0.16, parts: [whole('0283', { lp: 1900, hp: 300 }), whole('0283', { lp: 1100, hp: 300, at: 0.42, gain: 0.35 }), whole('0283', { lp: 800, hp: 260, at: 0.9, gain: 0.16 })] },
  heart: { loud: 0.3, parts: [cuts('0218', [[0.0, 0.6], [0.92, 1.52], [1.8, 2.4], [2.69, 3.29]], { lp: 190, down: 0.2 })] },
  swallow: { loud: 0.17, parts: [each(whole('burble_01'), whole('burble_02'), whole('1709', { lp: 1500 }), whole('burp_01', { rate: 1.1 }))] },
  chew: { loud: 0.17, parts: [times(each(whole('eat_01'), whole('eat_02'), whole('eat_03'), whole('eat_04')), [[0, 1, 0], [0.42, 0.8, 1], [0.86, 0.9, 2]])] },
};
