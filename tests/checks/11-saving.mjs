import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { loadPhysics } from '../../src/sim/physics.js';
import { serialize, restore } from '../../src/sim/save.js';
import { POST, hangTrophy } from '../../src/sim/trophies.js';
import { Host } from '../../src/net/host.js';
import { playTrip } from '../lib/trip.mjs';
import { Party } from '../lib/party.mjs';
import { serve, launch, openGame, enter, plank } from '../lib/browser.mjs';
import { growHands } from '../lib/hand.mjs';

// The rules first: trips that test campers have really played go through the file and back.
// Then the whole way in a browser: leave, reload, take the file away, forget, bring it back.

export const title = 'Saving';
export const browser = true;

const TRIPS = [
  { name: 'alone', players: 1, seed: 5, hours: 0.8 },
  { name: 'two', players: 2, seed: 6, hours: 0.7 },
  { name: 'four', players: 4, seed: 7, hours: 0.5 },
];

export const parts = () => [...TRIPS, { name: 'browser' }];
export const run = (part) => (part.name === 'browser' ? inBrowser() : inFiles(part));

async function inFiles({ name, players, seed, hours }) {
  await loadPhysics();
  const wrong = [];
  let times = 0;
  const same = (a, b, what) => {
    times++;
    try {
      assert.deepEqual(b, a);
    } catch (e) {
      wrong.push(`${name}, ${what}: ${e.message.split('\n').filter((l) => /^[+-]/.test(l)).slice(0, 3).join(' ')}`);
    }
  };
  // Every half hour of the trip the state goes out and in again.
  let next = 600;
  const { sim } = playTrip({ players, seed, hours, watch: (sim) => {
    if (sim.tick < next * 30) return;
    next += 600;
    roundTrip(sim);
  } });
  roundTrip(sim);

  function roundTrip(sim) {
    const file = JSON.stringify(serialize(sim));
    const back = restore(JSON.parse(file));
    const again = JSON.parse(JSON.stringify(serialize(back)));
    same(JSON.parse(file), again, `day ${sim.day}`);
  }

  // The host of a loaded trip starts exactly where the file ends.
  const file = serialize(sim);
  const sorted = (ids) => [...ids].sort((a, b) => a - b);
  const host = new Host({ save: file });
  same([file.money, file.day, file.trophies], [host.sim.money, host.sim.day, host.sim.trophies], 'what the host loads');
  same(sorted(file.things.map((t) => t.id)), sorted(host.sim.things.keys()), 'things the host loads');

  // Everybody who comes back finds the same camp and the same pockets. Meanwhile Uncle Rade may
  // have paid for something on his counter, so the camp is compared with the host's of that moment.
  const party = new Party({ save: file, players: 0 });
  file.players.forEach((p, i) => party.join(p.id, i === 0));
  party.run(0.5);
  const { sim: now } = party.host;
  for (const [i, p] of file.players.entries()) {
    const seen = party.campers[i].client.mirror;
    same(ageless(p.slots), ageless(seen.pockets.slots), `pockets of ${p.name}`);
    same([now.money, now.day, now.trophies], [seen.state.money, seen.state.time.day, seen.state.trophies.hung], `what ${p.name} is told`);
    same(sorted(now.things.keys()), sorted(seen.things.keys()), `things ${p.name} sees`);
  }

  // It saves by itself: every morning and when a trophy is hung.
  const saved = [];
  host.onSave = (s) => saved.push(s.day);
  host.start();
  const { sim: s } = host;
  s.minutes = (s.day - 1) * 1440 + 1440 + 359.9;
  for (let i = 0; i < 30; i++) host.tick();
  if (!saved.length) wrong.push('no save in the morning');
  const mornings = saved.length;
  const p = s.join({ id: file.players[0].id, name: 'Ana' });
  const left = Object.keys(s.trophies).find((id) => !s.trophies[id]);
  Object.assign(p.body, { x: POST.x + 1.2, z: POST.z + 1.2 });
  p.state = 'up';
  p.sel = 0;
  p.slots[0] = { type: `trophy_${left}`, n: 1 };
  if (!hangTrophy(s, p)) wrong.push('the trophy could not be hung');
  host.tick();
  if (saved.length !== mornings + 1) wrong.push('no save after a trophy');
  return { name, times, wrong, days: file.day };
}

// The clock runs on while everybody comes back, and meat ages by the minute.
const ageless = (slots) => slots.map((s) => s && { ...s, age: undefined });

async function inBrowser() {
  const site = await serve();
  const chrome = await launch();
  const folder = mkdtempSync(join(tmpdir(), 'camp-save-'));
  const wrong = [];
  let times = 0;
  const same = (a, b, what) => {
    times++;
    try {
      assert.deepEqual(b, a);
    } catch (e) {
      wrong.push(`browser, ${what}: ${e.message.split('\n').filter((l) => /^[+-]/.test(l)).slice(0, 3).join(' ')}`);
    }
  };
  let p;
  try {
    p = await openGame(chrome, site.url, { name: 'Ana', blind: true });
    const { page } = p;
    await toLobby(page);
    await setOff(page);
    await page.evaluate(liveALittle);
    await page.waitForTimeout(1200);
    // Leaving through the signpost saves.
    await page.evaluate(() => {
      const { host } = window.app.mode.session;
      const { onSave } = host;
      host.onSave = (save) => {
        window.saved = JSON.stringify(save);
        return onSave(save);
      };
      window.app.ui.open('pause');
    });
    await plank(page, 'quit');
    await page.waitForFunction(() => window.saved && window.app.mode.constructor && !window.app.mode.session, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const left = JSON.parse(await page.evaluate(() => window.saved));
    if (left.money !== 1234 || !left.trophies.rabbit) wrong.push('browser: the saved trip is not the one that was played');
    same(left, await slot(page, 0), 'database after leaving');

    // The page is loaded anew.
    await page.reload();
    await enter(page, true);
    await toLobby(page);
    same(left, await packed(page), 'trip after a reload');

    // Out as a file, in as a file.
    const [download] = await Promise.all([page.waitForEvent('download'), press(page, 'Save to file')]);
    const file = join(folder, 'trip.json');
    await download.saveAs(file);
    same(left, JSON.parse(readFileSync(file, 'utf8')), 'exported file');
    await press(page, 'Tear up');
    await press(page, 'Really');
    await page.waitForTimeout(500);
    same(null, await slot(page, 0), 'forgotten trip');
    const rubbish = join(folder, 'rubbish.json');
    writeFileSync(rubbish, '{"version":1,"players":[],"things":[],"minutes":1,"money":1,"riddles":{"rabbit":{}},"containers":{}}');
    await bring(page, rubbish);
    await page.waitForTimeout(700);
    same(null, await slot(page, 0), 'database after a wrong file');
    await page.evaluate(() => window.app.ui.close());
    await bring(page, file);
    await page.waitForFunction(() => window.app.mode.slots?.[0], null, { timeout: 15000 });
    same(left, await slot(page, 0), 'imported trip');
    same(left, await packed(page), 'trip made of the file');

    // And it can be played on.
    await setOff(page);
    const now = await page.evaluate(() => ({ money: window.hand.client().mirror.state.money, day: window.hand.client().mirror.state.time.day, slots: window.hand.client().mirror.pockets.slots, x: window.hand.body().x, z: window.hand.body().z }));
    same([left.money, left.day, left.players[0].slots], [now.money, now.day, now.slots], 'game after the import');
    if (Math.hypot(now.x - left.players[0].at[0], now.z - left.players[0].at[2]) > 0.5) wrong.push('browser: starts at another place');
  } catch (error) {
    wrong.push(`browser: ${String(error.message).split('\n')[0]}`);
  }
  wrong.push(...(p?.complaints ?? []).filter((t) => !t.includes('GPU stall')).map((t) => `browser console: ${t}`));
  await chrome.close();
  site.close();
  rmSync(folder, { recursive: true, force: true });
  return { name: 'browser', times, wrong };
}

async function toLobby(page) {
  await plank(page, 'solo');
  await page.waitForFunction(() => window.app.planks.list.some((q) => q.id === 'start'), null, { timeout: 30000 });
}

async function setOff(page) {
  await plank(page, 'start');
  await page.waitForFunction(() => window.app.mode.game?.begun && window.app.mode.game.me, null, { timeout: 60000 });
  await page.evaluate(growHands);
}

// A state with something in every corner.
function liveALittle() {
  const { sim } = window.app.mode.session.host;
  const [p] = sim.playerList;
  sim.money = 1234;
  sim.day = 3;
  sim.minutes = sim.lastAged = 2 * 1440 + 800;
  sim.trophies.rabbit = true;
  Object.assign(sim.riddles.rabbit, { told: 1, done: true });
  sim.riddles.frog.told = 2;
  p.slots[0] = { type: 'pistol', n: 1, mag: 7, up: true };
  p.slots[2] = { type: 'gnome', n: 1 };
  p.slots[4] = { type: 'rabbit_foot', n: 6 };
  Object.assign(p.ammo, { nine: 33 });
  p.sharp = 2;
  p.hp = 71;
  sim.containers.chest0[3] = { type: 'bowling_ball', n: 1 };
  sim.containers.cooler0[1] = { type: 'pheasant_meat', n: 2, st: 'raw', age: 100 };
  for (const key of ['money', 'time', 'trophies', 'journal', 'box:chest0', 'box:cooler0']) sim.touch(key);
  sim.touchInv(p);
}

const slot = (page, i) => page.evaluate((i) => new Promise((done, fail) => {
  const ask = indexedDB.open('bad-camping', 1);
  ask.onerror = fail;
  ask.onsuccess = () => {
    const get = ask.result.transaction('trips').objectStore('trips').get(i);
    get.onsuccess = () => {
      done(get.result ?? null);
      ask.result.close();
    };
    get.onerror = fail;
  };
}), i);

// What the trip in the lobby would be saved as.
const packed = (page) => page.evaluate(() => {
  const { host } = window.app.mode.session;
  const { onSave } = host;
  let save = null;
  host.onSave = (s) => (save = s);
  host.save();
  host.onSave = onSave;
  return save;
});

// The words on the slip of paper that lists the trips.
const press = (page, word) => page.locator('.note.trips button', { hasText: word }).first().click();

async function bring(page, file) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(page, 'Load a file')]);
  await chooser.setFiles(file);
}

export function judge(results) {
  const problems = results.flatMap((r) => r.wrong);
  const played = results.filter((r) => r.days);
  return {
    pass: !problems.length,
    value: `${results.reduce((n, r) => n + r.times, 0)} comparisons equal: ${played.length} trips of ${played.map((r) => r.days).join(', ')} days written and read, a browser that left, reloaded, exported, forgot and imported`,
    problems: problems.slice(0, 10),
  };
}
