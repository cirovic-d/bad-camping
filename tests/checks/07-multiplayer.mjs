import { serve, introduce, launch, openGame, plank } from '../lib/browser.mjs';
import { growHands } from '../lib/hand.mjs';

// Four people in four browsers: they join by code, walk, trade, throw, fall, help each other,
// bring one back at the fire, beat a creature and go to bed. After every step all four
// screens must tell the same story as the host.

export const title = 'Multiplayer';
export const browser = true;

// slow: milliseconds there and back, and the share of packets that never arrive.
export const parts = () => [{ name: 'good line' }, { name: '150 ms each way, 2% lost', slow: '300,0.02' }];

const NAMES = ['Ana', 'Bora', 'Ceca', 'Dule'];
const TO_STUMP = [[-12, -3], [-24, -16], [-36, -30], [-48, -36]];

export async function run({ name, slow }) {
  const site = await serve();
  const post = await introduce();
  const chrome = await launch();
  const steps = [];
  let party = [];
  try {
    const query = `&server=${post.at}${slow ? `&slow=${slow}` : ''}`;
    party = await Promise.all(NAMES.map((n) => openGame(chrome, site.url, { query, name: n, blind: true })));
    const scene = new Scene(party, steps);
    for (const [what, act] of STORY) await scene.step(what, act);
  } catch (error) {
    steps.push({ what: 'broke off', wrong: [String(error.message).split('\n')[0]] });
  }
  const complaints = party.flatMap((p) => p.complaints.filter((t) => !t.includes('GPU stall')).map((t) => `${p.name}: ${t}`));
  await chrome.close();
  site.close();
  post.close();
  return { name, steps, complaints: complaints.slice(0, 5) };
}

class Scene {
  constructor(party, steps) {
    Object.assign(this, { party, steps });
    [this.host] = party;
  }

  // Runs something on one page, on all of them, or on the host's simulation.
  on = (i, fn, arg) => this.party[i].page.evaluate(fn, arg);
  all = (fn, args) => Promise.all(this.party.map((p, i) => p.page.evaluate(fn, Array.isArray(args) ? args[i] : args)));
  pause = (ms) => new Promise((done) => setTimeout(done, ms));

  async step(what, act) {
    const from = Date.now();
    const wrong = [];
    this.expect = (ok, text) => ok || wrong.push(text);
    await act(this);
    if (this.playing) wrong.push(...(await this.compare()));
    this.steps.push({ what, seconds: Math.round((Date.now() - from) / 100) / 10, wrong });
    if (wrong.length > 3) throw new Error(`stopped at "${what}": ${wrong.slice(0, 3).join('; ')}`);
  }

  // Lets everything arrive and settle, then holds all four pictures next to the truth.
  async compare() {
    for (let n = 0; ; n++) {
      await this.pause(n ? 1200 : 1500);
      const [truth, ...seen] = await Promise.all([this.on(0, () => window.hand.truth()), ...this.party.map((_, i) => this.on(i, () => window.hand.beliefs()))]);
      const wrong = seen.flatMap((s, i) => differences(truth, s, i).map((d) => `${NAMES[i]} sees ${d}`));
      if (!wrong.length || n === 5) return wrong;
    }
  }
}

function differences(truth, seen, i) {
  const out = [];
  const same = (what, a, b) => JSON.stringify(a) === JSON.stringify(b) || out.push(`${what} ${JSON.stringify(b)?.slice(0, 90)} instead of ${JSON.stringify(a)?.slice(0, 90)}`);
  for (const [k, p] of truth.players.entries()) {
    const o = seen.players[k];
    same(`${p.name}`, [p.name, p.online, p.state, p.hp], o && [o.name, o.online, o.state, o.hp]);
    if (o && Math.hypot(o.at[0] - p.at[0], o.at[1] - p.at[1], o.at[2] - p.at[2]) > 0.8) out.push(`${p.name} at ${o.at} instead of ${p.at}`);
  }
  const known = new Map(seen.things.map((t) => [t[0], t]));
  for (const t of truth.things) {
    const o = known.get(t[0]);
    known.delete(t[0]);
    same(`${t[1]} ${t[0]}`, t.slice(0, 5), o?.slice(0, 5));
    if (o && !t[4] && Math.hypot(o[5] - t[5], o[6] - t[6], o[7] - t[7]) > 0.45) out.push(`${t[1]} at ${o.slice(5)} instead of ${t.slice(5)}`);
  }
  for (const t of known.values()) out.push(`a ${t[1]} (${t[0]}) that is not there`);
  same('boxes', truth.boxes, seen.boxes);
  same('own pockets', truth.pockets[i], seen.pockets);
  for (const key of ['money', 'day', 'trophies', 'told', 'boss', 'vendor']) same(key, truth[key], seen[key]);
  if (Math.abs(truth.minutes - seen.minutes) > 2) out.push(`the clock at ${seen.minutes.toFixed(0)} instead of ${truth.minutes.toFixed(0)}`);
  return out;
}

const gone = (page, test, arg, ms = 20000) => page.waitForFunction(test, arg, { timeout: ms });

const STORY = [
  ['join by code', async (s) => {
    const [host, ...guests] = s.party;
    await plank(host.page, 'host');
    await gone(host.page, () => window.app.mode.session?.code);
    const code = await s.on(0, () => window.app.mode.session.code);
    s.expect(/^[A-HJ-NP-Z2-9]{5}$/.test(code), `strange code ${code}`);
    for (const g of guests) {
      await plank(g.page, 'join');
      await g.page.keyboard.type(code.toLowerCase());
      await g.page.keyboard.press('Enter');
      await gone(g.page, () => window.app.mode.session?.client.index >= 1);
    }
    await s.pause(800);
    const crowds = await s.all(() => window.app.mode.session.client.mirror.state.players.filter((p) => p.online).map((p) => p.name).join());
    s.expect(crowds.every((c) => c === NAMES.join()), `not everybody sits at the fire: ${crowds.join(' | ')}`);
  }],

  ['set off', async (s) => {
    await plank(s.host.page, 'start');
    await Promise.all(s.party.map((p) => gone(p.page, () => window.app.mode.game?.begun && window.app.mode.game.me)));
    await s.all(growHands);
    await s.all(() => window.hand.wait(300));
    s.playing = true;
    // Only what the campers bring along lies about, so that nothing else wanders in.
    await s.on(0, () => {
      const { sim } = window.app.mode.session.host;
      sim.difficulty = 'relaxed';
      sim.touch('rules');
    });
  }],

  ['walk', async (s) => {
    const spots = [[5, 7], [-5, 8.5], [6.2, 0], [0.5, 10]];
    const there = await s.all(([x, z]) => window.hand.walk(x, z), spots);
    there.forEach((ok, i) => s.expect(ok, `${NAMES[i]} did not get to the place`));
  }],

  ['trade', async (s) => {
    await s.on(0, () => {
      const { sim } = window.app.mode.session.host;
      const [a] = sim.playerList;
      a.slots[0] = { type: 'gnome', n: 1 };
      a.slots[1] = { type: 'gold_coin', n: 5 };
      sim.touchInv(a);
    });
    // Ana drops a gnome at her feet, Bora takes it and puts it in the first chest, Ceca takes it out.
    await s.on(0, async () => {
      const { hand } = window;
      await hand.slot(0);
      const b = hand.body();
      hand.look(b.x, b.y + 0.2, b.z - 1.1);
      await hand.press('drop');
      await hand.slot(1);
      await hand.press('drop', 600); // the whole pile of coins
    });
    await s.pause(1600);
    // The newest one of its kind: others like it may lie about in the forest.
    const find = (type) => s.on(1, (t) => Math.max(0, ...[...window.hand.client().mirror.things.values()].filter((o) => o.stack?.type === t).map((o) => o.id)), type);
    const gnome = await find('gnome');
    s.expect(gnome, 'the gnome never lay on the ground');
    s.expect(await s.on(1, (id) => window.hand.take(id), gnome), 'Bora could not take the gnome');
    s.expect(await s.on(1, () => window.hand.slotOf('gnome') >= 0), 'the gnome is not in his pocket');
    s.expect(await s.on(1, boxTrip, { put: 'gnome' }), 'Bora could not put it in the chest');
    await s.pause(700);
    s.expect(await s.on(2, boxTrip, { take: 'gnome' }), 'Ceca could not take it out');
    s.expect(await s.on(2, () => window.hand.slotOf('gnome') >= 0), 'Ceca has no gnome');
    // All four reach for the coins at the same moment. One of them gets them.
    const coins = await find('gold_coin');
    await s.all(([id, x, z]) => window.hand.walk(x, z, { near: 0.7, how: 'walk' }).then(() => id), await s.on(0, (id) => {
      const t = window.hand.client().mirror.things.get(id);
      return [[1, 0], [-1, 0.2], [0.2, 1], [-0.1, -1]].map(([x, z]) => [id, t.x + x, t.z + z]);
    }, coins));
    await s.all((id) => window.hand.game().session.command('pick', { id }), [coins, coins, coins, coins]);
    await s.pause(1200);
    const have = await s.all(() => window.hand.client().mirror.pockets.slots.filter((x) => x?.type === 'gold_coin').reduce((n, x) => n + x.n, 0));
    s.expect(have.reduce((a, n) => a + n, 0) === 5 && have.filter(Boolean).length === 1, `coins after all four grabbed: ${have}`);
  }],

  ['throw', async (s) => {
    // Ana stands well to the side: the ball knocks over whoever is in its way.
    await s.all(([x, z]) => window.hand.walk(x, z, { how: 'walk' }), [[4, 11.2], [-5, 8.5], [6.5, 9], [2.5, 9]]);
    await s.on(0, () => {
      const { sim } = window.app.mode.session.host;
      sim.playerList[2].slots[4] = { type: 'bowling_ball', n: 1 };
      sim.touchInv(sim.playerList[2]);
    });
    await s.all(() => (window.falls = []) && window.hand.client().on('tumble', (d) => window.falls.push(d.p)));
    await s.pause(500);
    await s.on(2, async () => {
      const { hand } = window;
      await hand.slot(4);
      const dule = hand.client().mirror.players[3];
      hand.look(dule.x, dule.y + 1.25, dule.z);
      await hand.press('alt', 900);
    });
    await s.pause(1200);
    const falls = await s.all(() => window.falls);
    s.expect(falls.every((who) => who.filter((k) => k === 3).length === 1), `instead of Dule once, these fell over: ${falls.map((who) => who.map((k) => NAMES[k]).join('+') || 'nobody').join(' | ')}`);
    await s.pause(1200);
    s.expect((await s.on(3, () => window.hand.me().hp)) === 100, 'a thrown ball hurt a friend');
    s.expect((await s.on(3, () => window.hand.me().state)) === 'up', 'Dule did not get up again');
  }],

  ['go down and be helped up', async (s) => {
    await s.on(0, () => {
      const { sim } = window.app.mode.session.host;
      const [a, , , d] = sim.playerList;
      a.slots[2] = { type: 'pistol', n: 1, mag: 12 };
      sim.touchInv(a);
      d.hp = 6;
    });
    await s.on(0, async () => {
      const { hand } = window;
      await hand.slot(2);
      const dule = () => hand.client().mirror.players[3];
      for (let i = 0; i < 6 && dule().last.state === 'up'; i++) {
        hand.look(dule().x, dule().y + 1.1, dule().z);
        await hand.press('fire');
        await hand.wait(500);
      }
    });
    await s.pause(700);
    const states = await s.all(() => window.hand.client().mirror.players[3].last.state);
    s.expect(states.every((t) => t === 'down'), `after the shots Dule is ${states}`);
    s.expect(await s.on(1, () => window.hand.help(3)), 'Bora could not help Dule up');
  }],

  ['die and come back at the fire', async (s) => {
    await s.on(0, () => {
      const { sim } = window.app.mode.session.host;
      const d = sim.playerList[3];
      d.hp = 1;
      d.body.x = -9;
      d.body.z = 9.5;
    });
    await s.pause(800);
    await s.on(0, async () => {
      const { hand } = window;
      await hand.walk(-6.4, 9.5, { how: 'walk' });
      const dule = () => hand.client().mirror.players[3];
      for (let i = 0; i < 8 && dule().last.state === 'up'; i++) {
        hand.look(dule().x, dule().y + 1.1, dule().z);
        await hand.press('fire');
        await hand.wait(500);
      }
      const { sim } = window.app.mode.session.host;
      sim.playerList[3].timer = 0.2; // nobody came in time
    });
    await s.pause(2500);
    const states = await s.all(() => window.hand.client().mirror.players[3].last.state);
    s.expect(states.every((t) => t === 'dead'), `Dule is ${states}`);
    // Ceca carries him to the fire and brings him back.
    const carried = await s.on(2, async () => {
      const { hand } = window;
      const dule = () => hand.client().mirror.players[3];
      await hand.walk(dule().x, dule().z, { near: 1.5 });
      await hand.find(dule().x, dule().y + 0.3, dule().z, 'friend');
      await hand.press('interact');
      if (!(await hand.until(() => hand.me().carry === 4, 2500))) return false;
      await hand.walk(1.9, 5.9, { near: 0.7, how: 'walk' });
      hand.look(0.6, 3.4, 5.2);
      await hand.press('drop');
      await hand.wait(1600);
      return Math.hypot(dule().x, dule().z - 4) < 5;
    });
    s.expect(carried, 'Ceca could not carry the body to the fire');
    const back = await s.on(2, async () => {
      const { hand } = window;
      const dule = () => hand.client().mirror.players[3];
      await hand.walk(dule().x + 1, dule().z + 1, { near: 0.6, how: 'walk', patience: 4000 });
      await hand.until(() => {
        hand.look(dule().x, dule().y + 0.3, dule().z);
        return hand.game().found?.act === 'revive';
      }, 3000);
      await hand.hold(8000, () => dule().last.state === 'up');
      return hand.until(() => dule().last.state === 'up', 1500);
    });
    s.expect(back, 'Dule did not come back at the fire');
    s.expect(await s.on(3, () => window.hand.walk(3.5, 8, { how: 'walk', patience: 8000 })), 'Dule cannot walk after coming back');
  }],

  ['beat a creature', async (s) => {
    await s.on(0, () => {
      const { sim } = window.app.mode.session.host;
      sim.riddles.rabbit.told = 1;
      Object.assign(sim.riddles.rabbit, { count: 12, spot: 'stump' });
      sim.touch('journal');
      sim.minutes = sim.lastAged = 1440 - 50;
      for (const p of sim.playerList) {
        p.hp = 100;
        p.slots.fill(null);
        p.slots[0] = { type: 'rifle', n: 1, mag: 8, up: true };
        p.slots[1] = { type: 'uzi', n: 1, mag: 48, up: true };
        if (p.index < 3) p.slots[2] = { type: 'rabbit_foot', n: 4 };
        Object.assign(p.ammo, { fortyfive: 300, threeoheight: 60 });
        sim.touchInv(p);
      }
    });
    await s.pause(800);
    await s.all(() => window.hand.press('lantern'));
    const there = await s.all((points) => window.hand.along(points), [TO_STUMP, TO_STUMP, TO_STUMP, TO_STUMP]);
    there.forEach((ok, i) => s.expect(ok, `${NAMES[i]} lost the way to the stump`));
    // The first three lay four feet each on the stump and step back.
    for (const i of [0, 1, 2]) {
      await s.on(i, async (i) => {
        const { hand } = window;
        const spot = hand.client().world.baitSpot('stump');
        await hand.walk(spot.x + 1.5, spot.z + [0.9, 0, -0.9][i], { near: 0.5, how: 'walk' });
        await hand.slot(2);
        hand.look(spot.x, spot.y, spot.z);
        await hand.press('drop', 600);
        await hand.wait(400);
        await hand.walk(spot.x + 12 - i * 2, spot.z + (i - 1) * 7, { near: 1.5 });
        await hand.slot(0);
      }, i);
    }
    await s.on(3, () => window.hand.walk(-52, -34, { near: 1.5 }));
    await s.on(0, () => (window.app.mode.session.host.sim.minutes = 1439.5));
    await Promise.all(s.party.map((p) => gone(p.page, () => window.hand.client().mirror.boss?.type === 'rabbit', null, 15000)));
    const won = await s.all(() => window.hand.fight(240));
    s.expect(won.every(Boolean), `the fight did not end: ${won}`);
    await s.pause(4500);
    const done = await s.all(() => [window.hand.client().mirror.state.journal.told[0].done, [...window.hand.client().mirror.things.values()].some((t) => t.stack?.type === 'trophy_rabbit')].join());
    s.expect(done.every((d) => d === 'true,true'), `after the fight they see ${done.join(' | ')}`);
    // Whoever lies on the ground is helped up before the way home.
    for (let i = 0; i < 4; i++) {
      const down = await s.on(0, () => window.app.mode.session.host.sim.playerList.findIndex((p) => p.state === 'down'));
      const helper = await s.on(0, () => window.app.mode.session.host.sim.playerList.findIndex((p) => p.state === 'up'));
      if (down < 0 || helper < 0) break;
      await s.on(helper, (index) => window.hand.help(index), down);
    }
  }],

  ['hang the trophy', async (s) => {
    const home = [...TO_STUMP].reverse();
    // Whoever still stands takes it home.
    const who = await s.on(0, () => window.app.mode.session.host.sim.playerList.findIndex((p) => p.state === 'up'));
    s.expect(who >= 0, 'nobody is left standing');
    const hung = await s.on(who, async (points) => {
      const { hand } = window;
      const trophy = () => [...hand.client().mirror.things.values()].find((t) => t.stack?.type === 'trophy_rabbit');
      if (hand.client().mirror.pockets.slots.every(Boolean)) return 'no free pocket';
      if (!(await hand.take(trophy().id))) return 'could not be picked up';
      await hand.along(points);
      await hand.walk(-6.3, 7, { near: 0.6, how: 'walk' });
      await hand.slot(hand.slotOf('trophy_rabbit'));
      if (!(await hand.find(-7.8, hand.client().world.height(-7.8, 8.6) + 2.2, 8.6, 'trophy'))) return 'does not fit the post';
      await hand.press('interact');
      return (await hand.until(() => hand.client().mirror.state.trophies.hung.rabbit, 3000)) ? 'hung' : 'did not stay on the post';
    }, home);
    s.expect(hung === 'hung', `the trophy ${hung}`);
  }],

  ['sleep', async (s) => {
    const home = [...TO_STUMP].reverse();
    const day = await s.on(0, () => {
      const { sim } = window.app.mode.session.host;
      const night = 1440 * Math.floor(sim.minutes / 1440) + 1230;
      if (sim.minutes < night) sim.minutes = night; // half past eight in the evening
      return sim.day;
    });
    await s.pause(400);
    // The dead are let sleep as well: they do not keep the others awake.
    await s.all(async (points) => {
      const { hand } = window;
      if (hand.me().state !== 'up') return;
      await hand.along(points);
      const i = hand.client().index;
      const t = hand.client().world.tents[i];
      const at = [t.x + Math.sin(t.yaw) * 2.6, t.z + Math.cos(t.yaw) * 2.6];
      await hand.walk(at[0], at[1], { near: 0.7, how: 'walk' });
      await hand.find(t.x + Math.sin(t.yaw) * 0.6, t.y + 0.7, t.z + Math.cos(t.yaw) * 0.6, 'tent');
      await hand.press('interact');
    }, [home, home, home, home]);
    await Promise.all(s.party.map((p) => gone(p.page, (day) => window.hand.client().mirror.state.time.day > day, day, 15000)));
    const early = () => window.hand.until(() => Math.abs((window.hand.client().mirror.minutes % 1440) - 365) < 6, 3000).then(Boolean);
    const clocks = await s.all(early);
    s.expect(clocks.every(Boolean), `it is not six in the morning for all: ${clocks}`);
    const states = await s.all(() => window.hand.client().mirror.players.map((p) => p.last.state).join());
    s.expect(states.every((t) => t === 'up,up,up,up'), `in the morning they are ${states.join(' | ')}`);
  }],
];

// Opens the first chest, moves one kind of thing in or out of it, and shuts it again.
async function boxTrip({ put, take }) {
  const { hand } = window;
  const at = hand.client().world.tents[0].chest;
  const fire = { x: 0, z: 4 };
  const d = Math.hypot(at.x - fire.x, at.z - fire.z);
  await hand.walk(at.x + ((fire.x - at.x) / d) * 1.7, at.z + ((fire.z - at.z) / d) * 1.7, { near: 0.6, how: 'walk' });
  if (!(await hand.find(at.x, at.y + 0.28, at.z, 'chest'))) return false;
  await hand.press('interact');
  const ui = window.app.ui;
  if (!(await hand.until(() => ui.screen?.name === 'box', 2000))) return false;
  const boxes = ui.screen.view;
  const side = put ? 'me' : 'chest0';
  const has = () => boxes.slots(side).findIndex((s) => s?.type === (put ?? take));
  if (!(await hand.until(() => has() >= 0, 2500))) return false;
  boxes.send(side, has());
  const ok = await hand.until(() => has() < 0, 3000);
  ui.close();
  await hand.wait(300);
  return !!ok;
}

export function judge(results) {
  const problems = [];
  for (const r of results) {
    for (const s of r.steps) for (const w of s.wrong) problems.push(`${r.name}, ${s.what}: ${w}`);
    for (const c of r.complaints) problems.push(`${r.name}, console: ${c}`);
  }
  const whole = results.every((r) => r.steps.length === STORY.length);
  return {
    pass: whole && !problems.length,
    value: `4 browsers agree after each of ${STORY.length} steps (${STORY.map(([n]) => n).join(', ')}), ${results.map((r) => `${r.name}: ${r.steps.filter((s) => !s.wrong.length).length}/${STORY.length}`).join('; ')}`,
    problems: problems.slice(0, 12),
    details: results.flatMap((r) => r.steps.map((s) => `${r.name}: ${s.what} ${s.seconds ?? ''} s`)),
  };
}
