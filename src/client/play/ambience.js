import { CRATER, LAKE, PLACES, SWAMP } from '../../data/map.js';
import { LAYOUT } from '../../data/layout.js';
import { NIGHT_START, timeOfDay } from '../../sim/clock.js';
import { strangeness } from '../../sim/world/scatter.js';
import { clamp01, ease } from '../anim/ease.js';

// Everything that sounds all the time: the air at every hour, wind, rain, water, the fire,
// the radio, a heart, and drums when a creature is about.

const FLAT = ['bed_dawn', 'bed_day', 'bed_dusk', 'bed_night', 'wind', 'wind_creak', 'rain', 'belly', 'fight_1', 'fight_2', 'fight_3'];
// Who can be heard from far away at night before anybody has met them, and from where.
const FAR_CALLS = [['deer', 'crown_call', 'circle'], ['owl', 'quiet_eyes', 'giant'], ['bear', 'rotgut_growl', 'oldcamp'], ['rabbit', 'lucky_scream', 'stump'], ['frog', 'croak_call', 'swamp']];
const spot = { x: 0, y: 0, z: 0 };

export class Ambience {
  constructor(game) {
    this.game = game;
    const { sound, world, camp } = game;
    const loop = (name, at) => sound.loop(name, { at });
    this.flat = Object.fromEntries(FLAT.map((name) => [name, loop(name)]));
    const on = ({ x, z }, up = 0.5) => ({ x, y: world.height(x, z) + up, z });
    const set = LAYOUT.camp.find((o) => o.p === 'radio');
    this.radioAt = on({ x: PLACES.camp.x + set.x, z: PLACES.camp.z + set.z });
    this.lake = loop('lake', on(LAKE));
    this.swamp = loop('swamp', on(SWAMP));
    this.crater = loop('crater', on(CRATER, 3));
    this.fire = loop('fire', { ...camp.at, y: camp.at.y + 0.5 });
    this.sizzle = loop('sizzle', { ...camp.at, y: camp.at.y + 0.8 });
    this.flies = loop('flies', { ...camp.at });
    this.ridge = loop('ridge', { ...camp.at });
    this.radio = [null, loop('radio_1', this.radioAt), loop('radio_2', this.radioAt)];
    this.t = 0;
    this.beat = 0;
    this.search = 0;
    this.rot = null;
    this.calledOn = 0;
  }

  update(dt) {
    this.t += dt;
    const { game } = this;
    const eye = game.stage.camera.position;
    this.air(game, eye);
    this.water(eye);
    this.atCamp(game);
    this.stench(dt, game, eye);
    this.fight(game, eye);
    this.pulse(dt, game);
    this.waitForCall(game);
  }

  // Which birds and insects are awake, and how hard the wind blows.
  air(game, eye) {
    const t = timeOfDay(game.minutes);
    const weather = game.state.time?.weather;
    const [wet, fog] = [weather === 'rain' ? 1 : 0, weather === 'fog' ? 1 : 0];
    const { boss } = game.mirror;
    // Something is near, or about to come: everything that lives holds its breath.
    const hush = Math.max(game.hush(), boss ? 0.8 : 0);
    const { hut } = game.world;
    const nearHut = clamp01(1.5 - Math.hypot(eye.x - hut.x, eye.z - hut.z) / 26);
    // Hardly anything sings around the crater.
    const birds = (1 - hush) * (1 - wet * 0.6) * (1 - fog * 0.4) * (1 - nearHut * 0.75) * (1 - strangeness(eye.x, eye.z) * 0.92) * (game.inHut ? 0.4 : 1);
    const { bed_dawn: dawn, bed_day: day, bed_dusk: dusk, bed_night: night, wind, wind_creak: creak, rain, belly } = this.flat;
    dawn.set(birds * ease(295, 345, t) * (1 - ease(430, 530, t)));
    day.set(birds * ease(410, 500, t) * (1 - ease(1110, 1190, t)));
    dusk.set(birds * ease(1100, 1180, t) * (1 - ease(1235, 1300, t)));
    night.set(birds * (t > 720 ? ease(1210, 1285, t) : 1 - ease(300, 350, t)));
    const high = clamp01((eye.y - 9) / 13);
    const gust = 0.5 + 0.3 * Math.sin(this.t * 0.11) + 0.2 * Math.sin(this.t * 0.29 + 2);
    const inside = game.inHut ? 0.35 : 1;
    wind.set((0.22 + gust * 0.3 + high * 0.6 + wet * 0.2) * inside * (1 - hush * 0.75));
    creak.set((t > 720 ? ease(1220, 1320, t) : 1 - ease(280, 340, t)) * (0.2 + gust * 0.4) * inside * (1 - hush * 0.5) + fog * 0.3);
    rain.set(wet * (game.inHut ? 0.55 : 0.9));
    belly.set(game.how === 'inside' ? 1.3 : 0);
  }

  // Water is heard from its nearest shore.
  water(eye) {
    for (const [loop, at] of [[this.lake, LAKE], [this.swamp, SWAMP]]) {
      const dx = (eye.x - at.x) / at.rx;
      const dz = (eye.z - at.z) / at.rz;
      const d = Math.max(1, Math.hypot(dx, dz));
      loop.move({ x: at.x + (dx / d) * at.rx, y: at.level, z: at.z + (dz / d) * at.rz });
      loop.set(loop === this.swamp ? 0.9 * (1 - this.game.hush()) : 0.9);
    }
    this.crater.set(1);
  }

  atCamp(game) {
    const { camp, state } = game;
    this.fire.set(camp.heat);
    const cooking = state.grill?.filter(Boolean).length ?? 0;
    this.sizzle.set(camp.heat > 0.4 && cooking ? 0.6 + cooking * 0.15 : 0);
    const on = game.darkArea(this.radioAt.x, this.radioAt.z) || game.film ? 0 : state.fire?.radio ?? 0;
    this.radio.forEach((loop, i) => loop?.set(i === on ? 0.8 : 0));
  }

  // Flies have found something.
  stench(dt, game, eye) {
    this.search -= dt;
    if (this.search > 0) return;
    this.search = 0.4;
    let best = 20;
    this.rot = null;
    for (const t of game.mirror.things.values()) {
      if (t.stack?.st !== 'spoiled' && !t.torn) continue;
      const d = Math.hypot(t.x - eye.x, t.z - eye.z);
      if (d < best) [best, this.rot] = [d, t];
    }
    if (this.rot) this.flies.move({ x: this.rot.x, y: this.rot.y + 0.4, z: this.rot.z });
    this.flies.set(this.rot ? 0.8 : 0);
  }

  fight(game, eye) {
    const { boss } = game.mirror;
    const { fight_1: low, fight_2: fast, fight_3: last } = this.flat;
    const here = boss && !game.film ? clamp01(1.6 - Math.hypot(boss.x - eye.x, boss.z - eye.z) / 75) : 0;
    const dying = boss?.act === 'dying' ? 0 : 1;
    const second = boss?.phase > 1;
    low.set(here && boss.type !== 'rade' && !second ? here * 0.85 * dying : 0);
    fast.set(here && boss.type !== 'rade' && second ? here * 0.9 * dying : 0);
    last.set(here && boss.type === 'rade' ? here * dying : 0);
    const digs = boss && (boss.act === 'ridge' || boss.act === 'tremble');
    if (digs) this.ridge.move({ x: boss.x, y: boss.y, z: boss.z });
    this.ridge.set(digs ? 1 : 0);
  }

  // The own heart, when there is not much left in it.
  pulse(dt, game) {
    const { how, me } = game;
    const low = how === 'down' ? 1 : how === 'up' ? clamp01(1.25 - me.last.hp / 28) : how === 'inside' ? 0.4 : 0;
    this.beat -= dt;
    if (low <= 0.02 || this.beat > 0) return;
    this.beat = 1.05 - low * 0.3;
    game.sound.play('heart', { gain: 0.35 + low * 0.65 });
  }

  waitForCall(game) {
    const day = game.state.time?.day ?? 1;
    const t = timeOfDay(game.minutes);
    const at = NIGHT_START + 95 + ((day * 37) % 80);
    if (t >= at && t < at + 12 && !game.film) this.farCall();
  }

  // Once every night, very far away, something that is almost an animal. Whoever goes to bed
  // before it comes hears it while falling asleep.
  farCall(delay = 0) {
    const { state, mirror, stage } = this.game;
    const day = state.time?.day ?? 1;
    if (this.calledOn === day || mirror.boss) return;
    this.calledOn = day;
    const eye = stage.camera.position;
    const left = FAR_CALLS.filter(([id]) => !state.trophies?.hung[id]);
    if (!left.length) return;
    const [, name, place] = left[(day - 1) % left.length];
    const from = PLACES[place];
    // Never close, wherever the listener is.
    const d = Math.hypot(from.x - eye.x, from.z - eye.z) || 1;
    const far = Math.max(d, 130) / d;
    Object.assign(spot, { x: eye.x + (from.x - eye.x) * far, y: eye.y + 12, z: eye.z + (from.z - eye.z) * far });
    this.game.sound.play(name, { at: spot, gain: 3.2, rate: 0.9, delay });
  }

  // The radio and the birds stop at once when the game is left.
  end() {
    for (const loop of [...Object.values(this.flat), this.lake, this.swamp, this.crater, this.fire, this.sizzle, this.flies, this.ridge, ...this.radio]) loop?.stop();
  }
}
