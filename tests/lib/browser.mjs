import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { PeerServer } from 'peer';

// Real browsers for the checks: a plain file server, an introduction server of our own, and
// pages that behave like players.

const dist = fileURLToPath(new URL('../../dist', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain' };
export const CHROME = process.env.CHROME_PATH ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
export const GL_FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// Hands out dist/ the way any free static host would, below a folder.
export function serve({ folder = dist, under = '/friends/camping/' } = {}) {
  const sent = { bytes: 0, missing: [] };
  const server = createServer((request, answer) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const file = join(folder, normalize(path.slice(under.length) || 'index.html'));
    if (!path.startsWith(under) || !file.startsWith(folder) || !existsSync(file) || !statSync(file).isFile()) {
      sent.missing.push(path);
      answer.writeHead(404).end();
      return;
    }
    const { size } = statSync(file);
    sent.bytes += size;
    answer.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': size });
    createReadStream(file).pipe(answer);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}${under}`, sent, close: () => server.close() })));
}

// Introduces players to each other, so that no check needs the internet.
export function introduce() {
  return new Promise((done) => {
    let http;
    const app = PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, (server) => {
      http = server;
      done({ at: `127.0.0.1:${server.address().port}`, app, close: () => http.close() });
    });
  });
}

export const launch = (more = []) => chromium.launch({
  executablePath: CHROME,
  args: [...GL_FLAGS, '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...more],
});

// Opens the game as one player. What the page complains about is collected in `complaints`.
export async function openGame(browser, url, { query = '', name = 'Ana', look = null, size = [640, 360], scale = 1, blind = false, settings = {} } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale, acceptDownloads: true });
  await context.addInitScript(({ name, look, settings }) => {
    // Say where an error came from, not only what it was.
    const { error } = console;
    console.error = (...a) => error(...a, `\n${new Error().stack.split('\n').slice(2, 7).map((l) => l.trim().replace(/https?:.*\/assets\//, '')).join(' < ')}`);
    const known = JSON.parse(localStorage.getItem('bad-camping') ?? '{}');
    if (!known.name) localStorage.setItem('bad-camping', JSON.stringify({ ...known, name, ...(look ? { look } : null), ...settings }));
  }, { name, look, settings });
  const page = await context.newPage();
  const complaints = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') complaints.push(m.text().slice(0, 700));
  });
  page.on('pageerror', (e) => complaints.push(`${e.message} ${e.stack?.split('\n')[1]?.trim() ?? ''}`));
  await page.goto(`${url}?test${query}`);
  await enter(page, blind);
  return { page, context, name, complaints };
}

export async function enter(page, blind = false) {
  await page.waitForSelector('#loading.ready, #loading.failed', { timeout: 120000 });
  if (await page.$('#loading.failed')) throw new Error(`the game does not load: ${await page.textContent('#loading-words')}`);
  // Without a graphics card drawing takes most of the time. Everything but the drawing goes on.
  if (blind) await page.evaluate(() => (window.app.land.render = () => {}));
  await page.mouse.click(300, 180);
  await page.waitForFunction(() => window.app.mode, null, { timeout: 30000 });
}

// Presses the plank of the signpost that carries this name.
export const plank = (page, id) => page.waitForFunction((id) => window.app.planks.list.some((p) => p.id === id && !p.off), id, { timeout: 30000 }).then(() => page.evaluate((id) => window.app.planks.onPress(id), id));

// The first page opens a party, the others type its code, and everybody sets off.
export async function meet(party, { beforeStart = null } = {}) {
  const [host, ...guests] = party;
  await plank(host.page, 'host');
  await host.page.waitForFunction(() => window.app.mode.session?.code, null, { timeout: 30000 });
  const code = await host.page.evaluate(() => window.app.mode.session.code);
  for (const g of guests) {
    await plank(g.page, 'join');
    await g.page.keyboard.type(code);
    await g.page.keyboard.press('Enter');
    await g.page.waitForFunction(() => window.app.mode.session?.client.index >= 1, null, { timeout: 40000 }).catch(async () => {
      throw new Error(`${g.name} does not get in: ${await g.page.evaluate(() => document.querySelector('.slip')?.textContent ?? 'still knocking')}`);
    });
  }
  await beforeStart?.();
  await plank(host.page, 'start');
  await Promise.all(party.map((p) => p.page.waitForFunction(() => window.app.mode.game?.begun && window.app.mode.game.me, null, { timeout: 60000 })));
  return code;
}
