// Runs inside the page of the host: puts people, animals and creatures where a picture needs
// them and holds a camera anywhere in the valley. This function is sent to the browser as
// text, so it must not use anything from outside. It needs window.hand (tests/lib/hand.mjs).

export function growCamera() {
  const { app, hand } = window;
  const { game } = app.mode;
  const { sim } = app.mode.session.host;
  const { stage } = app.land;

  const [me] = sim.playerList;
  const at = (x, z, up = 0) => ({ x, y: sim.world.height(x, z) + up, z });
  const cam = (window.cam = { sim, me, at });

  // Lets the game live for a while. each: called again and again, true ends the waiting.
  cam.live = async (seconds, each = null) => {
    // Nobody dies for a picture.
    for (const p of sim.playerList) p.hp = 100;
    for (const end = performance.now() + seconds * 1000; performance.now() < end; await hand.wait(16)) if (each?.() === true) return true;
    return false;
  };

  cam.time = (day, hour, minute = 0) => {
    sim.minutes = sim.lastAged = (day - 1) * 1440 + hour * 60 + minute;
    sim.touch('time');
  };

  cam.weather = (kind) => {
    sim.weather = kind;
    sim.touch('weather');
  };

  // Guests look where they are told and hold what they are told, whatever their own pages say.
  const poses = {};
  const { input } = sim;
  sim.input = (p, i) => input.call(sim, p, { ...i, ...poses[p.index] });

  // Puts a camper somewhere. face: the point they look at. y: when they stand on something.
  cam.put = (i, x, z, face = null, y = sim.world.height(x, z)) => {
    const p = sim.playerList[i];
    Object.assign(p.body, { x, y: y + 0.05, z, vx: 0, vy: 0, vz: 0 });
    p.warp = (p.warp ?? 0) + 1;
    p.hp = 100;
    if (!face) return;
    const yaw = Math.atan2(x - face.x, z - face.z);
    if (i === 0) app.controls.yaw = yaw;
    else poses[p.index] = { ...poses[p.index], yaw, pitch: face.up ?? 0 };
  };

  // Fills pockets. inHand: the slot in the hand, 6 is the knife.
  cam.keep = (i, slots, ammo = {}, inHand = 6) => {
    const p = sim.playerList[i];
    slots.forEach((s, k) => (p.slots[k] = s));
    Object.assign(p.ammo, ammo);
    sim.touchInv(p);
    if (i === 0) hand.slot(inHand);
    else poses[p.index] = { ...poses[p.index], sel: inHand, selN: (p.selN ?? 0) + 1 };
  };

  // A camera that belongs to nobody: no hands, no words on the screen.
  cam.from = (eye, target, fov = 50) => {
    game.sight.update = () => {
      const { camera } = stage;
      camera.position.set(eye.x, eye.y, eye.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(target.x, target.y, target.z);
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      game.watchingFriend = true;
      game.sudden = true;
    };
    game.ui.hud.show(false);
    game.sight.self(true);
  };

  // Back into the head of the first camper.
  cam.eyes = () => {
    delete game.sight.update;
    game.sight.self(false);
    game.ui.hud.show(true);
  };

  const clear = (from, to) => {
    const { world } = sim;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const far = Math.hypot(dx, dy, dz);
    for (let t = 0.6; t < far; t += 0.25) {
      const [x, y, z] = [from.x + (dx * t) / far, from.y + (dy * t) / far, from.z + (dz * t) / far];
      if (y < world.height(x, z) + 0.1) return false;
      // The first kind is the spruce, whose branches hang down to the ground.
      if (world.trees.some((tree) => Math.hypot(tree.x - x, tree.z - z) < (tree.kind === 0 ? 3 * tree.s : 1.5))) return false;
    }
    return true;
  };

  // A portrait: the camera stands `far` away from the thing, turned from its face by `turn`,
  // on the side from which nothing hides it.
  cam.portrait = (it, { far, up = 0.6, look = 0.5, turn = 0.6, fov = 36 }) => {
    const target = { x: it.x, y: it.y + look, z: it.z };
    const spots = [1, -1, 1.7, -1.7, 0.4, -0.4, 2.6, -2.6].map((k) => k * turn).map((k) => {
      const a = it.yaw + k;
      const [x, z] = [it.x - Math.sin(a) * far, it.z - Math.cos(a) * far];
      return { x, y: Math.max(it.y, sim.world.height(x, z)) + up, z };
    });
    const spot = spots.find((s) => clear(target, s)) ?? spots[0];
    cam.from(spot, target, fov);
    return spot;
  };

  // A creature in the middle of what it does, with campers in front of it, so that one sees how
  // big it is. act, k: what it does and how far it has got. folk: for each camper how far along
  // the way to the camera, and how far to the side.
  cam.group = async (boss, { x, z, yaw, act, k = 0.5, lift = 0 }, view, folk) => {
    const y = sim.world.height(x, z) + lift;
    const hold = () => {
      // Where it came from and where it is going, for the acts that ask.
      const way = { start: { x, y, z }, perch: { x, z }, aim: { x: x - Math.sin(yaw) * 10, z: z - Math.cos(yaw) * 10 } };
      Object.assign(boss, { x, y, z, yaw, ...way, act, dur: 2, t: 2 * (1 - k), hidden: false });
      sim.playerList.forEach((p) => (p.hp = 100));
    };
    hold();
    const spot = cam.portrait(boss, view);
    const [dx, dz] = [(spot.x - x) / view.far, (spot.z - z) / view.far];
    const places = folk.map(([share, side]) => [x + dx * view.far * share - dz * side, z + dz * view.far * share + dx * side]);
    sim.playerList.forEach((p, i) => cam.put(i, ...(places[i] ?? [x + dx * (22 + i), z + dz * 22]), boss));
    await cam.live(1.6, hold);
  };

  // Sends the last creature away, the way it goes when nobody hurts it for long enough.
  cam.alone = async () => {
    if (sim.boss) sim.boss.idle = 1e6;
    await cam.live(3, () => !sim.boss);
  };

  const HOURS = { midnight: 1440, deepnight: 1560, dawn: 1800, noon: 2160, dusk: 2610 };

  // Tells the story, lays the bait and waits for its hour. Returns the creature.
  cam.call = async (id, spot) => {
    await cam.alone();
    const r = sim.riddles[id];
    Object.assign(r, { told: 1, count: 1, spot, done: false });
    sim.touch('journal');
    const type = r.item === 'spoiled' ? 'deer_meat' : r.item;
    const bait = sim.world.baitSpot(spot);
    sim.minutes = sim.lastAged = HOURS[r.hour] - 6;
    cam.eyes();
    cam.put(0, bait.x + 0.6, bait.z + 0.6, null, bait.y);
    cam.keep(0, [null, null, null, null, null, { type, n: 1, ...(r.item === 'spoiled' ? { st: 'spoiled', age: 3000 } : null) }], {}, 5);
    await cam.live(0.8);
    app.controls.pitch = -1.2;
    await cam.live(0.2);
    await hand.press('drop');
    // It may roll off a stone, so it is put back into the middle.
    const thing = await hand.until(() => [...sim.things.values()].find((t) => t.stack?.type === type && !t.holder), 2000);
    thing?.body?.setTranslation({ x: bait.x, y: bait.y + 0.15, z: bait.z }, true);
    thing?.body?.setLinvel({ x: 0, y: 0, z: 0 }, true);
    await cam.live(0.6);
    sim.minutes = HOURS[r.hour] - 0.3;
    await cam.live(4, () => !!sim.boss);
    if (sim.boss) sim.playerList.forEach((p, i) => cam.put(i, bait.x + 15 + i, bait.z + 9, bait));
    return sim.boss;
  };

  // The three from the torn pages come by themselves once their pages were read.
  cam.readPages = () => {
    for (const id of ['rabbit', 'frog', 'deer']) sim.trophies[id] = true;
    sim.pages.out = true;
    sim.pages.found = { unicorn: true, centaur: true, cerberus: true };
    sim.lastShot = -9999;
    for (const key of ['trophies', 'journal']) sim.touch(key);
  };

  // The last evening, from the moment the glove is off.
  cam.reveal = async () => {
    await cam.alone();
    for (const id of ['rabbit', 'frog', 'deer', 'bear', 'owl']) sim.trophies[id] = true;
    sim.final.ready = true;
    for (const key of ['trophies', 'vendor']) sim.touch(key);
    sim.after(0.6, 'reveal', {});
    await cam.live(5, () => !!sim.boss);
    return sim.boss;
  };

  // Looks at the middle of something and does what the game offers there.
  cam.use = async (kind, id = null) => {
    const s = await hand.until(() => game.reach.spots.find((q) => q.kind === kind && (id === null || q.id === id)), 4000);
    hand.look(s.x, s.y, s.z);
    await cam.live(0.5);
    await hand.press('interact');
    await cam.live(0.8);
  };

  cam.find = (type) => [...sim.animals.values()].find((a) => a.type === type && !a.gone);

  // Whether an animal has turned its face to this side.
  cam.faces = (a, angle) => Math.cos(a.yaw + game.animals.views.get(a.id).pose.b.head.rotation.y - angle) > 0.96;

  // Takes an animal of this kind and lets it stay at a place. yaw: where it faces. up: how far
  // above the ground, for those that sit on something or fly. until: what to wait for. Nobody
  // blinks in a portrait.
  cam.pose = async (type, { x, z, yaw, state = 'idle', up = 0 }, until = () => true) => {
    const a = await hand.until(() => cam.find(type), 45000);
    if (!a) return null;
    const hold = () => {
      Object.assign(a, { x, z, y: sim.world.height(x, z) + up, yaw, vx: 0, vz: 0, vy: 0, speed: 0, state, t: 5, foe: null, changed: sim.tick });
    };
    hold();
    await cam.live(1.4, hold);
    await cam.live(30, () => {
      hold();
      return until(a) && game.animals.views.get(a.id).pose.blinkAt > 0.3;
    });
    return a;
  };
}
