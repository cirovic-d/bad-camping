import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

// Downloads the recordings listed in sources.json into .cache/sounds, one at a time and
// only the ones that are missing. Needed only to cook the sounds again: node tools/sounds/fetch.mjs

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const CACHE = at('../../.cache/sounds/');
const { bigsoundbank, creature80 } = JSON.parse(readFileSync(at('sources.json'), 'utf8'));

async function get(url) {
  const answer = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; game-asset-fetch)' } });
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return Buffer.from(await answer.arrayBuffer());
}

mkdirSync(`${CACHE}creature80`, { recursive: true });
for (const id of Object.keys(bigsoundbank.recordings)) {
  const file = `${CACHE}${id}.mp3`;
  if (existsSync(file)) continue;
  writeFileSync(file, await get(`${bigsoundbank.files}${id}.mp3`));
  console.log(id, bigsoundbank.recordings[id].title);
}
if (!existsSync(`${CACHE}creature80/howl.ogg`)) unpack(await get(creature80.zip));

// Only the sound files of the archive, by their plain names.
function unpack(zip) {
  let end = zip.length - 22;
  while (zip.readUInt32LE(end) !== 0x06054b50) end--;
  let entry = zip.readUInt32LE(end + 16);
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const [packed, size, names, extra, note] = [zip.readUInt16LE(entry + 10), zip.readUInt32LE(entry + 20), zip.readUInt16LE(entry + 28), zip.readUInt16LE(entry + 30), zip.readUInt16LE(entry + 32)];
    const local = zip.readUInt32LE(entry + 42);
    const name = zip.toString('utf8', entry + 46, entry + 46 + names).split('/').at(-1);
    if (/^[\w-]+\.ogg$/.test(name)) {
      const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(from, from + size);
      writeFileSync(`${CACHE}creature80/${name}`, packed ? inflateRawSync(data) : data);
    }
    entry += 46 + names + extra + note;
  }
}
