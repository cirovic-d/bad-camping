import { STR } from '../data/strings.js';
import { DIFFICULTY_ORDER } from '../data/difficulty.js';
import { clear, el, rough } from './dom.js';
import { icon } from './icons.js';
import { words } from './settings.js';

// The notes on the board beside the fire: which trip, how hard, what is allowed. The host
// writes them, everybody can read them.

const MODS = ['lowGravity', 'bigHeads', 'endlessNight'];

export class LobbyNotes {
  // act: { slot(i), option(key, value), exportSave(), importSave(), erase() }
  constructor(ui, act) {
    this.ui = ui;
    this.act = act;
    this.node = el('div.board');
    ui.root.append(this.node);
    this.key = '';
    this.sure = false;
  }

  // s: hosting, slots, slot, rules { difficulty, friendlyFire, mods }, unlocked, fixed
  show(s) {
    const key = JSON.stringify([s.hosting, s.slot, s.rules, s.unlocked, s.fixed, s.slots?.map((x) => x && [x.day, x.trophies, x.names]), this.sure]);
    if (key === this.key) return;
    this.key = key;
    this.state = s;
    clear(this.node);
    if (s.hosting) this.node.append(this.trips(s));
    this.node.append(this.difficulty(s), this.friendly(s));
    if (s.unlocked || Object.values(s.rules.mods ?? {}).some(Boolean)) this.node.append(this.mods(s));
  }

  note(cls, seed, ...children) {
    return el(`div.sheet.note.${cls}`, {}, el('div.pin', { html: icon('pin') }), el('div.paper', { style: { clipPath: rough(seed, 0.35, 8, 6) } }, children));
  }

  trips(s) {
    const lines = s.slots.map((trip, i) => {
      const text = trip ? `${STR.lobby.day} ${trip.day}, ${trip.trophies} ${STR.lobby.trophies}` : STR.lobby.empty;
      const b = el(i === s.slot ? 'button.trip.on' : 'button.trip', { type: 'button', onclick: () => this.act.slot(i) }, el('b', { text: `${STR.lobby.slot} ${i + 1}` }), el('span', { text }), trip ? el('small.faint', { text: trip.names.join(', ') }) : null);
      b.prepend(el('i', { html: i === s.slot ? icon('tick') : '' }));
      return b;
    });
    const small = (text, fn) => el('button.word.scribble', { type: 'button', text, onclick: fn });
    const tools = el('div.tools', {}, s.slots[s.slot] ? small(STR.lobby.exportSave, this.act.exportSave) : null, small(STR.lobby.importSave, this.act.importSave), s.slots[s.slot] ? small(this.sure ? STR.lobby.eraseSure : STR.lobby.erase, () => this.erase()) : null);
    return this.note('trips', 4, lines, tools);
  }

  erase() {
    if (!this.sure) {
      this.sure = true;
      this.show(this.state);
      return;
    }
    this.sure = false;
    this.act.erase();
  }

  // A trip that has begun keeps what was agreed on.
  options(s, key, list, now) {
    if (s.hosting && !s.fixed) return words(list, now, (v) => this.act.option(key, v));
    return el('p.chosen', { text: list.find(([v]) => v === now)?.[1] ?? '' });
  }

  difficulty(s) {
    const { difficulty } = s.rules;
    const list = DIFFICULTY_ORDER.map((id) => [id, STR.difficulty[id][0]]);
    return this.note('hard', 9, this.options(s, 'difficulty', list, difficulty), el('p.faint', { text: STR.difficulty[difficulty][1] }));
  }

  friendly(s) {
    return this.note('friendly', 12, el('h3', { text: STR.lobby.friendlyFire }), this.options(s, 'friendlyFire', [[true, STR.lobby.ffOn], [false, STR.lobby.ffOff]], s.rules.friendlyFire));
  }

  mods(s) {
    const { mods = {} } = s.rules;
    const free = s.hosting && !s.fixed;
    return this.note('mods', 15, el('h3', { text: STR.lobby.mods }), MODS.map((id) => {
      const b = el(mods[id] ? 'button.trip.on' : 'button.trip', { type: 'button', disabled: !free, onclick: () => this.act.option('mods', { ...mods, [id]: !mods[id] }) }, el('i', { html: mods[id] ? icon('tick') : '' }), el('span', { text: STR.mods[id] }));
      return b;
    }));
  }

  close() {
    this.node.remove();
  }
}
