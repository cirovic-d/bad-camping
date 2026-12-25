// Development only: the menu scene without the rest of the app.
import { World } from '../src/sim/world/world.js';
import { Landscape } from '../src/client/render/landscape.js';
import { loadSettings } from '../src/client/settings.js';
import { MenuScene, VIEWS } from '../src/client/menu/scene.js';
import { Planks } from '../src/client/menu/planks.js';

const settings = loadSettings();
settings.quality = 'high';
await document.fonts.load("62px 'Camp Cut'");
const land = await Landscape.build(document.getElementById('c'), settings, new World(), () => {});
const scene = new MenuScene(land, settings);
const planks = new Planks(document.getElementById('ui'), () => {});
Object.assign(window, { land, scene, planks, VIEWS });
window.go = (name, seconds, list, post, warm = 0) => {
  scene.show(name);
  if (list) planks.show(list, { post });
  const n = Math.max(2, Math.round(seconds * 15));
  for (let i = 0; i < n; i++) {
    scene.update(1 / 15);
    if (list) planks.update(1 / 15, land.stage, warm);
  }
  land.render(0.03, list ? planks : null);
  return land.stage.stats;
};
window.ready = true;
