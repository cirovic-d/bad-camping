import { STR } from '../data/strings.js';
import { GAME_TITLE } from '../config.js';

// The name of the game, cut out of paper with blunt scissors. Every letter is a polygon in a
// box 100 wide and 120 high: first the outline, then the holes.

const LETTERS = {
  B: ['6,4 58,0 80,14 84,38 66,56 88,72 90,98 66,118 4,120', '32,24 52,22 58,34 50,44 32,46', '32,68 56,66 62,84 54,96 33,98'],
  A: ['36,2 66,0 96,118 66,121 60,94 38,96 33,120 2,117', '49,36 56,72 42,73'],
  D: ['5,3 50,0 82,22 92,60 80,98 48,120 3,118', '33,28 46,27 60,44 62,64 54,84 34,93'],
  C: ['92,22 74,42 56,31 40,40 34,62 42,84 58,92 76,80 94,98 74,118 46,121 16,104 3,64 14,24 44,2 74,4'],
  M: ['4,120 6,6 34,2 54,48 76,0 104,4 110,118 82,121 80,56 62,92 46,93 32,54 33,118'],
  P: ['6,3 56,0 84,16 90,42 76,68 50,78 35,77 36,120 5,121', '34,26 52,25 60,38 52,52 34,53'],
  I: ['6,2 36,5 34,119 3,121'],
  N: ['4,121 7,2 34,0 66,62 64,3 94,1 96,118 70,121 34,56 36,119'],
  G: ['92,24 74,42 56,30 40,38 33,62 42,86 58,94 68,88 69,76 50,74 52,54 96,52 97,104 72,120 44,121 15,103 3,62 15,22 46,1 76,4'],
  // The second A of the title is a tent with somebody in it.
  '^': ['50,0 60,3 112,117 70,121 57,82 42,120 -4,117'],
};
const WIDTH = { B: 92, A: 98, D: 95, C: 96, M: 112, P: 92, I: 40, N: 98, G: 99, '^': 108 };
const TILT = [-3.2, 2.1, -1.4, 3, -2.6, 1.7, -3.4, 2.4, 1.2, -2];
const DROP = [0, -5, 4, -3, 5, -4, 2, 6, -2, 3];
const SIZE = [1.06, 0.97, 1.03, 1, 0.95, 1.05, 0.96, 1.02, 1.05, 0.98];

const path = (rings, dx = 0, dy = 0) => rings.map((r) => `M${r.split(' ').map((p) => p.split(',').map((v, i) => +v + (i ? dy : dx)).join(' ')).join('L')}Z`).join('');

function word(text, x0, y0, scale, seed) {
  let x = x0;
  const out = [];
  [...text].forEach((ch, i) => {
    const rings = LETTERS[ch];
    if (!rings) {
      x += 40 * scale;
      return;
    }
    const k = scale * SIZE[(i + seed) % 10];
    const turn = TILT[(i * 3 + seed) % 10];
    out.push({ rings, ch, at: `translate(${x.toFixed(1)} ${(y0 + DROP[(i + seed) % 10] * scale).toFixed(1)}) rotate(${turn} ${50 * k} ${60 * k}) scale(${k})` });
    x += (WIDTH[ch] + 9) * k;
  });
  return out;
}

// Only capital letters that were cut. Any other name falls back to the hand-cut font.
export function titleArt() {
  const words = GAME_TITLE.toUpperCase().split(' ');
  if (words.length > 2 || [...words.join('')].some((c) => !LETTERS[c])) return `<h1 class="title plain">${GAME_TITLE}</h1>`;
  const [one, two = ''] = words;
  const letters = [...word(one, 10, 14, 1.62, 1), ...word(two.replace(/^(.)A/, '$1^'), 14, 232, 1.16, 4)];
  const layer = (cls, dx, dy) => letters.map((l) => `<path class="${cls}" transform="${l.at}" d="${path(l.rings, dx, dy)}"/>`).join('');
  const tent = letters.filter((l) => l.ch === '^').map((l) => `<g transform="${l.at}"><path class="t-dark" d="M50 30L67 116L45 119L33 118Z"/><g class="t-eyes"><path d="M43 86l5-3 4 4-4 4zM55 85l5-3 4 4-4 4z"/></g></g>`).join('');
  return `<h1 class="title" aria-label="${GAME_TITLE}"><svg viewBox="0 0 850 392" aria-hidden="true">${layer('t-shadow', 7, 11)}${layer('t-edge', 0, 6)}${layer('t-face', 0, 0)}${tent}</svg></h1>`;
}

export const loadingWord = (k) => (k < 0.2 ? STR.loading.title : k < 0.55 ? STR.loading.world : k < 0.75 ? STR.loading.models : STR.loading.sounds);
