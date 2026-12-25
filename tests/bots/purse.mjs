import { BOSSES } from '../../src/data/bosses.js';
import { DIFFICULTY, PLAYER_SCALE } from '../../src/data/difficulty.js';
import { offerPrice } from '../../src/data/shop.js';
import { AMMO, WEAPONS } from '../../src/data/weapons.js';
import { openRiddles } from '../../src/sim/bait.js';
import { isFood } from './body.mjs';

// The part of the team that counts: who can afford which fight, and what is bought next.

const WISHES = [
  ['pistol', 'sharpen', 'shotgun', 'sniper', 'up_shotgun', 'sharpen2', 'up_sniper', 'up_pistol'],
  ['pistol', 'sharpen', 'uzi', 'rifle', 'up_uzi', 'sharpen2', 'up_rifle'],
];
const LUXURY = new Set(['up_shotgun', 'up_uzi', 'up_rifle', 'up_sniper', 'up_pistol', 'sharpen2']);
const POUCH = { nine: 40, shell: 12, fortyfive: 90, threeoheight: 12, fifty: 6 }; // for everyday hunting

export class Purse {
  firepower(me) {
    return me.guns().reduce((n, { s }) => n + me.ammoFor(s) * WEAPONS[s.type].damage * WEAPONS[s.type].pellets, 0);
  }

  needed(id) {
    const n = this.campers.length;
    return (BOSSES[id].hp * PLAYER_SCALE[n] * DIFFICULTY[this.sim.difficulty].health * 0.75 * (1 + 0.25 * (this.lost[id] ?? 0))) / n;
  }

  // Enough in the pouches, or at least as much as they hold.
  loaded(me, id) {
    if (!me.guns().length) return false;
    return this.firepower(me) >= this.needed(id) || me.guns().every(({ s }) => me.p.ammo[WEAPONS[s.type].ammo] >= AMMO[WEAPONS[s.type].ammo].max * 0.95);
  }

  ready(id) {
    const here = this.campers.filter((c) => c.p.online);
    return here.every((c) => this.loaded(c, id) && c.count(isFood) >= 1) && this.inPockets(isFood) >= here.length * 2 - 1;
  }

  // Everything they are getting ready for: creatures whose bait is complete, and the last one.
  due() {
    if (this.greedy) return [];
    const ids = openRiddles(this.sim).filter((r) => this.have(r) >= r.count).map((r) => r.id);
    if (this.sim.final.ready && (this.sim.endings.first || this.secretFirst)) ids.push('rade');
    return ids;
  }

  // Everybody gets the guns they want first. The smaller things wait while the group saves up.
  wish(me) {
    const saving = !this.campers.some((c) => c.slotOf((s) => s.type === 'sniper') >= 0);
    for (const w of WISHES[me.p.index % 2]) {
      if (saving && LUXURY.has(w)) continue;
      if (w === 'sharpen' ? me.p.sharp < 1 : w === 'sharpen2' ? me.p.sharp < 3 : w.startsWith('up_') ? me.slotOf((s) => s.type === w.slice(3) && !s.up) >= 0 : me.slotOf((s) => s.type === w) < 0) return w.replace('2', '');
    }
    return null;
  }

  // The next thing this camper should buy with the common purse, or null.
  purchase(me) {
    const { sim } = this;
    const price = (id) => offerPrice(id, me.p.sharp) ?? Infinity;
    for (const { s } of me.guns()) {
      const { ammo } = WEAPONS[s.type];
      if (me.p.ammo[ammo] < POUCH[ammo] && sim.money >= price(`ammo_${ammo}`)) return `ammo_${ammo}`;
    }
    for (const id of this.due()) {
      if (this.loaded(me, id)) continue;
      const best = me.guns().map(({ s }) => s.type).filter((g) => me.p.ammo[WEAPONS[g].ammo] < AMMO[WEAPONS[g].ammo].max * 0.95).sort((a, b) => WEAPONS[b].price - WEAPONS[a].price)[0];
      if (best && sim.money >= price(`ammo_${WEAPONS[best].ammo}`)) return `ammo_${WEAPONS[best].ammo}`;
    }
    const mine = this.wish(me);
    if (!mine || me.free < 1) return null;
    const cost = price(mine);
    const others = this.campers.filter((c) => c !== me && c.p.online).map((c) => (this.wish(c) ? offerPrice(this.wish(c), c.p.sharp) ?? Infinity : Infinity));
    if (others.some((o) => o < cost)) return null; // somebody else's turn
    return sim.money >= cost ? mine : null;
  }

  // A gun goes to whoever had it in mind, or to anybody when nobody did.
  forMe(me, type) {
    const wants = (c) => WISHES[c.p.index % 2].includes(type) && c.slotOf((s) => s.type === type) < 0;
    return wants(me) || !this.campers.some((c) => c.p.online && wants(c));
  }
}
