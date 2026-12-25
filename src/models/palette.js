import { Color } from 'three';

// All model colours in one place: solid, slightly dusty. Teal and purple growth belongs to
// the creatures and the crater, and is used nowhere else.
export const PAL = {
  bark: '#6d5440', barkDark: '#54402f', barkRed: '#9a6144', barkGrey: '#857767', birch: '#e4dccb', birchMark: '#4a4038',
  wood: '#a98258', woodLight: '#c9a676', woodDark: '#7a5b3e', woodGrey: '#a79a85', woodOld: '#8f8371', plank: '#b8a88c', plankWhite: '#d8cfbb',

  spruce: '#47705a', spruceTip: '#6b8f63', pine: '#6d8450', birchLeaf: '#b9b454', birchGold: '#d9b04c', oak: '#87994c', oakDark: '#6b8145',
  maple: '#d07f3c', mapleRed: '#bd5a38', mapleGold: '#e0a544', willow: '#93a75a', dead: '#8d7f6e',

  grass: '#8f9e55', grassDry: '#b3a55c', litter: '#96774a', litterDark: '#7d6642', dirt: '#ab875c', mud: '#6a6040', sand: '#c4b083',
  rock: '#969089', rockDark: '#77726e', rockCool: '#8a8f96', moss: '#7c8d4c', fern: '#6f8f4a',

  metal: '#a3a7a8', metalDark: '#62676b', gun: '#4b5055', gunDark: '#33373b', brass: '#d0a24c', gold: '#e6b843', rust: '#a75f3b', rubber: '#3b3a3c',
  white: '#f3eee2', cream: '#efe3c6', black: '#2a2624', ink: '#1f1c1b', red: '#c8503f', orange: '#e2813c', yellow: '#e8bf4e', blue: '#5f86a5',
  navy: '#3e546c', teal: '#5b9a94', green: '#7a9a55', pink: '#dfa096', brown: '#80583c', tan: '#cfa87a', paper: '#eadfc4', canvas: '#d9b27a',

  skinPink: '#e8a58e', gums: '#c66a62', tongue: '#d9756c', tooth: '#f1e7cd', nose: '#3a2b28', hoof: '#4d3f38', claw: '#cdbb98', beak: '#e0a044',
  meat: '#c4544a', meatDark: '#9d3b36', fat: '#ecd2ae', bone: '#ece0c5', cooked: '#8d5a34', burnt: '#3a2f2a', spoiled: '#8a9a55', blood: '#b83a32',

  glowTeal: '#4fe0c4', growthTeal: '#3f9f97', growthPurple: '#8a5aa8', growthDark: '#57407a', glowPurple: '#b77cff',
  fire: '#ff9a3c', fireCore: '#ffe08a', lamp: '#ffcf87',
};

const cache = new Map();

// Linear r, g, b of a palette name or a '#hex' colour.
export function rgb(name) {
  let c = cache.get(name);
  if (!c) {
    const col = new Color(PAL[name] ?? name);
    c = [col.r, col.g, col.b];
    cache.set(name, c);
  }
  return c;
}

export function mix(a, b, t) {
  const p = Array.isArray(a) ? a : rgb(a);
  const q = Array.isArray(b) ? b : rgb(b);
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
}

export const shade = (c, k) => {
  const p = Array.isArray(c) ? c : rgb(c);
  return [p[0] * k, p[1] * k, p[2] * k];
};
