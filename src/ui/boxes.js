import { Vector3 } from 'three';
import { BoxView } from '../client/play/boxview.js';
import { describe } from '../client/play/reach.js';
import { ITEMS } from '../data/items.js';
import { el } from './dom.js';
import { onScreen } from './floating.js';

// Putting things into a chest or cooler and taking them out. The things are the real ones in
// the box; over each lies an invisible button. Click sends a stack across, dragging puts it
// in a certain place, the right button takes only one.

const KNIFE = 6;
const p = new Vector3();

export class Boxes {
  constructor(ui, game, name) {
    this.ui = ui;
    this.game = game;
    this.name = name;
    this.view = game.boxView ??= new BoxView(game);
    this.view.open(name);
    this.node = el('div.box-screen');
    this.cells = this.view.slots.map((_, i) => this.button(name, i));
    this.tip = el('div.tip.chalk.gone', {}, el('div'), el('small'));
    this.node.append(...this.cells.map((c) => c.node), this.tip);
    ui.root.append(this.node);
    ui.hud.pockets.classList.add('live');
    this.pocketCells = ui.hud.slots.slice(0, KNIFE).map((s, i) => this.wire(s.node, 'me', i));
    this.drag = null;
    this.onMove = (e) => this.moved(e);
    this.onUp = (e) => this.dropped(e);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
  }

  button(box, i) {
    const node = el('button.cell', { type: 'button' });
    return this.wire(node, box, i);
  }

  wire(node, box, i) {
    const off = new AbortController();
    const on = (type, fn) => node.addEventListener(type, fn, { signal: off.signal });
    on('pointerenter', () => this.over(box, i));
    on('pointerleave', () => this.over(null, -1));
    on('focus', () => this.over(box, i));
    on('pointerdown', (e) => this.grab(e, box, i));
    on('click', (e) => e.detail === 0 && this.send(box, i));
    node.dataset.box = box;
    node.dataset.i = i;
    return { node, off };
  }

  slots(box) {
    return box === 'me' ? this.game.pockets.slots : this.view.slots;
  }

  over(box, i) {
    this.at = box === null ? null : { box, i };
    this.view.lift = box && box !== 'me' ? i : -1;
    if (box && this.slots(box)[i]) this.game.sound.play('move', { gain: 0.25 });
  }

  // ---- moving things

  grab(e, box, i) {
    const stack = this.slots(box)[i];
    if (!stack) return;
    e.preventDefault();
    const img = el('img.dragged.gone', { src: this.ui.stickers.get(stack), alt: '' });
    this.node.append(img);
    this.drag = { box, i, img, x: e.clientX, y: e.clientY, far: false, one: e.button === 2 };
  }

  moved(e) {
    const { drag } = this;
    if (!drag) return;
    if (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9) {
      drag.far = true;
      drag.img.classList.remove('gone');
    }
    if (drag.far) drag.img.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%) rotate(-6deg)`;
  }

  dropped(e) {
    const { drag } = this;
    if (!drag) return;
    this.drag = null;
    drag.img.remove();
    if (!drag.far) {
      this.send(drag.box, drag.i, drag.one ? 1 : undefined);
      return;
    }
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-box]');
    if (under) this.move(drag.box, drag.i, under.dataset.box, +under.dataset.i, drag.one ? 1 : undefined);
  }

  // To the other side: first onto a pile of the same, then into an empty place.
  send(box, i, n) {
    const stack = this.slots(box)[i];
    if (!stack) return;
    const to = box === 'me' ? this.name : 'me';
    const slots = this.slots(to);
    const most = ITEMS[stack.type].stack ?? 1;
    let j = most > 1 ? slots.findIndex((s) => s && s.type === stack.type && s.st === stack.st && s.n < most) : -1;
    if (j < 0) j = slots.findIndex((s) => !s);
    if (j < 0) this.ui.refuse(this.ui.words.act.noRoom);
    else this.move(box, i, to, j, n);
  }

  move(from, i, to, j, n) {
    this.game.session.command('move', { from, i, to, j, n });
  }

  // ---- every frame

  frame() {
    const { camera } = this.game.stage;
    this.cells.forEach(({ node }, i) => {
      let x0 = 1e9;
      let x1 = -1e9;
      let y0 = 1e9;
      let y1 = -1e9;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const at = onScreen(camera, ...this.view.corner(i, sx, sz, p).toArray());
        x0 = Math.min(x0, at.x);
        x1 = Math.max(x1, at.x);
        y0 = Math.min(y0, at.y);
        y1 = Math.max(y1, at.y);
      }
      Object.assign(node.style, { transform: `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`, width: `${(x1 - x0).toFixed(1)}px`, height: `${(y1 - y0).toFixed(1)}px` });
    });
    this.showTip();
  }

  showTip() {
    const { at } = this;
    const stack = at && !this.drag?.far ? this.slots(at.box)[at.i] : null;
    this.tip.classList.toggle('gone', !stack);
    if (!stack) return;
    const { title, note } = describe(stack);
    this.tip.children[0].textContent = title;
    this.tip.children[1].textContent = note;
    const cell = at.box === 'me' ? this.pocketCells[at.i] : this.cells[at.i];
    const r = cell.node.getBoundingClientRect();
    this.tip.style.transform = `translate(${(r.left + r.width / 2).toFixed(1)}px,${(r.top - 4).toFixed(1)}px) translate(-50%,-100%)`;
  }

  changed() {
    this.view.fill();
  }

  close() {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    for (const { off } of [...this.cells, ...this.pocketCells]) off.abort();
    for (const { node } of this.pocketCells) {
      delete node.dataset.box;
      delete node.dataset.i;
    }
    this.ui.hud.pockets.classList.remove('live');
    this.view.close();
    this.node.remove();
  }
}
