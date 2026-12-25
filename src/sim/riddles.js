import { RIDDLES, RIDDLE_IDS } from '../data/riddles.js';
import { STR, fill } from '../data/strings.js';

const capital = (text) => text[0].toUpperCase() + text.slice(1);

// Rolls the answers and the wording for a new game.
export function rollRiddles(rng) {
  const riddles = {};
  for (const id of RIDDLE_IDS) {
    const def = RIDDLES[id];
    riddles[id] = {
      id,
      item: def.item,
      count: rng.int(def.count[0], def.count[1]),
      spot: rng.pick(def.spots),
      hour: def.hour,
      variant: rng.int(0, STR.stories[id].length - 1),
      words: [rng.int(0, 2), rng.int(0, 2), rng.int(0, 2)],
      told: 0, // day it was told, 0 when it is still a secret
      done: false,
    };
  }
  separateSharedSpot(riddles, rng);
  return riddles;
}

// Rabbit and deer may both use the stone ring. One spot must never answer two riddles.
function separateSharedSpot(riddles, rng) {
  if (riddles.rabbit.spot !== riddles.deer.spot) return;
  riddles.deer.spot = rng.pick(RIDDLES.deer.spots.filter((s) => s !== riddles.rabbit.spot));
}

// The story, and exactly which words carry each hint. The hints are used by the tests only.
export function tellStory(riddle) {
  const s = STR.stories;
  const frame = s[riddle.id][riddle.variant];
  const count = s.counts[riddle.count][riddle.words[0]];
  const spot = s.spots[riddle.spot][riddle.words[1]];
  const hour = s.hours[riddle.hour][riddle.words[2]];
  const text = fill(frame.text, { count, spot, hour, Count: capital(count), Hour: capital(hour) });
  return { text, hints: { item: frame.item, count, spot, hour } };
}

// Rabbit, frog and deer come first in random order. Bear and owl follow after two trophies.
export function rollStoryOrder(rng) {
  const first = rng.shuffle(RIDDLE_IDS.filter((id) => RIDDLES[id].after === 0));
  const later = rng.shuffle(RIDDLE_IDS.filter((id) => RIDDLES[id].after > 0));
  return [...first, ...later];
}
