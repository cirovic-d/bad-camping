import { STR, fill } from '../data/strings.js';
import { gunStats } from '../data/weapons.js';
import { ITEMS } from '../data/items.js';
import { describe } from '../client/play/reach.js';
import { keyName } from '../client/settings.js';
import { clamp01 } from '../client/anim/ease.js';
import { clear, curve, el, money } from './dom.js';
import { icon, shapeOf } from './icons.js';
import { ActHints, keyCap } from './hints.js';
import { onScreen } from './floating.js';

// Health, pockets, bullets, money and the clock, and whatever hangs around the middle of
// the screen. Everything is only touched when it changes.

const KNIFE = 6;
const RING = 2 * Math.PI * 40;

export class Hud {
  constructor(root, settings, stickers) {
    this.settings = settings;
    this.stickers = stickers;
    this.acts = new ActHints(settings);
    this.node = el('div.hud');
    root.append(this.node);
    this.was = {};
    this.build();
    this.slotKeys = [];
    this.nameT = 0;
  }

  part(cls, html = '') {
    const node = el(`div.${cls}`, { html });
    this.node.append(node);
    return node;
  }

  build() {
    this.scope = this.part('scope.gone', SCOPE);
    this.clock = this.part('hud-clock.chalk', `<div><span></span><b></b></div><div class="day"></div>`);
    this.money = this.part('hud-money.chalk', `${icon('coin')}<span></span>`);
    this.health = this.part('hud-health.chalk', `<div class="hearts"><svg class="empty" viewBox="0 0 24 24"><path d="${shapeOf('heart')}"/></svg><svg class="full" viewBox="0 0 24 24"><path d="${shapeOf('heart')}"/></svg></div><span></span>`);
    this.mic = this.part('hud-mic.chalk');
    this.pockets = this.part('pockets.chalk');
    this.slots = Array.from({ length: 7 }, (_, i) => {
      const node = el(i === KNIFE ? 'div.slot.spare' : 'div.slot', { html: `<i></i><img alt="" class="gone"><em></em>` });
      node.dataset.slot = i;
      this.pockets.append(node);
      return { node, tag: node.children[0], img: node.children[1], count: node.children[2] };
    });
    this.name = this.part('pocket-name.chalk');
    this.ammo = this.part('hud-ammo.chalk.gone', '<b></b><span></span><div></div>');
    this.aim = this.part('aim', `<div class="dot"></div><svg class="gone" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" transform="rotate(-90 50 50)" stroke-dasharray="${RING}"/></svg><svg class="hitmark" viewBox="0 0 100 100"><path d="M34 33L43 43M66 34L58 42M33 67L42 58M67 66L58 57"/></svg><div class="no chalk"></div>`);
    [this.dot, this.ring, this.hitmark, this.no] = this.aim.children;
    this.arc = this.ring.firstChild;
    this.find = this.part('find.chalk.gone', '<div><div class="name"></div><div class="note"></div><div class="act"></div></div>');
    this.big = this.part('big.chalk');
    this.notes = this.part('notes.chalk');
    this.subs = this.part('subs.chalk.gone');
    this.state = this.part('state.chalk.gone');
    this.hurts = this.part('hurts', Array.from({ length: 4 }, () => `<svg viewBox="0 0 100 100"><path d="${HURT}"/></svg>`).join(''));
    this.nextHurt = 0;
    this.fps = this.part('fps.chalk.gone');
    this.frames = { n: 0, t: 0 };
  }

  // Sets something only if it is different from last time.
  set(key, value, how) {
    if (this.was[key] === value) return;
    this.was[key] = value;
    how(value);
  }

  // The pictures on the keys must follow the settings.
  relabel() {
    this.slots.forEach((s, i) => (s.tag.textContent = keyName(this.settings.keys[i === KNIFE ? 'knife' : `slot${i + 1}`])));
    this.was = {};
    this.slotKeys = [];
  }

  update(dt, g) {
    const { me } = g;
    const { last } = me;
    this.showClock(g.minutes);
    this.set('money', g.state.money ?? 0, (n) => (this.money.children[1].textContent = Math.round(n)));
    this.showHealth(last, g.maxHp, g.how);
    this.showPockets(dt, g);
    this.showAmmo(g);
    this.showAim(g, last);
    this.showFind(g);
    this.showState(g, last);
    this.showMic(g);
    this.set('scope', !!g.scoped && g.how === 'up', (on) => this.scope.classList.toggle('gone', !on));
    this.countFrames(dt);
  }

  showClock(minutes) {
    const m = ((Math.floor(minutes / 5) * 5) % 1440 + 1440) % 1440;
    this.set('clock', m, () => {
      const two = (n) => String(n).padStart(2, '0');
      this.clock.querySelector('b').textContent = `${two(Math.floor(m / 60))}:${two(m % 60)}`;
      const sun = m >= 360 && m < 1200;
      this.set('sun', sun, () => (this.clock.querySelector('span').innerHTML = icon(sun ? 'sun' : 'moon')));
    });
    this.set('day', Math.floor(minutes / 1440), () => (this.clock.querySelector('.day').textContent = `${STR.hud.day} ${this.day ?? 1}`));
  }

  setDay(day) {
    this.day = day;
    this.was.day = undefined;
  }

  showHealth(last, max, how) {
    this.set('hp', `${last.hp}|${max}`, () => {
      const [, full] = this.health.querySelectorAll('svg');
      const k = clamp01(last.hp / max);
      full.style.clipPath = `inset(${((1 - k) * 88 + 6).toFixed(1)}% 0 0 0)`;
      this.health.children[1].textContent = last.hp;
      this.health.classList.toggle('low', k < 0.35);
    });
    this.set('hpOff', how === 'dead', (off) => this.health.classList.toggle('gone', off));
  }

  showPockets(dt, g) {
    const { slots } = g.pockets;
    const sel = g.controls.sel;
    for (let i = 0; i < 7; i++) {
      const stack = i === KNIFE ? { type: 'bayonet', st: g.state.rules?.golden ? 'golden' : '' } : slots[i];
      const key = `${stack ? `${stack.type}|${stack.st ?? ''}|${stack.up ? 1 : 0}|${stack.n ?? 1}` : ''}|${i === sel}|${g.deeds.carrying}`;
      if (this.slotKeys[i] === key) continue;
      this.slotKeys[i] = key;
      this.drawSlot(this.slots[i], stack, i === sel, g.deeds.carrying);
    }
    const held = slots[sel];
    const name = sel === KNIFE ? STR.items.bayonet : held ? describe(held) : null;
    const text = typeof name === 'string' ? name : name ? `${name.title}|${name.note}` : '';
    this.set('name', `${sel}|${text}`, () => {
      const [title, note] = text.split('|');
      clear(this.name).append(title ?? '', el('small', { text: note ?? '' }));
      this.nameT = text ? 2.4 : 0;
    });
    this.nameT -= dt;
    this.set('nameOn', this.nameT > 0 && !g.found, (on) => (this.name.style.opacity = on ? 1 : 0));
  }

  drawSlot(slot, stack, on, busy) {
    slot.node.classList.toggle('on', on);
    slot.node.classList.toggle('off', busy);
    slot.img.classList.toggle('gone', !stack);
    if (stack) slot.img.src = this.stickers.get(stack);
    slot.count.textContent = stack?.n > 1 ? stack.n : '';
  }

  showAmmo(g) {
    const gun = g.deeds.armed ? g.deeds.held : null;
    const stats = gun ? gunStats(gun) : null;
    this.set('ammo', gun ? `${gun.mag}|${g.pockets.ammo[stats.ammo] ?? 0}|${stats.ammo}` : '', (text) => {
      this.ammo.classList.toggle('gone', !text);
      if (!text) return;
      const [mag, rest, kind] = text.split('|');
      this.ammo.children[0].textContent = mag;
      this.ammo.children[1].textContent = rest;
      this.ammo.children[2].innerHTML = icon(kind);
      this.ammo.classList.toggle('none', mag === '0');
    });
  }

  // A dot, and a ring that fills while something takes time.
  showAim(g, last) {
    const { deeds, how } = g;
    const charge = deeds.power;
    const reload = deeds.reloading ?? 0;
    const k = charge > 0.02 ? charge : last.progress > 0 && !deeds.eating ? last.progress : reload > 0 ? reload : last.progress;
    this.set('ring', Math.round(clamp01(k) * 60), (n) => {
      this.ring.classList.toggle('gone', n === 0);
      this.arc.style.strokeDashoffset = RING * (1 - n / 60);
    });
    this.set('charging', charge > 0.02, (on) => this.ring.classList.toggle('charge', on));
    const show = (how === 'up' || how === 'inside') && !g.scoped && !(g.aiming && g.eye.aim > 0.5) && !g.watchingFriend && !g.film;
    this.set('dot', show, (on) => this.dot.classList.toggle('gone', !on));
  }

  showFind(g) {
    const { found } = g;
    const shown = found && !(g.aiming && g.eye.aim > 0.5);
    this.set('findOn', !!shown, (on) => this.find.classList.toggle('gone', !on));
    if (!shown) return;
    const key = `${found.title}|${found.note}|${found.act}|${found.kind}`;
    this.set('find', key, () => {
      const [name, note, act] = this.find.firstChild.children;
      const verb = STR.act[found.act] ?? '';
      name.textContent = found.title || verb;
      note.textContent = found.note;
      act.innerHTML = this.acts.wants(found.act) ? `${keyCap(this.settings, 'interact')}${verb}` : '';
    });
    const at = onScreen(g.stage.camera, found.x, found.y, found.z);
    const y = Math.max(window.innerHeight * 0.16, Math.min(window.innerHeight * 0.76, at.y));
    this.find.style.transform = `translate(${at.x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }

  // What became of the player, in plain words.
  showState(g, last) {
    const text = this.stateText(g, last);
    this.set('state', text?.join('|') ?? '', () => {
      this.state.classList.toggle('gone', !text);
      if (!text) return;
      const [main, small = '', number = ''] = text;
      clear(this.state).append(main, number ? el('b', { text: number }) : '', el('small', { html: small }));
    });
  }

  stateText(g, last) {
    if (g.film || g.ui.screen) return null;
    const alone = (g.state.players ?? []).filter((p) => p.online).length < 2;
    const key = (action) => keyCap(this.settings, action);
    if (last.state === 'down') {
      const self = alone && last.revives > 0;
      return [self ? '' : STR.hud.downed, self ? fill(STR.hud.downedSolo, { key: key('interact') }) : STR.hud.rescue, String(last.timer)];
    }
    if (last.state === 'dead') {
      if (g.deadFor < 2.5) return null;
      return [g.friend ? `${STR.hud.spectating} ${g.state.players[g.friend.index]?.name}` : '', alone ? STR.hud.deadSolo : STR.hud.dead];
    }
    if (last.state === 'bed') return [STR.hud.inBed, alone ? '' : STR.hud.waitBed];
    if (g.scoped && g.eye.breath > 0.98 && this.settings.hints.breath !== 9) return ['', fill(STR.hud.breath, { key: key('sprint') })];
    return null;
  }

  showMic(g) {
    const { voice, settings } = this.game ?? g;
    const on = voice.state === 'on';
    const mode = !on || (g.state.players?.length ?? 1) < 2 ? '' : settings.muted ? 'mute' : voice.heard > 0.08 ? 'waves' : '';
    this.set('mic', mode, () => (this.mic.innerHTML = mode ? `${icon(mode === 'waves' ? 'mic' : 'mute')}${mode === 'waves' ? icon('waves') : ''}` : ''));
  }

  countFrames(dt) {
    const { frames } = this;
    this.set('fpsOn', !!this.settings.showFps, (on) => this.fps.classList.toggle('gone', !on));
    frames.n++;
    frames.t += dt;
    if (frames.t < 0.5) return;
    if (this.settings.showFps) this.fps.textContent = `${Math.round(frames.n / frames.t)} fps`;
    frames.n = frames.t = 0;
  }

  // ---- moments

  note(text, seconds = 4) {
    if (!text) return;
    const p = el('p', { text });
    this.notes.append(p);
    while (this.notes.children.length > 5) this.notes.firstChild.remove();
    setTimeout(() => (p.style.opacity = 0), seconds * 1000);
    setTimeout(() => p.remove(), seconds * 1000 + 600);
  }

  title(text) {
    this.big.textContent = text;
    replay(this.big, 'show');
  }

  refuse(text) {
    this.no.textContent = text;
    replay(this.no, 'show');
  }

  hit() {
    replay(this.hitmark, 'show');
  }

  // angle: where it came from, 0 is straight ahead, to the left is positive. null: from nowhere.
  hurtFrom(angle, n) {
    const svg = this.hurts.children[this.nextHurt];
    this.nextHurt = (this.nextHurt + 1) % 4;
    if (angle === null) return;
    svg.style.transform = `rotate(${(-angle * 180) / Math.PI}deg) scale(${1 + Math.min(0.25, n / 200)})`;
    replay(svg, 'show');
  }

  subtitle(line) {
    const on = !!line && this.settings.subtitles;
    this.subs.classList.toggle('gone', !on);
    if (on) this.subs.textContent = line;
  }

  popMoney(now, old) {
    if (old === undefined || now === old) return;
    replay(this.money, 'pop');
  }

  show(yes) {
    this.node.classList.toggle('gone', !yes);
  }

  reset() {
    this.was = {};
    this.slotKeys = [];
    clear(this.notes);
    this.subtitle(null);
    this.big.classList.remove('show');
    this.relabel();
  }
}

export function replay(node, cls) {
  node.classList.remove(cls);
  void node.getBoundingClientRect();
  node.classList.add(cls);
}

export const priceTag = (stack) => (ITEMS[stack.type] ? describe(stack) : { title: STR.items.bayonet, note: '' });
export const cash = money;

// Two torn red strokes above the middle, turned toward whatever hurt.
const HURT = 'M27 19L38 13L50 11L63 13L74 20L70 21L61 17L50 15.4L39 17L31 21Z';

// Looking through a scope: a crooked black frame and thin hairs.
const SCOPE = (() => {
  const ring = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const r = 13.6 + Math.sin(i * 2.7) * 0.07 + Math.sin(i * 1.3) * 0.05;
    return [150 + Math.cos(a) * r, 150 + Math.sin(a) * r];
  });
  const hole = curve(ring);
  return `<svg viewBox="0 0 300 300"><path fill="#0c0a0e" fill-rule="evenodd" d="M0 0H300V300H0Z${hole}Z"/><path fill="none" stroke="#0c0a0e" stroke-width=".5" d="M136 150.05L146 150M154 150L164 149.95M150 154L150.06 164"/><path fill="none" stroke="#0c0a0e" stroke-width=".07" d="M136 150L164 150M150 136L150 164M149.4 152L150.6 152M149.5 154L150.5 154M149.6 156L150.4 156"/><path fill="none" stroke="#1b1620" stroke-width=".9" opacity=".6" d="${hole}Z"/></svg>`;
})();
