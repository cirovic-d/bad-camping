// House rules a finished trip unlocks. The host counts with these numbers, and every screen
// draws with the same ones, so that a head is as big to a bullet as it is to the eye.

const BIG_HEADS = { camper: 1.75, animal: 1.5, creature: 1.35 };

export const headScale = (mods, who) => (mods?.bigHeads ? BIG_HEADS[who] : 1);

// Things float a little longer than people do.
export const gravityOf = (mods, who) => (mods?.lowGravity ? { things: 0.4, camper: 0.42 }[who] : 1);
