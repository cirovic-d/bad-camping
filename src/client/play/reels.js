import { CatmullRomCurve3, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { PLACES, TRAILS } from '../../data/map.js';
import { glove } from '../../models/creatures/rade.js';
import { Mesher } from '../../models/mesher.js';
import { clamp01, ease, lerp } from '../anim/ease.js';
import { SEATS, VIEWS } from '../menu/scene.js';
import { roadHeight } from '../render/beyond.js';

// The shots of both films. Each says how long it lasts, what the clock shows, which line
// appears when, and where the camera is. f: the Film.

const COUNTER_TOP = 1.22;
const STARTS = 8.1; // seconds until the engine agrees
const DUSK = 1152;

// ---- the van

const way = () => {
  const road = TRAILS.find((t) => t.road).pts.slice(1);
  return new CatmullRomCurve3([[7.2, 13.6], [4.4, 17.2], [1.2, 24.5], ...road].map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');
};
const spot = new Vector3();
const ahead = new Vector3();

// Puts the van so many metres down the road.
function drive(f, metres, dt) {
  const { world, stage, bursts } = f.game;
  const { van } = f.game.land.scenery;
  f.way ??= way();
  f.long ??= f.way.getLength();
  const at = clamp01(metres / f.long);
  f.way.getPointAt(at, spot);
  f.way.getTangentAt(at, ahead);
  const y = roadHeight(world, spot.x, spot.z);
  const slope = roadHeight(world, spot.x + ahead.x * 1.6, spot.z + ahead.z * 1.6) - roadHeight(world, spot.x - ahead.x * 1.6, spot.z - ahead.z * 1.6);
  const bump = Math.sin(metres * 2.1) * 0.02 + Math.sin(metres * 5.3 + 1) * 0.012;
  f.home ??= { position: van.position.clone(), yaw: van.rotation.y };
  // It stands beside the road and has to find its way onto it.
  const k = ease(0, 5, metres);
  van.position.set(spot.x, y + bump, spot.z);
  van.rotation.set(Math.atan(slope / 3.2) + bump * 0.7, lerp(f.home.yaw, Math.atan2(-ahead.x, -ahead.z), k), Math.sin(metres * 1.7) * 0.012 * k, 'YXZ');
  lamps(f, van).visible = f.engine;
  if (!f.engine) return;
  stage.lights.ask(spot.x + ahead.x * 7.5, y + 1.5, spot.z + ahead.z * 7.5, '#ffe0a6', 15, 20, 6);
  stage.lights.ask(spot.x - ahead.x * 3.4, y + 0.8, spot.z - ahead.z * 3.4, '#ff4a2a', 2.2, 5, 2);
  f.dust = (f.dust ?? 0) - dt;
  if (f.dust > 0 || metres < 0.5) return;
  f.dust = 0.09;
  const side = f.dust * 9 * (Math.random() - 0.5) * 2;
  bursts.dust(spot.x - ahead.x * 2.2 - ahead.z * side, y + 0.12, spot.z - ahead.z * 2.2 + ahead.x * side, 3, { mat: 'dirt', size: 0.2 });
}

// Two round lamps in front and two red ones behind. They stay with the van.
function lamps(f, van) {
  if (f.lamps) return f.lamps;
  const m = new Mesher(3);
  for (const s of [-1, 1]) m.color('#fff1cf', 0).disc([0.62 * s, 0.78, -2.88], 0.15, [0, 0, -1], 9).color('#ff3a20', 0).box([0.84 * s, 0.8, 2.45], [0.13, 0.2, 0.04], { rough: 0 });
  f.lamps = new Mesh(m.build(), new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  f.lamps.material.color.setScalar(1.7);
  van.add(f.lamps);
  return f.lamps;
}

const parkVan = {
  reset(f) {
    if (!f.home) return;
    const { van } = f.game.land.scenery;
    van.position.copy(f.home.position);
    van.rotation.set(0, f.home.yaw, 0);
    van.remove(f.lamps);
  },
};

const nobody = (f) => f.game.crowd.list.forEach((view) => (view.root.visible = false));

// ---- slow looks at the valley, for the names to climb past. It belongs to others again.

// Animals in a shot: [type, x, z, yaw, state, height above the ground]

const view = (from, to, minutes, fov = 46, more = {}) => ({
  long: 11, credits: true, ...more,
  run(f, t) {
    Object.assign(f, { minutes: minutes + t * 0.3, fire: 0, hutLight: 0, hutOpen: false });
    const [dx, dz] = more.drift ?? [0.09, 0];
    f.aim(from[0] + dx * t, from[1], from[2] + dz * t, to[0], to[1], to[2], fov);
  },
});

const WINDOW = 3.1; // seconds of darkness before somebody turns on the lamp

export const FIRST = [
  {
    long: 13, line: [0, 9.6], ...parkVan,
    before(f) {
      nobody(f);
      f.engine = false;
      f.game.sound.play('van_start', { delay: 0.9 });
    },
    run(f, t, k, dt) {
      Object.assign(f, { minutes: DUSK + t * 0.5, fire: 1, hutLight: 0, hutOpen: false });
      if (!f.engine && t > STARTS - 0.7) f.engine = true;
      if (!f.left && t > STARTS) {
        f.left = true;
        f.game.sound.play('van_leaves');
      }
      const since = Math.max(0, t - STARTS);
      drive(f, since * since * 0.95, dt);
      f.aim(-2.9, 1.15 + k * 0.15, 28.2, lerp(3.6, 3.0, ease(8, 13, t)), 1.5, lerp(12, 17, ease(8, 13, t)), 44);
    },
  },
  {
    long: 8.5,
    run(f, t, k, dt) {
      Object.assign(f, { minutes: DUSK + 14 + t * 0.5, fire: 0 });
      f.engine = true;
      drive(f, 116 + t * 9.5, dt);
      const { van } = f.game.land.scenery;
      f.aim(7.7, 1.0, 172.5, van.position.x, 1.2, van.position.z, 48);
    },
  },
  {
    long: 9, line: [1, 1.6],
    run(f, t, k, dt) {
      Object.assign(f, { minutes: DUSK + 32 + t * 0.6 });
      drive(f, 128 + t * 6.5, dt);
      f.aim(-20 + k * 5, 30 + k * 7, 92, 5, 3, 172, 40);
    },
    after(f) {
      f.engine = false;
    },
  },
  view([82.7, 1.9, 21.5], [97, 1.7, 5], 1172, 46, { drift: [0, -0.1], cast: [['deer', 87.2, 5.6, -1.45, 'eat'], ['deer', 84.8, 3.4, -2.2, 'alert']], before: (f) => (f.game.land.scenery.van.visible = false) }),
  view([52.5, 1.5, 126.5], [40, 2.2, 116.5], 1176, 44, { drift: [-0.12, 0.06], cast: [['wolf', 41.2, 115.4, -2.3, 'alert'], ['wolf', 37.6, 118.8, -1.2, 'idle']] }),
  view([-53.6, 1.35, -34.2], [-61, 1.5, -41.5], 1180, 44, { drift: [-0.05, 0.09], cast: [['fox', -60.3, -39.7, -2.3, 'alert', 0.92]] }),
  view([92.6, 1.4, 109.5], [104, 8, 104], 1184, 48, { drift: [0.02, 0.1] }),
  view([-131.2, 1.25, 25], [-136.4, 1.0, 19.6], 1188, 44, { drift: [-0.05, -0.03], cast: [['frog', -136, 20, -2.3, 'idle', 0.86], ['frog', -133.6, 20.6, -2.9, 'idle']] }),
  view([3.6, 1.45, 13.2], [-2.6, 1.0, -1.5], 1192, 50, { drift: [-0.06, 0], cast: [['boar', -1.5, 6.4, -1.9, 'eat'], ['rabbit', 2.7, 3.7, 2.6, 'alert', 0.42], ['deer', -5, 0.6, -2.4, 'eat'], ['fox', 1.6, -3.4, 2.9, 'alert']] }),
  {
    last: true, line: [2, WINDOW + 2.4],
    run(f, t) {
      const lit = t > WINDOW ? 1 : 0;
      if (lit && !f.lit) f.game.sound.play('lantern', { at: f.hut.position, gain: 1.4 });
      f.lit = lit;
      Object.assign(f, { minutes: 1312, hutLight: lit * 0.62 * (1 - 0.35 * Math.exp(-(t - WINDOW) * 5) * Math.abs(Math.sin(t * 31))), hutOpen: false, fire: 0, weather: 'clear' });
      f.aimHut(3.4 - Math.min(1, t / 40) * 1.4, 1.75, 15.5 - Math.min(1, t / 40) * 2.2, -0.4, 2.1, 0, 42);
    },
    reset: (f) => (f.game.land.scenery.van.visible = true),
  },
];
FIRST.music = 2;

// ---- the morning after the last evening

const DAWN = 374;

function circle(f, t, dt) {
  const { game } = f;
  const { x, z } = PLACES.camp;
  const { eye, look, fov } = VIEWS.lobby;
  f.aim(x + eye[0] + Math.sin(t * 0.13) * 0.16, eye[1], z + eye[2] + 0.5 - Math.min(0.5, t * 0.02), x + look[0], look[1] + 0.35, z + look[2], fov);
  let seat = 0;
  for (const p of game.mirror.players) {
    if (!p?.last?.online || seat > 3) continue;
    const [sx, sz] = SEATS[seat++];
    const i = p.index;
    game.crowd.update(dt, i, {
      x: x + sx, y: game.world.height(x + sx, z + sz) - 0.02, z: z + sz, yaw: Math.atan2(sx, sz), pitch: -0.1 + Math.sin(t * 0.31 + i * 1.7) * 0.12, headTurn: Math.sin(t * 0.23 + i * 2.4) * 0.55, visible: true, sitting: true, state: 'up',
      speed: 0, forward: 1, ground: true, crouch: false, loud: i === game.index ? game.voice.heard : game.voice.levelOf(i), scared: 0, asleep: false, limp: null,
    });
  }
}

const together = {
  before(f) {
    nobody(f);
    f.game.crowd.showOwn(f.game.index, true);
  },
  run(f, t, k, dt) {
    Object.assign(f, { minutes: DAWN + 52 + Math.min(24, t * 0.25), fire: 1, hutLight: 0, hutOpen: true, weather: 'clear', inside: false });
    f.around = (f.around ?? 0) + dt;
    circle(f, f.around, dt);
  },
  reset: (f) => f.game.crowd.showOwn(f.game.index, false),
};

export const SECRET = [
  {
    long: 11, line: [0, 2.8],
    before: nobody,
    run(f, t, k) {
      Object.assign(f, { minutes: DAWN + t * 0.4, fire: 0, hutLight: 0, hutOpen: true, weather: 'clear' });
      f.aimHut(-3.6 + k * 1.2, 1.7, 13.4 - k * 3, -1.0, 1.7, 2, 46);
    },
  },
  {
    long: 9.5, line: [1, 2.2],
    before(f) {
      const m = new Mesher(12);
      glove(m);
      f.glove = new Mesh(m.build(), f.game.hut.solid);
      f.glove.castShadow = true;
      f.glove.position.set(-0.75, COUNTER_TOP, -0.42);
      f.glove.rotation.y = 0.75;
      f.hut.add(f.glove);
    },
    run(f, t, k) {
      Object.assign(f, { minutes: DAWN + 8, hutLight: 0, hutOpen: true, inside: true });
      const lamp = f.hut.localToWorld(spot.set(-1.1, 2.3, 1.9));
      f.game.stage.lights.ask(lamp.x, lamp.y, lamp.z, '#ffdcae', 9, 7, 9);
      f.aimHut(-0.35 - k * 0.15, 2.2, 1.0 - k * 0.25, -0.72, 1.2, -0.38, 42);
    },
    after(f) {
      f.inside = false;
      f.hut.remove(f.glove);
    },
  },
  { ...together, long: 9, line: [2, 2, 7] },
  { ...together, before: undefined, credits: true },
  { ...together, before: undefined, last: true },
];
SECRET.music = 1;

export const REELS = { first: FIRST, secret: SECRET };
