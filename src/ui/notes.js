import { STR } from '../data/strings.js';
import { el, rough } from './dom.js';
import { icon } from './icons.js';

// A slip of paper with bad news, pinned in the middle until it is read.
export function slip(ui, text, { title = STR.errors.title, onClose } = {}) {
  const done = () => {
    node.remove();
    window.removeEventListener('keydown', key, true);
    ui.sound?.play('ui_paper');
    onClose?.();
  };
  const key = (e) => {
    if (e.code !== 'Escape' && e.code !== 'Enter') return;
    e.stopPropagation();
    done();
  };
  const ok = el('button.word.scribble', { type: 'button', text: STR.errors.ok, onclick: done });
  const node = el('div.sheet.slip', { role: 'alertdialog', 'aria-label': text }, el('div.pin', { html: icon('pin') }), el('div.paper', { style: { clipPath: rough(text.length, 0.4, 8, 5) } }, el('h2', { text: title }), el('p', { text }), ok));
  ui.root.append(node);
  window.addEventListener('keydown', key, true);
  ok.focus({ preventScroll: true });
  return done;
}
