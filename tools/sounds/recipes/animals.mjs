import { cuts, each, hits, times, whole } from '../cook.mjs';

// Animals of the valley, the legends among them, and Uncle Rade's voice.

const hens = (o) => hits('0453', 0.4, { over: 0.3, ...o });

export const ANIMALS = {
  rabbit_die: { loud: 0.17, parts: [whole(['1212', '1213', '1214', '1215'], { rate: [2.3, 2.7], down: 0.15 })] },
  // A hind foot on the floor of a hutch, twice, and straw.
  rabbit_call: { loud: 0.15, parts: [times(cuts('1376', [[13.77, 13.92], [32.71, 32.86], [45.07, 45.22], [60.39, 60.56]], { rate: [0.62, 0.74], lp: 1500, down: 0.06 }), [[0], [0.19, 0.8, 1]]), cuts('1376', [[19.2, 19.7], [38.98, 39.4], [54.5, 55.1]], { at: 0.42, gain: 0.5, down: 0.25 })] },
  rabbit_hurt: { loud: 0.16, parts: [cuts('0459', [[0.56, 0.82], [3.54, 3.77], [2.12, 2.27], [4.8, 4.95]], { rate: [0.34, 0.42], lp: 5200, down: 0.12 })] },
  frog: { loud: 0.14, parts: [cuts('0819', [[2.76, 3.02], [3.18, 3.45], [5.42, 5.7], [6.14, 6.4], [7.7, 7.95], [8.84, 9.1]], { rate: [0.92, 1.08] })] },
  frog_die: { loud: 0.16, parts: [cuts('0819', [[5.42, 5.72], [7.29, 7.6], [9.14, 9.46]], { rate: [0.62, 0.72] }), whole(['spit_01', 'spit_02', 'spit_03'], { gain: 0.35, at: 0.1 })] },
  frog_hurt: { loud: 0.15, parts: [cuts('0819', [[3.18, 3.42], [6.14, 6.36], [7.7, 7.92], [8.84, 9.06]], { rate: [1.35, 1.5], down: 0.08 }), whole(['spit_02', 'spit_03', 'spit_01'], { gain: 0.25, at: 0.05, rate: 1.3 })] },
  frog_hop: { loud: 0.12, parts: [hits('0495', 0.15, { rate: [1.35, 1.7], down: 0.06 })] },
  // Beats of a bird that leaves. Bats play them faster, owls slower.
  wings: { loud: 0.15, parts: [each(cuts('2891', [[0.32, 0.95], [0.9, 1.6]], { up: 0.03, down: 0.16 }), cuts('2892', [[0.24, 0.85], [0.6, 1.2]], { up: 0.03, down: 0.16 }), cuts('2893', [[0.22, 0.85], [0.55, 1.18]], { up: 0.03, down: 0.16 }))] },
  pheasant: { loud: 0.2, parts: [cuts('0958', [[2.33, 3.5], [22.26, 23.4], [25.5, 26.7], [39.86, 41], [43.76, 44.9]], { hp: 420, down: 0.3 })] },
  pheasant_die: { loud: 0.2, parts: [times(hens({ rate: [1.1, 1.25] }), [[0], [0.2, 0.9, 1], [0.42, 0.7, 2]])] },
  pheasant_hurt: { loud: 0.19, parts: [hens({ rate: [1.25, 1.4], from: 3 }), cuts('0841', [[7.98, 8.6], [10.14, 10.74], [1.5, 2.1], [12.24, 12.6]], { gain: 1.3, down: 0.2 })] },
  flush: { loud: 0.22, parts: [cuts('0476', [[0.24, 1.5], [3.38, 4.4], [5.98, 7.4]], { rate: [0.95, 1.1], down: 0.5 }), each(hits('2889', 0.5, { gain: 0.8 }), hits('0137', 0.5, { gain: 0.8 })), whole('0840', { gain: 0.5, down: 0.4 })] },
  fox: { loud: 0.16, parts: [each(hits('1060', 0.3, { rate: [1.15, 1.25], over: 0.4 }), cuts('0682', [[0.73, 1.1]], { rate: 0.9 }))] },
  fox_hurt: { loud: 0.17, parts: [cuts('1545', [[15.27, 15.45], [6.92, 7.1], [13.38, 13.58], [0.9, 1.08]], { rate: [1.4, 1.6], down: 0.07 })] },
  fox_die: { loud: 0.18, parts: [cuts('1545', [[5.63, 6.6], [12.76, 13.35], [14.8, 15.7]], { rate: [1.2, 1.35], down: 0.3 }), hits('1060', 0.2, { gain: 0.6, rate: 1.3 })] },
  fox_steal: { loud: 0.15, parts: [hits('1060', 0.22, { rate: 1.4, over: 0.4 }), hits('1104', 0.4, { at: 0.12, gain: 0.9 }), hits('2889', 0.4, { at: 0.35, gain: 0.7 })] },
  deer_bark: { loud: 0.24, parts: [cuts('3617', [[0.58, 1.5], [2.68, 3.6], [4.56, 5.5], [6.73, 7.7], [9.3, 10.2]], { rate: [0.9, 1], down: 0.35 })] },
  // Between themselves they only mutter. It is autumn, so now and then a stag moans far away.
  deer_call: { loud: 0.15, parts: [each(cuts('0880', [[1.76, 2.3], [6.58, 7.25], [3.26, 3.86]], { rate: [0.52, 0.6], lp: 2600, up: 0.04, down: 0.3 }), cuts('3618', [[1.4, 2.7], [2.2, 3.6]], { rate: [0.8, 0.9], lp: 2400, up: 0.08, down: 0.6 }))] },
  deer_hurt: { loud: 0.21, parts: [each(cuts('1378', [[0.1, 0.62]], { rate: [0.68, 0.76], down: 0.15 }), cuts('1379', [[0.08, 0.74]], { rate: [0.64, 0.72], down: 0.15 }), cuts('0880', [[10.34, 11.1]], { rate: 0.72, down: 0.25 }))] },
  deer_die: { loud: 0.22, parts: [cuts('3618', [[1.3, 3.1], [2, 4]], { rate: [0.86, 1.05], down: 0.8 }), whole('2453', { gain: 0.35, at: 0.5 })] },
  boar: { loud: 0.17, parts: [each(cuts('1658', [[0.05, 0.5], [0.57, 0.88], [0.89, 1.3], [1.31, 1.7], [2.07, 2.5]], { rate: [0.78, 0.9] }), cuts('1659', [[0.09, 0.55], [1.92, 2.3], [2.35, 2.85], [3.72, 4.2], [5, 5.4]], { rate: [0.75, 0.88] }))] },
  boar_hurt: { loud: 0.22, parts: [cuts('1658', [[2.62, 3.2], [2.06, 2.5], [1.72, 2.05]], { rate: [1.3, 1.5], drive: 1.6, down: 0.12 }), cuts('1659', [[2.78, 3.14], [1.94, 2.2], [0.05, 0.4]], { rate: [1.2, 1.4], gain: 0.5, at: 0.05 })] },
  boar_die: { loud: 0.24, parts: [cuts('1659', [[2.88, 3.7], [5.42, 6.2], [0.58, 1.5]], { rate: [1.25, 1.45], drive: 2, down: 0.4 }), whole(['scream_01', 'scream_02'], { gain: 0.3, rate: 1.1 }), whole('2454', { gain: 0.4, at: 0.45 })] },
  snort: { loud: 0.18, parts: [whole(['0285', '0286', '0287', '1543'], { rate: [0.9, 1.1], down: 0.3 })] },
  wolf_breath: { loud: 0.12, parts: [cuts('1547', [[0.1, 1.4], [2, 3.4], [4, 5.3], [6, 7.4]], { rate: [0.82, 0.92], up: 0.08, down: 0.4 })] },
  growl: { loud: 0.22, parts: [whole(['1881', '1882', '1883', '1884'], { rate: [0.55, 0.66], lp: 2600, down: 0.4 }), cuts('1547', [[1, 2]], { gain: 0.3, rate: 0.6 })] },
  bite: { loud: 0.24, parts: [whole(['1883', '1881', '1884', '1882'], { rate: [0.85, 1], down: 0.2, gain: 0.8 }), hits('0597', 0.12, { at: 0.12, lp: 2200 }), cuts('1409', [[0.08, 0.3]], { at: 0.13, gain: 0.5 })] },
  wolf_hurt: { loud: 0.2, parts: [cuts('1546', [[2.14, 2.34], [8.52, 8.72], [15.5, 15.7], [28.88, 29.1]], { rate: [0.88, 1.02], down: 0.08 }), each(cuts('1884', [[0.02, 0.34]], { rate: 0.7, gain: 0.35, at: 0.1, down: 0.2 }), cuts('1881', [[0.02, 0.34]], { rate: 0.7, gain: 0.35, at: 0.1, down: 0.2 }))] },
  wolf_die: { loud: 0.2, parts: [cuts('1546', [[5.22, 6.3], [13.95, 15], [18.78, 19.8]], { rate: [0.74, 0.86], down: 0.5 })] },
  howl: { loud: 0.2, parts: [whole('howl', { rate: [0.62, 0.74], up: 0.15, down: 0.5 }), whole('howl', { rate: [0.5, 0.58], at: 0.8, gain: 0.45, up: 0.3, down: 0.6, lp: 1400 }), cuts('1546', [[0.05, 1], [8.48, 9.6]], { rate: 0.5, gain: 0.3, at: 0.4, up: 0.3, down: 1 })] },
  hoot: { loud: 0.17, parts: [each(cuts('1763', [[0.1, 2.4], [5.1, 7]], { down: 0.4 }), cuts('1764', [[0.1, 1.5], [5.2, 6.9]], { down: 0.4 }), cuts('0429', [[0.8, 2.4], [14.6, 15.8], [19.5, 20.9]], { up: 0.06, down: 0.5 }))] },
  owl_hurt: { loud: 0.19, parts: [cuts('1400', [[0.24, 0.8], [4.8, 5.4], [9.98, 10.5], [14.78, 15.3]], { rate: [1.25, 1.4], down: 0.18 })] },
  owl_die: { loud: 0.22, parts: [cuts('1400', [[0.8, 2], [5.5, 6.6], [10.1, 11.3]], { rate: [1.05, 1.2] }), cuts('0476', [[0.3, 1]], { gain: 0.6 })] },
  bat: { loud: 0.11, parts: [hits('0458', 0.16, { rate: [1, 1.2] })] },
  bat_hurt: { loud: 0.13, parts: [cuts('0459', [[9.88, 10.02], [10.42, 10.52], [5.94, 6.04]], { rate: [0.62, 0.74], down: 0.05 })] },
  bat_die: { loud: 0.15, parts: [times(hits('0458', 0.12, { rate: 0.9 }), [[0], [0.07, 0.9, 1], [0.15, 0.7, 2], [0.22, 0.5, 3]]), hits('0476', 0.2, { gain: 0.4, rate: 1.4 })] },
  munch: { loud: 0.2, parts: [times(hits('0497', 0.3, { rate: [0.8, 0.9] }), [[0], [0.36, 0.9, 1], [0.74, 0.8, 2]]), whole(['eat_01', 'eat_02', 'eat_03', 'eat_04'], { rate: 0.7, gain: 0.5, at: 0.1 })] },
  vanish: { loud: 0.2, parts: [hits('0573', 0.8, { rev: true, rate: 0.6, up: 0.4, down: 0.1, gain: 0.8 }), times(hits('2889', 0.5), [[0.5], [0.66, 0.9, 1], [0.86, 0.7, 2], [1.1, 0.5, 3]]), cuts('0040', [[0.15, 2.2], [2.1, 4]], { at: 0.6, gain: 2, down: 1.2, rate: 0.7 })] },

  neigh: { loud: 0.2, parts: [whole(['1213', '1215', '1212'], { rate: [0.95, 1.05], down: 0.4 }), cuts('0040', [[0.1, 3], [2.1, 5]], { gain: 3.4, down: 1.6, rate: 1.2 }), cuts('0293', [[0, 3]], { gain: 0.5, rate: 1.5, down: 2 })] },
  unicorn_hurt: { loud: 0.2, parts: [whole(['1214', '1212', '1215', '1213'], { rate: [1.25, 1.4], down: 0.2 }), cuts('0293', [[0, 1.2]], { gain: 0.35, rate: 1.7, down: 0.8 })] },
  centaur_hurt: { loud: 0.24, parts: [whole(['hurt_02', 'hurt_04', 'grunt_03', 'hurt_01'], { rate: [0.66, 0.76] }), whole(['0286', '0287', '0285'], { at: 0.22, gain: 0.7, down: 0.3 })] },
  // Two of them mind, one after the other. The third sleeps through it.
  cerberus_hurt: { loud: 0.25, parts: [cuts('1545', [[5.64, 5.84], [11.5, 11.7], [14.84, 15.05]], { rate: [0.5, 0.56], down: 0.15 }), cuts('1546', [[14, 14.2], [18.84, 19.04], [9.08, 9.26]], { rate: [0.62, 0.7], at: 0.2, gain: 0.8, down: 0.15 }), whole(['1882', '1883'], { rate: 0.5, gain: 0.5, at: 0.1, lp: 1800, down: 0.4 })] },
  challenge: { loud: 0.28, parts: [whole(['0460', '0863'], { rate: [0.74, 0.8], down: 0.6 }), whole(['troll_01', 'troll_02'], { rate: 0.7, gain: 0.5, at: 0.3 })] },
  legend: { loud: 0.16, parts: [cuts('0040', [[0.1, 5], [2, 6.8]], { rate: [0.5, 0.6], gain: 3, down: 3 }), cuts('0294', [[0, 5]], { rate: 0.5, gain: 1.6, down: 3 }), whole(['1945', '1946'], { rate: 0.5, lp: 700, gain: 0.35, up: 1, down: 2, at: 0.3 })] },
  hum: { loud: 0.16, parts: [whole(['1945', '1946', '1943'], { rate: [0.32, 0.36], lp: 420, up: 0.9, down: 3 }), whole(['1946', '1943', '1945'], { rate: 0.48, lp: 380, up: 1.4, down: 2.5, gain: 0.4 })] },
};

// Speech without words: short bits of real throats, higher when Rade is in a good mood.
const throats = [['0486', [[0.32, 0.6]]], ['grunt_01'], ['misc_01'], ['troll_01'], ['0486', [[2.07, 2.33]]], ['nose'], ['misc_02'], ['grunt_02'], ['ooh'], ['misc_04'], ['troll_02'], ['grunt_04'], ['0486', [[4.25, 4.55]]], ['misc_05'], ['troll_03'], ['grunt_05'], ['misc_07'], ['cough_02']];
const bit = (o) => (i, n) => {
  const [id, where] = throats[i % throats.length];
  return (where ? cuts(id, where, { up: 0.012, down: 0.07, ...o }) : cuts(id, [[0.02, 0.3]], { up: 0.012, down: 0.07, ...o }))(i, n);
};

export const VOICES = {
  mumble: { loud: 0.2, parts: [bit({ rate: [1.05, 1.32], hp: 140, lp: 4200 })] },
  rade_mumble: { loud: 0.24, parts: [bit({ rate: [0.6, 0.72], drive: 1.6 }), bit({ rate: 0.5, rev: true, gain: 0.45, lp: 1300 })] },
  vendor_ouch: { loud: 0.24, parts: [whole(['hurt_03', 'ooh', 'hurt_01', 'hurt_05'], { rate: [0.95, 1.1] }), whole(['misc_06', 'misc_03'], { at: 0.35, gain: 0.7 })] },
};
