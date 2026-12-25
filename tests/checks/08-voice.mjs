import { serve, introduce, launch, openGame, meet } from '../lib/browser.mjs';
import { growHands } from '../lib/hand.mjs';
import { pretendVoice } from '../lib/mic.mjs';

// Two browsers with pretend microphones. What comes out of the loudspeaker is measured behind
// everything that happens to a voice on its way: the line, the distance and the dullness.

export const title = 'Voice';
export const browser = true;

const STEPS = [3, 8, 20, 30, 36, 45]; // metres between the two
const SILENCE = 1e-4;

export async function run() {
  const site = await serve();
  const post = await introduce();
  const voice = pretendVoice();
  const chrome = await launch([`--use-file-for-fake-audio-capture=${voice.file}`]);
  const wrong = [];
  const rows = [];
  let party = [];
  try {
    party = await Promise.all(['Ana', 'Bora'].map((name) => openGame(chrome, site.url, { query: `&server=${post.at}`, name, blind: true, settings: { micMode: 'open' } })));
    await meet(party);
    await Promise.all(party.map((p) => p.page.evaluate(growHands)));
    const lines = await Promise.all(party.map((p, i) => p.page.evaluate((other) => window.hand.until(() => window.app.voice.lines.get(other)?.panner && window.app.voice.state === 'on', 15000).then(Boolean), 1 - i)));
    if (!lines.every(Boolean)) wrong.push(`no line between the two: ${lines}`);
    for (const metres of STEPS) rows.push({ metres, heard: await measure(party, metres) });
    // With the key to talk, nothing goes out until it is held.
    await place(party, 3);
    await party[1].page.evaluate(() => (window.app.settings.micMode = 'push'));
    await party[0].page.waitForTimeout(600);
    const closed = await listen(party[0], 1);
    await party[1].page.evaluate(() => window.app.controls.act('talk', true));
    await party[0].page.waitForTimeout(400);
    const held = await listen(party[0], 1);
    if (closed > SILENCE) wrong.push(`heard at ${closed.toFixed(5)} although the key to talk is not held`);
    if (held < SILENCE * 50) wrong.push('not heard although the key to talk is held');
  } catch (error) {
    wrong.push(String(error.message).split('\n')[0]);
  }
  wrong.push(...party.flatMap((p) => p.complaints.filter((t) => !t.includes('GPU stall')).map((t) => `${p.name}: ${t}`)));
  await chrome.close();
  site.close();
  post.close();
  voice.forget();
  return { rows, wrong };
}

// Puts the two that far apart and listens on both sides.
async function measure(party, metres) {
  await place(party, metres);
  return Promise.all(party.map((p, i) => listen(p, 1 - i)));
}

async function place(party, metres) {
  await party[0].page.evaluate((metres) => {
    const { sim } = window.app.mode.session.host;
    sim.playerList.forEach((p, i) => {
      Object.assign(p.body, { x: i * metres - 6, z: 14, vx: 0, vz: 0 });
      p.body.y = sim.world.height(p.body.x, p.body.z) + 0.1;
      p.warp = (p.warp ?? 0) + 1;
    });
  }, metres);
  await party[0].page.waitForTimeout(700);
}

// The loudness of the other one over two and a half seconds.
const listen = (p, other) => p.page.evaluate(async (other) => {
  let sum = 0;
  let n = 0;
  for (const end = performance.now() + 2500; performance.now() < end; n++) {
    sum += window.app.voice.arriving(other) ** 2;
    await window.hand.wait(25);
  }
  return Math.sqrt(sum / n);
}, other);

export function judge([{ rows, wrong }]) {
  const at = (m) => rows.find((r) => r.metres === m)?.heard ?? [0, 0];
  const problems = [...wrong];
  for (const i of [0, 1]) {
    const who = ['Ana hears Bora', 'Bora hears Ana'][i];
    if (!(at(3)[i] > SILENCE * 50)) problems.push(`${who} not at all at 3 m`);
    if (!(at(3)[i] > at(20)[i] * 1.3)) problems.push(`${who} at 3 m no louder than at 20 m`);
    if (!(at(20)[i] > SILENCE * 10)) problems.push(`${who} not at 20 m`);
    for (const m of [36, 45]) if (at(m)[i] > SILENCE) problems.push(`${who} still at ${m} m`);
  }
  return {
    pass: !problems.length,
    value: `loudness each way: ${rows.map((r) => `${r.metres} m ${r.heard.map((v) => v.toFixed(3)).join('/')}`).join(', ')}; the key to talk opens and closes the line`,
    problems,
  };
}
