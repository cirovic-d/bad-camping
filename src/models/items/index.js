import { ITEMS } from '../../data/items.js';
import { Mesher } from '../mesher.js';
import { PART_MODELS } from './parts.js';
import { drawMeat } from './meat.js';
import { JUNK_SMALL } from './junk.js';
import { JUNK_LARGE } from './junk-big.js';
import { drawGun, drawBayonet, GUNS } from './guns.js';
import { SPECIAL_MODELS, TOOL_MODELS } from './special.js';

const MODELS = { ...PART_MODELS, ...JUNK_SMALL, ...JUNK_LARGE, ...SPECIAL_MODELS, ...TOOL_MODELS };
const cache = new Map();

export const hasModel = (type) => type in MODELS || type in GUNS || ITEMS[type]?.kind === 'meat' || type === 'bayonet';

// The geometry of an item. st: state of meat. up: a gun with its upgrade.
export function itemGeometry(type, { st = '', up = false } = {}) {
  const key = `${type}|${st}|${up ? 1 : 0}`;
  if (!cache.has(key)) cache.set(key, build(type, st, up));
  return cache.get(key);
}

function build(type, st, up) {
  const m = new Mesher(seedOf(type));
  if (MODELS[type]) MODELS[type](m);
  else if (GUNS[type]) drawGun(m, type, up);
  else if (type === 'bayonet') drawBayonet(m, st === 'golden');
  else if (ITEMS[type]?.kind === 'meat') drawMeat(m, type, st || 'raw');
  else throw new Error(`No model for ${type}`);
  return m.build();
}

// One moving piece of a gun: body, slide or mag.
export function gunPiece(type, piece, up = false) {
  const key = `${type}|${piece}|${up ? 1 : 0}`;
  if (!cache.has(key)) {
    const m = new Mesher(seedOf(type));
    GUNS[type][piece]?.(m, up);
    cache.set(key, m.triangles ? m.build() : null);
  }
  return cache.get(key);
}

function seedOf(text) {
  let h = 7;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) % 100003;
  return h + 1;
}
