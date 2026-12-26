// The pictures that are taken in the forest: a name, and what has to happen before the camera
// clicks. These functions run inside the page (see camera.mjs); `o` is what `args` holds.

const FIRE = [0, 4];

// Four friends round the fire at different hours.
const camp = (name, hour, minute = 0) => ({
  name: `camp-${name}`,
  args: { hour, minute, seats: [[-2.1, 5.9], [1.75, 6.0], [0.75, 2.2], [-1.75, 3.0]], things: ['', 'frying_pan', 'rifle', 'guitar'], fire: FIRE },
  async run(o) {
    const { cam } = window;
    cam.time(1, o.hour, o.minute);
    o.seats.forEach(([x, z], i) => {
      cam.put(i, x, z, { x: o.fire[0], z: o.fire[1] });
      if (o.things[i]) cam.keep(i, [{ type: o.things[i], n: 1 }], {}, 0);
    });
    await cam.live(1.8);
    cam.from(cam.at(1.3, 11.6, 1.5), cam.at(-0.5, 0, 1.75), 56);
  },
});

// An animal that stands still for a portrait in a place where it could live.
const animal = (type, { x, z, day = 1, hour, minute = 0, yaw, state = 'idle', lift = 0, ...view }) => ({
  name: `animal-${type}`,
  args: { type, place: { x, z, yaw, state, up: lift }, day, hour, minute, view },
  async run(o) {
    const { cam } = window;
    if (['unicorn', 'centaur', 'cerberus'].includes(o.type)) cam.readPages();
    cam.time(o.day, o.hour, o.minute);
    const { x, z, yaw } = o.place;
    const stand = (a) => cam.sim.playerList.forEach((_, i) => cam.put(i, x - Math.sin(a) * (34 + i), z - Math.cos(a) * (34 + i)));
    stand(yaw + (o.view.turn ?? 0.6));
    await cam.live(1);
    const a = await cam.pose(o.type, o.place);
    if (!a) throw new Error(`no ${o.type} to be seen`);
    // Behind the camera, for some of them turn their heads to whoever is about.
    const spot = cam.portrait(a, o.view);
    const toCamera = Math.atan2(x - spot.x, z - spot.z);
    stand(toCamera);
    // gaze: how far from the camera the head is turned when the picture is taken.
    await cam.pose(o.type, o.place, o.view.gaze === undefined ? undefined : (it) => cam.faces(it, toCamera + o.view.gaze));
  },
});

// A creature, called the way players call it: its story is known and its bait lies ready.
const creature = (id, { spot, x, z, yaw, act, k, lift, time = null, folk = [[0.5, 1.7], [0.6, -1.9]], ...view }) => ({
  name: `creature-${id}`,
  args: { id, spot, time, folk, pose: { x, z, yaw, act, k, lift }, view: { turn: 0.4, fov: 40, ...view } },
  async run(o) {
    const { cam } = window;
    const boss = o.id === 'rade' ? await cam.reveal() : await cam.call(o.id, o.spot);
    if (!boss) throw new Error(`${o.id} does not come`);
    await cam.live(3.5);
    if (o.time) cam.time(2, ...o.time);
    o.folk.forEach((_, i) => cam.keep(i, [{ type: ['rifle', 'shotgun', 'pistol'][i % 3], n: 1, mag: 2 }], {}, 0));
    await cam.group(boss, o.pose, o.view, o.folk);
  },
});

const POCKETS = [{ type: 'rifle', n: 1, mag: 5 }, { type: 'pistol', n: 1, mag: 8 }, { type: 'deer_meat', n: 2, st: 'raw', age: 0 }, { type: 'rabbit_foot', n: 1 }, { type: 'frying_pan', n: 1 }, null];
const AMMO = { nine: 24, threeoheight: 15 };

export const SHOTS = [
  camp('dawn', 6, 25), camp('noon', 12), camp('dusk', 19, 25), camp('night', 22, 30),
  {
    name: 'hud',
    args: { pockets: POCKETS, ammo: AMMO },
    async run(o) {
      const { cam } = window;
      cam.eyes();
      cam.time(1, 16, 40);
      cam.keep(0, o.pockets, o.ammo, 0);
      cam.put(1, 0.9, 6.2, { x: 0, z: 4 });
      cam.put(2, -1.9, 5.4, { x: 0, z: 4 });
      cam.put(3, 0.6, 1.9, { x: 0, z: 4 });
      cam.put(0, 1.9, 11.4, { x: -0.6, z: 0 });
      window.app.controls.pitch = -0.06;
      await cam.live(1.6);
    },
  },
  {
    name: 'vendor',
    async run() {
      const { cam } = window;
      cam.time(1, 17, 20);
      cam.put(0, 34, -18);
      await cam.live(1.5);
      cam.from(cam.at(35.3, -25.7, 1.7), cam.at(41.3, -31.3, 1.95), 60);
    },
  },
  {
    name: 'counter',
    args: { pockets: POCKETS, ammo: AMMO },
    async run(o) {
      const { cam } = window;
      cam.eyes();
      cam.time(1, 15);
      cam.keep(0, o.pockets, o.ammo);
      cam.sim.money = 140;
      cam.sim.touch('money');
      const { hut } = cam.sim.world;
      const inside = (x, z) => ({ x: hut.x + x * Math.cos(hut.yaw) + z * Math.sin(hut.yaw), z: hut.z - x * Math.sin(hut.yaw) + z * Math.cos(hut.yaw) });
      const stand = inside(-0.4, 1.15);
      cam.put(0, stand.x, stand.z, inside(-0.75, -1.2), hut.y + 0.2);
      window.app.controls.pitch = -0.02;
      await cam.live(2.4);
    },
  },
  {
    name: 'crater',
    async run() {
      const { cam } = window;
      cam.time(1, 22, 40);
      cam.put(0, 100, -100);
      await cam.live(1.2);
      cam.from(cam.at(124, -120, 4.5), cam.at(142, -146, 1.5), 60);
    },
  },
  animal('rabbit', { x: -16.9, z: -9.1, yaw: -1.88, hour: 10, far: 1.4, up: 0.32, look: 0.26, turn: 0.5 }),
  animal('frog', { x: 88, z: 20, yaw: -2.45, hour: 10, far: 0.72, up: 0.18, look: 0.1 }),
  animal('pheasant', { x: -3.6, z: 59.2, yaw: -2.39, hour: 10, far: 1.7, up: 0.45, look: 0.36, turn: 0.54, gaze: -0.95 }),
  animal('fox', { x: -6, z: 47, yaw: -2.83, hour: 10, far: 2.2, up: 0.55, look: 0.38, turn: 0.72 }),
  animal('deer', { x: -4.6, z: 37.1, yaw: -1.92, hour: 10, far: 4.8, up: 1.2, look: 1.2, turn: 0.83, gaze: -1.3 }),
  animal('boar', { x: 74.2, z: -11.6, yaw: -2.46, hour: 10, far: 2.9, up: 0.75, look: 0.5, turn: -0.68 }),
  animal('wolf', { x: -73.7, z: -46.7, yaw: -2.5, hour: 22, minute: 20, far: 3, up: 0.7, look: 0.6, turn: 0.71 }),
  animal('owl', { x: -60, z: -40, yaw: -2.4, hour: 22, state: 'perch', lift: 0.92, far: 1.9, up: 0.3, look: 0.36, turn: 1.6, gaze: 0 }),
  animal('bat', { x: 1.2, z: 5.6, yaw: -2.6, hour: 21, minute: 30, state: 'fly', lift: 2.1, far: 1.05, up: -0.35, look: 0, turn: 0.4 }),
  animal('unicorn', { x: 87.6, z: 30.5, yaw: 0.67, day: 2, hour: 6, minute: 5, far: 5.6, up: 1, look: 1.15, turn: 0.9 }),
  animal('centaur', { x: 33, z: 113, yaw: 0.33, day: 2, hour: 18, minute: 35, far: 5.4, up: 1.1, look: 1.45, turn: 0.6 }),
  animal('cerberus', { x: 132.5, z: -133, yaw: -0.78, day: 2, hour: 23, far: 5, up: 0.9, look: 0.9, turn: 0.45 }),
  creature('rabbit', { spot: 'stump', x: -55.9, z: -37.3, yaw: 3, act: 'hop', far: 10, up: 1.5, look: 1.7 }),
  creature('frog', { spot: 'jetty', x: 84.7, z: 19.4, yaw: 2.3, act: 'gape', k: 0.7, time: [18, 50], far: 10, up: 1.7, look: 1.5 }),
  creature('deer', { spot: 'ridge', x: 48.7, z: -117.6, yaw: 4.12, act: 'pace', time: [6, 40], far: 10, up: 1.5, look: 2.5 }),
  creature('bear', { spot: 'wreck', x: 148.9, z: 145.5, yaw: 2.1, act: 'roar', far: 10, up: 1.5, look: 1.9 }),
  creature('owl', { spot: 'ruin', x: -62, z: 145.6, yaw: 3.5, act: 'intro', k: 0.8, lift: 6.4, far: 8.4, up: -4.7, look: -1.1, fov: 56 }),
  creature('rade', { spot: '', x: 39.4, z: -23.3, yaw: 1.72, act: 'gather', k: 0.42, time: [19, 20], far: 8.4, up: 1.4, look: 2.2 }),
];
