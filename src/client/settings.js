import { randomLook, cleanLook } from '../models/camper/looks.js';

// What the player chose, kept in the browser.

const KEY = 'bad-camping';

export const DEFAULT_KEYS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', crouch: 'KeyC', jump: 'Space', interact: 'KeyE', fire: 'Mouse0', alt: 'Mouse2',
  drop: 'KeyG', reload: 'KeyR', slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5', slot6: 'Digit6', knife: 'KeyQ', lantern: 'KeyF',
  journal: 'KeyJ', nightEyes: 'KeyN', talk: 'KeyV', mute: 'KeyM', pause: 'Escape',
};

const DEFAULTS = {
  id: '', name: '', look: null, sensitivity: 1, aimSensitivity: 0.75, scopeSensitivity: 0.45, invertY: false, fov: 78,
  master: 0.8, effects: 1, nature: 0.9, music: 0.7, voices: 1, mic: '', micMode: 'open', muted: false,
  quality: 'medium', renderScale: 1, shadows: true, viewDistance: 1, fpsLimit: 0, showFps: false,
  shake: 1, bob: 1, subtitles: true, textSize: 1, blood: true, language: 'en', hints: {}, unlocked: false, keys: DEFAULT_KEYS,
};

export function loadSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    saved = {};
  }
  const s = { ...DEFAULTS, ...saved, keys: { ...DEFAULT_KEYS, ...saved.keys }, hints: { ...saved.hints } };
  s.id ||= newId();
  s.look = s.look ? cleanLook(s.look) : randomLook();
  saveSettings(s);
  return s;
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private windows may refuse. The game works without it.
  }
}

// Everything but who you are and what you have already seen.
export function resetSettings(settings) {
  const { id, name, look, hints, unlocked } = settings;
  Object.assign(settings, DEFAULTS, { id, name, look, hints, unlocked, keys: { ...DEFAULT_KEYS } });
  saveSettings(settings);
}

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');

// "KeyW" is "W" on the screen.
const NAMES = {
  Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab',
  Mouse0: 'left mouse', Mouse1: 'middle mouse', Mouse2: 'right mouse', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backquote: '`', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'Caps',
};

export const keyName = (code) => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/^Mouse/, 'mouse ');
