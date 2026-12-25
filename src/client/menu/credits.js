import { STR } from '../../data/strings.js';
import { GAME_TITLE } from '../../config.js';
import RECORDISTS from '../../data/recordists.js';
import { el } from '../../ui/dom.js';

// Names that climb slowly past the camp. Gives back a function that ends it.
export function rollCredits(app, onEnd, extra = []) {
  const { credits, ending } = STR;
  const [, made, sounds, list] = credits.body;
  const roll = el('div.roll.chalk', {},
    extra,
    el('h2', { text: GAME_TITLE }), el('p', { text: ending.by }), el('p', { text: made }),
    el('h3', { text: credits.recorded }), RECORDISTS.map((r) => el('p', { text: `${r.name}, ${r.from}` })), el('p', { text: sounds }), el('p', { text: list }),
    el('h3', { text: credits.fonts }), RECORDISTS.fonts.map((text) => el('p', { text })),
    el('p', { text: credits.code }));
  app.root.append(roll);
  let y = window.innerHeight * 0.96;
  let last = performance.now();
  let id = 0;
  const step = (now) => {
    y -= Math.min(100, now - last) * 0.001 * window.innerHeight * 0.055;
    last = now;
    roll.style.transform = `translateY(${y.toFixed(1)}px)`;
    if (y < -roll.offsetHeight) onEnd();
    else id = requestAnimationFrame(step);
  };
  id = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(id);
    roll.remove();
  };
}
