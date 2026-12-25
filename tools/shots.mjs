import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve, introduce, launch, openGame, plank, meet } from '../tests/lib/browser.mjs';
import { growHands } from '../tests/lib/hand.mjs';
import { growCamera } from './shots/camera.mjs';
import { SHOTS } from './shots/list.mjs';

// Takes all pictures for shots/ from the built game: `npm run shots`, or only some of them
// with `npm run shots camp animal-fox`. Run `npm run build` first. --draft makes them small
// and quick, and --to=folder puts them somewhere else.

const args = process.argv.slice(2);
const draft = args.includes('--draft');
const folder = args.find((a) => a.startsWith('--to='))?.slice(5) ?? fileURLToPath(new URL('../shots', import.meta.url));
const wanted = args.filter((a) => !a.startsWith('--'));
const want = (name) => !wanted.length || wanted.some((w) => name.startsWith(w));
const LOOKS = [{ color: 0, outfit: 0, hat: 1, face: 0 }, { color: 2, outfit: 1, hat: 4, face: 1 }, { color: 4, outfit: 3, hat: 2, face: 4 }, { color: 5, outfit: 4, hat: 5, face: 3 }];

mkdirSync(folder, { recursive: true });
const site = await serve();
const post = await introduce();
const chrome = await launch();
const query = `&server=${post.at}`;
const failed = [];

// Drawing at full size takes seconds without a graphics card, so the page draws nothing until
// a picture is wanted, and then only what the picture needs.
async function click(page, name) {
  await page.evaluate(() => {
    const { app } = window;
    const { render } = app.land;
    app.sleepy = true;
    delete app.land.render;
    for (let i = 0; i < 2; i++) app.mode.frame(0.02);
    app.land.render = render;
  });
  await page.screenshot({ path: `${folder}/${name}.jpg`, type: 'jpeg', quality: 86 });
  await page.evaluate(() => (window.app.sleepy = false));
  console.log(`${name}.jpg`);
}

const host = await openGame(chrome, site.url, { query, name: 'Ana', look: LOOKS[0], size: draft ? [960, 540] : [1280, 720], scale: draft ? 1 : 2, blind: true, settings: { quality: draft ? 'medium' : 'high' } });
const { page } = host;
if (want('menu')) {
  await page.waitForTimeout(3500);
  await click(page, 'menu');
}
if (want('settings')) {
  await plank(page, 'settings');
  await page.waitForTimeout(1500);
  await click(page, 'settings');
  await page.keyboard.press('Escape');
}
const inForest = SHOTS.filter((s) => want(s.name));
if (want('lobby') || inForest.length) {
  const guests = await Promise.all(['Bora', 'Ceca', 'Dule'].map((name, i) => openGame(chrome, site.url, { query, name, look: LOOKS[i + 1], blind: true })));
  await meet([host, ...guests], {
    beforeStart: async () => {
      if (!want('lobby')) return;
      await page.waitForTimeout(3000);
      await click(page, 'lobby');
    },
  });
  await page.evaluate(growHands);
  await page.evaluate(growCamera);
  for (const shot of inForest) {
    try {
      await page.evaluate(shot.run, shot.args);
      await click(page, shot.name);
    } catch (error) {
      failed.push(shot.name);
      console.log(`${shot.name}: ${error.message.split('\n')[0]}`);
    }
  }
  host.complaints.push(...guests.flatMap((g) => g.complaints));
}
const complaints = host.complaints.filter((c) => !c.includes('GPU stall'));
if (complaints.length) console.log(complaints.slice(0, 5).join('\n'));
await chrome.close();
site.close();
post.close();
process.exit(failed.length ? 1 : 0);
