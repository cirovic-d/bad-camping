import { STR } from '../data/strings.js';
import { AMMO } from '../data/weapons.js';
import { tellStory } from '../sim/riddles.js';
import { clear, el, rough } from './dom.js';
import { icon } from './icons.js';
import { sketch } from './sketches.js';
import { withKeys } from './hints.js';

// The book in the camp: what was heard in the hut, word for word, with a drawing. It never
// says what any of it means. The last pages list the bullets and the people.

export class Journal {
  constructor(ui, game) {
    this.ui = ui;
    this.game = game;
    this.at = ui.journalAt ?? 0;
    this.left = el('div.leaf.left');
    this.right = el('div.leaf.right');
    this.back = el('button.turn.back', { type: 'button', html: icon('left'), 'aria-label': STR.keys.left, onclick: () => this.turn(-1) });
    this.next = el('button.turn.next', { type: 'button', html: icon('right'), 'aria-label': STR.keys.right, onclick: () => this.turn(1) });
    this.book = el('div.book', {}, el('div.cover', { style: { clipPath: rough(5, 0.5) } }), this.left, this.right, this.back, this.next);
    this.node = el('div.book-screen', {}, this.book);
    ui.root.append(this.node);
    const { controls } = game;
    this.keys = (e) => {
      if (e.code === controls.settings.keys.left || e.code === 'ArrowLeft') this.turn(-1);
      if (e.code === controls.settings.keys.right || e.code === 'ArrowRight') this.turn(1);
    };
    window.addEventListener('keydown', this.keys);
    game.sound.play('journal');
    this.fill();
  }

  // Every story takes two pages, then the torn pages, then the pouch and the people.
  spreads() {
    const { told = [], pages = [] } = this.game.state.journal ?? {};
    const list = told.map((r) => () => this.story(r));
    for (let i = 0; i < pages.length; i += 2) list.push(() => this.torn(pages.slice(i, i + 2)));
    if (!list.length) list.push(() => [el('div', {}, el('h2', { text: STR.journal.title }), el('p.faint', { text: STR.journal.empty })), el('div')]);
    list.push(() => [this.pouch(), this.team()]);
    return list;
  }

  fill() {
    const list = this.spreads();
    this.at = Math.max(0, Math.min(list.length - 1, this.at));
    this.ui.journalAt = this.at;
    const [a, b] = list[this.at]();
    clear(this.left).append(page(a, this.at * 2 + 1));
    clear(this.right).append(page(b, this.at * 2 + 2));
    this.back.classList.toggle('gone', this.at === 0);
    this.next.classList.toggle('gone', this.at === list.length - 1);
    this.count = list.length;
  }

  turn(way) {
    const to = this.at + way;
    if (to < 0 || to >= this.count) return;
    this.at = to;
    this.game.sound.play('page');
    this.book.classList.remove('turned-1', 'turned1');
    void this.book.offsetWidth;
    this.book.classList.add(`turned${way}`);
    this.fill();
  }

  // The drawing stands on the left under the day it was told, his words on the right.
  story(riddle) {
    const drawing = el('div', { html: sketch(riddle.id) });
    drawing.prepend(el('h3', { text: `${STR.hud.day} ${riddle.told}` }));
    if (riddle.done) drawing.classList.add('struck');
    return [drawing, el('div', {}, el('p.tale', { text: tellStory(riddle).text }))];
  }

  torn(ids) {
    const make = (id) => el('div.torn', { html: sketch(id), style: { clipPath: rough(id.length * 5, 0.9, 13, 9) } }, el('p.tale', { text: STR.stories.pages[id] }), el('small.faint', { text: STR.journal.page }));
    return [make(ids[0]), ids[1] ? make(ids[1]) : el('div')];
  }

  pouch() {
    const { ammo } = this.game.pockets;
    return el('div', {}, el('h2', { text: STR.journal.pouch }), el('ul.pouch', {}, Object.keys(AMMO).map((id) => el('li', { html: icon(id) }, el('span', { text: STR.ammo[id] }), el('b', { text: ammo[id] ?? 0 })))));
  }

  team() {
    const list = this.game.state.players ?? [];
    return el('div', {}, el('h2', { text: STR.journal.team }), el('ul.team', {}, list.map((p) => el('li', { class: p.online ? '' : 'faint', text: p.name }))), el('p.faint.tip-line', { html: withKeys(STR.journal.hint, this.game.settings, {}) }));
  }

  changed() {
    this.fill();
  }

  close() {
    window.removeEventListener('keydown', this.keys);
    this.game.sound.play('ui_paper');
    this.node.remove();
  }
}

const page = (content, seed) => el('div.paper.sheet-in', { style: { clipPath: rough(seed + 20, 0.28, 11, 9) } }, content);
