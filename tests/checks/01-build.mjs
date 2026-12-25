import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, openGame, plank } from '../lib/browser.mjs';

// The finished files are put behind the simplest server there is, three folders deep. The
// game is opened the way a visitor does, with everything drawn, and nobody may complain.

export const title = 'Build';
export const browser = true;

const UNDER = '/people/camp/bad-camping/';
const dist = fileURLToPath(new URL('../../dist', import.meta.url));

export async function run() {
  const site = await serve({ under: UNDER });
  const chrome = await launch();
  const wrong = [];
  const visits = [];
  try {
    // First without any help for tests, by both addresses people use.
    for (const address of [site.url, `${site.url}index.html`]) {
      const page = await chrome.newPage();
      const complaints = watch(page, site.url);
      await page.goto(address);
      await page.waitForSelector('#loading.ready, #loading.failed', { timeout: 120000 });
      if (await page.$('#loading.failed')) wrong.push(`${address}: ${await page.textContent('#loading-words')}`);
      await page.mouse.click(300, 200);
      await page.waitForSelector('.planks button, .plank, button', { timeout: 20000 });
      await page.waitForTimeout(1500);
      wrong.push(...complaints);
      visits.push(await page.title());
      await page.close();
    }
    // Then into the forest.
    const { page, complaints } = await openGame(chrome, site.url, { name: 'Ana' });
    const outside = watch(page, site.url);
    await plank(page, 'solo');
    await plank(page, 'start');
    await page.waitForFunction(() => window.app.mode.game?.begun && window.app.mode.game.me, null, { timeout: 60000 });
    const before = await page.evaluate(() => window.app.mode.session.host.sim.tick);
    await page.waitForTimeout(4000);
    const steps = (await page.evaluate(() => window.app.mode.session.host.sim.tick)) - before;
    if (steps < 90) wrong.push(`the game makes only ${steps} steps in four seconds`);
    wrong.push(...complaints.filter((t) => !t.includes('GPU stall')), ...outside);
    visits.push('trip');
  } catch (error) {
    wrong.push(String(error.message).split('\n')[0]);
  }
  await chrome.close();
  site.close();
  for (const path of site.sent.missing) if (!path.endsWith('/favicon.ico')) wrong.push(`${path} was not found`);
  const files = readdirSync(dist, { recursive: true }).map((f) => join(dist, f)).filter((f) => statSync(f).isFile());
  return { visits: visits.length, wrong: [...new Set(wrong)], files: files.length, megabytes: files.reduce((n, f) => n + statSync(f).size, 0) / 1e6 };
}

// Errors, warnings and anything fetched from somewhere else.
function watch(page, home) {
  const out = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall') && out.push(`${m.type()}: ${m.text().slice(0, 200)}`));
  page.on('pageerror', (e) => out.push(`error: ${e.message}`));
  page.on('request', (r) => /^(https?|wss?):/.test(r.url()) && !r.url().startsWith(new URL(home).origin) && out.push(`fetches ${r.url()}`));
  return out;
}

export function judge([{ visits, wrong, files, megabytes }]) {
  return {
    pass: visits === 3 && !wrong.length,
    value: `${files} files, ${megabytes.toFixed(1)} MB, open at ${UNDER} from a plain server, from the first page into the forest without an error or a missing file`,
    problems: wrong.slice(0, 10),
  };
}
