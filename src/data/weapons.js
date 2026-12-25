// Weapon numbers. To add a gun: add an entry here, an item in items.js, a name in lang/en.js, a
// model with the same key in models/items/guns.js and an offer in shop.js. `like` names the gun
// whose hands, reloading and sounds it borrows.
//
// damage per pellet, rate = seconds between shots, spread in degrees, falloff = [full damage
// up to, lowest damage from, lowest share], kick = metres per second pushed back on the shooter.

export const BAYONET = {
  damage: [20, 28, 36, 45],
  sharpenPrice: [60, 140, 280],
  range: 2.1,
  rate: 0.42,
  behind: 2,
  noise: 0,
};

export const WEAPONS = {
  pistol: {
    ammo: 'nine', damage: 22, pellets: 1, mag: 12, rate: 0.2, auto: false, reload: 1.5, perShell: false,
    spread: 0.7, aimSpread: 0.25, falloff: [22, 60, 0.5], recoil: 1.5, kick: 0, noise: 70, zoom: 1.25, price: 150,
    upgrade: { price: 120, mag: 18 },
  },
  shotgun: {
    ammo: 'shell', damage: 11, pellets: 9, mag: 2, rate: 0.32, auto: false, reload: 2.1, perShell: false,
    spread: 4.4, aimSpread: 3.4, falloff: [9, 30, 0.2], recoil: 6, kick: 4.6, noise: 110, zoom: 1.15, price: 400,
    upgrade: { price: 260, spread: 3.0, aimSpread: 2.2 },
  },
  uzi: {
    ammo: 'fortyfive', damage: 11, pellets: 1, mag: 30, rate: 0.075, auto: true, reload: 1.9, perShell: false,
    spread: 2.3, aimSpread: 1.4, falloff: [16, 45, 0.4], recoil: 0.9, kick: 0.15, noise: 90, zoom: 1.2, price: 650,
    upgrade: { price: 340, mag: 48 },
  },
  rifle: {
    ammo: 'threeoheight', damage: 70, pellets: 1, mag: 5, rate: 0.95, auto: false, reload: 2.6, perShell: false, bolt: true,
    spread: 1.6, aimSpread: 0.08, falloff: [70, 160, 0.7], recoil: 4, kick: 0.8, noise: 120, zoom: 1.7, price: 900,
    upgrade: { price: 420, mag: 8 },
  },
  sniper: {
    ammo: 'fifty', damage: 170, pellets: 1, mag: 1, rate: 1.7, auto: false, reload: 2.3, perShell: false, bolt: true, scope: true,
    spread: 4.5, aimSpread: 0.0, falloff: [150, 300, 0.85], recoil: 9, kick: 2.2, noise: 160, zoom: 5.5, sway: 1, price: 1800,
    upgrade: { price: 700, sway: 0.45 },
  },
};

// Calibres in the pouch: how many come in a box, what a box costs, how many a pouch holds.
export const AMMO = {
  nine: { box: 24, price: 10, max: 144 },
  shell: { box: 8, price: 13, max: 48 },
  fortyfive: { box: 60, price: 19, max: 300 },
  threeoheight: { box: 10, price: 21, max: 60 },
  fifty: { box: 5, price: 28, max: 30 },
};

export const FRIENDLY_FIRE = 0.25;
export const HEADSHOT = 1.6;

// Which of the first five guns this one is held, loaded and heard like.
export const kin = (type) => WEAPONS[type]?.like ?? type;

// The numbers of one particular gun, with its upgrade fitted or not.
export function gunStats(stack) {
  const base = WEAPONS[stack.type];
  if (!stack.up) return base;
  base.upgraded ??= { ...base, ...base.upgrade, price: base.price };
  return base.upgraded;
}
