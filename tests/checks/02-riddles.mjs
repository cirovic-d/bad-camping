import { loadPhysics } from '../../src/sim/physics.js';
import { Sim } from '../../src/sim/sim.js';
import { tellStory } from '../../src/sim/riddles.js';
import { ITEMS } from '../../src/data/items.js';
import { STR } from '../../src/data/strings.js';

// Rolls 500 new games and reads every story like a suspicious player would.

export const title = 'Riddles';

const SEEDS = 500;
const PARTS = 4;

// What the design allows, written down again on purpose: a slip in the data must not pass.
const ALLOWED = {
  rabbit: { item: 'rabbit_foot', count: [10, 14], spots: ['stump', 'circle', 'oldcamp'], hour: 'midnight' },
  frog: { item: 'frog_eye', count: [5, 8], spots: ['altar', 'jetty', 'boat'], hour: 'dusk' },
  deer: { item: 'antler', count: [3, 5], spots: ['oak', 'circle', 'ridge'], hour: 'dawn' },
  bear: { item: 'spoiled', count: [4, 6], spots: ['cave', 'wreck', 'giant'], hour: 'noon' },
  owl: { item: 'owl_feather', count: [6, 9], spots: ['tower', 'lightning', 'ruin'], hour: 'deepnight' },
};
const FORBIDDEN = /\b(bring\w*|collect\w*)\b/i;
const MOVING = '(place|put|lay|leave|drop|set|carry|take|give|throw|pile|stack|gather|find|get|go|come|wait|kill|hunt|shoot)';
const ORDERS = [
  new RegExp(`(^|[.!?:]\\s+)(please\\s+|now\\s+|so\\s+|just\\s+)?${MOVING}\\b`, 'i'),
  new RegExp(`\\byou\\s+(must|should|have to|need to|ought to|could|can|may|will)\\s+(\\w+\\s+)?${MOVING}\\b`, 'i'),
];

export const parts = () => Array.from({ length: PARTS }, (_, i) => i);

export async function run(part) {
  await loadPhysics();
  const used = {};
  const wrong = [];
  let stories = 0;
  for (let seed = part + 1; seed <= SEEDS; seed += PARTS) {
    const sim = new Sim({ seed, empty: true });
    for (const riddle of Object.values(sim.riddles)) {
      stories++;
      const fault = inspect(sim, riddle);
      if (fault) wrong.push(`seed ${seed}, ${riddle.id}: ${fault}`);
      const of = (used[riddle.id] ??= {});
      for (const what of [`count ${riddle.count}`, `spot ${riddle.spot}`, `story ${riddle.variant}`]) of[what] = 1;
    }
    if (sim.riddles.rabbit.spot === sim.riddles.deer.spot) wrong.push(`seed ${seed}: two creatures share a place`);
    const first = sim.storyOrder.slice(0, 3).sort().join();
    if (first !== 'deer,frog,rabbit') wrong.push(`seed ${seed}: the first stories are ${first}`);
  }
  return { stories, used, wrong: wrong.slice(0, 8) };
}

function inspect(sim, r) {
  const rule = ALLOWED[r.id];
  if (r.item !== rule.item || (r.item !== 'spoiled' && !ITEMS[r.item])) return `strange bait ${r.item}`;
  if (!(r.count >= rule.count[0] && r.count <= rule.count[1])) return `count ${r.count}`;
  if (!rule.spots.includes(r.spot)) return `place ${r.spot}`;
  if (r.hour !== rule.hour) return `time ${r.hour}`;
  const spot = sim.world.baitSpot(r.spot);
  if (![spot.x, spot.y, spot.z, spot.r].every(Number.isFinite)) return `nowhere to lay it at ${r.spot}`;
  const { text, hints } = tellStory(r);
  const words = text.toLowerCase();
  if (/[{}]|undefined/.test(text)) return 'a gap in the story';
  const lists = STR.stories;
  if (!lists.counts[r.count].includes(hints.count) || !words.includes(hints.count.toLowerCase())) return 'no hint at the number';
  if (!lists.spots[r.spot].includes(hints.spot) || !words.includes(hints.spot.toLowerCase())) return 'no hint at the place';
  if (!lists.hours[r.hour].includes(hints.hour) || !words.includes(hints.hour.toLowerCase())) return 'no hint at the time';
  if (!hints.item || !words.includes(hints.item.toLowerCase())) return 'no hint at the item';
  if (FORBIDDEN.test(text)) return `says "${text.match(FORBIDDEN)[0]}"`;
  const order = ORDERS.map((o) => text.match(o)).find(Boolean);
  return order ? `gives an order: "${order[0].trim()}"` : '';
}

export function judge(results) {
  const wrong = results.flatMap((r) => r.wrong);
  const stories = results.reduce((n, r) => n + r.stories, 0);
  const variants = [];
  for (const [id, rule] of Object.entries(ALLOWED)) {
    const seen = Object.assign({}, ...results.map((r) => r.used[id]));
    const has = (what) => Object.keys(seen).filter((k) => k.startsWith(what)).length;
    if (has('count') !== rule.count[1] - rule.count[0] + 1) wrong.push(`${id}: some numbers never come up`);
    if (has('spot') !== rule.spots.length) wrong.push(`${id}: some places never come up`);
    if (has('story') < 3) wrong.push(`${id}: fewer than three stories`);
    variants.push(has('story'));
  }
  return {
    pass: wrong.length === 0 && stories === SEEDS * 5,
    value: `${stories} stories from ${SEEDS} games are solvable, all four answers hinted, nobody is told what to do (${variants.join(', ')} versions per creature)`,
    problems: wrong,
  };
}
