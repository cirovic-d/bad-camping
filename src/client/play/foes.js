import { STR } from '../../data/strings.js';

// What creatures do, as sights and sounds. Part of the table in events.js.

const at = (d) => ({ x: d.x, y: d.y, z: d.z });

// The noise that belongs to a warning. Learning these is half of every fight.
const WARNINGS = {
  rabbit: { dig: 'lucky_dig', tremble: 'lucky_rumble', crouch: 'lucky_thump', kickup: 'lucky_squeal', shake: 'lucky_rattle' },
  frog: { gape: 'croak_inhale', swell: 'croak_swell', crouch: 'croak_call' },
  deer: { paw: 'crown_paw', lower: 'crown_snort', rear: 'crown_snort', call: 'crown_call' },
  bear: { swipeup: 'rotgut_growl', lift: 'rotgut_grunt', push: 'rotgut_grunt', snort: 'rotgut_growl', heave: 'rotgut_gurgle' },
  owl: { eyes: 'quiet_eyes', inhale: 'quiet_inhale', ruffle: 'quiet_ruffle' },
  rade: { rummage: 'rade_rummage', gather: 'rade_laugh', reach: 'rade_stretch', swipeup: 'rade_laugh', dig: 'lucky_dig', tremble: 'lucky_rumble', crouch: 'rade_laugh', paw: 'crown_paw', eyes: 'quiet_eyes' },
};
const VOICE = { rabbit: 'lucky_scream', frog: 'croak_call', deer: 'crown_call', bear: 'rotgut_roar', owl: 'quiet_screech', rade: 'rade_scream' };

export const FOE_EVENTS = {
  bossUp(g, d) {
    g.sound.play(VOICE[d.type], { at: at(d), gain: 1.1 });
    g.eye.shakeFrom(d.x, d.z, 0.7, 60);
    g.bursts.leaves(d.x, d.y + 0.5, d.z, 40, 3, 3);
    g.bursts.soil(d.x, d.y, d.z, 26, 1.3, 1.4);
    g.talk.away = d.type === 'rade';
  },
  warn(g, d) {
    const name = WARNINGS[d.type]?.[d.act];
    if (name) g.sound.play(name, { at: at(d) });
  },
  phase(g, d) {
    g.sound.play(VOICE[d.type], { at: at(d), rate: 0.86, gain: 1.15 });
    g.eye.shakeFrom(d.x, d.z, 0.9, 60);
    g.bursts.gore(d.x, d.y + 1.6, d.z, 34, { strange: true, power: 1.8 });
  },
  bossDown(g, d) {
    g.sound.play(VOICE[d.type], { at: at(d), rate: 0.62, gain: 1.2 });
    g.sound.play('foe_dies', { at: at(d) });
    g.eye.shakeFrom(d.x, d.z, 1, 70);
    g.bursts.gore(d.x, d.y + 1.5, d.z, 60, { strange: true, power: 2.4 });
  },
  bossGone(g, d) {
    g.bursts.leaves(d.x, d.y + 0.5, d.z, 60, 2.6, 3.4);
    g.sound.play('vanish', { at: at(d) });
    g.talk.away = false;
  },

  bossShot(g, d) {
    g.foe.shots.add(d);
    g.sound.play(d.k === 'log' ? 'throw_big' : d.k === 'goo' ? 'spit' : 'throw', { at: at(d) });
  },
  bossShotEnd(g, d) {
    g.foe.shots.end(d);
    g.sound.play(d.k === 'log' ? 'log_lands' : d.k === 'goo' ? 'splat' : 'thud', { at: at(d) });
    if (d.k === 'log') g.eye.shakeFrom(d.x, d.z, 0.5, 18);
  },
  zone(g, d) {
    g.foe.puddles.add(d);
    g.sound.play('splat', { at: { x: d.x, y: g.world.height(d.x, d.z), z: d.z } });
  },

  slam(g, d) {
    g.sound.play('slam', { at: at(d) });
    g.eye.shakeFrom(d.x, d.z, 0.9, 32);
    g.bursts.soil(d.x, d.y, d.z, 28, 1.2, 1.8);
    g.bursts.ring(d.x, d.y + 0.15, d.z, 26, 9);
  },
  burst(g, d) {
    g.sound.play('burst', { at: at(d) });
    g.eye.shakeFrom(d.x, d.z, 1, 30);
    g.bursts.soil(d.x, d.y, d.z, 60, 1.7, 1.3);
    g.bursts.dust(d.x, d.y + 0.4, d.z, 14, { mat: 'dirt', size: 0.7, power: 2 });
  },
  swing(g, d) {
    g.foe.strike();
    g.sound.play('swing_big', { at: at(d) });
  },
  charge(g, d) {
    g.sound.play(d.type === 'bear' ? 'rotgut_roar' : 'crown_charge', { at: at(d) });
    g.bursts.dust(d.x, d.y + 0.2, d.z, 12, { size: 0.5, power: 1.6 });
  },
  antlersStick(g, d) {
    const x = d.x - Math.sin(d.yaw) * 1.6;
    const z = d.z - Math.cos(d.yaw) * 1.6;
    g.sound.play('antlers_stick', { at: at(d) });
    g.eye.shakeFrom(d.x, d.z, 0.8, 30);
    g.bursts.chips(x, d.y + 2.2, z, 0, 0.6, 0, 'wood', 26);
    g.bursts.leaves(x, d.y + 5, z, 40, 2.4, 0.4);
  },
  ghosts: (g, d) => g.sound.play('ghosts', { at: at(d) }),
  ghostGone(g, d) {
    g.foe.ghosts.gone(d);
    g.sound.play('ghost_gone', { at: at(d) });
  },

  // ---- Mother Croak

  tongue(g, d) {
    g.foe.lash(d.len, d.hit);
    g.sound.play('tongue', { at: g.foe.head() });
  },
  gulp: (g, d) => g.sound.play('gulp', { at: at(d) }),
  swallowed(g, d) {
    g.sound.play('gulp', { at: d.p === g.index ? null : g.foe.head() });
    if (d.p === g.index) g.eye.shake(1);
    if (d.p === g.index) g.ui.note(STR.hud.inside, 6);
  },
  freed(g, d) {
    const p = g.campers.at(d.p);
    g.bursts.goo(p.x, p.y + 0.6, p.z, 40);
    g.sound.play('splat', { at: d.p === g.index ? null : p });
    if (d.p === g.index) g.eye.jump();
  },
  sacPop(g, d) {
    g.bursts.goo(d.x, d.y + 0.4, d.z, 50);
    g.sound.play('sac_pop', { at: at(d) });
  },
  croak(g, d) {
    g.sound.play('croak_blast', { at: at(d) });
    g.eye.shakeFrom(d.x, d.z, 1, 34);
    g.bursts.ring(d.x, d.y + 0.5, d.z, 34, 14, '#cfeee4');
  },

  // ---- Rotgut

  roar(g, d) {
    g.sound.play('rotgut_roar', { at: at(d) });
    g.eye.shakeFrom(d.x, d.z, 0.8, 50);
  },
  munch(g, d) {
    g.sound.play('munch', { at: at(d) });
    g.bursts.gore(d.x, d.y + 1.6, d.z, 8);
  },

  // ---- The Quiet

  lanternOut(g, d) {
    const p = g.campers.at(d.p);
    g.sound.play('lantern_out', { at: d.p === g.index ? null : p });
  },
  dive: (g, d) => g.sound.play('quiet_dive', { at: at(d) }),
  screech(g, d) {
    g.sound.play('quiet_screech', { at: at(d) });
    g.eye.shakeFrom(d.x, d.z, 1, 40);
    g.bursts.ring(d.x, d.y + 1, d.z, 30, 13, '#d8e8e0');
  },

  // ---- the last evening

  laid(g) {
    g.sound.play('laid', { at: g.talk.mouth() });
  },
  glove(g) {
    g.hut.gloveOff();
    g.sound.play('glove', { at: g.talk.mouth() });
  },
  radeGone(g, d) {
    g.bursts.leaves(d.x, d.y + 1, d.z, 70, 1.4, 3);
    g.sound.play('vanish', { at: at(d) });
    g.talk.away = false;
  },
  ending: (g, d) => g.finish(d.which, d.stats),
  endingOver: (g) => g.carryOn(),
};
