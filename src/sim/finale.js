import { LEGEND_IDS } from '../data/riddles.js';
import { ITEMS } from '../data/items.js';
import { inWindow } from './clock.js';
import { removeThing } from './things.js';
import { returnLostLegends } from './legends.js';
import { hutToWorld, say } from './vendor.js';
import { startBoss } from './bosses/index.js';

// The last evening at Uncle Rade's.

export const newFinal = () => ({ ready: false, laid: [], fighting: false, won: false, gone: false });

export const isEvening = (sim) => inWindow(sim.minutes, 1200, 330);

// One of the three things on the counter, at night, with the door open.
export function layLegend(sim, thing) {
  const id = ITEMS[thing.stack.type].animal;
  if (!sim.final.ready || !isEvening(sim) || sim.boss || sim.final.laid.includes(id)) return false;
  removeThing(sim, thing);
  sim.final.laid.push(id);
  sim.touch('vendor');
  say(sim, 'final.lay', sim.final.laid.length > 1 ? 1 : 0);
  sim.event('laid', { id, n: sim.final.laid.length });
  if (LEGEND_IDS.every((l) => sim.final.laid.includes(l))) {
    sim.after(2.4, 'glove', {});
    sim.after(6.5, 'reveal', {});
  }
  return true;
}

export function takeOffGlove(sim) {
  say(sim, 'final.glove');
  sim.event('glove', {});
}

export function reveal(sim) {
  if (sim.boss || sim.final.fighting) return;
  sim.final.fighting = true;
  sim.touch('vendor');
  const spot = hutToWorld(sim, -1.6, 9.5);
  startBoss(sim, 'rade', { ...spot });
}

export function finaleWon(sim, boss) {
  sim.final.fighting = false;
  sim.final.ready = false;
  sim.final.won = true;
  sim.final.gone = true;
  sim.golden = true;
  sim.touch('rules');
  sim.touch('vendor');
  say(sim, 'final.die');
  sim.event('radeGone', { x: boss.x, y: boss.y, z: boss.z });
  sim.wantSave = true;
  sim.after(4, 'ending', { which: 'secret' });
}

// He takes the three things back to where they came from. They can be fetched and tried again.
export function finaleLost(sim) {
  sim.final.fighting = false;
  sim.final.laid = [];
  sim.touch('vendor');
  returnLostLegends(sim);
}
