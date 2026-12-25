import { cuts, each, hits, times, whole } from '../cook.mjs';

// Guns and blades. Every shot is a real shot with some weight under it.

const bang = (id, from, long, o) => cuts(id, [[from, from + long]], o);
const weight = (o) => hits('1044', 0.35, { lp: 150, down: 0.2, ...o });
const away = (o) => hits('1050', 1.9, { over: 0.3, gap: 0.5, up: 0.01, down: 1, ...o });
const click = (o) => cuts('0656', [[6.3, 6.5], [10.95, 11.15], [14.66, 14.86], [17.84, 18.04], [21.09, 21.3], [24.3, 24.5]], o);
const latch = (o) => cuts('0191', [[1.22, 1.45], [2.34, 2.6], [2.9, 3.15], [6.87, 7.1], [7.82, 8.1], [8.16, 8.4], [8.54, 8.8], [8.94, 9.2]], o);
const lever = (o) => cuts('0378', [[1.31, 1.6], [6.23, 6.5], [6.53, 6.8], [9.11, 9.4], [11.19, 11.45], [11.45, 11.8], [14.44, 14.7]], { gain: 2, ...o });
const shells = (o) => whole(['1355', '1356', '1357', '1358', '1361', '1362'], { down: 0.2, ...o });
const slide = (o) => cuts('0327', [[0.07, 0.36], [0.34, 0.6]], { rate: 0.8, ...o });

export const GUNS = {
  shot_pistol: { loud: 0.4, parts: [bang('0438', 0, 1.3, { rate: [0.96, 1.08], drive: 1.6, down: 0.7 }), weight({ gain: 1.2 }), away({ gain: 0.25, at: 0.05 })] },
  shot_shotgun: { loud: 0.46, parts: [cuts('0532', [[0.06, 1.2], [1.29, 2.4], [2.45, 3.45], [3.52, 4.7]], { rate: [0.84, 0.94], drive: 1.8, down: 0.6 }), weight({ gain: 1.8, rate: 0.8 }), away({ gain: 0.35, at: 0.06, rate: 0.85 })] },
  shot_uzi: { loud: 0.36, parts: [bang('0437', 0, 0.5, { rate: [0.98, 1.14], drive: 1.5, down: 0.25 }), weight({ gain: 0.7 })] },
  shot_rifle: { loud: 0.46, parts: [bang('0397', 1, 2.2, { rate: [0.94, 1.04], drive: 1.6, down: 1 }), weight({ gain: 1.4 }), away({ gain: 0.3, at: 0.08, rate: 0.9 })] },
  shot_sniper: { loud: 0.5, parts: [bang('0397', 1, 2.6, { rate: [0.68, 0.75], drive: 2, down: 1.4 }), bang('0438', 0, 0.9, { rate: 0.7, gain: 0.6 }), weight({ gain: 2.2, rate: 0.7 }), away({ gain: 0.5, at: 0.12, rate: 0.7 })] },

  far_pistol: { loud: 0.2, parts: [bang('0438', 0, 1.4, { rate: [0.82, 0.96], lp: 900, down: 1 }), away({ gain: 0.8, lp: 1100 })] },
  far_shotgun: { loud: 0.22, parts: [cuts('0532', [[0.06, 1.2], [1.29, 2.4], [2.45, 3.45], [3.52, 4.7]], { rate: [0.7, 0.8], lp: 750, down: 0.8 }), away({ gain: 0.9, lp: 900, rate: 0.85 })] },
  far_uzi: { loud: 0.17, parts: [bang('0437', 0, 0.7, { rate: [0.85, 1], lp: 1100, down: 0.5 })] },
  far_rifle: { loud: 0.24, parts: [bang('0397', 1, 2.4, { rate: [0.76, 0.88], lp: 800, down: 1.4 }), away({ gain: 0.9, lp: 900, rate: 0.8 })] },
  far_sniper: { loud: 0.27, parts: [bang('0397', 1, 3, { rate: [0.55, 0.64], lp: 700, down: 2 }), away({ gain: 1, lp: 700, rate: 0.62 })] },

  reload_pistol: { loud: 0.16, parts: [click({ at: 0.1, rate: 1.2 }), slide({ at: 0.24, gain: 0.4 }), click({ at: 0.86, rate: 0.95, gain: 1.3 }), latch({ at: 1.2, gain: 0.7, rate: 1.15 }), click({ at: 1.33, rate: 1.4, gain: 0.7 })] },
  reload_shotgun: { loud: 0.18, parts: [latch({ at: 0.08, rate: 0.75 }), hits('0374', 0.2, { at: 0.12, lp: 1300, gain: 0.35, rate: 0.8 }), shells({ at: 0.45, gain: 0.8, rate: 0.7 }), shells({ at: 0.52, gain: 0.7, rate: 0.75 }), click({ at: 1.12, rate: 0.75 }), click({ at: 1.42, rate: 0.72 }), latch({ at: 1.86, rate: 0.7, gain: 1.2 }), hits('0374', 0.2, { at: 1.87, lp: 1500, gain: 0.5, rate: 0.75 })] },
  reload_uzi: { loud: 0.16, parts: [click({ at: 0.12, rate: 1.05 }), slide({ at: 0.3, gain: 0.5, rate: 0.7 }), click({ at: 1.05, rate: 0.85, gain: 1.3 }), hits('0374', 0.1, { at: 1.06, lp: 2200, gain: 0.2 }), latch({ at: 1.5, gain: 0.8, rate: 0.95 }), lever({ at: 1.66, gain: 1.6, rate: 1.3 })] },
  reload_rifle: { loud: 0.16, parts: [lever({ at: 0.1 }), slide({ at: 0.22, gain: 0.5 }), click({ at: 0.75, rate: 0.9 }), click({ at: 1.12, rate: 0.86 }), click({ at: 1.48, rate: 0.92 }), slide({ at: 2.0, gain: 0.5, rate: 0.7 }), lever({ at: 2.2, rate: 0.85 })] },
  reload_sniper: { loud: 0.18, parts: [lever({ at: 0.1, rate: 0.7 }), slide({ at: 0.26, gain: 0.7, rate: 0.55 }), shells({ at: 0.6, rate: 0.5 }), click({ at: 1.25, rate: 0.62, gain: 1.4 }), slide({ at: 1.7, gain: 0.7, rate: 0.55 }), lever({ at: 1.95, rate: 0.65, gain: 2.6 })] },
  bolt: { loud: 0.13, parts: [lever({}), slide({ at: 0.14, gain: 0.5 }), shells({ at: 0.3, gain: 0.35 }), slide({ at: 0.36, gain: 0.5, rate: 0.9 }), lever({ at: 0.52, rate: 1.1 })] },
  shell: { loud: 0.1, parts: [shells({ rate: [0.92, 1.08] })] },
  shell_big: { loud: 0.12, parts: [shells({ rate: [0.55, 0.68] })] },
  empty: { loud: 0.12, parts: [each(cuts('0307', [[0, 0.1], [0.28, 0.4]], { rate: [0.9, 1.1] }), click({ rate: 1.5 }))] },

  swing: { loud: 0.15, parts: [each(whole('0128', { rate: 1.05 }), whole('1795', { hp: 500, rate: 1.3 }), whole('0127', { rate: 1 }), whole('1796', { hp: 500, rate: 1.35 }))] },
  swing_big: { loud: 0.28, parts: [each(whole('1795', { rate: 0.52 }), whole('1796', { rate: 0.48 }), hits('0573', 0.8, { rate: 0.5, up: 0.05, down: 0.3 }))] },
  stab: { loud: 0.22, parts: [whole(['2593', '2594', '2595', '2596'], { rate: [1.1, 1.25], down: 0.2 }), hits('0806', 0.16, { gain: 0.8, lp: 1600 })] },
  harvest: { loud: 0.24, parts: [whole(['2594', '2596', '2593', '2595'], { rate: [0.72, 0.84] }), cuts('0671', [[1.15, 1.9], [4.14, 4.9], [7.28, 8.1], [12.3, 13]], { rate: 0.8, lp: 2600, gain: 0.6, at: 0.15, down: 0.3 }), whole(['spit_01', 'spit_02', 'spit_03'], { gain: 0.3, at: 0.45, rate: 0.7 })] },
  hit_flesh: { loud: 0.23, parts: [hits('0806', 0.2, { rate: [0.85, 1.1] }), whole(['2594', '2595', '2593', '2596'], { gain: 0.6, down: 0.2, rate: [0.95, 1.2] })] },
  hit_crit: { loud: 0.28, parts: [hits('0806', 0.24, { rate: 0.8 }), cuts('1408', [[0.22, 0.7]], { rate: [0.9, 1.2], gain: 1.2 }), cuts('1409', [[0.08, 0.38], [0.37, 0.8]], { gain: 1, at: 0.03 }), whole(['2596', '2593', '2595', '2594'], { gain: 0.7, rate: 0.9 })] },
  hit_wood: { loud: 0.2, parts: [hits('0529', 0.22, { rate: [0.8, 1] }), cuts('1300', [[0.16, 0.4], [0.95, 1.15]], { gain: 0.9 })] },
  hit_dirt: { loud: 0.17, parts: [hits('0085', 0.26, { lp: 2400, rate: 0.8 }), hits('0597', 0.12, { lp: 700, gain: 0.5 })] },
  hit_rock: { loud: 0.18, parts: [hits('1022', 0.22, { rate: [1.4, 1.7] }), cuts('0328', [[0.05, 0.35]], { rate: [1.3, 1.8], gain: 0.6 })] },
  hit_metal: { loud: 0.2, parts: [hits('0530', 0.34, { rate: [0.95, 1.15] })] },
};
