import { BTN } from '../../sim/movement.js';
import { KNIFE } from '../../sim/inventory.js';

// Keyboard and mouse. Keeps where the player looks and which keys are down, and tells the
// rest of the game about single presses.

const HELD = { sprint: BTN.SPRINT, crouch: BTN.CROUCH, jump: BTN.JUMP, fire: BTN.FIRE, alt: BTN.ALT, interact: BTN.INTERACT, reload: BTN.RELOAD };
const TAP = 0.24; // seconds. A short press of crouch stays on, a long one lasts as long as it is held.
const LOOK = 0.0021; // radians per pixel

export class Controls {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;
    this.yaw = 0;
    this.pitch = 0;
    this.down = new Set();
    this.latched = 0; // buttons pressed and let go between two ticks
    this.sel = KNIFE;
    this.selN = 0;
    this.active = false; // the game listens to keys
    this.crouching = false;
    this.pressedAt = {};
    this.handlers = new Map();
    this.zoom = 1; // slows the mouse down while aiming
    this.turned = { x: 0, y: 0 }; // since the last frame, for the hands
    this.blocked = new Set(); // buttons the game does not want to hear about now
    this.capture = null; // the settings page is waiting for a key
    this.listen();
  }

  listen() {
    const on = (target, type, fn, options) => target.addEventListener(type, fn, options);
    on(window, 'keydown', (e) => this.key(e, true));
    on(window, 'keyup', (e) => this.key(e, false));
    on(window, 'blur', () => this.letGo());
    on(document, 'mousemove', (e) => this.move(e));
    on(window, 'mousedown', (e) => this.button(e, true));
    on(window, 'mouseup', (e) => this.button(e, false));
    on(window, 'contextmenu', (e) => e.preventDefault());
    on(window, 'wheel', (e) => this.wheel(e), { passive: true });
    on(document, 'pointerlockchange', () => {
      if (!this.locked) this.letGo();
      this.fire('lock', this.locked);
    });
  }

  get locked() {
    return document.pointerLockElement === this.canvas;
  }

  // Browsers refuse for a moment after Esc. The next click asks again.
  lock() {
    if (this.locked || this.pretend) return;
    try {
      this.canvas.requestPointerLock({ unadjustedMovement: true })?.catch?.(() => this.canvas.requestPointerLock()?.catch?.(() => {}));
    } catch {
      this.canvas.requestPointerLock();
    }
  }

  unlock() {
    if (this.locked) document.exitPointerLock();
  }

  on(action, fn) {
    if (!this.handlers.has(action)) this.handlers.set(action, []);
    this.handlers.get(action).push(fn);
  }

  fire(action, value) {
    for (const fn of this.handlers.get(action) ?? []) fn(value);
  }

  // ---- raw input

  key(e, down) {
    if (this.capture) {
      if (down) this.take(e.code);
      e.preventDefault();
      return;
    }
    if (e.target?.tagName === 'INPUT' && e.target.type !== 'range') return;
    if (this.active && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || e.altKey)) e.preventDefault();
    if (e.repeat) return;
    this.press(e.code, down);
  }

  button(e, down) {
    if (this.capture) {
      if (down && !e.target?.closest?.('[data-free]')) this.take(`Mouse${e.button}`);
      return;
    }
    if (this.active && !this.locked && !this.pretend) return;
    this.press(`Mouse${e.button}`, down);
  }

  take(code) {
    const done = this.capture;
    this.capture = null;
    done(code);
  }

  press(code, down) {
    const { keys } = this.settings;
    for (const action in keys) if (keys[action] === code) this.act(action, down);
  }

  act(action, down) {
    if (down) this.down.add(action);
    else this.down.delete(action);
    if (action === 'crouch') this.crouch(down);
    if (down && this.active && HELD[action] && !this.blocked.has(action)) this.latched |= HELD[action];
    if (down && action === 'jump') this.crouching = false;
    this.fire(down ? action : `${action}Up`, down);
  }

  crouch(down) {
    const now = performance.now() / 1000;
    if (down) {
      this.wasCrouching = this.crouching;
      this.crouching = true;
      this.pressedAt.crouch = now;
    } else if (now - this.pressedAt.crouch > TAP || this.wasCrouching) this.crouching = false;
  }

  move(e) {
    if (!this.active || (!this.locked && !this.pretend)) return;
    this.turn(e.movementX, e.movementY);
  }

  turn(dx, dy) {
    const k = LOOK * this.settings.sensitivity * this.zoom;
    const tx = -dx * k;
    const ty = -dy * k * (this.settings.invertY ? -1 : 1);
    this.yaw += tx;
    this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch + ty));
    this.turned.x += tx;
    this.turned.y += ty;
  }

  wheel(e) {
    if (this.active && Math.abs(e.deltaY) > 1) this.fire('scroll', Math.sign(e.deltaY));
  }

  letGo() {
    for (const action of [...this.down]) this.act(action, false);
    this.latched = 0;
  }

  choose(slot) {
    if (slot === this.sel) return;
    this.sel = slot;
    this.selN = (this.selN + 1) & 255;
  }

  // The host may put a gun in the hand that just took it. An own choice made meanwhile wins.
  follow({ sel, selN }) {
    if (selN === this.selN) this.sel = sel;
  }

  // ---- once per tick

  gather(out) {
    const is = (a) => this.active && this.down.has(a);
    out.mx = (is('right') ? 1 : 0) - (is('left') ? 1 : 0);
    out.mz = (is('forward') ? 1 : 0) - (is('back') ? 1 : 0);
    out.yaw = this.yaw;
    out.pitch = this.pitch;
    let b = this.latched;
    this.latched = 0;
    if (this.active) for (const a in HELD) if (a !== 'crouch' && this.down.has(a)) b |= HELD[a];
    if (this.crouching && this.active) b |= BTN.CROUCH;
    for (const a of this.blocked) b &= ~HELD[a];
    out.b = b;
    out.sel = this.sel;
    out.selN = this.selN;
    return out;
  }
}
