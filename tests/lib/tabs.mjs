import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CHROME, GL_FLAGS } from './browser.mjs';

// A browser without any of the switches that test tools add. Those keep every page awake,
// and here it matters what happens to a page that nobody looks at.

const FLAGS = ['--headless=new', '--no-sandbox', '--no-first-run', '--disable-component-update', '--disable-background-networking', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns', '--window-size=640,360'];

export async function openTab(url, { name }) {
  const folder = mkdtempSync(join(tmpdir(), 'camp-tab-'));
  const chrome = spawn(CHROME, [...FLAGS, ...GL_FLAGS, '--remote-debugging-port=0', `--user-data-dir=${folder}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const socket = new WebSocket(await address(chrome));
  await new Promise((done) => (socket.onopen = done));
  const waiting = new Map();
  let last = 0;
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((done, fail) => {
    const id = ++last;
    waiting.set(id, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : done(m.result)));
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const { targetInfos } = await send('Target.getTargets');
  const { targetId } = targetInfos.find((t) => t.type === 'page');
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const tab = (method, params) => send(method, params, sessionId);
  await tab('Page.enable');
  await tab('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.getItem('bad-camping') ?? localStorage.setItem('bad-camping', JSON.stringify({ name: ${JSON.stringify(name)} }))` });
  await tab('Page.navigate', { url });

  const evaluate = async (fn, arg) => {
    const { result, exceptionDetails } = await tab('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(arg) ?? ''})`, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description?.split('\n')[0] ?? exceptionDetails.text);
    return result.value;
  };
  return {
    evaluate,
    async until(fn, arg, ms = 60000) {
      for (const end = Date.now() + ms; Date.now() < end; await new Promise((done) => setTimeout(done, 150))) if (await evaluate(fn, arg).catch(() => null)) return;
      throw new Error(`waited in vain for ${String(fn).slice(0, 80)}`);
    },
    click: (x, y) => Promise.all(['mousePressed', 'mouseReleased'].map((type) => tab('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }))),
    // Another tab comes to the front, so this one is no longer seen by anybody.
    hide: () => send('Target.createTarget', { url: 'about:blank' }),
    async close() {
      const over = new Promise((done) => chrome.once('exit', done));
      await send('Browser.close').catch(() => chrome.kill());
      await over;
      rmSync(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
    },
  };
}

const address = (chrome) => new Promise((done, fail) => {
  let said = '';
  chrome.stderr.on('data', (text) => {
    said += text;
    const at = said.match(/ws:\/\/\S+/);
    if (at) done(at[0]);
  });
  chrome.once('exit', () => fail(new Error('the browser did not start')));
});
