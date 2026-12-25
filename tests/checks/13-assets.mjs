import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOUNDS, FILES } from '../../src/data/sounds.js';
import { ITEMS } from '../../src/data/items.js';
import { WEAPONS, kin } from '../../src/data/weapons.js';

// Every sound the code asks for exists, was cut from a recording that is credited, and
// nothing in the game makes sounds by calculation.

export const title = 'Assets';
export const dist = true;

const root = fileURLToPath(new URL('../../', import.meta.url));
const MACHINES = /createOscillator|OscillatorNode|createPeriodicWave|PeriodicWave|createConstantSource|ConstantSourceNode|AudioWorklet|createScriptProcessor/;
const NOISE = /ctx\.createBuffer\(|new AudioBuffer\(|copyToChannel/;

export function run() {
  const wrong = [];
  const sources = files('src', '.js').map((path) => ({ path: relative(root, path), text: readFileSync(path, 'utf8') }));

  // The files themselves, here and in the finished game.
  for (const folder of ['public/audio', 'dist/audio']) {
    const there = new Set(readdirSync(join(root, folder)));
    for (const f of FILES) if (!there.delete(`${f}.mp3`)) wrong.push(`${folder}/${f}.mp3 is missing`);
    for (const f of there) wrong.push(`${folder}/${f} belongs to no sound`);
  }
  for (const f of FILES) if (!isMp3(join(root, 'public/audio', `${f}.mp3`))) wrong.push(`${f}.mp3 is not a recording a browser can play`);

  // What the code asks for.
  const asked = new Set();
  for (const s of sources) for (const name of namesIn(s)) asked.add(name);
  for (const def of Object.values(ITEMS)) if (def.sound) asked.add(def.sound);
  for (const def of Object.values(SOUNDS)) if (def.away) asked.add(def.away);
  for (const name of asked) if (!SOUNDS[name]) wrong.push(`the code asks for "${name}", which does not exist`);
  const words = new Set(sources.filter((s) => s.path !== join('src', 'data', 'sounds.js')).flatMap((s) => [...s.text.matchAll(/'([a-z]\w*)'/g)].map((m) => m[1])));
  for (const name in SOUNDS) if (!asked.has(name) && !words.has(name)) wrong.push(`"${name}" is never heard`);

  // Where each came from.
  const { bigsoundbank, creature80 } = JSON.parse(readFileSync(join(root, 'tools/sounds/sources.json'), 'utf8'));
  const uses = JSON.parse(readFileSync(join(root, 'tools/sounds/uses.json'), 'utf8'));
  const credits = readFileSync(join(root, 'CREDITS.md'), 'utf8');
  const recordings = new Set();
  for (const name in SOUNDS) {
    const { files: list } = SOUNDS[name];
    const row = credits.split('\n').find((l) => l.startsWith(`| ${list.length === 1 ? list[0] : `${name}_1…${list.length}`}.mp3 |`));
    if (!uses[name]?.length || !row) wrong.push(`${name} has no entry in CREDITS.md`);
    for (const id of uses[name] ?? []) {
      recordings.add(id);
      const known = bigsoundbank.recordings[id];
      const [licence, page] = known ? [bigsoundbank.licence, known.page] : [creature80.licence, creature80.page];
      if (!/^CC0/.test(licence)) wrong.push(`${name} uses ${id}, which is ${licence}`);
      if (!row?.includes(id)) wrong.push(`the entry of ${name} does not name ${id}`);
      if (!credits.includes(page)) wrong.push(`${id} has no page in CREDITS.md`);
    }
  }

  // Nothing is calculated.
  for (const { path, text } of sources) {
    if (MACHINES.test(text)) wrong.push(`${path} uses an oscillator or something like it`);
    if (NOISE.test(text)) wrong.push(`${path} fills a sound by calculation`);
  }
  for (const path of files('dist/assets', '.js')) if (MACHINES.test(readFileSync(path, 'utf8'))) wrong.push(`${relative(root, path)} contains an oscillator`);

  return { wrong, sounds: Object.keys(SOUNDS).length, files: FILES.length, asked: asked.size, recordings: recordings.size, megabytes: FILES.reduce((n, f) => n + statSync(join(root, 'public/audio', `${f}.mp3`)).size, 0) / 1e6 };
}

function files(folder, ending) {
  return readdirSync(join(root, folder), { recursive: true }).filter((f) => f.endsWith(ending)).map((f) => join(root, folder, f));
}

// A tag or a frame header at the start, and enough bytes to hear something.
function isMp3(path) {
  const data = readFileSync(path);
  const tagged = data.toString('latin1', 0, 3) === 'ID3';
  return data.length > 800 && (tagged || (data[0] === 0xff && (data[1] & 0xe0) === 0xe0));
}

// The names inside play(…) and loop(…), and in the tables these calls read from.
function namesIn({ text }) {
  const names = [];
  for (const m of text.matchAll(/(?:sound|this)\.(?:play|loop)\(|\bloop\(/g)) {
    const words = firstArgument(text, m.index + m[0].length);
    names.push(...quoted(words), ...families(words));
    for (const [, table] of words.matchAll(/\b([A-Z]{3,})\[/g)) names.push(...quoted(tableOf(text, table)));
  }
  if (/\bconst CALLS = \{/.test(text)) for (const [, name] of tableOf(text, 'CALLS').matchAll(/(?:call|die): '(\w+)'/g)) names.push(name);
  return names;
}

function firstArgument(text, from) {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c) && depth-- === 0) return text.slice(from, i);
    if (c === ',' && depth === 0) return text.slice(from, i);
  }
  return '';
}

// Words that are compared with something are not names of sounds.
const quoted = (words) => [...words.replace(/[=!]== '[^']*'/g, '').matchAll(/'([a-z]\w*)'/g)].map((m) => m[1]);
const families = (words) => [...words.matchAll(/`(\w+_)\$\{/g)].flatMap(([, start]) => Object.keys(WEAPONS).map((w) => start + kin(w)));
const tableOf = (text, name) => text.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n?\\};`))?.[1] ?? '';

export function judge([r]) {
  return {
    pass: !r.wrong.length,
    value: `${r.sounds} sounds in ${r.files} files (${r.megabytes.toFixed(1)} MB) cut from ${r.recordings} credited CC0 recordings, ${r.asked} names checked in the code, no oscillator`,
    problems: r.wrong.slice(0, 12),
  };
}
