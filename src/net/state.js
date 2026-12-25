import { countTrophies } from '../sim/trophies.js';

// Slowly changing shared state, sent as JSON under a key whenever the rules touch that key.
// STATE says how each key is written. Guests keep the latest value of every key.

const STATE = {
  rules: (sim) => ({ difficulty: sim.difficulty, friendlyFire: sim.friendlyFire, mods: sim.mods, golden: sim.golden }),
  players: (sim) => sim.playerList.map((p) => ({ id: p.index, name: p.name, look: p.look, online: p.online, sharp: p.sharp })),
  time: (sim) => ({ minutes: sim.minutes, day: sim.day, weather: sim.weather }),
  money: (sim) => sim.money,
  fire: (sim) => ({ lit: sim.fire.lit, radio: sim.radio }),
  grill: (sim) => sim.fire.grill.map((g) => g && { type: g.stack.type, st: g.stack.st, t: Math.round(g.t * 10) / 10 }),
  vendor: (sim) => ({
    open: sim.vendor.open, gone: sim.final.gone, fighting: sim.final.fighting, ready: sim.final.ready, laid: sim.final.laid, won: sim.final.won,
  }),
  journal: (sim) => ({
    told: Object.values(sim.riddles).filter((r) => r.told).map(({ id, count, spot, hour, variant, words, told, done }) => ({ id, count, spot, hour, variant, words, told, done })),
    pages: Object.keys(sim.pages.found),
    legends: Object.keys(sim.legendDone),
  }),
  trophies: (sim) => ({ hung: sim.trophies, n: countTrophies(sim), endings: sim.endings, film: sim.ending && { which: sim.ending, stats: sim.report() } }),
  // How far each bait has come, from 0 to 1, with its place. The client turns this into silence.
  hush: (sim) => Object.entries(sim.baitCount).filter(([, n]) => n > 0).map(([id, n]) => ({ spot: sim.riddles[id].spot, v: n / sim.riddles[id].count })),
  trees: (sim) => [...sim.felled],
  boss: (sim) => (sim.boss ? { id: sim.boss.id, type: sim.boss.type } : null),
};

export const stateKeys = () => Object.keys(STATE);

export function readState(sim, key) {
  if (key.startsWith('box:')) return sim.containers[key.slice(4)];
  return STATE[key](sim);
}

// What only the owner needs to know about their pockets.
export function readPockets(p) {
  return { slots: p.slots, ammo: p.ammo, sharp: p.sharp, sel: p.sel, selN: p.selN, soloRevives: p.soloRevives };
}
