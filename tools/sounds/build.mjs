import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOUNDS } from '../../src/data/sounds.js';
import { average, encode, even, fade, soft } from './dsp.mjs';
import { mix, used } from './cook.mjs';
import { STEPS } from './recipes/steps.mjs';
import { THINGS } from './recipes/things.mjs';
import { GUNS } from './recipes/guns.mjs';
import { ANIMALS, VOICES } from './recipes/animals.mjs';
import { CREATURES } from './recipes/creatures.mjs';
import { BEDS } from './recipes/beds.mjs';
import { MUSIC } from './recipes/music.mjs';

// Cooks public/audio out of the recordings in .cache/sounds (get them with fetch.mjs).
// node tools/sounds/build.mjs            everything
// node tools/sounds/build.mjs guns theme only these groups or sounds
// Then run credits.mjs, which writes down what went into what.

const OUT = fileURLToPath(new URL('../../public/audio/', import.meta.url));
const groups = { steps: STEPS, things: THINGS, guns: GUNS, animals: ANIMALS, voices: VOICES, creatures: CREATURES, beds: BEDS, music: MUSIC };
const wanted = process.argv.slice(2);
const all = Object.assign({}, ...Object.values(groups));
const names = wanted.length ? wanted.flatMap((w) => (groups[w] ? Object.keys(groups[w]) : [w])) : Object.keys(all);

mkdirSync(OUT, { recursive: true });
const uses = {};
for (const name of names) {
  const recipe = all[name];
  const def = SOUNDS[name];
  if (!recipe || !def) throw new Error(`${name} needs both a recipe and an entry in src/data/sounds.js`);
  used.clear();
  def.files.forEach((file, i) => {
    if (recipe.make) return long(recipe, i, file);
    return encode(even(mix(recipe.parts, i, def.files.length), recipe.loud), `${OUT}${file}.mp3`, 64);
  });
  uses[name] = [...used].sort();
}

function long(recipe, i, file) {
  const made = [recipe.make].flat()[i]();
  if (made instanceof Float32Array) {
    const gain = average(made, recipe.loud);
    return encode(made.map((x) => soft(x * gain)), `${OUT}${file}.mp3`, 64);
  }
  const { left, right } = made;
  const middle = left.map((x, k) => (x + right[k]) * 0.5);
  const gain = average(middle, recipe.loud);
  const side = (data) => fade(data.map((x) => soft(x * gain)), 0.01, 0.01);
  if (recipe.wide) return encode(side(left), `${OUT}${file}.mp3`, 96, side(right));
  return encode(side(middle), `${OUT}${file}.mp3`, 64);
}

// Files nobody asks for any more.
if (!wanted.length) {
  const known = new Set(Object.values(SOUNDS).flatMap((s) => s.files.map((f) => `${f}.mp3`)));
  for (const file of readdirSync(OUT)) if (!known.has(file)) rmSync(OUT + file);
}
const part = wanted.length ? `.${wanted.join('-').slice(0, 40)}` : '';
writeFileSync(fileURLToPath(new URL(`../../.cache/uses${part}.json`, import.meta.url)), JSON.stringify(uses));
console.log(`${names.length} sounds made`);
