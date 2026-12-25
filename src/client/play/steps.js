import { ANIMALS } from '../../data/animals.js';

// Footsteps: sound and dust for everything that walks.

const STRIDE = { walk: 1.55, sprint: 2.1, crouch: 1.3 };
const SOUND = { grass: 'step_grass', leaves: 'step_leaves', dirt: 'step_dirt', rock: 'step_rock', wood: 'step_wood', water: 'step_water', metal: 'step_wood', cloth: 'step_dirt' };
const HOOVES = new Set(['deer', 'boar', 'centaur', 'unicorn']);
// Seconds between beats that one can hear, how fast the recording runs, how loud it is.
const WINGS = { bat: [0.42, 1.55, 0.3], owl: [1.5, 0.62, 0.3], pheasant: [0.46, 1.05, 0.9] };
const ALOFT = new Set(['fly', 'hunt', 'circle', 'steal']);

export class Steps {
  constructor(game) {
    this.game = game;
    this.gone = new Map(); // metres since the last step
    this.t = 0;
    this.winded = 0; // seconds of running
    this.puff = 0;
    this.work = new Map(); // seconds until the next sound of somebody's work
    this.states = new Map();
  }

  update(dt) {
    const { game } = this;
    for (const p of game.mirror.players) {
      if (!p?.last?.online || p.last.state !== 'up') continue;
      this.walk(dt, p, p.index === game.index);
      this.busy(dt, p, p.index === game.index);
    }
    for (const a of game.mirror.animals.values()) {
      this.startle(a);
      this.trot(dt, a);
    }
    this.breathe(dt);
  }

  // Whoever runs for long has to breathe for it.
  breathe(dt) {
    const { predictor } = this.game.client;
    const runs = this.game.how === 'up' && predictor.body.sprinting;
    this.winded = Math.max(0, Math.min(11, this.winded + (runs ? dt : -dt * 1.7)));
    this.puff -= dt;
    if (this.winded < 5.5 || this.puff > 0) return;
    this.puff = 1.75 - this.winded * 0.05;
    this.game.sound.play('breath', { gain: (this.winded - 4) * 0.13 });
  }

  // Cutting and helping up is work for the hands.
  busy(dt, p, own) {
    const { progress, held } = p.last;
    if (!progress || held?.endsWith('_meat')) return this.work.delete(p.index);
    const left = (this.work.get(p.index) ?? 0.15) - dt;
    this.work.set(p.index, left);
    if (left > 0) return undefined;
    this.work.set(p.index, 0.42 + Math.random() * 0.2);
    const s = this.game.campers.at(p.index);
    this.game.sound.play(held === 'bayonet' && Math.random() < 0.7 ? 'stab' : 'cloth', { at: own ? null : s, gain: 0.45, rate: 0.85 });
    return undefined;
  }

  flap(dt, a) {
    const [every, rate, gain] = WINGS[a.type];
    const left = (this.gone.get(a.id) ?? 0) - dt;
    this.gone.set(a.id, left > 0 ? left : every);
    if (left <= 0) this.game.sound.play('wings', { at: a, rate, gain });
  }

  // An animal that jumps up takes half a bush with it.
  startle(a) {
    const old = this.states.get(a.id);
    if (old === a.state) return;
    this.states.set(a.id, a.state);
    if (this.states.size > 300) this.states.clear();
    if (!old || a.gone || (a.state !== 'flee' && a.state !== 'charge') || ANIMALS[a.type].mass < 2) return;
    this.game.sound.play('bush', { at: a, gain: Math.min(1, 0.4 + ANIMALS[a.type].mass / 90) });
  }

  walk(dt, p, own) {
    const { game } = this;
    const s = game.campers.at(p.index);
    const { crouch, ground, swim, sprint } = s.pose;
    const key = p.index + 1;
    if (swim) return this.swim(dt, key, s, own);
    if (!ground || s.speed < 0.5) return;
    const far = (this.gone.get(key) ?? 0) + s.speed * dt;
    const stride = crouch ? STRIDE.crouch : (own ? game.client.predictor.body.sprinting : sprint) ? STRIDE.sprint : STRIDE.walk;
    if (far < stride) return this.gone.set(key, far);
    this.gone.set(key, 0);
    this.step(s, own, crouch ? 0.28 : stride === STRIDE.sprint ? 1 : 0.62, stride === STRIDE.sprint);
    return undefined;
  }

  step(at, own, loud, dusty) {
    const { game } = this;
    const { x, y, z } = at;
    const depth = game.world.waterDepth(x, z);
    const mat = depth > 0.08 ? 'water' : game.world.surfaceAt(x, z, y + 0.1);
    // Not inside the own head, but down there where the feet are.
    game.sound.play(SOUND[mat] ?? 'step_dirt', { at: own ? null : { x, y, z }, gain: loud * (own ? 0.55 : 1) });
    // Off the paths there is always something to brush against or to step on.
    if ((mat === 'leaves' || mat === 'grass') && Math.random() < 0.13) game.sound.play(Math.random() < 0.6 ? 'bush' : 'bush_twig', { at: own ? null : at, gain: loud * 0.4 });
    if (mat === 'water') game.bursts.splash(x, y + depth, z, 0.3 * loud);
    else if (dusty && !own) game.bursts.dust(x, y + 0.04, z, 2, { mat, size: 0.16, power: 0.6 });
  }

  swim(dt, key, s, own) {
    const far = (this.gone.get(key) ?? 0) + (s.speed + 0.4) * dt;
    if (far < 1.7) return this.gone.set(key, far);
    this.gone.set(key, 0);
    const level = s.y + this.game.world.waterDepth(s.x, s.z);
    this.game.sound.play('swim', { at: own ? null : s, gain: 0.7 });
    if (!own) this.game.bursts.splash(s.x, level, s.z, 0.25);
    return undefined;
  }

  land(at, speed, mat) {
    const { game } = this;
    const depth = game.world.waterDepth(at.x, at.z);
    if (depth > 0.3) {
      game.sound.play('splash', { gain: Math.min(1, speed / 9) });
      return game.bursts.splash(at.x, at.y + depth, at.z, Math.min(1.4, speed / 7));
    }
    game.sound.play(SOUND[mat] ?? 'step_dirt', { gain: Math.min(1.3, 0.4 + speed * 0.07) });
    if (speed > 5) game.bursts.dust(at.x, at.y + 0.05, at.z, 5, { mat, size: 0.24 });
    return undefined;
  }

  trot(dt, a) {
    if (a.gone || a.speed < 0.8) return;
    const { x, z } = this.game.stage.camera.position;
    const d = Math.hypot(a.x - x, a.z - z);
    if (d > 38) return;
    if (WINGS[a.type] && ALOFT.has(a.state)) return this.flap(dt, a);
    const far = (this.gone.get(a.id) ?? 0) + a.speed * dt;
    const stride = 0.9 + ANIMALS[a.type].body[2] * a.size * 1.2 + a.speed * 0.13;
    if (far < stride) return this.gone.set(a.id, far);
    this.gone.set(a.id, 0);
    const heavy = ANIMALS[a.type].mass;
    if (a.type === 'frog') return this.game.sound.play('frog_hop', { at: a, gain: 0.8 });
    if (heavy < 1) return undefined;
    this.game.sound.play(HOOVES.has(a.type) ? 'hoof' : 'step_leaves', { at: a, gain: Math.min(1, 0.25 + heavy / 90) * Math.min(1, a.speed / 5) });
    if (a.speed > 5 && d < 26) this.game.bursts.dust(a.x, a.y + 0.05, a.z, 2, { size: 0.18, mat: 'leaves' });
    return undefined;
  }
}
