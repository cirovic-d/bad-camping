import { Game } from './play/game.js';

// From setting off to coming home.
export class Trip {
  constructor(app, session) {
    this.app = app;
    this.session = session;
  }

  enter() {
    const { app, session } = this;
    const { land, controls, settings, sound, voice, ui } = app;
    this.game = new Game({ land, session, controls, settings, sound, voice, ui });
    ui.begin(this.game, { onLeave: () => app.home() });
    session.onEnd = (why) => app.home(why);
    controls.active = true;
    controls.lock();
  }

  frame(dt) {
    this.game.frame(dt);
  }

  // A click brings the mouse back into the game after the browser let it go.
  clicked() {
    const { ui, controls } = this.app;
    if (!ui.screen && !this.game.film) controls.lock();
  }

  // Closing the page now would send a party home.
  get precious() {
    return true;
  }

  leave() {
    this.session.leave();
    this.game.end();
    this.app.ui.end();
    this.app.voice.close();
  }
}
