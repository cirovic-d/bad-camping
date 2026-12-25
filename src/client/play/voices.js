import { ANIMALS } from '../../data/animals.js';

// Calls of living animals. They are made up here, on each screen for itself: the rules only
// report calls that mean something, such as a howl before a hunt.

const CALLS = {
  rabbit: { die: 'rabbit_die' }, frog: { call: 'frog', every: [5, 16], die: 'frog_die', reach: 32 }, pheasant: { call: 'pheasant', every: [22, 60], die: 'pheasant_die', reach: 60 },
  fox: { call: 'fox', every: [40, 110], die: 'fox_die', reach: 55 }, deer: { die: 'deer_die' }, boar: { call: 'boar', every: [7, 22], die: 'boar_die', reach: 26 },
  wolf: { call: 'wolf_breath', every: [6, 14], die: 'wolf_die', reach: 18 }, owl: { call: 'hoot', every: [18, 50], die: 'owl_die', reach: 80 }, bat: { call: 'bat', every: [2, 7], die: 'bat_die', reach: 18 },
  unicorn: { die: 'neigh' }, centaur: { die: 'challenge' }, cerberus: { call: 'growl', every: [4, 11], die: 'wolf_die', reach: 24 },
};
// A new animal sounds like the one whose brain it has.
const callsOf = (type) => CALLS[type] ?? CALLS[ANIMALS[type].brain];
const QUIET = new Set(['alert', 'flee', 'burrow', 'under']);

export class Voices {
  constructor(game) {
    this.game = game;
    this.wait = new Map();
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

  die(type, at) {
    this.game.sound.play(callsOf(type).die, { at });
  }
}
