// Development only: the real game loop with a silent, wordless front end.
import { World } from '../src/sim/world/world.js';
import { Landscape } from '../src/client/render/landscape.js';
import { Session } from '../src/client/session.js';
import { Controls } from '../src/client/play/controls.js';
import { Game } from '../src/client/play/game.js';
import { loadSettings } from '../src/client/settings.js';

const q = new URLSearchParams(location.search);
const log = [];
const quiet = (name, extra = {}) => new Proxy(extra, { get: (o, k) => (k in o ? o[k] : (...a) => { if (name === 'ui' && k !== 'frame') log.push([k, ...a.map((x) => (typeof x === 'object' ? '' : x))].join(' ')); }) });
const canvas = document.getElementById('c');
const settings = loadSettings();
Object.assign(settings, { quality: q.get('q') ?? 'medium', name: 'Test' });
await document.fonts.load("62px 'Camp Cut'");
const session = await Session.host({ me: { id: 'me', name: 'Test', look: settings.look }, options: { seed: 7, difficulty: 'normal' }, onSave() {} });
const land = await Landscape.build(canvas, settings, session.client.world, () => {});
const controls = new Controls(canvas, settings);
controls.pretend = true;
const sound = quiet('sound', { bus: {}, loop: () => quiet('loop') });
const voice = quiet('voice', { heard: 0, levelOf: () => 0 });
const game = new Game({ land, session, controls, settings, sound, voice, ui: quiet('ui') });
session.start();
session.clock.pump = () => {};
let alpha = 1;
session.clock.alpha = () => alpha;
Object.assign(window, { game, session, sim: session.host.sim, controls, log, land });
// Runs the trip for some seconds, thirty ticks each, and draws only the last frame.
window.run = (seconds, draw = true) => {
  const n = Math.max(1, Math.round(seconds * 30));
  const { render } = land;
  for (let i = 0; i < n; i++) {
    session.host.tick();
    if (i < n - 1 || !draw) land.render = () => {};
    else land.render = render;
    game.frame(1 / 30);
  }
  land.render = render;
  const e = performance.now();
  return { ...land.stage.stats, ms: Math.round(performance.now() - e) };
};
window.put = (x, z, yaw = 0, pitch = 0) => {
  const p = sim.playerList[0];
  Object.assign(p.body, { x, z, y: sim.world.height(x, z) + 0.05, vx: 0, vz: 0, vy: 0 });
  session.client.predictor.body && Object.assign(session.client.predictor.body, { x, z, y: p.body.y, vx: 0, vy: 0, vz: 0 });
  controls.yaw = yaw;
  controls.pitch = pitch;
};
window.ready = true;
