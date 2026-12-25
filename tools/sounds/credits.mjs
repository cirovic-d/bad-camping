import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOUNDS } from '../../src/data/sounds.js';

// Writes CREDITS.md from sources.json (where recordings come from) and uses.json (what was
// made of them). Run it after build.mjs: node tools/sounds/credits.mjs

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const { bigsoundbank, creature80 } = JSON.parse(readFileSync(at('sources.json'), 'utf8'));
const uses = JSON.parse(readFileSync(at('uses.json'), 'utf8'));
const cache = at('../../.cache/');
if (existsSync(cache)) for (const file of readdirSync(cache)) if (/^uses.*json$/.test(file)) Object.assign(uses, JSON.parse(readFileSync(cache + file, 'utf8')));
for (const name of Object.keys(uses)) if (!SOUNDS[name]) delete uses[name];
writeFileSync(at('uses.json'), `{\n${Object.keys(uses).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(uses[k])}`).join(',\n')}\n}\n`);

const rows = Object.keys(uses).sort().map((name) => {
  const ids = uses[name];
  const { files } = SOUNDS[name];
  const shown = files.length === 1 ? `${files[0]}.mp3` : `${name}_1…${files.length}.mp3`;
  const pack = ids.filter((id) => !bigsoundbank.recordings[id]);
  const from = ids.filter((id) => bigsoundbank.recordings[id]).map((id) => `[${id}](#r${id})`);
  if (pack.length) from.push(`[creature pack](#creature-pack): ${pack.join(', ')}`);
  return `| ${shown} | ${from.join(', ')} |`;
});
const recordings = Object.entries(bigsoundbank.recordings).map(([id, { title, page }]) => `| <a id="r${id}"></a>${id} | ${title} | ${page} | ${bigsoundbank.author} | ${bigsoundbank.licence} |`);

writeFileSync(at('../../CREDITS.md'), `# Credits

Everything in this game that somebody else made, where it comes from and under which licence.

## Sounds and music

All sounds in \`public/audio\` are cut, slowed, turned around and layered from the real recordings below by
\`tools/sounds\`. There are no oscillators and no generated noise. All recordings are in the public domain
(CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/).

The music was written for this game and is played with single notes from recordings of a guitar (1563, 1564, 1565),
a sanza (0470), blown bottles (1943, 1945, 1946), a fog horn (1048, 1049), a djembe (0561), doors, bones and leaves.

### What each file is made of

| File in \`public/audio\` | Recordings |
| --- | --- |
${rows.join('\n')}

### Recordings from BigSoundBank

The original files are at \`${bigsoundbank.files}<number>.mp3\`.

| Number | Title | Page | Author | Licence |
| --- | --- | --- | --- | --- |
${recordings.join('\n')}

### Creature pack

| Title | Page | Author | Licence |
| --- | --- | --- | --- |
| ${creature80.title} | ${creature80.page} | ${creature80.author} | ${creature80.licence} |

## Fonts

| File in \`public/fonts\` | Font | Page | Author | Licence |
| --- | --- | --- | --- | --- |
| \`patrick-hand-latin.woff2\`, \`patrick-hand-latin-ext.woff2\` | Patrick Hand | https://fonts.google.com/specimen/Patrick+Hand | Patrick Wagesreiter | SIL Open Font License 1.1 |
| \`camp-cut.otf\` | Camp Cut, cut for this game out of Grandstander by \`tools/make-font.mjs\` | https://github.com/Etcetera-Type-Co/Grandstander | The Grandstander Project Authors, changed for this game | SIL Open Font License 1.1 |

The licence text is in \`public/fonts/OFL.txt\`.

## Code

| Library | Page | Licence |
| --- | --- | --- |
| three.js | https://threejs.org | MIT |
| Rapier | https://rapier.rs | Apache 2.0 |
| PeerJS | https://peerjs.com | MIT |

## Models, textures and pictures

All models, textures, icons and drawings are made by code in this repository. Nothing was downloaded.
`);
console.log(`${rows.length} sounds from ${recordings.length + 1} sources`);
