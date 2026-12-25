import { STR } from '../../data/strings.js';
import { CODE_LENGTH } from '../../config.js';
import { cleanCode } from '../../net/peer.js';
import { Session } from '../session.js';
import { el } from '../../ui/dom.js';
import { titleArt } from '../../ui/title.js';
import { MenuScene } from './scene.js';
import { Lobby } from './lobby.js';
import { rollCredits } from './credits.js';

// The first screen: the camp at sunrise, the name of the game, and a signpost.

const POST = { x: 0.1, top: 0.105 };

export class Menu {
  constructor(app) {
    this.app = app;
    this.scene = new MenuScene(app.land, app.settings);
  }

  enter() {
    const { app } = this;
    this.scene.show('menu');
    this.title = el('div', { html: titleArt() }).firstChild;
    app.root.prepend(this.title);
    this.theme = app.sound.loop('theme', { gain: 1 });
    this.front();
  }

  front() {
    this.stopAsking();
    this.credits?.();
    this.credits = null;
    this.title.classList.remove('gone');
    this.app.planks.show([
      { id: 'host', word: STR.menu.host, x: POST.x, y: 0.035, long: 0.4, high: 0.09, yaw: -0.1, tilt: 0.022 },
      { id: 'join', word: STR.menu.join, x: POST.x, y: -0.073, long: 0.36, high: 0.083, yaw: 0.09, tilt: -0.032 },
      { id: 'solo', word: STR.menu.solo, x: POST.x, y: -0.178, long: 0.45, high: 0.087, yaw: -0.05, tilt: 0.014 },
      { id: 'settings', word: STR.menu.settings, x: POST.x, y: -0.279, long: 0.38, high: 0.076, yaw: 0.12, tilt: -0.02 },
      { id: 'credits', word: STR.menu.credits, x: POST.x, y: -0.368, long: 0.33, high: 0.068, yaw: -0.09, tilt: 0.03 },
    ], { post: POST });
    this.app.planks.onPress = (id) => this[`do_${id}`]();
  }

  do_host() {
    this.app.go(new Lobby(this.app, { party: true }));
  }

  do_solo() {
    this.app.go(new Lobby(this.app, { party: false }));
  }

  do_settings() {
    const { ui } = this.app;
    this.title.classList.add('gone');
    ui.open('settings', () => this.app.mode === this && this.title.classList.remove('gone'));
  }

  do_credits() {
    this.title.classList.add('gone');
    this.back();
    this.credits = rollCredits(this.app, () => this.front());
  }

  do_back() {
    this.front();
  }

  escape() {
    const { ui } = this.app;
    if (ui.screen) ui.close();
    else if (this.credits || this.line) this.front();
  }

  back() {
    this.app.planks.show([{ id: 'back', word: STR.menu.back, x: POST.x, y: -0.368, long: 0.33, high: 0.074, yaw: -0.09, tilt: 0.02 }], { post: { x: POST.x, top: -0.29 } });
  }

  // ---- a code from a friend

  do_join() {
    this.title.classList.add('gone');
    const { app } = this;
    app.planks.show([
      { id: 'code', word: ' ', x: 0.12, y: 0.05, long: 0.62, high: 0.15, yaw: -0.05, tilt: 0.01, still: true },
      { id: 'knock', word: STR.join.go, x: 0.12, y: -0.095, long: 0.38, high: 0.086, yaw: 0.08, tilt: -0.02 },
      { id: 'back', word: STR.menu.back, x: 0.12, y: -0.198, long: 0.32, high: 0.072, yaw: -0.09, tilt: 0.026 },
    ], { post: { x: 0.12, top: 0.15 } });
    const input = el('input', { type: 'text', maxlength: String(CODE_LENGTH), 'aria-label': STR.lobby.code, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'characters' });
    const letters = Array.from({ length: CODE_LENGTH }, () => el('span'));
    const show = () => {
      input.value = cleanCode(input.value);
      letters.forEach((s, i) => {
        s.textContent = input.value[i] ?? '';
        s.classList.toggle('now', i === Math.min(input.value.length, CODE_LENGTH - 1));
      });
      app.planks.enable('knock', input.value.length === CODE_LENGTH);
    };
    input.addEventListener('input', () => {
      app.sound.play('ui_chalk');
      show();
    });
    input.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' && input.value.length === CODE_LENGTH) this.join(input.value);
    });
    this.line = el('div.code-line', {}, letters, input);
    this.ask = el('div.ask.chalk', {}, STR.join.title, el('small', { text: STR.join.hint }));
    app.root.append(this.ask, this.line);
    this.input = input;
    show();
    input.focus({ preventScroll: true });
  }

  do_knock() {
    if (this.input) this.join(this.input.value);
  }

  stopAsking() {
    this.line?.remove();
    this.ask?.remove();
    this.line = this.ask = this.input = null;
  }

  async join(code) {
    if (this.joining) return;
    this.joining = true;
    const { app } = this;
    this.stopAsking();
    this.title.classList.add('gone');
    app.planks.show([{ id: 'wait', word: STR.join.joining, x: 0.12, y: 0, long: 0.56, high: 0.09, yaw: -0.06, tilt: 0.012, still: true }], { post: { x: 0.12, top: 0.08 } });
    try {
      const session = await Session.join({ me: app.me, code, ...app.wire });
      history.replaceState(null, '', location.pathname + location.search);
      app.go(new Lobby(app, { session }));
    } catch (e) {
      this.joining = false;
      history.replaceState(null, '', location.pathname + location.search);
      app.ui.slip(STR.errors[e.message] ?? STR.errors.failed, { onClose: () => this.app.mode === this && this.do_join() });
    }
  }

  // ---- every frame

  frame(dt) {
    const { app } = this;
    const { stage } = app.land;
    this.scene.update(dt);
    app.planks.update(dt, stage, 0.12);
    if (this.line) this.placeLine();
    app.ui.screen?.view.frame?.(dt);
    app.sound.listen(stage.camera);
    app.sound.update(dt);
    app.voice.update(() => null);
    app.land.render(dt, app.ui.screen ? null : app.planks);
  }

  placeLine() {
    const { button } = this.app.planks.list[0] ?? {};
    if (!button) return;
    const { left, top, width, height } = button.style;
    Object.assign(this.line.style, { left: `calc(${left} + ${parseFloat(width) * 0.1}%)`, top, width: `${parseFloat(width) * 0.72}%`, height });
  }

  leave() {
    this.stopAsking();
    this.credits?.();
    this.theme?.stop();
    this.title.remove();
    this.app.planks.clear();
    while (this.app.ui.stack.length) this.app.ui.pop();
    this.scene.dispose();
  }
}
