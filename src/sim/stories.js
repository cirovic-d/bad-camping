import { RIDDLES } from '../data/riddles.js';
import { timeOfDay, dayNumber } from './clock.js';
import { tellStory } from './riddles.js';
import { say, shopOpen, vendorIn } from './vendor.js';
import { countTrophies } from './trophies.js';
import { isEvening } from './finale.js';

// Talking to Uncle Rade. One new story a day while there are any left.

export function nextStory(sim) {
  const day = dayNumber(sim.minutes);
  if (sim.vendor.storyDay >= day) return null;
  return sim.storyOrder.find((id) => !sim.riddles[id].told && countTrophies(sim) >= RIDDLES[id].after) ?? null;
}

export function talkToVendor(sim, p) {
  if (!vendorIn(sim)) return false;
  sim.vendor.lookAt = p.index;
  const id = nextStory(sim);
  // He may still have a story or two when he starts to wait for the three things.
  if (sim.final.ready && (!id || isEvening(sim))) {
    say(sim, 'final.waiting');
    return true;
  }
  if (!sim.vendor.met) {
    sim.vendor.met = true;
    say(sim, 'greet.first', null);
    if (id) sim.after(4.5, 'story', { id });
    return true;
  }
  if (id) {
    tell(sim, id);
    return true;
  }
  const [path, index] = [chooseChatter(sim, p)].flat();
  say(sim, path, index ?? null);
  return true;
}

export function tell(sim, id) {
  const riddle = sim.riddles[id];
  if (riddle.told && riddle.told !== dayNumber(sim.minutes)) return;
  riddle.told ||= dayNumber(sim.minutes);
  sim.vendor.storyDay = dayNumber(sim.minutes);
  sim.touch('journal');
  const { text } = tellStory(riddle);
  sim.vendor.talkT = 4 + text.length * 0.055;
  sim.event('story', { id, fresh: true, intro: sim.rng.int(0, 2) });
}

// Once he is gone, his book still lies on the counter, and what he never got to tell stands in it.
function readHisBook(sim, p) {
  const id = sim.storyOrder.find((s) => !sim.riddles[s].told) ?? null;
  if (id) {
    sim.riddles[id].told = dayNumber(sim.minutes);
    sim.touch('journal');
  }
  sim.event('book', { p: p.index, id });
  return true;
}

// Asking for an old story again walks through the ones that still matter.
export function askAgain(sim, p) {
  if (!vendorIn(sim)) return shopOpen(sim) && readHisBook(sim, p);
  const told = sim.storyOrder.filter((id) => sim.riddles[id].told && !sim.riddles[id].done);
  if (!told.length) {
    say(sim, 'storyNone', sim.storyOrder.every((id) => sim.riddles[id].done) ? 0 : 1);
    return true;
  }
  const id = told[sim.vendor.again++ % told.length];
  sim.vendor.talkT = 4 + tellStory(sim.riddles[id]).text.length * 0.055;
  sim.event('story', { id, fresh: false, intro: sim.rng.int(0, 1) });
  return true;
}

function chooseChatter(sim, p) {
  const t = timeOfDay(sim.minutes);
  const trophies = countTrophies(sim);
  if (trophies > sim.vendor.trophySaid) {
    sim.vendor.trophySaid = trophies;
    return `trophies.${trophies}`;
  }
  const missing = Object.keys(sim.pages.spots).filter((id) => !sim.pages.found[id]);
  if (missing.length && sim.vendor.pageSaid !== dayNumber(sim.minutes)) {
    sim.vendor.pageSaid = dayNumber(sim.minutes);
    const id = missing[0];
    return [`pages.${id}`, sim.pages.spots[id].pick];
  }
  const legends = Object.values(sim.legendDone).filter(Boolean).length;
  if (legends && sim.rng.chance(0.5)) return `legends.${legends}`;
  if (sim.playerById(p.carry)) return 'carryingFriend';
  if (p.hp < 45) return 'hurt';
  if (sim.playerList.some((o) => o.online && o.state === 'dead') && sim.rng.chance(0.6)) return 'deadFriend';
  if (sim.rng.chance(0.14)) return 'meteor';
  if (sim.rng.chance(0.08)) return sim.rng.chance(0.5) ? 'eat' : 'glove';
  if (sim.rng.chance(0.12)) return 'storyWait';
  if (sim.rng.chance(0.4)) return t < 660 ? 'greet.morning' : t < 960 ? 'greet.noon' : 'greet.evening';
  return sim.rng.chance(0.5) ? 'greet.again' : 'idle';
}
