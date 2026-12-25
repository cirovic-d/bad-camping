// What a player can choose in the menu and at the mirror. Six of each.

export const SKINS = ['#e6ab87', '#c98b60', '#8d5c3f', '#5e4031', '#e06f5c', '#9cb27b'];

// top, sleeve, trousers, shoes and one accent. `cut` picks the shape of the clothes.
export const OUTFITS = [
  { cut: 'flannel', top: '#b5483a', accent: '#5d2c2a', trousers: '#4d6480', shoes: '#6d4a33' },
  { cut: 'raincoat', top: '#e2b63f', accent: '#c4922c', trousers: '#5a5f66', shoes: '#4f7a4c' },
  { cut: 'scout', top: '#a99a66', accent: '#c25a3a', trousers: '#7d7148', shoes: '#4a3a30' },
  { cut: 'pyjamas', top: '#9db9cf', accent: '#e9eef0', trousers: '#9db9cf', shoes: '#d98f8f' },
  { cut: 'overalls', top: '#7d9a5a', accent: '#d0a24c', trousers: '#4b6a8c', shoes: '#5a4335' },
  { cut: 'tracksuit', top: '#7e2f43', accent: '#efe8da', trousers: '#7e2f43', shoes: '#efe8da' },
];

export const HATS = ['hair', 'beanie', 'fishing', 'cap', 'pot', 'sajkaca'];
export const FACES = ['worried', 'sleepy', 'grin', 'moustache', 'teeth', 'glasses'];

export const LOOK_PARTS = { color: SKINS.length, outfit: OUTFITS.length, hat: HATS.length, face: FACES.length };

const pick = (v, n) => (Number.isInteger(v) ? ((v % n) + n) % n : 0);

export function cleanLook(look = {}) {
  return Object.fromEntries(Object.entries(LOOK_PARTS).map(([k, n]) => [k, pick(look[k], n)]));
}

export const randomLook = (random = Math.random) => Object.fromEntries(Object.entries(LOOK_PARTS).map(([k, n]) => [k, Math.floor(random() * n)]));
