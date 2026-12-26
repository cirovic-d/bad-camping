import { ITEMS, itemPrice, weightClass } from '../../data/items.js';
import { OFFERS, STORY_BOOK, VENDOR_SPOT, FLOOR, COUNTER, offerPrice } from '../../data/shop.js';
import { WEAPONS, AMMO } from '../../data/weapons.js';
import { PLACES } from '../../data/map.js';
import { LAYOUT } from '../../data/layout.js';
import { STR, fill } from '../../data/strings.js';
import { toWorld } from '../../sim/world/world.js';
import { raycastWorld } from '../../sim/world/raycast.js';
import { carcassPrice } from '../../sim/vendor.js';
import { thingMass } from '../../sim/things.js';
import { KNIFE } from '../../sim/inventory.js';
import { RANGE } from '../../sim/range.js';

// Finds what the player looks at and could use. The nearest thing to the middle of the
// screen wins. Every find has: kind, id, x y z, title, note (weight and price), act (a word).

const KNOT = 0.02; // how much wider than the thing itself one may aim, per metre

export class Reach {
  constructor(client) {
    this.client = client;
    this.world = client.world;
    this.spots = this.fixedSpots();
    this.found = null;
    this.best = 0;
    this.ray = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };
  }

  // Places that never move: [kind, id, point, radius, how near the feet must be]
  fixedSpots() {
    const { world } = this;
    const camp = PLACES.camp;
    const y = world.height(camp.x, camp.z);
    const at = (name, up, r, far) => {
      const o = LAYOUT.camp.find((p) => p.p === name);
      const x = camp.x + o.x;
      const z = camp.z + o.z;
      return { kind: name === 'trophypost' ? 'trophy' : name, id: 0, x, y: world.height(x, z) + up, z, r, far };
    };
    const hut = (kind, id, x, up, z, r, far) => ({ kind, id, ...toWorld(world.hut, x, z), y: world.hut.y + FLOOR + up, r, far });
    const list = [
      { kind: 'fire', id: 0, x: camp.x, y: y + 0.35, z: camp.z, r: 0.5, far: 3.3 },
      at('trophypost', 2.2, 1.1, 3.1), at('mirror', 1.45, 0.45, 2.8), at('radio', 0.35, 0.35, 2.6), at('van', 1.1, 1.7, 4.6),
      hut('vendor', 0, VENDOR_SPOT.x, 1.7, VENDOR_SPOT.z, 0.55, 4.3), hut('story', 0, STORY_BOOK.x, STORY_BOOK.y - FLOOR, STORY_BOOK.z, 0.3, 3.4),
      hut('counter', 0, (COUNTER.x0 + COUNTER.x1) / 2, 1.02, -0.45, 1.6, 3.6), hut('door', 0, -1.65, 1.2, 3.15, 0.7, 2.6),
    ];
    for (let i = 0; i < 4; i++) list.push({ kind: 'grill', id: i, x: camp.x - 0.32 + (i % 2) * 0.6, y: y + 0.68, z: camp.z - 0.16 + Math.floor(i / 2) * 0.4, r: 0.17, far: 3.3 });
    for (const id in OFFERS) list.push(hut('offer', id, OFFERS[id].x, OFFERS[id].y, OFFERS[id].z, OFFERS[id].kind === 'weapon' ? 0.26 : 0.15, 3.4));
    world.tents.forEach((t, i) => {
      const fx = Math.sin(t.yaw);
      const fz = Math.cos(t.yaw);
      list.push({ kind: 'tent', id: i, x: t.x + fx * 0.6, y: t.y + 0.7, z: t.z + fz * 0.6, r: 0.95, far: 3.6 });
      list.push({ kind: 'chest', id: i, x: t.chest.x, y: t.chest.y + 0.28, z: t.chest.z, r: 0.42, far: 3.1 }, { kind: 'cooler', id: i, x: t.cooler.x, y: t.cooler.y + 0.28, z: t.cooler.z, r: 0.38, far: 3.1 });
    });
    return list;
  }

  // view: camera position and direction. feet: own body. sel: the pocket in use, straight from
  // the controls, because the host does not repeat it. Returns the find or null.
  look(view, dir, feet, sel) {
    const { ray } = this;
    ray.x = view.x;
    ray.y = view.y;
    ray.z = view.z;
    ray.dx = dir.x;
    ray.dy = dir.y;
    ray.dz = dir.z;
    this.feet = feet;
    this.found = null;
    this.best = 0.075;
    const { mirror, me } = this.client;
    if (!me?.last || me.last.state !== 'up') return null;
    const wall = raycastWorld(this.world, ray.x, ray.y, ray.z, ray.dx, ray.dy, ray.dz, RANGE.withFrog);
    this.sight = (wall.hit ? wall.t : RANGE.withFrog) + 0.4;
    const pockets = mirror.pockets;
    this.held = sel < KNIFE ? pockets.slots[sel] : null;
    this.knife = sel === KNIFE && !me.last.carry;
    this.busy = me.last.carry > 0;
    if (!this.busy) this.lookAtThings(mirror);
    this.lookAtFriends(mirror);
    for (const s of this.spots) this.lookAtSpot(s, mirror);
    return this.found;
  }

  // How far the ray passes from a ball, or a miss. Nearer things win a little.
  score(x, y, z, r) {
    const { ray } = this;
    const dx = x - ray.x;
    const dy = y - ray.y;
    const dz = z - ray.z;
    const t = dx * ray.dx + dy * ray.dy + dz * ray.dz;
    if (t < 0.05 || t - r > this.sight) return Infinity;
    const off = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t)) - r;
    return Math.max(-0.05, off) - t * KNOT + Math.max(0, t - 1) * 0.012;
  }

  offer(score, make) {
    if (score >= this.best) return;
    const find = make();
    if (!find) return;
    this.best = score;
    this.found = find;
  }

  lookAtThings(mirror) {
    const limit = mirror.state.trophies?.hung?.frog ? RANGE.withFrog : RANGE.thing;
    const { feet } = this;
    for (const t of mirror.things.values()) {
      if (t.holder) continue;
      const d = Math.hypot(t.x - feet.x, t.y - feet.y - 0.9, t.z - feet.z);
      if (d > limit) continue;
      const r = t.kind === 'carcass' ? 0.3 * t.size + 0.12 : Math.min(0.42, reachOf(t.stack.type));
      this.offer(this.score(t.x, t.y + (t.kind === 'carcass' ? 0.1 : 0), t.z, r) - 0.03, () => this.thing(t));
    }
  }

  thing(t) {
    if (t.kind === 'carcass') {
      return { kind: 'carcass', id: t.id, x: t.x, y: t.y + 0.25, z: t.z, title: fill(STR.carcass, { name: STR.animals[t.animal] }), note: this.note(weightClass(thingMass(t), true), carcassPrice(t)), act: this.knife ? 'harvest' : 'carry', tap: 'carry' };
    }
    const def = ITEMS[t.stack.type];
    const find = { kind: 'item', id: t.id, type: t.stack.type, x: t.x, y: t.y + reachOf(t.stack.type) + 0.1, z: t.z, ...describe(t.stack), act: def.size === 'big' ? 'carry' : 'pick' };
    if (def.kind === 'page') find.note = '';
    return find;
  }

  note(weight, price) {
    return `${STR.weight[weight]} · $${price}`;
  }

  lookAtFriends(mirror) {
    const { feet } = this;
    mirror.state.players?.forEach((p, i) => {
      const at = mirror.players[i];
      if (i === this.client.index || !at?.last || !p.online) return;
      const { state } = at.last;
      if (state !== 'down' && state !== 'dead') return;
      if (Math.hypot(at.x - feet.x, at.z - feet.z) > RANGE[state]) return;
      const nearFire = Math.hypot(at.x - PLACES.camp.x, at.z - PLACES.camp.z) < 5;
      const acts = state === 'down' ? { act: 'help' } : nearFire && mirror.state.fire?.lit && !this.busy ? { act: 'revive', tap: 'lift' } : { act: 'lift' };
      if (acts.act === 'lift' && this.busy) return;
      this.offer(this.score(at.x, at.y + 0.3, at.z, 0.6) - 0.05, () => ({ kind: 'friend', id: i + 1, x: at.x, y: at.y + 0.75, z: at.z, title: p.name, note: '', ...acts }));
    });
  }

  lookAtSpot(s, mirror) {
    const { feet } = this;
    if (Math.hypot(s.x - feet.x, s.z - feet.z) > s.far) return;
    const score = this.score(s.x, s.y, s.z, s.r) + 0.02;
    if (score >= this.best) return;
    this.offer(score, () => {
      const find = SPOTS[s.kind]?.(this, s, mirror.state, mirror);
      return find ? { kind: s.kind, id: s.id, ...(s.r > 1 ? this.aimedAt(s) : { x: s.x, y: s.y + Math.min(s.r, 0.5), z: s.z }), title: '', note: '', ...find } : null;
    });
  }

  // On a long counter or a van the label stands where one looks, not in the middle.
  aimedAt(s) {
    const { ray } = this;
    const t = Math.max(0.6, Math.min(this.sight - 0.4, (s.x - ray.x) * ray.dx + (s.y - ray.y) * ray.dy + (s.z - ray.z) * ray.dz));
    return { x: ray.x + ray.dx * t, y: ray.y + ray.dy * t + 0.16, z: ray.z + ray.dz * t };
  }
}

const reachOf = (type) => {
  const { shape } = ITEMS[type];
  return shape.r ?? Math.max(shape[0], shape[1], shape[2]);
};

// Name, weight class and price, for anything that can lie in a pocket.
export function describe(stack) {
  const def = ITEMS[stack.type];
  let title = STR.items[stack.type];
  if (def.kind === 'meat') title = `${title}, ${STR.meatState[stack.st ?? 'raw']}`;
  if (stack.up) title += ` (${STR.upgrades[stack.type]})`;
  if (stack.n > 1) title += ` × ${stack.n}`;
  const price = def.kind === 'weapon' ? Math.round(WEAPONS[stack.type].price * 0.5) : itemPrice(stack) * (stack.n ?? 1);
  return { title, note: `${STR.weight[weightClass(def.mass, def.size === 'big')]} · $${price}` };
}

// What each fixed place offers right now. Nothing means it stays silent.
const SPOTS = {
  fire: (r, s, state) => (state.fire?.lit ? toGrill(r, state) : { title: STR.act.extinguished, act: 'light' }),
  grill(r, s, state) {
    const g = state.grill?.[s.id];
    return g ? { title: `${STR.items[g.type]}, ${STR.meatState[g.st]}`, act: 'grillTake' } : toGrill(r, state);
  },
  trophy(r, s, state) {
    const boss = r.held && ITEMS[r.held.type].kind === 'trophy' ? ITEMS[r.held.type].boss : null;
    return boss && !state.trophies?.hung[boss] ? { act: 'trophy', title: STR.items[r.held.type] } : null;
  },
  mirror: () => ({ act: 'mirror' }),
  radio: () => ({ act: 'radio' }),
  van: (r, s, state) => (state.trophies?.n >= 5 ? { act: 'van' } : { title: STR.act.vanBlocked, act: '' }),
  vendor: (r, s, state) => (inShop(state) && !state.vendor.gone ? { title: STR.places.vendor.replace(/'s$/, ''), act: 'talk' } : null),
  story: (r, s, state) => (inShop(state) && (state.vendor.gone || state.journal?.told.length) ? { act: 'open', title: STR.journal.title } : null),
  counter: (r, s, state) => (inShop(state) && r.held && !r.busy ? { act: 'sell', ...describe(r.held) } : null),
  door: (r, s, state) => (state.vendor?.open ? null : { title: STR.act.door, act: '' }),
  offer(r, s, state, mirror) {
    if (!inShop(state)) return null;
    const o = OFFERS[s.id];
    const { sharp } = mirror.pockets;
    const price = offerPrice(s.id, sharp);
    if (o.kind === 'weapon') return { title: STR.items[s.id], note: `$${price}`, act: 'buy', price };
    if (o.kind === 'ammo') return { title: `${STR.ammo[o.ammo]}, ${fill(STR.offers.ammoBox, { n: AMMO[o.ammo].box })}`, note: `$${price}`, act: 'buy', price };
    if (o.kind === 'sharpen') return price === null ? { title: STR.offers.sharpen, note: STR.act.done, act: '' } : { title: STR.offers.sharpen, note: `$${price}`, act: 'sharpen', price };
    const fits = r.held?.type === o.weapon && !r.held.up;
    return { title: `${STR.items[o.weapon]}: ${STR.upgrades[o.weapon]}`, note: fits ? `$${price}` : `$${price} · ${r.held?.type === o.weapon ? STR.act.done : STR.act.needGun}`, act: fits ? 'upgrade' : '', price };
  },
  tent: (r, s, state, mirror) => (r.world.tents[s.id] && s.id < (state.players?.length ?? 0) && isNight(mirror.minutes) ? { act: 'sleep', title: `${state.players[s.id].name}` } : null),
  chest: (r, s, state) => (s.id < (state.players?.length ?? 0) ? { act: 'open', box: `chest${s.id}` } : null),
  cooler: (r, s, state) => (s.id < (state.players?.length ?? 0) ? { act: 'open', box: `cooler${s.id}` } : null),
};

// Raw meat in hand and a free place over the flames.
const toGrill = ({ held, busy }, { fire, grill }) =>
  (fire?.lit && !busy && held?.st === 'raw' && ITEMS[held.type].kind === 'meat' && !(grill?.length === 4 && grill.every(Boolean)) ? { act: 'grill', title: STR.items[held.type] } : null);

const inShop = (state) => !!state.vendor?.open && !state.vendor.fighting;
export const isNight = (minutes) => minutes % 1440 >= 1200 || minutes % 1440 < 360;
