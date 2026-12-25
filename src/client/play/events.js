import { STR, fill } from '../../data/strings.js';
import { ITEMS } from '../../data/items.js';
import { ANIMALS } from '../../data/animals.js';
import { WEAPONS, kin } from '../../data/weapons.js';
import { PLACES } from '../../data/map.js';
import { dirX, dirZ } from '../../sim/math.js';
import { tellStory } from '../../sim/riddles.js';
import { FOE_EVENTS } from './foes.js';

// What the rules say happened, turned into sights, sounds and words. One entry per event of
// the simulation. g is the Game.

const FEATHERS = { pheasant: ['#a8542f', '#c98a3c', '#3f5f49'], owl: ['#8a7358', '#cdb691', '#5c4a3a'], bat: ['#4a3a4a', '#6a4a52'] };
const me = (g, d) => d.p === g.index;
const at = (d) => ({ x: d.x, y: d.y, z: d.z });
const bodyOf = (g, i, up = 1) => {
  const s = g.campers.at(i);
  return { x: s.x, y: s.y + up, z: s.z };
};

export const EVENTS = {
  ...FOE_EVENTS,

  // ---- people

  joined: (g, d) => d.p !== g.index && g.ui.note(fill(STR.say.joined, { name: d.name })),
  back: (g, d) => g.ui.note(d.p === g.index ? STR.say.welcomeBack : fill(STR.say.back, { name: d.name })),
  leftGame: (g, d) => g.ui.note(fill(STR.say.left, { name: d.name })),
  warp(g) {
    g.controls.yaw = g.me.last.yaw;
    g.controls.pitch = 0;
    g.eye.jump();
  },
  hurt(g, d) {
    const where = bodyOf(g, d.p, 1.1);
    g.crowd.flash(d.p);
    if (d.by !== 'fall') g.bursts.gore(where.x, where.y, where.z, Math.min(12, 3 + d.n / 4));
    g.sound.play('pain', { at: me(g, d) ? null : where, gain: Math.min(1, 0.4 + d.n / 40) });
    if (!me(g, d)) return;
    g.eye.shake(Math.min(0.8, 0.2 + d.n / 45));
    g.eye.kick(-d.n * 0.08);
    g.ui.hurtFrom(d.x === null || d.x === undefined ? null : Math.atan2(-(d.x - g.feet.x), -(d.z - g.feet.z)) - g.controls.yaw, d.n);
    g.mood.hurt = Math.min(1, g.mood.hurt + 0.25 + d.n / 60);
  },
  tumble(g, d) {
    g.sound.play('tumble', { at: me(g, d) ? null : bodyOf(g, d.p) });
    g.crowd.fright(d.p);
    if (me(g, d)) g.eye.shake(0.6);
  },
  down(g, d) {
    g.sound.play('down', { at: me(g, d) ? null : bodyOf(g, d.p) });
    if (me(g, d)) g.eye.shake(0.5);
  },
  died: (g, d) => g.sound.play('died', { at: me(g, d) ? null : bodyOf(g, d.p, 0.4) }),
  stand(g, d) {
    g.sound.play('cloth', { at: me(g, d) ? null : bodyOf(g, d.p) });
    if (me(g, d)) g.eye.jump();
  },
  revived(g, d) {
    const where = bodyOf(g, d.p, 0.5);
    g.camp.crackle(30);
    g.sound.play('gasp', { at: me(g, d) ? null : where });
    for (let i = 0; i < 14; i++) g.bursts.ember(where.x, where.y, where.z);
  },
  bonk(g, d) {
    const where = bodyOf(g, d.p, 1.3);
    g.sound.play(soundOf(d.type), { at: me(g, d) ? null : where });
    g.sound.play('bonk', { at: me(g, d) ? null : where, gain: 0.5 + d.v * 0.5 });
    g.bursts.dust(where.x, where.y, where.z, 5, { size: 0.2 });
    g.crowd.stagger(d.p, d.dx, d.dz, d.v);
    if (me(g, d)) g.eye.stagger(d.dx, d.dz, g.controls.yaw, d.v);
  },
  bed(g, d) {
    g.sound.play('cloth', { at: me(g, d) ? null : bodyOf(g, d.p) });
    if (me(g, d)) g.bedIn = nearestTent(g, d.p);
  },
  fallAsleep(g) {
    g.curtain = 1;
    g.sound.play('yawn');
    g.ambience.farCall(1.1);
  },
  wake: (g) => dawn(g),
  wipeWake(g, d) {
    dawn(g);
    if (d.lost) g.ui.note(STR.hud.wipedLoss, 5);
  },
  wiped(g) {
    g.curtain = 1;
    g.ui.note(STR.hud.wiped, 6);
  },
  morning(g, d) {
    g.omens.show(d.day);
    g.ui.title(`${STR.hud.day} ${d.day}`);
    g.sound.play('morning');
  },
  lantern: (g, d) => g.sound.play('lantern', { at: me(g, d) ? null : bodyOf(g, d.p) }),
  notice: (g, d) => g.ui.note(STR.say[d.key] ?? STR.act[d.key], d.key === 'cantSleep' ? 6 : 3.5),

  // ---- hands

  picked(g, d) {
    const own = me(g, d);
    const n = d.n > 1 ? ` × ${d.n}` : '';
    g.sound.play(ITEMS[d.type].size === 'small' ? 'pick_small' : 'pick', { at: own ? null : at(d) });
    if (own) g.ui.word(`${STR.items[d.type]}${n}`, d.x, d.y + 0.35, d.z, { kind: 'got' });
    g.things.pickUp(d.type, '', d.x, d.y, d.z, (out) => (own ? out.set(g.feet.x - Math.sin(g.controls.yaw) * 0.4, g.feet.y + 1.05, g.feet.z - Math.cos(g.controls.yaw) * 0.4) : out.copy(bodyOf(g, d.p))));
  },
  noRoom: (g) => g.ui.refuse(STR.act.noRoom),
  lift: (g, d) => g.sound.play('lift', { at: me(g, d) ? null : bodyOf(g, d.p) }),
  dropped: (g, d) => g.sound.play('drop', { at: me(g, d) ? null : bodyOf(g, d.p) }),
  threw(g, d) {
    g.sound.play('throw', { at: me(g, d) ? null : bodyOf(g, d.p, 1.4) });
    g.crowd.act(d.p, 'threw');
  },
  moved: (g) => g.sound.play('move', { gain: 0.8 }),
  toot(g, d) {
    g.sound.play(d.s ?? 'thud', { at: me(g, d) ? null : at(d) });
    g.crowd.act(d.p, 'stabbed');
    if (me(g, d)) g.hands.threw();
  },
  eat: (g, d) => g.sound.play('chew', { at: me(g, d) ? null : bodyOf(g, d.p, 1.4) }),
  ate: (g, d) => g.sound.play('swallow', { at: me(g, d) ? null : bodyOf(g, d.p, 1.4) }),
  bump(g, d) {
    const thing = g.mirror.things.get(d.id);
    const name = thing?.kind === 'item' ? soundOf(thing.stack.type) : 'thud';
    g.sound.play(name, { at: at(d), gain: 0.25 + d.v * 0.85 });
    if (d.v > 0.45) g.bursts.dust(d.x, d.y, d.z, 3, { mat: g.world.surfaceAt(d.x, d.z, d.y) });
  },
  splash(g, d) {
    g.bursts.splash(d.x, d.y, d.z, d.v);
    g.sound.play(d.v > 0.5 ? 'splash' : 'splash_small', { at: at(d) });
  },

  // ---- weapons

  shot(g, d) {
    if (me(g, d)) return;
    const from = bodyOf(g, d.p, 1.42);
    const c = Math.cos(d.pitch);
    const way = { x: dirX(d.yaw) * c, y: Math.sin(d.pitch), z: dirZ(d.yaw) * c };
    const muzzle = { x: from.x + way.x * 0.7, y: from.y + way.y * 0.7, z: from.z + way.z * 0.7 };
    g.gunfire.muzzleFlash(muzzle, way, d.w === 'shotgun' ? 1.7 : 1.1);
    g.sound.play(`shot_${kin(d.w)}`, { at: muzzle });
    g.crowd.act(d.p, 'shot', WEAPONS[d.w].recoil);
    const marks = d.at.length ? d.at : [[from.x + way.x * 90, from.y + way.y * 90, from.z + way.z * 90, '']];
    for (const [x, y, z, mat] of marks) {
      g.tracers.add(muzzle.x, muzzle.y, muzzle.z, x, y, z);
      if (mat && mat !== 'flesh') g.bursts.chips(x, y, z, -way.x, 0.6, -way.z, mat, 4);
    }
  },
  reload: (g, d) => !me(g, d) && g.sound.play(`reload_${kin(d.w)}`, { at: bodyOf(g, d.p) }),
  empty: (g, d) => !me(g, d) && g.sound.play('empty', { at: bodyOf(g, d.p) }),
  stab(g, d) {
    if (me(g, d)) return;
    g.crowd.act(d.p, 'stabbed');
    g.sound.play('swing', { at: bodyOf(g, d.p, 1.3) });
  },
  cut(g, d) {
    if (d.mat === 'flesh') return g.sound.play('stab', { at: at(d) });
    g.gunfire.impact(d.x, d.y, d.z, 0, 0.6, 0, d.mat);
    if (me(g, d)) g.eye.kick(0.6);
    return undefined;
  },
  hit(g, d) {
    const strange = g.mirror.boss?.id === d.id;
    g.bursts.gore(d.x, d.y, d.z, Math.min(16, 4 + d.n / 7), { strange });
    g.animals.hit(d.id);
    g.foe.hit(d.id, d.crit);
    g.sound.play(d.crit ? 'hit_crit' : 'hit_flesh', { at: at(d) });
    if (!d.last) g.voices.hurt(d.id, at(d));
    if (d.by === g.index) g.ui.word(String(d.n), d.x, d.y + 0.25, d.z, { kind: d.crit ? 'crit' : 'hurt' });
  },

  // ---- animals

  killed(g, d) {
    const a = ANIMALS[d.type];
    const y = d.y + a.body[0];
    g.bursts.gore(d.x, y, d.z, Math.min(22, 7 + a.mass / 6), { power: 1.2 });
    if (FEATHERS[d.type]) g.bursts.feathers(d.x, y, d.z, 14, FEATHERS[d.type]);
    g.voices.die(d.type, { x: d.x, y, z: d.z });
  },
  harvested(g, d) {
    g.bursts.gore(d.x, d.y + 0.15, d.z, 14, { power: 0.8 });
    if (FEATHERS[d.type]) g.bursts.feathers(d.x, d.y + 0.2, d.z, 12, FEATHERS[d.type]);
    g.sound.play('harvest', { at: at(d) });
  },
  flush(g, d) {
    g.bursts.leaves(d.x, d.y + 0.2, d.z, 9);
    g.sound.play('flush', { at: at(d) });
  },
  stolen: (g, d) => g.sound.play('fox_steal', { at: at(d) }),
  bark: (g, d) => g.sound.play('deer_bark', { at: at(d) }),
  snort: (g, d) => g.sound.play('snort', { at: at(d) }),
  growl: (g, d) => g.sound.play('growl', { at: at(d) }),
  bite(g, d) {
    const a = g.mirror.animals.get(d.id);
    if (a) g.sound.play('bite', { at: a });
  },
  howl: (g, d) => g.sound.play('howl', { at: at(d) }),
  hoot: (g, d) => g.sound.play('hoot', { at: at(d) }),
  neigh: (g, d) => g.sound.play('neigh', { at: at(d) }),
  challenge: (g, d) => g.sound.play('challenge', { at: at(d) }),
  fed: (g, d) => g.sound.play('munch', { at: at(d) }),
  vanish(g, d) {
    g.bursts.leaves(d.x, d.y + 0.5, d.z, 26, 1.2, 2.4);
    g.sound.play('vanish', { at: at(d) });
  },
  legend: (g, d) => g.sound.play('legend', { at: at(d) }),
  dug(g, d) {
    g.bursts.dust(d.x, d.y + 0.1, d.z, 7, { mat: 'dirt', size: 0.3 });
    g.sound.play('dig', { at: at(d) });
  },

  // ---- camp

  grillOn: (g) => g.sound.play('sizzle_on', { at: g.camp.at }),
  grillOff: (g) => g.sound.play('pick', { at: g.camp.at }),
  grillTurn: (g, d) => g.sound.play(d.st === 'burnt' ? 'burnt' : 'sizzle_on', { at: g.camp.at, gain: 0.6 }),
  fireLit(g) {
    g.camp.crackle(26);
    g.sound.play('fire_lit', { at: g.camp.at });
  },
  fireOut: (g) => g.sound.play('fire_out', { at: g.camp.at }),
  trophy(g, d) {
    g.camp.showTrophies(g.state.trophies?.hung ?? {}, d.id);
    g.sound.play('trophy', { at: g.camp.at });
    g.ui.note(STR.say.rootWithers, 5);
  },
  roadClear: (g) => g.ui.note(STR.say.roadClear, 6),
  page: (g) => {
    g.ui.note(STR.say.gotPage, 4);
    g.sound.play('page');
  },
  baitStep(g, d) {
    g.sound.play('hum', { at: at(d), rate: 0.8 + d.v * 0.35, gain: 0.4 + d.v * 0.6 });
    for (let i = 0; i < 6; i++) g.bursts.dust(d.x, d.y + 0.1, d.z, 1, { size: 0.12, color: '#d8d2c2' });
    if (d.full) g.bursts.leaves(d.x, d.y + 0.3, d.z, 16, 1.6, 0.8);
  },
  treeFalls(g, d) {
    const tree = g.world.trees[d.id];
    g.falls.add(tree, d.yaw);
    g.sound.play('tree_fall', { at: tree });
    g.eye.shakeFrom(tree.x, tree.z, 0.4, 26);
  },

  // ---- Uncle Rade

  say(g, d) {
    const lines = d.path.split('.').reduce((o, k) => o?.[k], STR.vendor);
    const line = Array.isArray(lines) ? lines[d.i ?? 0] : lines;
    if (line) g.talk.say([line]);
  },
  story(g, d) {
    const riddle = g.state.journal?.told.find((r) => r.id === d.id);
    if (!riddle) return;
    const intro = STR.vendor[d.fresh ? 'storyIntro' : 'storyAgain'][d.intro];
    g.talk.say([intro, ...sentences(tellStory(riddle).text)], true);
    if (d.fresh) g.ui.journalGrew();
  },
  // His own book, after he is gone. One new page every time somebody opens it.
  book(g, d) {
    if (d.id) g.ui.note(STR.say.gotPage, 4);
    if (!me(g, d)) return;
    const at = g.state.journal?.told.findIndex((r) => r.id === d.id) ?? -1;
    if (at >= 0) g.ui.journalAt = at;
    g.open('journal');
  },
  hutOpens: (g) => {
    g.sound.play('door_open', { at: doorOf(g) });
    g.sound.play('bell', { at: doorOf(g), delay: 0.5 });
  },
  hutShuts: (g) => g.sound.play('door_shut', { at: doorOf(g) }),
  inspect: (g, d) => g.hut.inspect(d.id),
  sold(g, d) {
    g.hut.sold();
    const stack = ITEMS[d.type] ? d.type : null;
    if (stack) g.things.pickUp(d.type, '', d.x, d.y, d.z, (out) => g.hut.pose.glove(out));
    g.bursts.coins(d.x, d.y + 0.1, d.z, 3 + d.price / 8);
    g.sound.play(d.price > 40 ? 'coins_many' : 'coins', { at: at(d) });
    g.ui.word(`+$${d.price}`, d.x, d.y + 0.35, d.z, { kind: 'money' });
  },
  vendorHit(g) {
    g.hut.hit();
    g.sound.play('vendor_ouch', { at: g.talk.mouth() });
  },
  bought(g, d) {
    g.sound.play('coins', { at: me(g, d) ? null : bodyOf(g, d.p) });
    g.sound.play(d.id === 'sharpen' ? 'sharpen' : d.id.startsWith('ammo') ? 'ammo' : 'pick', { at: me(g, d) ? null : bodyOf(g, d.p), delay: 0.12 });
    if (me(g, d)) g.ui.bought(d.id);
  },
  noSale(g, d) {
    g.ui.refuse(STR.act[d.why] ?? '');
  },
};

const doorOf = ({ world: { door } }) => ({ x: door.x, y: door.y0 + 1, z: door.z });

function dawn(g) {
  g.curtain = 0;
  g.mood.black = 1;
  g.sudden = true;
  g.bedIn = null;
}

function nearestTent(g) {
  const { x, z } = g.me.last;
  let best = 0;
  g.world.tents.forEach((t, i) => {
    const b = g.world.tents[best];
    if (Math.hypot(t.x - x, t.z - z) < Math.hypot(b.x - x, b.z - z)) best = i;
  });
  return best;
}

// Every item names the kind of noise it makes. See `sound` in data/items.js.
const soundOf = (type) => ITEMS[type]?.sound ?? 'thud';
// A story is told a sentence or two at a time, so that the subtitles keep pace.
function sentences(text) {
  const out = [];
  for (const part of text.match(/[^.!?]+[.!?]+["']?\s*/g) ?? [text]) {
    if (out.length && out[out.length - 1].length + part.length < 84) out[out.length - 1] += part;
    else out.push(part);
  }
  return out.map((s) => s.trim());
}

// ---- slowly changing state

const STATE = {
  players(g, list) {
    g.crowd.setLooks(list, g.index);
    g.land.scenery.showTents(list.length);
    if (list[g.index]) g.hands.setLook(list[g.index].look);
  },
  rules(g, { mods }) {
    for (const view of [g.crowd, g.animals, g.things, g.foe, g.hut]) view.mods = mods;
  },
  time(g, t, old) {
    if (!old) g.omens.show(t.day);
  },
  trophies(g, t, old) {
    g.land.scenery.showRoad(t.n);
    if (!old) g.camp.showTrophies(t.hung);
    if (t.film && !g.film) g.startFilm(t.film);
    else if (!t.film && g.film) g.endFilm();
  },
  grill: (g, grill) => g.camp.setGrill(grill),
  trees(g, ids) {
    g.land.setTreesDown(ids);
    g.falls.keep(ids);
  },
  money: (g, money, old) => g.ui.money(money, old),
  journal: (g) => g.ui.changed('journal'),
};

export function onState(g, key, value, old) {
  STATE[key]?.(g, value, old);
  if (key.startsWith('box:')) g.ui.changed(key);
}

export const nearCamp = (x, z, r) => Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z) < r;
