import { STR } from '../data/strings.js';
import { keyName, saveSettings } from '../client/settings.js';
import { ITEMS } from '../data/items.js';
import { WEAPONS } from '../data/weapons.js';
import { clear, el } from './dom.js';

// Which key does what, shown only where it matters and only until it was done a few times.

const ENOUGH = 3; // how often somebody must do a thing before the game stops mentioning it
const PATIENCE = 14; // seconds a hint stays without being followed

const escape = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const keyCap = (settings, action) => `<span class="key">${escape(keyName(settings.keys[action]))}</span>`;

// "{pick} pick up" with the keys the player really uses.
export function withKeys(text, settings, map) {
  return text.replace(/\{(\w+)\}/g, (_, k) => keyCap(settings, map[k] ?? k));
}

const HINTS = {
  move: { map: { fwd: 'forward' }, when: (g) => g.t < 60 && g.how === 'up', done: ['forward', 'left', 'back', 'right'] },
  sprint: { map: { key: 'sprint' }, when: (g) => g.t > 14 && g.speed > 3 && g.how === 'up', done: ['sprint'] },
  harvest: { map: { key: 'interact' }, when: (g) => g.found?.kind === 'carcass' && g.controls.sel === 6, done: [] },
  knife: { map: { key: 'knife' }, when: (g) => g.found?.kind === 'carcass' && g.controls.sel !== 6, done: ['knife'] },
  throwIt: { map: { key: 'alt' }, when: (g) => g.how === 'up' && (g.deeds.carrying || (g.deeds.held && !WEAPONS[g.deeds.held.type])), done: ['alt'] },
  drop: { map: { key: 'drop' }, when: (g) => g.how === 'up' && !!g.deeds.held && g.t > 90, done: ['drop'] },
  eat: { map: { key: 'fire' }, when: (g) => g.how === 'up' && ITEMS[g.deeds.held?.type]?.kind === 'meat' && g.me.last.hp < g.maxHp - 5, done: [] },
  reload: { map: { key: 'reload' }, when: (g) => g.deeds.armed && g.deeds.held.mag === 0, done: ['reload'] },
  lantern: { map: { key: 'lantern' }, when: (g) => (g.land.day?.night ?? 0) > 0.55 && g.how === 'up' && !g.me.last.lantern, done: ['lantern'] },
  journal: { map: { key: 'journal' }, when: (g) => (g.state.journal?.told.length ?? 0) > 0, done: ['journal'] },
  night: { map: { key: 'nightEyes' }, when: (g) => !!g.state.trophies?.hung.owl && (g.land.day?.night ?? 0) > 0.5, done: ['nightEyes'] },
  watch: { map: { key: 'fire' }, when: (g) => g.watchingFriend && g.standing > 1, done: ['fire'] },
  talkKey: { map: { key: 'talk' }, when: (g) => g.settings.micMode === 'push' && (g.state.players?.length ?? 0) > 1, done: ['talk'] },
};

export class Hints {
  constructor(root, settings, controls) {
    this.settings = settings;
    this.node = el('div.hints.chalk');
    root.append(this.node);
    this.shown = '';
    this.age = {};
    this.controls = controls;
    this.t = 0;
  }

  // Called once per trip, because a trip clears all key handlers when it ends.
  listen() {
    for (const id in HINTS) for (const action of HINTS[id].done) this.controls.on(action, () => this.did(id));
  }

  did(id, n = 1) {
    const { hints } = this.settings;
    const seen = hints[id] ?? 0;
    if (seen >= ENOUGH || !this.shown.includes(id)) return;
    hints[id] = seen + n;
    saveSettings(this.settings);
  }

  known(id) {
    return (this.settings.hints[id] ?? 0) >= ENOUGH;
  }

  update(dt, g) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    const list = [];
    if (g.controls.active && !g.film) {
      for (const id in HINTS) {
        if (this.known(id) || (this.age[id] ?? 0) > PATIENCE * 3 || !HINTS[id].when(g)) continue;
        this.age[id] = (this.age[id] ?? 0) + 0.25;
        list.push(id);
        if (list.length === 2) break;
      }
    }
    const key = list.join();
    if (key === this.shown) return;
    this.shown = key;
    clear(this.node);
    for (const id of list) this.node.append(el('p', { html: withKeys(STR.hints[id], this.settings, HINTS[id].map) }));
  }
}

// Counts how often a word such as "pick up" was shown with its key and then followed.
export class ActHints {
  constructor(settings) {
    this.settings = settings;
  }

  wants(act) {
    return !!act && (this.settings.hints[`act_${act}`] ?? 0) < ENOUGH + 1;
  }

  did(act) {
    const { hints } = this.settings;
    const id = `act_${act}`;
    if (!act || (hints[id] ?? 0) > ENOUGH) return;
    hints[id] = (hints[id] ?? 0) + 1;
    saveSettings(this.settings);
  }
}
