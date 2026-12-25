import { isSave, restore } from '../sim/save.js';
import { loadPhysics } from '../sim/physics.js';

// Three trips are kept in the browser's own database, and can be carried away as files.

export const SLOT_COUNT = 3;
const NAME = 'bad-camping';
const STORE = 'trips';
let opening = null;

function open() {
  opening ??= new Promise((done, fail) => {
    const ask = indexedDB.open(NAME, 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore(STORE);
    ask.onsuccess = () => done(ask.result);
    ask.onerror = () => fail(ask.error);
  });
  return opening;
}

async function run(mode, work) {
  const db = await open();
  return new Promise((done, fail) => {
    const t = db.transaction(STORE, mode);
    const ask = work(t.objectStore(STORE));
    t.oncomplete = () => done(ask?.result);
    t.onerror = () => fail(t.error);
  });
}

export const readSlot = (i) => run('readonly', (s) => s.get(i)).then((v) => v ?? null);
export const writeSlot = (i, save) => run('readwrite', (s) => s.put(save, i));
export const eraseSlot = (i) => run('readwrite', (s) => s.delete(i));

// What the slips of paper in the lobby say about each trip.
export async function listSlots() {
  const list = [];
  for (let i = 0; i < SLOT_COUNT; i++) {
    const save = await readSlot(i).catch(() => null);
    list.push(save && isSave(save) ? { day: save.day, trophies: Object.values(save.trophies).filter(Boolean).length, names: save.players.map((p) => p.name), difficulty: save.difficulty, save } : null);
  }
  return list;
}

export function exportSave(save) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `bad-camping-day-${save.day}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Asks for a file. Gives back a trip, or null if the file is something else.
export function importSave() {
  return new Promise((done) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => done(await parseSave(await input.files[0]?.text()));
    input.oncancel = () => done(undefined);
    input.click();
  });
}

// A file from outside must prove that a trip can be made of it before it replaces anything.
export async function parseSave(text) {
  try {
    const save = JSON.parse(text);
    await loadPhysics();
    restore(save);
    return save;
  } catch {
    return null;
  }
}
