import { ANIMALS } from '../../data/animals.js';

// Calls of living animals. They are made up here, on each screen for itself: the rules only
// report calls that mean something, such as a howl before a hunt.

// call: what one hears of it when nothing is wrong, every so many seconds, from so far away.
const CALLS = {
  rabbit: { call: 'rabbit_call', every: [9, 30], reach: 22, hurt: 'rabbit_hurt', die: 'rabbit_die' },
  frog: { call: 'frog', every: [5, 16], reach: 32, hurt: 'frog_hurt', die: 'frog_die' },
  pheasant: { call: 'pheasant', every: [22, 60], reach: 60, hurt: 'pheasant_hurt', die: 'pheasant_die' },
  fox: { call: 'fox', every: [40, 110], reach: 55, hurt: 'fox_hurt', die: 'fox_die' },
  deer: { call: 'deer_call', every: [35, 110], reach: 90, hurt: 'deer_hurt', die: 'deer_die' },
  boar: { call: 'boar', every: [7, 22], reach: 26, hurt: 'boar_hurt', die: 'boar_die' },
  wolf: { call: 'wolf_breath', every: [6, 14], reach: 18, hurt: 'wolf_hurt', die: 'wolf_die' },
  owl: { call: 'hoot', every: [18, 50], reach: 80, hurt: 'owl_hurt', die: 'owl_die' },
  bat: { call: 'bat', every: [2, 7], reach: 18, hurt: 'bat_hurt', die: 'bat_die' },
  unicorn: { call: 'snort', every: [6, 15], reach: 30, hurt: 'unicorn_hurt', die: 'neigh' },
  centaur: { call: 'snort', every: [7, 16], reach: 30, hurt: 'centaur_hurt', die: 'challenge' },
  cerberus: { call: 'growl', every: [4, 11], reach: 24, hurt: 'cerberus_hurt', die: 'wolf_die' },
};
const BREATH = 0.45; // seconds between two cries of pain of the same animal
// A new animal sounds like the one whose brain it has.
const callsOf = (type) => CALLS[type] ?? CALLS[ANIMALS[type].brain];
const QUIET = new Set(['alert', 'flee', 'burrow', 'under']);

export class Voices {
  constructor(game) {
    this.game = game;
    this.wait = new Map();
    this.cried = new Map();
  }

  update(dt) {
    const { game } = this;
    const { x, z } = game.stage.camera.position;
    // Nothing sings near Uncle Rade's hut, or when something is about to come.
    const hush = game.hush();
    for (const a of game.mirror.animals.values()) {
      const def = callsOf(a.type);
      if (!def?.call || a.gone || QUIET.has(a.state)) continue;
      const left = (this.wait.get(a.id) ?? this.roll(def)) - dt;
      this.wait.set(a.id, left);
      if (left > 0) continue;
      this.wait.set(a.id, this.roll(def));
      const { hut } = game.world;
      if (hush > 0.4 || Math.hypot(a.x - x, a.z - z) > def.reach || Math.hypot(a.x - hut.x, a.z - hut.z) < 20) continue;
      game.sound.play(def.call, { at: { x: a.x, y: a.y + 0.4, z: a.z }, rate: 1.12 - a.size * 0.12 });
    }
    if (this.wait.size > 300) this.wait.clear();
  }

  roll = ({ every: [from, to] }) => from + Math.random() * (to - from);

  hurt(id, at) {
    const a = this.game.mirror.animals.get(id);
    const now = performance.now() / 1000;
    if (!a || now - (this.cried.get(id) ?? -9) < BREATH) return;
    if (this.cried.size > 60) this.cried.clear();
    this.cried.set(id, now);
    this.game.sound.play(callsOf(a.type).hurt, { at, rate: 1.12 - a.size * 0.12 });
  }

  die(type, at) {
    this.game.sound.play(callsOf(type).die, { at });
  }
}
