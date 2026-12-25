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
    // Behind the camera, for some of them turn their heads to whoever is about.
    const a0 = o.place.yaw + (o.view.turn ?? 0.6);
    cam.put(0, o.place.x - Math.sin(a0) * 34, o.place.z - Math.cos(a0) * 34);
    await cam.live(1);
    const a = await cam.pose(o.type, o.place);
    if (!a) throw new Error(`no ${o.type} to be seen`);
    cam.portrait(a, o.view);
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
      cam.time(1, 18, 45);
      cam.put(0, 34, -18);
      await cam.live(1.5);
      cam.from(cam.at(34.4, -26.4, 1.7), cam.at(41.6, -31, 1.9), 60);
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
  animal('rabbit', { x: -16.9, z: -9.1, yaw: -1.88, hour: 10, far: 1.7, up: 0.35, look: 0.24, turn: 0.5 }),
  animal('frog', { x: 88, z: 20, yaw: -2.45, hour: 10, far: 0.9, up: 0.22, look: 0.1 }),
  animal('pheasant', { x: -3.6, z: 59.2, yaw: -2.39, hour: 10, far: 2.1, up: 0.5, look: 0.34, turn: 0.54 }),
  animal('fox', { x: -6, z: 47, yaw: -2.83, hour: 10, far: 2.7, up: 0.6, look: 0.36, turn: 0.72 }),
  animal('deer', { x: -4.6, z: 37.1, yaw: -1.92, hour: 10, far: 5, up: 1.3, look: 1, turn: 0.83 }),
  animal('boar', { x: 74.2, z: -11.6, yaw: -2.46, hour: 10, far: 3.2, up: 0.8, look: 0.45, turn: -0.68 }),
  animal('wolf', { x: 46.1, z: -93.3, yaw: -2.84, hour: 21, minute: 50, far: 3.2, up: 0.7, look: 0.6, turn: 0.71 }),
  animal('owl', { x: -60, z: -40, yaw: -2.4, hour: 22, state: 'perch', lift: 0.92, far: 2.4, up: 0.3, look: 0.35, turn: 0.45 }),
  animal('bat', { x: 1.2, z: 5.6, yaw: -2.6, hour: 21, minute: 30, state: 'fly', lift: 2.1, far: 1.5, up: -0.4, look: 0, turn: 0.4 }),
  animal('unicorn', { x: 87.6, z: 30.5, yaw: 0.67, day: 2, hour: 6, minute: 5, far: 5.6, up: 1, look: 1.15, turn: 0.9 }),
  animal('centaur', { x: 33, z: 113, yaw: 0.33, day: 2, hour: 19, far: 6, up: 1.2, look: 1.4, turn: 0.6 }),
  animal('cerberus', { x: 137, z: -132, yaw: -2.3, day: 2, hour: 23, far: 5.4, up: 0.8, look: 0.9, turn: -0.5 }),
  creature('rabbit', { spot: 'stump', x: -55.9, z: -37.3, yaw: 3, act: 'hop', far: 10, up: 1.5, look: 1.7 }),
  creature('frog', { spot: 'jetty', x: 84.7, z: 19.4, yaw: 2.9, act: 'swell', k: 0.7, far: 11, up: 1.7, look: 1.5 }),
  creature('deer', { spot: 'ridge', x: 48.7, z: -117.6, yaw: 4.12, act: 'pace', time: [6, 40], far: 11, up: 1.5, look: 2.3 }),
  creature('bear', { spot: 'wreck', x: 148.9, z: 145.5, yaw: 2.1, act: 'roar', far: 10, up: 1.5, look: 1.9 }),
  creature('owl', { spot: 'ruin', x: -62, z: 145.6, yaw: 3.5, act: 'eyes', lift: 6.5, far: 9.5, up: -5, look: -0.7, fov: 56 }),
  creature('rade', { spot: '', x: 39.4, z: -23.3, yaw: 1.72, act: 'stroll', far: 10, up: 1.5, look: 2.1 }),
];
