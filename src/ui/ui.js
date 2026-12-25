import { STR, fill } from '../data/strings.js';
import { DIFFICULTY_ORDER } from '../data/difficulty.js';
import { Hud } from './hud.js';
import { Floating } from './floating.js';
import { Hints } from './hints.js';
import { Boxes } from './boxes.js';
import { Journal } from './journal.js';
import { SettingsSheet } from './settings.js';
import { LookEditor } from './looks.js';
import { slip } from './notes.js';
import { el } from './dom.js';

// Everything on top of the picture during a trip. The game tells it what happened; it owns
// which screen is open, and whether the mouse belongs to the player's head or to the paper.

export class Ui {
  constructor({ root, settings, controls, sound, voice, stickers, planks }) {
    Object.assign(this, { root, settings, controls, sound, voice, stickers, planks });
    this.words = STR;
    this.stack = []; // open screens, the last one is on top
    this.game = null;
    this.hud = new Hud(root, settings, stickers);
    this.floating = new Floating(this.hud.node);
    this.hints = new Hints(this.hud.node, settings, controls);
    this.hud.show(false);
    this.hud.relabel();
    this.opened = 0;
  }

  // ---- a trip begins and ends

  begin(game, { onLeave }) {
    this.game = game;
    this.onLeave = onLeave;
    this.hud.reset();
    this.floating.clear();
    this.hints.listen();
    this.hud.show(true);
    const { controls } = this;
    controls.on('pause', () => performance.now() - this.opened > 200 && this.escape());
    controls.on('lock', (yes) => !yes && !this.screen && this.playing && this.open('pause'));
    controls.on('journal', () => this.toggle('journal'));
    controls.on('interact', () => performance.now() - this.opened > 200 && ['box', 'look'].includes(this.screen?.name) && !typing() && this.close());
    controls.on('talk', () => (this.voice.talkKey = true));
    controls.on('talkUp', () => (this.voice.talkKey = false));
    controls.on('mute', () => {
      this.settings.muted = !this.settings.muted;
      this.sound.play('ui_chalk');
    });
  }

  end() {
    while (this.stack.length) this.pop();
    this.game = null;
    this.hud.show(false);
    this.planks.clear();
  }

  get playing() {
    return !!this.game && !this.game.film && !this.controls.pretend;
  }

  get screen() {
    return this.stack[this.stack.length - 1] ?? null;
  }

  // ---- screens

  open(name, data) {
    if (this.stack.some((s) => s.name === name)) return;
    if (this.game) {
      this.controls.active = false;
      this.controls.letGo();
      this.controls.unlock();
    }
    this.opened = performance.now();
    this.stack.push({ name, view: this.make(name, data) });
    this.layer();
  }

  make(name, data) {
    const { game } = this;
    if (name === 'box') return new Boxes(this, game, data);
    if (name === 'journal') return new Journal(this, game);
    if (name === 'settings') return new SettingsSheet(this, data);
    if (name === 'look') return this.mirror();
    if (name === 'pause') return this.pause();
    throw new Error(`No screen called ${name}`);
  }

  close() {
    this.pop();
    this.layer();
    if (this.stack.length || !this.game) return;
    this.opened = performance.now();
    this.controls.active = !this.game.film;
    if (!this.game.film) this.controls.lock();
  }

  pop() {
    const top = this.stack.pop();
    top?.view.close();
  }

  toggle(name) {
    if (this.screen?.name === name) this.close();
    else if (!this.screen && this.game?.begun && !this.game.film) this.open(name);
  }

  escape() {
    if (this.screen) this.close();
    else if (this.game && !this.game.film) this.open('pause');
  }

  // The world grows darker behind paper and planks. Boxes are part of the world.
  layer() {
    const top = this.screen?.name;
    this.dim ??= el('div.dim.gone');
    if (!this.dim.isConnected) this.root.prepend(this.dim);
    this.dim.className = !this.game || !top || top === 'box' || top === 'look' ? 'gone' : `dim ${top}`;
    this.hud.node.classList.toggle('quiet', !!top && top !== 'box');
    this.hud.subs.classList.toggle('hidden', top === 'pause');
    this.planksUp = top === 'pause';
    if (this.game && !this.planksUp) this.planks.clear();
    else if (this.planksUp) this.showPause();
  }

  // ---- the signpost behind Esc

  pause() {
    this.game?.session.rest?.(true);
    return { close: () => this.game?.session.rest?.(false) };
  }

  showPause() {
    const { session, state } = this.game;
    const easier = session.hosting && DIFFICULTY_ORDER.indexOf(state.rules.difficulty) > 0;
    const list = [
      { id: 'resume', word: STR.menu.resume, long: 0.44, high: 0.088, yaw: -0.09, tilt: 0.02 },
      { id: 'settings', word: STR.menu.settings, long: 0.38, high: 0.08, yaw: 0.1, tilt: -0.024 },
      easier && { id: 'easier', word: STR.menu.easier, long: 0.45, high: 0.078, yaw: -0.05, tilt: 0.014 },
      session.code && { id: 'invite', word: `${STR.menu.invite}: ${session.code}`, long: 0.44, high: 0.08, yaw: 0.07, tilt: -0.012 },
      { id: 'quit', word: STR.menu.quit, long: 0.38, high: 0.074, yaw: -0.1, tilt: 0.028 },
    ].filter(Boolean);
    let y = 0.2;
    for (const p of list) Object.assign(p, { x: 0.12, y: (y -= p.high + 0.018) });
    this.planks.show(list, { post: { x: 0.12, top: 0.21 } });
    this.planks.onPress = (id) => this.pressed(id);
  }

  pressed(id) {
    const { session, state } = this.game;
    if (id === 'resume') this.close();
    else if (id === 'settings') this.open('settings');
    else if (id === 'invite') this.copy(linkFor(session.code));
    else if (id === 'quit') this.onLeave();
    else if (id === 'easier') {
      const to = DIFFICULTY_ORDER[DIFFICULTY_ORDER.indexOf(state.rules.difficulty) - 1];
      session.command('easier', { to });
      this.note(`${STR.difficulty[to][0]}. ${STR.difficulty[to][1]}`, 5);
      this.close();
    }
  }

  copy(text) {
    navigator.clipboard?.writeText(text).then(() => this.note(STR.lobby.copied, 2)).catch(() => this.note(text, 12));
  }

  // At the mirror one sees oneself from the front.
  mirror() {
    const { game } = this;
    game.sight.self(true);
    return new LookEditor(this, { look: game.state.players[game.index].look, onChange: (look) => this.wear(look), onClose: () => game.sight.self(false) });
  }

  wear(look) {
    this.settings.look = look;
    this.game.session.command('look', { look });
    this.onSetting?.('look');
  }

  // ---- what the game says

  frame(dt, game) {
    this.hud.update(dt, game);
    this.floating.update(dt, game);
    this.hints.update(dt, game);
    this.screen?.view.frame?.(dt);
    if (this.planksUp) this.planks.update(dt, game.stage, 0);
    const { down } = game.controls;
    this.learn(game.scoped && down.has('sprint') ? 'breath' : down.has('interact') ? game.found?.act : null);
  }

  // Counts one press, however long the key stays down.
  learn(act) {
    if (this.learned === act) return;
    this.learned = act;
    if (act) this.hud.acts.did(act);
  }

  note(text, seconds) {
    this.hud.note(text, seconds);
  }

  title(text) {
    this.hud.title(text);
  }

  word(text, x, y, z, options) {
    this.floating.word(text, x, y, z, options);
    if (options?.kind === 'hurt' || options?.kind === 'crit') this.hud.hit();
  }

  refuse(text) {
    this.hud.refuse(text);
    this.sound.play('refuse', { gain: 0.7 });
  }

  hurtFrom(angle, n) {
    this.hud.hurtFrom(angle, n);
  }

  subtitle(line) {
    this.hud.subtitle(line);
  }

  money(now, old) {
    this.hud.popMoney(now, old);
  }

  journalGrew() {
    this.sound.play('journal', { gain: 0.6 });
  }

  bought() {
    this.hud.popMoney(1, 0);
  }

  changed(key) {
    for (const { name, view } of this.stack) if ((key === 'journal') === (name === 'journal')) view.changed?.();
  }

  slip(text, options) {
    return slip(this, text, options);
  }
}

const typing = () => document.activeElement?.tagName === 'INPUT' && document.activeElement.type === 'text';
export const linkFor = (code) => `${location.origin}${location.pathname}#${code}`;
export const named = (text, name) => fill(text, { name });
