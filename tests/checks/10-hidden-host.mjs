import { serve, introduce, launch, openGame, plank } from '../lib/browser.mjs';
import { openTab } from '../lib/tabs.mjs';
import { growHands } from '../lib/hand.mjs';

// The host looks at another tab. Browsers stop drawing such a page and slow its timers down.
// The game must go on at the same pace for everybody else.

export const title = 'Host in background';
export const browser = true;

const WATCH = 12; // seconds

export async function run() {
  const site = await serve();
  const post = await introduce();
  const chrome = await launch();
  let host;
  const out = { wrong: [] };
  try {
    host = await openTab(`${site.url}?test&server=${post.at}`, { name: 'Ana' });
    const guest = await openGame(chrome, site.url, { query: `&server=${post.at}`, name: 'Bora', blind: true });
    await host.until(() => !!document.querySelector('#loading.ready'));
    await host.evaluate(() => void (window.app.land.render = () => {}));
    await host.click(300, 180);
    await host.until(() => !!window.app.mode);
    await host.evaluate(() => void window.app.planks.onPress('host'));
    await host.until(() => !!window.app.mode.session?.code);
    await plank(guest.page, 'join');
    await guest.page.keyboard.type(await host.evaluate(() => window.app.mode.session.code));
    await guest.page.keyboard.press('Enter');
    await guest.page.waitForFunction(() => window.app.mode.session?.client.index >= 1, null, { timeout: 30000 });
    await host.evaluate(() => void window.app.planks.onPress('start'));
    await guest.page.waitForFunction(() => window.app.mode.game?.begun && window.app.mode.game.me, null, { timeout: 60000 });
    await guest.page.evaluate(growHands);

    out.seen = await watch(host, guest);
    await host.hide();
    await host.until(() => document.hidden, null, 5000);
    // The guest runs a lap round the fire meanwhile.
    const lap = guest.page.evaluate(async () => (await window.hand.walk(6, 6)) && (await window.hand.walk(-6, 7)) && (await window.hand.walk(-5, -4)) && window.hand.walk(5, -4));
    out.hidden = await watch(host, guest);
    out.lap = await lap;
    await guest.page.waitForTimeout(600);
    const [there, here] = await Promise.all([host.evaluate(() => {
      const { body } = window.app.mode.session.host.sim.playerList[1];
      return [body.x, body.z];
    }), guest.page.evaluate(() => [window.hand.body().x, window.hand.body().z])]);
    out.apart = Math.hypot(there[0] - here[0], there[1] - here[1]);
    out.wrong.push(...guest.complaints.filter((t) => !t.includes('GPU stall')));
  } catch (error) {
    out.wrong.push(String(error.message).split('\n')[0]);
  }
  await host?.close();
  await chrome.close();
  site.close();
  post.close();
  return out;
}

// Steps of the rules, drawn pictures and news for the guest, each per second.
async function watch(host, guest) {
  const count = () => {
    window.drawn ??= (requestAnimationFrame(function next() {
      window.drawn++;
      requestAnimationFrame(next);
    }), 0);
    return [performance.now(), window.app.mode.session.host.sim.tick, window.drawn, document.hidden];
  };
  const news = () => {
    const { client } = window.app.mode.session;
    return [performance.now(), client.lastSnapshot, client.mirror.minutes];
  };
  const [a, x] = await Promise.all([host.evaluate(count), guest.page.evaluate(news)]);
  await new Promise((done) => setTimeout(done, WATCH * 1000));
  const [b, y] = await Promise.all([host.evaluate(count), guest.page.evaluate(news)]);
  const s = (b[0] - a[0]) / 1000;
  const t = (y[0] - x[0]) / 1000;
  return { hidden: b[3], steps: (b[1] - a[1]) / s, frames: (b[2] - a[2]) / s, news: (y[1] - x[1]) / t, minutes: (y[2] - x[2]) / t };
}

export function judge([{ seen, hidden, lap, apart, wrong }]) {
  const problems = [...wrong];
  if (!hidden) return { pass: false, value: 'the page was never hidden', problems };
  if (!hidden.hidden || hidden.frames > 1) problems.push(`the page was not really hidden: ${JSON.stringify(hidden)}`);
  for (const [what, v] of [['steps', hidden.steps], ['steps that reach the guest', hidden.news]]) if (Math.abs(v - 30) > 0.6) problems.push(`${what}: ${v.toFixed(2)} a second instead of 30`);
  if (Math.abs(hidden.minutes / seen.minutes - 1) > 0.05) problems.push('the clock of the guest changes its pace');
  if (!lap || apart > 0.5) problems.push(`the guest is ${apart?.toFixed(2)} m from where the host has them`);
  return {
    pass: !problems.length,
    value: `${hidden.steps.toFixed(2)} steps a second while hidden (${seen.steps.toFixed(2)} before), ${hidden.frames.toFixed(1)} pictures a second, the guest walks a lap and is ${apart.toFixed(2)} m off`,
    problems,
  };
}
