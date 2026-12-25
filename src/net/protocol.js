import { ITEMS } from '../data/items.js';
import { BOSSES } from '../data/bosses.js';

// What travels between host and guests, and the tables that turn names into bytes.
// Fast packets are binary and may get lost. Everything else is JSON and always arrives.

export const FAST = { SNAPSHOT: 1, INPUT: 2 };

export const ITEM_IDS = Object.keys(ITEMS);
export const NO_ITEM = 255;
export const KNIFE_IN_HAND = 254;

export const PLAYER_STATES = ['up', 'down', 'dead', 'bed', 'tumble', 'inside'];

export const ANIMAL_STATES = [
  'idle', 'alert', 'flee', 'hop', 'burrow', 'under', 'walk', 'eat', 'perch', 'fly', 'hunt', 'circle', 'close', 'windup', 'lunge', 'rest',
  'charge', 'thrust', 'steal', 'sit', 'content',
];

export const BOSS_IDS = Object.keys(BOSSES);
export const BOSS_ACTS = [
  'intro', 'dying', 'rest', 'stuck', 'crouch', 'leap',
  'hop', 'dig', 'ridge', 'tremble', 'kickup', 'shake',
  'sit', 'gape', 'tongueout', 'chew', 'gag', 'swell',
  'pace', 'paw', 'charge', 'skid', 'lower', 'rear', 'call',
  'lumber', 'swipeup', 'lift', 'push', 'roar', 'snack', 'eat', 'snort', 'heave',
  'glide', 'eyes', 'dive', 'grounded', 'inhale', 'climb', 'ruffle',
  'stroll', 'rummage', 'gather', 'reach', 'tired',
];

const makeIndex = (list) => new Map(list.map((name, i) => [name, i]));
const indexes = new Map();

// Position of a name in one of the tables above. A missing name is a bug, so it is loud.
export function codeOf(list, name) {
  if (!indexes.has(list)) indexes.set(list, makeIndex(list));
  const i = indexes.get(list).get(name);
  if (i === undefined) throw new Error(`Not in the protocol tables: ${name}`);
  return i;
}
