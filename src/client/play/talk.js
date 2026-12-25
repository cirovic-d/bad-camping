import { Vector3 } from 'three';

// Uncle Rade's voice: mumbling put together from short recordings of a mouth that says
// nothing in particular, one piece per syllable, with the words as subtitles.

const PER_LETTER = 0.055; // seconds
const at = new Vector3();

export class Talk {
  constructor(game) {
    this.game = game;
    this.lines = [];
    this.line = null;
    this.t = 0;
    this.next = 0; // seconds until the next syllable
    this.level = 0;
    this.tale = false;
    this.away = false; // he speaks as the creature he is
  }

  say(lines, tale = false) {
    if (this.tale && !tale && this.line) return; // a story is not cut short by small talk
    this.lines = [...lines];
    this.tale = tale;
    this.nextLine();
  }

  hush() {
    this.lines = [];
    this.nextLine();
  }

  nextLine() {
    this.line = this.lines.shift() ?? null;
    if (!this.line) {
      this.tale = false;
      this.game.ui.subtitle(null);
      return;
    }
    this.t = 1.1 + this.line.length * PER_LETTER;
    this.next = 0;
    const { hut } = this.game;
    if (this.tale) hut.tell(this.t);
    else hut.say(this.t - 0.6);
    if (this.near) this.game.ui.subtitle(this.line);
  }

  // Too far off to hear a word.
  get near() {
    return this.away || this.game.stage.camera.position.distanceTo(this.mouth()) < 13;
  }

  mouth() {
    const { foe, hut } = this.game;
    return this.away ? foe.head(at) : hut.pose.mouth(at);
  }

  update(dt) {
    this.level *= Math.exp(-dt * 9);
    if (!this.line) return;
    this.t -= dt;
    if (this.t <= 0) return this.nextLine();
    this.next -= dt;
    if (this.next > 0 || this.t < 0.75) return;
    // Longer words get longer noises. A sentence falls toward its end.
    const word = Math.random();
    this.next = 0.13 + word * 0.17 + (Math.random() < 0.14 ? 0.24 : 0);
    const fall = Math.min(1, this.t / 2.4);
    this.level = 0.5 + Math.random() * 0.5;
    this.game.sound.play(this.away ? 'rade_mumble' : 'mumble', { at: this.mouth(), rate: 0.86 + fall * 0.16 + Math.random() * 0.14, gain: 0.75 + Math.random() * 0.35 });
    return undefined;
  }
}
