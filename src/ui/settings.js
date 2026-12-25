import { STR, languageIds } from '../data/strings.js';
import { keyName, resetSettings, saveSettings } from '../client/settings.js';
import { clear, el, pencilRing, rough } from './dom.js';
import { icon } from './icons.js';
import { doodle } from './doodles.js';

// The settings, on a sheet of paper pinned in front of the world. Every change counts at once.

const range = (key, min, max, step, show) => ({ kind: 'range', key, min, max, step, show });
const yes = (key) => ({ kind: 'choice', key, options: () => [[true, STR.settings.on], [false, STR.settings.off]] });
const choice = (key, options) => ({ kind: 'choice', key, options });
const percent = (v) => `${Math.round(v * 100)}`;
const times = (v) => v.toFixed(2);

const TABS = {
  play: [
    range('sensitivity', 0.2, 3, 0.05, times), range('aimSensitivity', 0.1, 2, 0.05, times), range('scopeSensitivity', 0.1, 2, 0.05, times), yes('invertY'), range('fov', 60, 110, 1, (v) => `${v}°`),
  ],
  sound: [
    range('master', 0, 1, 0.05, percent), range('effects', 0, 1, 0.05, percent), range('nature', 0, 1, 0.05, percent), range('music', 0, 1, 0.05, percent), range('voices', 0, 1, 0.05, percent),
    { kind: 'mic' }, choice('micMode', () => [['open', STR.settings.openMic], ['push', STR.settings.pushToTalk]]),
  ],
  picture: [
    choice('quality', () => ['low', 'medium', 'high'].map((q) => [q, STR.settings[q]])), range('renderScale', 0.5, 1.5, 0.05, percent), yes('shadows'), range('viewDistance', 0.5, 1.5, 0.05, percent),
    choice('fpsLimit', () => [[0, STR.settings.noLimit], [30, '30'], [60, '60'], [90, '90'], [120, '120']]), yes('showFps'), { kind: 'fullscreen' },
  ],
  keys: [{ kind: 'keys' }],
  comfort: [
    range('shake', 0, 1, 0.1, percent), range('bob', 0, 1, 0.1, percent), yes('subtitles'), choice('textSize', () => [[0.85, STR.settings.small], [1, STR.settings.normal], [1.25, STR.settings.big]]),
    choice('blood', () => [[true, STR.settings.bloodOn], [false, STR.settings.bloodOff]]), choice('language', () => languageIds().map((id) => [id, id === 'en' ? STR.settings.english : id])), { kind: 'reset' },
  ],
};

export class SettingsSheet {
  constructor(ui, onClose) {
    this.ui = ui;
    this.settings = ui.settings;
    this.onClose = onClose;
    this.tab = ui.settingsTab ?? 'play';
    this.tabs = el('div.tabs');
    this.body = el('div.rows');
    const close = el('button.word.away', { type: 'button', html: icon('cross'), 'aria-label': STR.menu.back, onclick: () => ui.close() });
    this.node = el('div.sheet.settings', {}, el('div.pin', { html: icon('pin') }), this.tabs, el('div.paper', { style: { clipPath: rough(3, 0.4, 14, 9) } }, el('h2', { text: STR.settings.title }), close, this.body));
    ui.root.append(this.node);
    this.fill();
  }

  fill() {
    clear(this.tabs);
    for (const id in TABS) {
      const tab = el(id === this.tab ? 'button.tab.on' : 'button.tab', { type: 'button', text: STR.settings.tabs[id], onclick: () => this.turn(id) });
      tab.style.clipPath = rough(id.length * 3, 0.3, 5, 2);
      this.tabs.append(tab);
    }
    clear(this.body).className = `rows ${this.tab}`;
    this.meter = null;
    for (const row of TABS[this.tab]) this.body.append(...this[row.kind](row));
    const drawing = doodle(this.tab);
    if (drawing) this.body.append(el('div.doodle', { html: drawing }));
  }

  turn(id) {
    this.tab = this.ui.settingsTab = id;
    this.ui.sound.play('ui_paper');
    this.stopListening();
    this.fill();
  }

  change(key, value) {
    this.settings[key] = value;
    saveSettings(this.settings);
    this.ui.onSetting?.(key);
  }

  row(label, ...controls) {
    return el('div.row', {}, el('label', { text: label }), el('div.control', {}, controls));
  }

  // ---- kinds of rows

  range({ key, min, max, step, show }) {
    const value = el('span.value', { text: show(this.settings[key]) });
    const input = el('input.rope', { type: 'range', 'aria-label': STR.settings[key] });
    Object.assign(input, { min, max, step, value: this.settings[key] });
    const paint = () => input.style.setProperty('--at', `${((input.value - min) / (max - min)) * 100}%`);
    input.addEventListener('input', () => {
      this.change(key, +input.value);
      value.textContent = show(+input.value);
      paint();
    });
    input.addEventListener('change', () => this.ui.sound.play('ui_chalk'));
    paint();
    return [this.row(STR.settings[key], input, value)];
  }

  choice({ key, options }) {
    return [this.row(STR.settings[key], words(options(), this.settings[key], (value) => {
      this.change(key, value);
      this.ui.sound.play('ui_chalk');
      if (key === 'micMode' || key === 'language') this.fill();
    }))];
  }

  fullscreen() {
    const go = (on) => (on ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.())?.catch?.(() => {});
    return [this.row(STR.settings.fullscreen, words([[true, STR.settings.on], [false, STR.settings.off]], !!document.fullscreenElement, go))];
  }

  // The microphone is only asked for when somebody wants it.
  mic() {
    const { voice } = this.ui;
    const list = el('div.mics');
    const meter = el('div.meter', { html: `<svg viewBox="0 0 200 20" preserveAspectRatio="none"><path d="${ZIGZAG}"/></svg><svg class="full" viewBox="0 0 200 20" preserveAspectRatio="none"><path d="${ZIGZAG}"/></svg>` });
    const show = async () => {
      clear(list);
      if (voice.state !== 'on') {
        list.append(el('button.word.scribble', { type: 'button', text: STR.settings.micAsk, onclick: () => voice.openMic().then(show) }));
        if (voice.state === 'denied') list.append(el('p.faint', { text: STR.settings.micOff }));
        return;
      }
      const devices = [['', STR.settings.micDefault], ...(await voice.devices()).map((d) => [d.id, d.name])];
      list.append(words(devices, this.settings.mic, (id) => {
        this.change('mic', id);
        voice.openMic();
      }));
    };
    show();
    this.meter = meter;
    return [this.row(STR.settings.mic, list), this.row(STR.settings.micLevel, meter)];
  }

  keys() {
    const rows = Object.keys(this.settings.keys).map((action) => {
      const cap = el('button.key', { type: 'button', text: keyName(this.settings.keys[action]) });
      cap.addEventListener('click', () => this.listenFor(action, cap));
      return this.row(STR.keys[action], cap);
    });
    return rows;
  }

  // The next key or mouse button belongs to this action. Whoever had it gets the old one.
  listenFor(action, cap) {
    this.stopListening();
    cap.classList.add('asking');
    cap.textContent = STR.settings.press;
    this.asking = cap;
    const { keys } = this.settings;
    this.ui.controls.capture = (code) => {
      this.asking = null;
      if (code !== 'Escape' || action === 'pause') {
        const other = Object.keys(keys).find((a) => keys[a] === code && a !== action);
        if (other) keys[other] = keys[action];
        keys[action] = code;
        saveSettings(this.settings);
        this.ui.onSetting?.('keys');
        this.ui.sound.play('ui_chalk');
      }
      // The same press must not also click something.
      setTimeout(() => this.node.isConnected && this.fill(), 60);
    };
  }

  stopListening() {
    if (this.asking) this.ui.controls.capture = null;
    this.asking = null;
  }

  reset() {
    return [el('div.row', {}, el('button.word.scribble', {
      type: 'button', text: STR.settings.reset,
      onclick: () => {
        resetSettings(this.settings);
        this.ui.onSetting?.('all');
        this.ui.sound.play('ui_paper');
        this.fill();
      },
    }))];
  }

  frame() {
    if (this.meter) this.meter.lastChild.style.clipPath = `inset(0 ${(100 - Math.min(1, this.ui.voice.level * 1.4) * 100).toFixed(0)}% 0 0)`;
  }

  close() {
    this.stopListening();
    this.node.remove();
    this.onClose?.();
  }
}

// Words in a line, one of them with a pencil ring round it.
export function words(options, now, onPick) {
  const node = el('div.words-row');
  options.forEach(([value, text], i) => {
    const b = el(value === now ? 'button.word.on' : 'button.word', { type: 'button', html: pencilRing(i * 7 + String(text).length) });
    b.prepend(text);
    b.addEventListener('click', () => {
      for (const other of node.children) other.classList.toggle('on', other === b);
      onPick(value);
    });
    node.append(b);
  });
  return node;
}

const ZIGZAG = `M2 ${Array.from({ length: 50 }, (_, i) => `${i % 2 ? 4 + ((i * 7) % 4) : 16 - ((i * 5) % 4)}L${6 + i * 4} `).join('')}10`;
