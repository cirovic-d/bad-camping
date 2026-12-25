import { World } from '../sim/world/world.js';
import { loadPhysics } from '../sim/physics.js';
import { AudioEngine } from '../audio/engine.js';
import { Voice } from '../audio/voice.js';
import { STR, setLanguage } from '../data/strings.js';
import { cleanCode } from '../net/peer.js';
import { Stickers } from '../ui/stickers.js';
import { Ui } from '../ui/ui.js';
import { Landscape } from './render/landscape.js';
import { Controls } from './play/controls.js';
import { Planks } from './menu/planks.js';
import { Menu } from './menu/menu.js';
import { loadSettings, saveSettings } from './settings.js';

// Holds what lives as long as the page: the drawn valley, the sound, the settings. What is
// going on is a mode: the menu, a lobby or a trip. Each has frame(dt) and leave().

export class App {
  constructor(canvas, root) {
    this.canvas = canvas;
    this.root = root;
    this.query = new URLSearchParams(location.search);
    this.settings = loadSettings();
    setLanguage(this.settings.language);
    this.mode = null;
    this.last = 0;
    this.due = 0;
  }

  // onStep: 0 to 1. The sounds are by far the largest part of it.
  async load(onStep) {
    const share = { physics: 0, world: 0, sounds: 0 };
    const tell = (key) => (v) => {
      share[key] = v;
      onStep(share.physics * 0.08 + share.world * 0.4 + share.sounds * 0.52);
    };
    this.sound = new AudioEngine(this.settings);
    const sounds = this.sound.load(tell('sounds'));
    await Promise.all([loadPhysics().then(() => tell('physics')(1)), document.fonts.load("20px 'Camp Cut'"), document.fonts.load("20px 'Patrick Hand'")]);
    this.land = await Landscape.build(this.canvas, this.settings, new World(), tell('world'));
    await sounds;
    this.voice = new Voice(this.sound, this.settings);
    this.controls = new Controls(this.canvas, this.settings);
    this.planks = new Planks(this.root, (name) => this.sound.play(name));
    this.ui = new Ui({ ...this, stickers: new Stickers(this.land.stage.renderer) });
    this.ui.onSetting = (key) => this.applySetting(key);
    this.applySetting('all');
    this.listen();
  }

  listen() {
    window.addEventListener('resize', () => this.land.stage.resize());
    this.canvas.addEventListener('mousedown', () => this.mode?.clicked?.());
    window.addEventListener('beforeunload', (e) => {
      if (this.mode?.precious) e.preventDefault();
    });
    window.addEventListener('keydown', (e) => e.code === 'Escape' && !e.repeat && !e.defaultPrevented && this.mode?.escape?.());
    window.addEventListener('hashchange', () => this.mode instanceof Menu && this.answerLink());
  }

  // After the first click, when browsers allow sound.
  begin() {
    this.sound.start();
    this.voice.prepare();
    this.go(new Menu(this));
    this.answerLink();
    requestAnimationFrame((t) => this.loop(t));
  }

  // Somebody sent a link with a party code behind the #.
  answerLink() {
    const code = cleanCode(location.hash.slice(1));
    if (code.length === 5) this.mode.join(code);
  }

  go(mode) {
    this.mode?.leave();
    this.mode = mode;
    mode.enter?.();
  }

  home(problem) {
    this.go(new Menu(this));
    if (problem) this.ui.slip(STR.errors[problem] ?? STR.errors.failed);
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const { fpsLimit } = this.settings;
    if (fpsLimit) {
      if (now < this.due - 1) return;
      this.due = Math.max(now, this.due + 1000 / fpsLimit);
    }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.sleepy) return; // the tests need the processor for themselves
    this.mode.frame(dt);
  }

  applySetting(key) {
    const { settings } = this;
    const all = key === 'all';
    if (all || ['quality', 'renderScale', 'shadows', 'viewDistance'].includes(key)) this.land.applySettings(settings);
    if (all || ['master', 'effects', 'nature', 'music', 'voices'].includes(key)) this.sound.applySettings();
    if (all || key === 'textSize') this.root.style.setProperty('--text', settings.textSize);
    if (all || key === 'keys') this.ui.hud.relabel();
    if (key === 'language') setLanguage(settings.language);
    saveSettings(settings);
  }

  get me() {
    const { id, name, look } = this.settings;
    return { id, name, look };
  }

  // Where the introduction server is, and how bad the line should be. Only tests ask.
  get wire() {
    const server = this.query.get('server');
    const slow = this.query.get('slow');
    const [host, port] = server?.split(':') ?? [];
    const [delay, loss] = slow?.split(',').map(Number) ?? [];
    return { server: server ? { host, port: +port, path: '/', secure: false } : undefined, slow: slow ? { delay: delay / 2, jitter: delay * 0.1, loss } : undefined };
  }
}
