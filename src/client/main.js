import '../ui/base.css';
import '../ui/hud.css';
import '../ui/sight.css';
import '../ui/words.css';
import '../ui/paper.css';
import '../ui/journal.css';
import '../ui/settings.css';
import '../ui/lobby.css';
import '../ui/credits.css';
import { STR } from '../data/strings.js';
import { loadingWord, titleArt } from '../ui/title.js';

// Shows the first picture at once, then fetches the rest of the game behind it.

const loading = document.getElementById('loading');
const words = document.getElementById('loading-words');
const flame = document.getElementById('loading-flame');
document.getElementById('loading-title').innerHTML = titleArt();
words.textContent = loadingWord(0);

const show = (k) => {
  flame.style.setProperty('--k', k.toFixed(3));
  words.textContent = loadingWord(k);
};

// Resolves with the first click or key.
const firstClick = () => new Promise((done) => {
  const go = () => {
    for (const type of ['pointerdown', 'keydown']) window.removeEventListener(type, go);
    done();
  };
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, go);
});

function sorry(error) {
  console.error(error);
  loading.classList.add('failed');
  words.textContent = document.createElement('canvas').getContext('webgl2') ? STR.errors.broken : STR.errors.webgl;
}

async function main() {
  const { App } = await import('./app.js');
  const app = new App(document.getElementById('view'), document.getElementById('ui'));
  if (app.query.has('test')) window.app = app;
  await app.load(show);
  show(1);
  words.textContent = STR.loading.ready;
  loading.classList.add('ready');
  await firstClick();
  app.begin();
  loading.classList.add('away');
  setTimeout(() => loading.remove(), 900);
}

main().catch(sorry);
