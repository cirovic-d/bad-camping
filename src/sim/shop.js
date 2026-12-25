import { OFFERS, FLOOR } from '../data/shop.js';
import { WEAPONS, AMMO, BAYONET } from '../data/weapons.js';
import { addToSlots, roomFor, makeStack } from './inventory.js';
import { heldStack } from './players.js';
import { hutToWorld, say, shopOpen } from './vendor.js';
import { spawnItem } from './things.js';

// Buying things off his walls.

export const offerPosition = (sim, id) => {
  const o = OFFERS[id];
  return { ...hutToWorld(sim, o.x, o.z), y: sim.world.hut.y + FLOOR + o.y };
};

// What the price tag shows this player. null means there is nothing to buy.
export function priceFor(p, id) {
  const offer = OFFERS[id];
  if (offer.kind === 'weapon') return WEAPONS[id].price;
  if (offer.kind === 'ammo') return AMMO[offer.ammo].price;
  if (offer.kind === 'sharpen') return BAYONET.sharpenPrice[p.sharp] ?? null;
  return WEAPONS[offer.weapon].upgrade.price;
}

export function buy(sim, p, id) {
  const offer = OFFERS[id];
  if (!offer || !shopOpen(sim)) return false;
  const price = priceFor(p, id);
  if (price === null) return refuseSale(sim, p, 'done');
  if (offer.kind === 'upgrade' && !upgradable(p, offer.weapon)) return refuseSale(sim, p, 'needGun');
  if (offer.kind === 'ammo' && p.ammo[offer.ammo] >= AMMO[offer.ammo].max) return refuseSale(sim, p, 'noRoom');
  if (sim.money < price) {
    if (sim.vendor.talkT <= 0) say(sim, 'poor');
    return refuseSale(sim, p, 'noMoney');
  }
  sim.spend(price);
  HAND_OVER[offer.kind](sim, p, id, offer);
  sim.touchInv(p);
  sim.event('bought', { p: p.index, id, price });
  if (sim.vendor.talkT <= 0) say(sim, { weapon: 'buy', ammo: 'ammo', sharpen: 'sharpen', upgrade: 'upgrade' }[offer.kind]);
  return true;
}

function refuseSale(sim, p, why) {
  sim.event('noSale', { why }, p);
  return false;
}

const upgradable = (p, weapon) => {
  const stack = heldStack(p);
  return stack?.type === weapon && !stack.up ? stack : null;
};

const HAND_OVER = {
  weapon(sim, p, id) {
    const stack = makeStack(id, 1, { mag: WEAPONS[id].mag });
    if (roomFor(p.slots, stack)) {
      addToSlots(p.slots, stack);
      p.sel = p.slots.findIndex((s) => s && s.type === id);
    } else spawnItem(sim, stack, p.body.x, p.body.y + 1, p.body.z);
    const { ammo } = WEAPONS[id];
    p.ammo[ammo] = Math.min(AMMO[ammo].max, p.ammo[ammo] + AMMO[ammo].box);
  },
  ammo(sim, p, id, offer) {
    const { box, max } = AMMO[offer.ammo];
    p.ammo[offer.ammo] = Math.min(max, p.ammo[offer.ammo] + box);
  },
  sharpen(sim, p) {
    p.sharp++;
  },
  upgrade(sim, p, id, offer) {
    upgradable(p, offer.weapon).up = true;
  },
};
