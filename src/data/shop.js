import { WEAPONS, AMMO, BAYONET } from './weapons.js';

// Everything for sale hangs or lies somewhere in the hut. Positions are in the hut's own
// space: x to the right, z toward the door, y above the floor boards.
const wall = 3.78;
export const OFFERS = {
  pistol: { kind: 'weapon', x: wall, y: 1.35, z: 1.75 },
  shotgun: { kind: 'weapon', x: wall, y: 1.85, z: 0.95 },
  uzi: { kind: 'weapon', x: wall, y: 1.35, z: 0.6 },
  rifle: { kind: 'weapon', x: wall, y: 1.85, z: -0.75 },
  sniper: { kind: 'weapon', x: wall, y: 1.35, z: -0.85 },
  ammo_nine: { kind: 'ammo', ammo: 'nine', x: 3.5, y: 0.72, z: 1.75 },
  ammo_shell: { kind: 'ammo', ammo: 'shell', x: 3.5, y: 0.72, z: 1.1 },
  ammo_fortyfive: { kind: 'ammo', ammo: 'fortyfive', x: 3.5, y: 0.72, z: 0.45 },
  ammo_threeoheight: { kind: 'ammo', ammo: 'threeoheight', x: 3.5, y: 0.72, z: -0.2 },
  ammo_fifty: { kind: 'ammo', ammo: 'fifty', x: 3.5, y: 0.72, z: -0.85 },
  sharpen: { kind: 'sharpen', x: 1.25, y: 1.05, z: 2.55 },
  up_pistol: { kind: 'upgrade', weapon: 'pistol', x: 1.75, y: 1.0, z: 2.6 },
  up_shotgun: { kind: 'upgrade', weapon: 'shotgun', x: 2.15, y: 1.0, z: 2.6 },
  up_uzi: { kind: 'upgrade', weapon: 'uzi', x: 2.55, y: 1.0, z: 2.6 },
  up_rifle: { kind: 'upgrade', weapon: 'rifle', x: 2.95, y: 1.0, z: 2.6 },
  up_sniper: { kind: 'upgrade', weapon: 'sniper', x: 3.35, y: 1.0, z: 2.6 },
};

// The counter top, in the same space. Whatever comes to rest here is for sale.
export const COUNTER = { x0: -3.9, x1: 1.55, z0: -0.95, z1: 0.05, y0: 1.0, y1: 2.0 };
export const VENDOR_SPOT = { x: -0.9, z: -1.75 };
export const STORY_BOOK = { x: 0.75, y: 1.32, z: -0.45 };
export const FLOOR = 0.18;

export const OPEN_FROM = 390; // 06:30
export const OPEN_TO = 1200; // 20:00
export const START_MONEY = 15;

// What an offer costs somebody whose knife was sharpened `sharp` times. null: nothing to buy.
export function offerPrice(id, sharp) {
  const offer = OFFERS[id];
  if (offer.kind === 'weapon') return WEAPONS[id].price;
  if (offer.kind === 'ammo') return AMMO[offer.ammo].price;
  if (offer.kind === 'sharpen') return BAYONET.sharpenPrice[sharp] ?? null;
  return WEAPONS[offer.weapon].upgrade.price;
}
