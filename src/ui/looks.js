import { STR } from '../data/strings.js';
import { LOOK_PARTS, OUTFITS, SKINS, randomLook } from '../models/camper/looks.js';
import { clear, el, rough } from './dom.js';
import { icon } from './icons.js';

// Choosing a camper: what changes is worn at once by the real one behind the paper.

const PAINT = { color: (i) => SKINS[i], outfit: (i) => `linear-gradient(170deg, ${OUTFITS[i].top} 52%, ${OUTFITS[i].trousers} 54%)` };

export class LookEditor {
  // look and name to begin with. onChange(look, name). name undefined: nobody asks for it.
  constructor(ui, { look, name, onChange, onClose }) {
    Object.assign(this, { ui, onChange, onClose });
    this.look = { ...look };
    this.name = name;
    this.rows = el('div.look-rows');
    const extra = el('button.word.scribble', { type: 'button', text: STR.look.random, onclick: () => this.set(randomLook()) });
    const done = el('button.word.scribble', { type: 'button', text: STR.menu.back, onclick: () => ui.close() });
    const paper = el('div.paper', { style: { clipPath: rough(8, 0.4, 8, 8) } }, el('h2', { text: STR.look.title }), name === undefined ? null : this.nameRow(), this.rows, el('div.look-end', {}, extra, done));
    this.node = el('div.sheet.looks', {}, el('div.pin', { html: icon('pin') }), paper);
    ui.root.append(this.node);
    this.fill();
  }

  nameRow() {
    const input = el('input.line', { type: 'text', maxlength: '14', 'aria-label': STR.look.name, placeholder: STR.look.name, spellcheck: 'false', autocomplete: 'off' });
    input.value = this.name;
    input.addEventListener('input', () => {
      this.name = input.value;
      this.onChange(this.look, this.name);
    });
    input.addEventListener('keydown', (e) => e.code === 'Enter' && input.blur());
    return el('div.look-row.name-row', {}, input);
  }

  fill() {
    clear(this.rows);
    for (const part in LOOK_PARTS) {
      const n = LOOK_PARTS[part];
      const step = (d) => () => this.set({ ...this.look, [part]: (this.look[part] + d + n) % n });
      const dots = Array.from({ length: n }, (_, i) => {
        const dot = el(i === this.look[part] ? 'button.blob.on' : 'button.blob', { type: 'button', 'aria-label': `${STR.look[part]} ${i + 1}`, onclick: () => this.set({ ...this.look, [part]: i }) }, el('span', { style: { background: PAINT[part]?.(i) ?? '' } }));
        return dot;
      });
      this.rows.append(el('div.look-row', {},
        el('button.word', { type: 'button', html: icon('left'), 'aria-label': `${STR.look[part]} -`, onclick: step(-1) }),
        el('div.look-part', {}, el('span', { text: STR.look[part] }), el('div.blobs', {}, dots)),
        el('button.word', { type: 'button', html: icon('right'), 'aria-label': `${STR.look[part]} +`, onclick: step(1) })));
    }
  }

  set(look) {
    this.look = look;
    this.ui.sound.play('cloth', { gain: 0.6 });
    this.onChange(look, this.name);
    this.fill();
  }

  close() {
    this.node.remove();
    this.onClose?.(this.look, this.name);
  }
}
