import { BTN } from '../../sim/movement.js';
import { KNIFE, SLOTS } from '../../sim/inventory.js';
import { newGunState, stepGun } from '../../sim/gunstate.js';
import { DRAW_TIME } from '../../sim/players.js';
import { DT } from '../../config.js';
import { ITEMS } from '../../data/items.js';
import { BAYONET, WEAPONS, gunStats, kin } from '../../data/weapons.js';
import { dirX, dirZ } from '../../sim/math.js';

// Turns keys into deeds: using what one looks at, throwing, dropping, eating, shooting. The
// host decides what really happens; the own trigger is worked out here too, so that a shot
// is seen and heard at once.

const TAP = 0.22; // shorter than this, E on a carcass lifts it instead of cutting it
const ALL = 0.45; // held longer than this, G and E mean the whole stack
const CHARGE = 0.95; // seconds to a full throw

const since = (at) => (performance.now() - at) / 1000;

export class Deeds {
  constructor(game) {
    this.game = game;
    this.gun = newGunState();
    this.wasSel = KNIFE;
    this.charge = -1; // seconds, or -1 when not throwing
    this.pressed = null; // what E was pressed on, and when
    this.dropAt = 0;
    this.reloadFor = 1;
    this.listen(game.controls);
  }

  listen(c) {
    c.on('interact', () => this.press());
    c.on('interactUp', () => this.release());
    c.on('alt', () => this.startThrow());
    c.on('altUp', () => this.finishThrow());
    c.on('drop', () => (this.dropAt = performance.now()));
    c.on('dropUp', () => this.drop(false));
    c.on('fire', () => this.toot());
    c.on('lantern', () => this.act('lantern'));
    c.on('knife', () => this.choose(KNIFE));
    c.on('scroll', (way) => this.scroll(way));
    for (let i = 0; i < SLOTS; i++) c.on(`slot${i + 1}`, () => this.choose(i));
  }

  get playing() {
    return this.game.controls.active;
  }

  act(name, data) {
    if (this.playing) this.game.session.command(name, data);
  }

  // ---- pockets

  choose(slot) {
    const { controls, sound, pockets } = this.game;
    if (!this.playing || slot === controls.sel) return;
    this.cancel();
    controls.choose(slot);
    const blade = slot === KNIFE || WEAPONS[pockets.slots[slot]?.type];
    sound.play(blade ? 'draw' : 'slot', { gain: blade ? 0.8 : 0.6 });
  }

  scroll(way) {
    const { slots } = this.game.pockets;
    let i = this.game.controls.sel;
    for (let n = 0; n <= SLOTS; n++) {
      i = (i + way + SLOTS + 1) % (SLOTS + 1);
      if (i === KNIFE || slots[i]) break;
    }
    this.choose(i);
  }

  get held() {
    const { sel } = this.game.controls;
    return sel < KNIFE ? this.game.pockets.slots[sel] : null;
  }

  get carrying() {
    return (this.game.me?.last?.carry ?? 0) > 0;
  }

  get armed() {
    return !this.carrying && !!WEAPONS[this.held?.type];
  }

  // ---- E

  press() {
    if (!this.playing) return;
    const { game } = this;
    const { state } = game.me?.last ?? {};
    if (state === 'bed') return this.act('wake');
    if (state === 'down') return this.act('hold', { kind: 'self' });
    const on = game.reach.found;
    this.pressed = { on, at: performance.now(), done: false };
    if (on) USE[on.kind]?.(this, on);
    return undefined;
  }

  hold(kind, id) {
    this.act('hold', { kind, id });
  }

  release() {
    const { pressed } = this;
    this.pressed = null;
    if (!this.playing) return;
    if (this.game.me?.last?.state === 'down') return this.act('unhold');
    if (!pressed?.on) return;
    const { on, at } = pressed;
    if (on.act === 'harvest' || on.act === 'help' || on.act === 'revive') {
      this.act('unhold');
      if (since(at) < TAP && on.tap) this.act('pick', { id: on.id });
    } else if (on.kind === 'counter' && !pressed.done) this.act('use', { on: 'counter', a: false });
    return undefined;
  }

  // ---- throwing and dropping

  startThrow() {
    if (!this.playing || (!this.carrying && (!this.held || this.armed))) return;
    this.charge = 0;
  }

  finishThrow() {
    if (this.charge < 0) return;
    const power = this.power;
    this.charge = -1;
    const { yaw, pitch } = this.game.controls;
    this.act('throw', { yaw, pitch, power: Math.max(0.12, power) });
    this.game.hands.threw();
  }

  get power() {
    return this.charge < 0 ? 0 : Math.min(1, this.charge / CHARGE);
  }

  cancel() {
    this.charge = -1;
  }

  drop(all) {
    if (!this.dropAt) return;
    this.dropAt = 0;
    this.act('drop', { all });
  }

  // Pressing the button with a thing in hand tries it out.
  toot() {
    if (this.playing && !this.carrying && ITEMS[this.held?.type]?.kind === 'junk') this.act('toot');
  }

  get eating() {
    const { held, game } = this;
    if (!held || this.carrying || ITEMS[held.type].kind !== 'meat' || held.st === 'spoiled') return false;
    return game.controls.active && game.controls.down.has('fire') && game.me.last.hp < game.maxHp;
  }

  // ---- every frame

  update(dt) {
    if (this.charge >= 0) this.charge += dt;
    if (this.dropAt && since(this.dropAt) > ALL) this.drop(true);
    const { pressed } = this;
    if (pressed?.on?.kind === 'counter' && since(pressed.at) > ALL && !pressed.done) {
      pressed.done = true;
      this.act('use', { on: 'counter', a: true });
    }
  }

  // ---- every tick, right after the controls were sent

  tick(input) {
    const { game, gun } = this;
    const last = game.me?.last;
    if (!last) return;
    if (input.sel !== this.wasSel) {
      this.wasSel = input.sel;
      gun.reload = 0;
      gun.cool = Math.max(gun.cool, DRAW_TIME);
    }
    if (last.state === 'inside' || (last.state === 'up' && input.sel === KNIFE && !last.carry)) return this.stab(input);
    if (last.state !== 'up' || last.carry) {
      gun.trigger = true;
      gun.reload = 0;
      gun.cool = Math.max(0, gun.cool - DT);
      return;
    }
    const stack = this.held;
    if (stack && ITEMS[stack.type].kind === 'meat') {
      gun.trigger = !!(input.b & BTN.FIRE);
      return;
    }
    const did = stepGun(gun, stack, game.pockets.ammo, input.b);
    if (did) this.gunDid(did, stack, input);
  }

  gunDid(did, stack, input) {
    const { game } = this;
    if (did === 'fire') {
      const { kick } = gunStats(stack);
      if (kick) {
        const c = Math.cos(input.pitch);
        const { body } = game.client.predictor;
        body.vx -= dirX(input.yaw) * c * kick;
        body.vz -= dirZ(input.yaw) * c * kick;
      }
      game.gunfire.own(stack);
    } else if (did === 'reload') {
      this.reloadFor = gunStats(stack).reload;
      game.sound.play(`reload_${kin(stack.type)}`);
    } else if (did === 'empty') game.sound.play('empty');
  }

  stab(input) {
    const { gun } = this;
    gun.cool = Math.max(0, gun.cool - DT);
    const pressed = !!(input.b & BTN.FIRE);
    const edge = pressed && !gun.trigger;
    gun.trigger = pressed;
    if (!edge || gun.cool > 0) return;
    gun.cool = BAYONET.rate;
    this.game.hands.stab();
    this.game.sound.play('swing');
  }

  // 0 to 1 while a gun is being reloaded, -1 otherwise.
  get reloading() {
    return this.gun.reload > 0 ? 1 - this.gun.reload / this.reloadFor : -1;
  }
}

const use = (on, a) => (d) => d.act('use', { on, a });

// What E does to each kind of find.
const USE = {
  item: (d, on) => d.act('pick', { id: on.id }),
  carcass: (d, on) => (on.act === 'harvest' ? d.hold('harvest', on.id) : d.act('pick', { id: on.id })),
  friend: (d, on) => (on.act === 'lift' ? d.act('pick', { id: on.id }) : d.hold(on.act, on.id)),
  fire: (d, on) => d.act('use', { on: on.act === 'grill' ? 'grill' : 'fire' }),
  grill: (d, on) => d.act('use', on.act === 'grillTake' ? { on: 'ungrill', a: on.id } : { on: 'grill' }),
  trophy: use('trophy'),
  mirror: (d) => d.game.open('look'),
  radio: use('radio'),
  van: use('van'),
  vendor: use('vendor'),
  story: use('story'),
  offer: (d, on) => on.act && d.act('use', { on: 'buy', a: on.id }),
  tent: (d, on) => d.act('use', { on: 'tent', a: on.id }),
  chest: (d, on) => d.game.open('box', on.box),
  cooler: (d, on) => d.game.open('box', on.box),
};
