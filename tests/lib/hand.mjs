// Runs inside the page: a pair of hands that plays with the same keys and the same mouse as a
// person. Everything goes through the controls; only the looking for a target is short-cut.
// This function is sent to the browser as text, so it must not use anything from outside.

export function growHands() {
  const { app } = window;
  const c = app.controls;
  c.pretend = true; // a test cannot catch the mouse pointer
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const until = async (test, ms = 10000, step = 30) => {
    for (const t0 = performance.now(); performance.now() - t0 < ms; await wait(step)) {
      const value = test();
      if (value) return value;
    }
    return null;
  };
  const game = () => app.mode.game;
  const client = () => app.mode.session.client;
  const me = () => client().me.last;
  const body = () => client().predictor.body;
  const dist = (x, z) => Math.hypot(body().x - x, body().z - z);

  const hand = (window.hand = { wait, until, game, client, me, body, dist });

  hand.press = async (action, ms = 60) => {
    c.act(action, true);
    await wait(ms);
    c.act(action, false);
    await wait(50);
  };

  hand.look = (x, y, z) => {
    const b = body();
    const eye = me().state === 'down' ? 0.45 : c.crouching ? 1.05 : 1.58;
    c.yaw = Math.atan2(b.x - x, b.z - z);
    c.pitch = Math.max(-1.5, Math.min(1.5, Math.atan2(y - b.y - eye, Math.hypot(x - b.x, z - b.z))));
  };

  // Walks there and steps aside when something is in the way. how: sprint, walk or crouch.
  hand.walk = async (x, z, { near = 0.8, how = 'sprint', patience = 40000 } = {}) => {
    const t0 = performance.now();
    let last = { x: body().x, z: body().z, t: t0 };
    c.act('forward', true);
    if (how === 'sprint') c.act('sprint', true);
    while (dist(x, z) > near && performance.now() - t0 < patience && me().state === 'up') {
      c.yaw = Math.atan2(body().x - x, body().z - z);
      if (performance.now() - last.t > 600) {
        if (Math.hypot(body().x - last.x, body().z - last.z) < 0.5) {
          const side = Math.random() < 0.5 ? 'left' : 'right';
          c.act(side, true);
          await hand.press('jump');
          await wait(450);
          c.act(side, false);
        }
        last = { x: body().x, z: body().z, t: performance.now() };
      }
      await wait(25);
    }
    c.act('forward', false);
    c.act('sprint', false);
    await wait(120);
    return dist(x, z) <= near + 0.4;
  };

  hand.along = async (points, options) => {
    for (const [x, z] of points) if (!(await hand.walk(x, z, { near: 1.6, ...options }))) return false;
    return true;
  };

  hand.slot = async (i) => {
    await hand.press(i === 6 ? 'knife' : `slot${i + 1}`);
    await wait(320);
  };

  hand.slotOf = (type) => client().mirror.pockets.slots.findIndex((s) => s?.type === type);

  // Looks at something and waits until the game offers it.
  hand.find = (x, y, z, kind, ms = 3000) => until(() => {
    hand.look(x, y, z);
    return game().found?.kind === kind && game().found;
  }, ms);

  // Picks a thing up with E, wherever it lies.
  hand.take = async (id) => {
    const thing = () => client().mirror.things.get(id);
    if (!thing()) return false;
    await hand.walk(thing().x, thing().z, { near: 1.5, how: 'walk' });
    const kind = thing()?.kind === 'carcass' ? 'carcass' : 'item';
    const { x, y, z } = thing() ?? {};
    if (!(await hand.find(x, y, z, kind))) return false;
    await hand.press('interact');
    return !!(await until(() => !thing() || thing().holder, 3000));
  };

  hand.hold = async (ms, test) => {
    c.act('interact', true);
    await until(test ?? (() => false), ms);
    c.act('interact', false);
    await wait(60);
  };

  // Fights Old Lucky the way people do: run from the leap and from the shaking ground, shoot
  // when it sticks in the earth, reload while it digs, and help whoever fell.
  hand.fight = async (seconds) => {
    const { mirror } = client();
    const { index } = client();
    const end = performance.now() + seconds * 1000;
    const CALIBRE = { rifle: 'threeoheight', uzi: 'fortyfive' };
    const UNDERGROUND = new Set(['dig', 'ridge', 'tremble']);
    const SOFT = 0.75; // how far up and forward its soft spot sits
    let side = 1;
    let turn = 0;
    const steer = (keys) => ['forward', 'back', 'left', 'right', 'sprint', 'alt'].forEach((k) => c.act(k, keys.includes(k)));
    const empty = (gun) => (mirror.pockets.slots[hand.slotOf(gun)]?.mag ?? 0) + mirror.pockets.ammo[CALIBRE[gun]] <= 0;
    while (performance.now() < end && mirror.boss) {
      if (me().state !== 'up') {
        c.letGo();
        await wait(150);
        continue;
      }
      const { boss } = mirror;
      const d = dist(boss.x, boss.z);
      const fallen = mirror.players.find((p, i) => i !== index && p.last.state === 'down');
      if (fallen && mirror.players.findIndex((p) => p.last.state === 'up') === index && (boss.weak || d > 12)) {
        await hand.help(fallen.index);
        continue;
      }
      if (performance.now() > turn) {
        side = -side;
        turn = performance.now() + 900 + Math.random() * 900;
      }
      const hunted = boss.act === 'tremble' ? d < 7 : (boss.act === 'crouch' || boss.act === 'leap') && boss.target === index;
      if (hunted) {
        c.yaw = Math.atan2(boss.x - body().x, boss.z - body().z) + side * 0.9;
        steer(['forward', 'sprint']);
        await wait(60);
        continue;
      }
      const gun = Object.keys(CALIBRE).find((g) => !empty(g));
      const i = hand.slotOf(gun);
      if (i < 0) break;
      if (c.sel !== i) await hand.slot(i);
      const { mag = 0 } = mirror.pockets.slots[i] ?? {};
      if (mag <= 0 || (UNDERGROUND.has(boss.act) && mag < 6 && mirror.pockets.ammo[CALIBRE[gun]] > 0)) await hand.press('reload');
      steer([side < 0 ? 'left' : 'right', ...(d < 9 ? ['back'] : d > 24 ? ['forward'] : []), 'alt']);
      if (boss.weak) hand.look(boss.x - Math.sin(boss.yaw) * SOFT, boss.y + SOFT, boss.z - Math.cos(boss.yaw) * SOFT);
      else hand.look(boss.x, boss.y + 0.9, boss.z);
      if (UNDERGROUND.has(boss.act)) await wait(60);
      else await hand.press('fire', gun === 'uzi' ? 250 : 40);
    }
    c.letGo();
    return !mirror.boss;
  };

  // Runs to a friend on the ground and holds E.
  hand.help = async (index) => {
    c.letGo();
    const friend = () => client().mirror.players[index];
    await hand.walk(friend().x, friend().z, { near: 1.3 });
    await until(() => {
      hand.look(friend().x, friend().y + 0.3, friend().z);
      return game().found?.kind === 'friend';
    }, 2500);
    await hand.hold(5600, () => friend().last.state !== 'down');
    return friend().last.state !== 'down';
  };

  // What this page believes about the shared world.
  hand.beliefs = () => {
    const { mirror } = client();
    const { state } = mirror;
    const r = (v) => Math.round(v * 10) / 10;
    return {
      players: mirror.players.map((p, i) => ({ i, name: state.players[i].name, online: p.last.online, state: p.last.state, hp: p.last.hp, at: [r(p.last.x), r(p.last.y), r(p.last.z)], hand: p.last.hand ?? null })),
      things: [...mirror.things.values()].map((t) => [t.id, t.stack?.type ?? t.animal, t.stack?.n ?? 1, t.stack?.st ?? '', t.holder || 0, r(t.x), r(t.y), r(t.z)]).sort((a, b) => a[0] - b[0]),
      boxes: Object.fromEntries(Object.entries(state).filter(([k]) => k.startsWith('box:')).map(([k, v]) => [k, v.map((s) => s && `${s.type} ${s.n}`)])),
      pockets: mirror.pockets.slots.map((s) => s && `${s.type} ${s.n}`),
      money: state.money, day: state.time.day, minutes: mirror.minutes, trophies: state.trophies.hung, told: state.journal.told.map((t) => t.id), boss: mirror.boss?.type ?? null,
      vendor: state.vendor.open,
    };
  };

  // The truth, on the host's page only.
  hand.truth = () => {
    const { sim } = app.mode.session.host;
    const r = (v) => Math.round(v * 10) / 10;
    return {
      players: sim.playerList.map((p, i) => ({ i, name: p.name, online: p.online, state: p.state, hp: Math.ceil(Math.max(0, p.hp)), at: [r(p.body.x), r(p.body.y), r(p.body.z)] })),
      things: [...sim.things.values()].map((t) => [t.id, t.stack?.type ?? t.animal, t.stack?.n ?? 1, t.stack?.st ?? '', t.holder ? t.holder.index + 1 : 0, r(t.x), r(t.y), r(t.z)]).sort((a, b) => a[0] - b[0]),
      boxes: Object.fromEntries(Object.entries(sim.containers).map(([k, v]) => [`box:${k}`, v.map((s) => s && `${s.type} ${s.n}`)])),
      pockets: sim.playerList.map((p) => p.slots.map((s) => s && `${s.type} ${s.n}`)),
      money: sim.money, day: sim.day, minutes: sim.minutes, trophies: sim.trophies, told: Object.values(sim.riddles).filter((r) => r.told).map((r) => r.id), boss: sim.boss?.type ?? null,
      vendor: sim.vendor.open,
    };
  };
}
