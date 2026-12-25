import { Vector3 } from 'three';
import { STR } from '../../data/strings.js';
import { PLACES } from '../../data/map.js';
import { el, money } from '../../ui/dom.js';
import { keyCap } from '../../ui/hints.js';
import { clamp01, ease, follow } from '../anim/ease.js';
import { rollCredits } from '../menu/credits.js';
import { REELS } from './reels.js';

// A short film at the end of a trip. The rules stand still meanwhile. A film is a list of
// shots (see reels.js), and the last one stays until the player has seen enough.

const FADE = 0.7; // seconds of darkness between two shots
const KEYS = new Set(['KeyE', 'Space', 'Enter', 'NumpadEnter', 'Escape']);

export class Film {
  constructor(game, which, stats) {
    this.game = game;
    this.which = which;
    this.reel = REELS[which];
    this.stats = stats;
    this.hut = game.hut.root;
    this.dark = 1;
    this.words = el('div.line-of-film.chalk', { style: { opacity: 0 } });
    this.more = el('div.film-key.chalk', { html: `${keyCap(game.settings, 'interact')} ${STR.ending.skip}` });
    this.node = el('div.bars', {}, this.words, this.more);
    game.ui.root.append(this.node);
    this.music = game.sound.loop('credits');
    this.press = (e) => this.pressed(e);
    window.addEventListener('keydown', this.press);
    window.addEventListener('mousedown', this.press);
    this.since = 0;
    this.show(0);
  }

  // ---- shots

  show(i) {
    this.shot?.after?.(this);
    this.i = i;
    this.shot = this.reel[i];
    this.t = 0;
    this.sudden = true;
    this.words.style.opacity = 0;
    this.said = false;
    this.actors = this.shot.cast ? this.hire(this.shot.cast) : null;
    this.shot.before?.(this);
    if (this.shot.credits && !this.roll) this.startCredits();
    if (this.shot.last) this.stopCredits();
  }

  // The views behind the credits take turns until everybody was thanked.
  next() {
    if (this.shot.last) this.finish();
    else if (this.roll && !this.reel[this.i + 1].credits) this.show(this.reel.findIndex((s) => s.credits));
    else this.show(this.i + 1);
  }

  pressed(e) {
    if (e.type === 'keydown' && (e.repeat || !KEYS.has(e.code))) return;
    if (this.done || this.since < 1.2) return;
    this.since = 0;
    // Whoever has seen enough credits sees the end of the story all the same.
    if (this.shot.credits) this.show(this.reel.length - 1);
    else this.next();
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.words.textContent = this.others() ? STR.ending.waiting : '';
    this.words.style.opacity = 1;
    this.more.remove();
    this.game.session.command('endingOver');
  }

  others() {
    return this.game.mirror.players.filter((p) => p?.last?.online).length > 1;
  }

  // ---- credits

  startCredits() {
    this.roll = rollCredits({ root: this.node }, () => this.show(this.reel.length - 1), tally(this.stats, this.which));
  }

  stopCredits() {
    this.roll?.();
    this.roll = null;
  }

  // ---- every frame

  frame(dt) {
    const { game, shot } = this;
    const { land, sound } = game;
    const { camera } = land.stage;
    this.t += dt;
    this.since += dt;
    const long = shot.long ?? 1e9;
    shot.run(this, this.t, clamp01(this.t / long), dt);
    this.speak(shot);
    this.dim(dt, Math.min(ease(0, FADE, this.t), shot.last ? 1 : 1 - ease(long - FADE, long, this.t)));
    camera.updateMatrixWorld();
    this.world(dt, camera.position);
    this.music.set(this.i < (this.reel.music ?? 0) || this.done ? 0 : shot.last ? 0.5 : 0.8);
    sound.listen(camera, 0);
    sound.muffle(0);
    game.ambience.update(dt);
    game.voice.update((i, out) => beside(camera, i, out));
    sound.update(dt);
    land.render(dt, null);
    this.sudden = false;
    if (!shot.last && this.t >= long) this.next();
  }

  // light: 0 between two shots, 1 in the middle of one. Behind the credits it is darker.
  dim(dt, light) {
    const { mood } = this.game.stage.post;
    this.dark = this.done ? Math.min(1, this.dark + dt * 1.6) : Math.max(1 - light, follow(this.dark, this.roll ? 0.26 : 0, 1.5, dt));
    mood.uBlack.value = this.dark;
    for (const k of ['uHurt', 'uBelly', 'uNightEyes', 'uPale']) mood[k].value = 0;
  }

  // The valley goes on living, whatever the camera looks at.
  world(dt, eye) {
    const { game } = this;
    const { land } = game;
    const { minutes, hutLight = 0, hutOpen = false, fire = 0, weather = 'clear', inside = false } = this;
    game.minutes = minutes;
    game.inHut = inside;
    const night = land.day?.night ?? 0;
    const far = Math.hypot(eye.x - PLACES.camp.x, eye.z - PLACES.camp.z);
    game.camp.update(dt, { lit: fire > 0, evening: fire > 0 ? ease(0.25, 0.8, night) : 0, far, stage: land.stage, calm: !!this.roll || this.which === 'secret', dark: false });
    game.hut.update(dt, { here: false, near: Math.hypot(eye.x - this.hut.position.x, eye.z - this.hut.position.z) < 45, light: hutLight, folk: [], loud: 0, thing: () => null, stage: land.stage });
    game.animals.update(dt, this.actors ?? game.mirror, eye);
    game.things.update(dt, game.mirror, eye, game.campers.carriedAt);
    game.foe.update(dt, game.mirror, eye);
    game.particles.update(dt);
    land.setWalkers([]);
    land.update(dt, { minutes, weather, hush: 0, hutLight, hutOpen, sudden: this.sudden });
    land.look();
  }

  speak(shot) {
    if (this.said || !shot.line || this.t < shot.line[1]) return;
    this.said = true;
    this.words.textContent = STR.ending[this.which][shot.line[0]];
    this.words.style.opacity = 1;
    if (shot.last) this.more.innerHTML = `${keyCap(this.game.settings, 'interact')} ${STR.ending.carryOn}`;
    const until = shot.line[2];
    if (until) setTimeout(() => this.i === this.reel.indexOf(shot) && !this.done && (this.words.style.opacity = 0), until * 1000);
  }

  // Animals with a part in the film, in place of those the trip left behind.
  hire(cast) {
    const { world } = this.game;
    const animals = new Map();
    cast.forEach(([type, x, z, yaw, state, up = 0], k) => {
      const id = 60000 + this.i * 10 + k;
      animals.set(id, { id, type, size: 1, look: k, x, y: world.height(x, z) + up, z, yaw, state, speed: 0, gone: false });
    });
    return { animals };
  }

  // ---- what a shot can use

  // Heights are above the ground at that place.
  aim(x, y, z, tx, ty, tz, fov = 50) {
    const { world, stage } = this.game;
    this.place(stage.camera.position.set(x, world.height(x, z) + y, z), at(tx, world.height(tx, tz) + ty, tz), fov);
  }

  // The same in the space of the hut, whose door is at +z.
  aimHut(x, y, z, tx, ty, tz, fov = 50) {
    const { camera } = this.game.stage;
    this.place(this.hut.localToWorld(camera.position.set(x, y, z)), this.hut.localToWorld(at(tx, ty, tz)), fov);
  }

  place(from, to, fov) {
    const { camera } = this.game.stage;
    camera.rotation.order = 'YXZ';
    camera.lookAt(to);
    // Narrow windows see as much to the sides as wide ones.
    const wide = camera.aspect < 1.6 ? (2 * Math.atan((Math.tan((fov * Math.PI) / 360) * 1.6) / camera.aspect) * 180) / Math.PI : fov;
    if (Math.abs(camera.fov - wide) < 0.01) return;
    camera.fov = wide;
    camera.updateProjectionMatrix();
  }

  end() {
    this.shot?.after?.(this);
    for (const shot of this.reel) shot.reset?.(this);
    this.stopCredits();
    this.music.stop();
    this.node.remove();
    window.removeEventListener('keydown', this.press);
    window.removeEventListener('mousedown', this.press);
  }
}

// Friends sit next to each other in this cinema.
function beside(camera, i, out) {
  const side = (i - 1.5) * 0.7;
  const e = camera.matrixWorld.elements;
  out.x = e[12] + e[0] * side - e[8] * 0.6;
  out.y = e[13];
  out.z = e[14] + e[2] * side - e[10] * 0.6;
  return true;
}

// ---- what everybody did, in numbers nobody asked for

const COUNTS = ['shots', 'missed', 'killed', 'thrown', 'friendsHitThrown', 'tvs', 'downs', 'revives', 'eaten', 'spoiled', 'sold', 'earned', 'steps', 'jumps', 'slept'];
const SAY = { friendsHitThrown: 'friendsHit' };

function tally({ days = 1, totals = {}, players = [] } = {}, which) {
  const row = (name, value) => el('p.tally', {}, el('span', { text: name }), el('b', { text: value }));
  const rows = [row(STR.stats.days, days)];
  for (const key of COUNTS) {
    const n = totals[key] ?? 0;
    if (n < (key === 'steps' ? 100 : 1)) continue;
    rows.push(row(STR.stats[SAY[key] ?? key], key === 'earned' ? money(n) : key === 'steps' ? (n / 1000).toFixed(1) : Math.round(n)));
  }
  const most = (count) => players.reduce((best, p) => (count(p) > (best ? count(best) : 0) ? p : best), null);
  if (players.length > 1) {
    const loud = most((p) => p.loud ?? 0);
    const clumsy = most((p) => (p.downs ?? 0) * 3 + (p.falls ?? 0));
    if (loud) rows.push(row(STR.stats.loudest, loud.name));
    if (clumsy) rows.push(row(STR.stats.clumsiest, clumsy.name));
  }
  return [el('h2', { text: STR.ending.stats }), rows, which === 'secret' && el('h3', { text: STR.ending.unlocked })];
}

const goal = new Vector3();
const at = (x, y, z) => goal.set(x, y, z);
