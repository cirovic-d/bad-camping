import { serve, launch, openGame, plank } from '../lib/browser.mjs';
import { growHands } from '../lib/hand.mjs';

// Draws six views of the real game and counts everything that goes to the graphics card:
// the picture, the shadows and the steps after it. Frame rates are not measured here,
// because a machine without a graphics card says nothing about them.

export const title = 'Budget';
export const browser = true;

const CALLS = 300;
const TRIANGLES = 500_000;
const MEGABYTES = 40;
const QUALITIES = ['low', 'medium', 'high'];

// where to stand, what to look at, and the time of day in minutes
const VIEWS = [
  { name: 'camp in the morning', from: [9, 12], to: [-4, 1], at: 470 },
  { name: 'camp at night', from: [7, -4], to: [0, 5], at: 1290 },
  { name: 'deep in the forest', from: [-34, 66], to: [-20, 40], at: 760 },
  { name: 'the hut', from: [32, -20], to: [42, -32], at: 1130 },
  { name: 'over the lake', from: [76, 12], to: [130, 4], at: 640 },
  { name: 'the crater', from: [118, -122], to: [142, -142], at: 1210 },
];

export async function run() {
  const site = await serve();
  const chrome = await launch();
  const out = { rows: [], wrong: [], megabytes: 0 };
  try {
    const { page, complaints } = await openGame(chrome, site.url, { name: 'Ana', size: [640, 360] });
    await plank(page, 'solo');
    await plank(page, 'start');
    await page.waitForFunction(() => window.app.mode.game?.begun && window.app.mode.game.me, null, { timeout: 60000 });
    out.megabytes = site.sent.bytes / 1e6;
    await page.evaluate(growHands);
    await page.evaluate(() => (window.app.sleepy = true));
    for (const quality of QUALITIES) {
      await page.evaluate((q) => {
        window.app.settings.quality = q;
        window.app.applySetting('quality');
      }, quality);
      for (const view of VIEWS) out.rows.push({ quality, ...view, ...(await page.evaluate(draw, view)) });
    }
    out.wrong.push(...complaints.filter((t) => !t.includes('GPU stall')));
  } catch (error) {
    out.wrong.push(String(error.message).split('\n')[0]);
  }
  await chrome.close();
  site.close();
  return out;
}

async function draw({ from, to, at }) {
  const { app, hand } = window;
  const { sim } = app.mode.session.host;
  const [p] = sim.playerList;
  sim.minutes = sim.lastAged = at;
  Object.assign(p.body, { x: from[0], z: from[1], vx: 0, vz: 0, y: sim.world.height(from[0], from[1]) + 0.05 });
  p.hp = 100;
  p.warp = (p.warp ?? 0) + 1;
  sim.touch('time');
  // A few steps for the body to arrive, for lights to come on and for leaves to be sorted.
  for (let i = 0; i < 4; i++) {
    await hand.wait(120);
    app.controls.yaw = Math.atan2(from[0] - to[0], from[1] - to[1]);
    app.controls.pitch = -0.04;
    app.mode.frame(0.1);
  }
  const { calls, triangles } = app.land.stage.stats;
  return { calls, triangles };
}

export function judge([{ rows, wrong, megabytes }]) {
  const problems = [...wrong];
  for (const r of rows) {
    if (r.calls >= CALLS) problems.push(`${r.name} (${r.quality}): ${r.calls} draw calls`);
    if (r.triangles >= TRIANGLES) problems.push(`${r.name} (${r.quality}): ${r.triangles} triangles`);
  }
  if (megabytes >= MEGABYTES || !megabytes) problems.push(`the first visit loads ${megabytes.toFixed(1)} MB`);
  if (rows.length < VIEWS.length * QUALITIES.length) problems.push('not every view was drawn');
  const most = (key, q) => Math.max(0, ...rows.filter((r) => r.quality === q).map((r) => r[key]));
  return {
    pass: !problems.length,
    value: `${VIEWS.length} views, at most ${QUALITIES.map((q) => `${most('calls', q)} draw calls and ${Math.round(most('triangles', q) / 1000)}k triangles on ${q}`).join(', ')}; first visit loads ${megabytes.toFixed(1)} MB`,
    problems,
    details: rows.map((r) => `${r.quality}, ${r.name}: ${r.calls} calls, ${r.triangles} triangles`),
  };
}
