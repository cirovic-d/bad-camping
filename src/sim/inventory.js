import { ITEMS } from '../data/items.js';

export const SLOTS = 6;
export const KNIFE = 6; // the hotbar index of the bayonet
export const CHEST_SLOTS = 12;
export const COOLER_SLOTS = 6;
export const GRILL_SLOTS = 4;

export const makeStack = (type, n = 1, extra) => ({ type, n, ...extra });

const maxStack = (type) => ITEMS[type].stack ?? 1;

export const isBig = (type) => ITEMS[type].size === 'big';

// Two stacks may merge when nothing about them differs except the number.
export function canStack(a, b) {
  return a.type === b.type && maxStack(a.type) > 1 && a.st === b.st && a.legend === b.legend;
}

function mergeInto(target, source) {
  const moved = Math.min(source.n, maxStack(target.type) - target.n);
  if (moved <= 0) return 0;
  target.n += moved;
  source.n -= moved;
  // Mixed meat is as old as its oldest piece.
  if (source.age !== undefined) target.age = Math.max(target.age ?? 0, source.age);
  return moved;
}

// Puts as much of the stack as fits into the slots and returns how many were stored.
export function addToSlots(slots, stack) {
  const before = stack.n;
  for (const other of slots) {
    if (other && canStack(other, stack)) mergeInto(other, stack);
    if (stack.n === 0) return before;
  }
  for (let i = 0; i < slots.length && stack.n > 0; i++) {
    if (slots[i]) continue;
    const n = Math.min(stack.n, maxStack(stack.type));
    slots[i] = { ...stack, n };
    stack.n -= n;
  }
  return before - stack.n;
}

export function roomFor(slots, stack) {
  let room = 0;
  for (const other of slots) {
    if (!other) room += maxStack(stack.type);
    else if (canStack(other, stack)) room += maxStack(stack.type) - other.n;
  }
  return room;
}

// Moves n items from one slot to another, merging, or swapping when the kinds differ.
export function moveBetween(from, i, to, j, n = Infinity) {
  const stack = from[i];
  if (!stack || (from === to && i === j)) return false;
  const target = to[j];
  const count = Math.min(n, stack.n);
  if (!target) {
    if (count === stack.n) {
      to[j] = stack;
      from[i] = null;
    } else {
      to[j] = { ...stack, n: count };
      stack.n -= count;
    }
    return true;
  }
  if (canStack(target, stack)) {
    const part = { ...stack, n: count };
    const moved = mergeInto(target, part);
    stack.n -= moved;
    if (stack.n === 0) from[i] = null;
    return moved > 0;
  }
  if (count < stack.n) return false;
  to[j] = stack;
  from[i] = target;
  return true;
}

export function takeFrom(slots, i, n) {
  const stack = slots[i];
  if (!stack) return null;
  if (n >= stack.n) {
    slots[i] = null;
    return stack;
  }
  stack.n -= n;
  return { ...stack, n };
}

export function countIn(slots, test) {
  let n = 0;
  for (const s of slots) if (s && test(s)) n += s.n;
  return n;
}
