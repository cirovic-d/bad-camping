import { DT } from '../config.js';

export const DAY_START = 360; // 06:00 in minutes
export const NIGHT_START = 1200; // 20:00
export const DAY_MINUTES = 1440;

const DAY_RATE = (NIGHT_START - DAY_START) / (12 * 60); // game minutes per real second
const NIGHT_RATE = (DAY_MINUTES - NIGHT_START + DAY_START) / (6 * 60);

export const timeOfDay = (minutes) => ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;

export const isNightAt = (minutes) => {
  const t = timeOfDay(minutes);
  return t < DAY_START || t >= NIGHT_START;
};

// A new day begins at 06:00, so the small hours still belong to the evening before.
export const dayNumber = (minutes) => Math.floor((minutes - DAY_START) / DAY_MINUTES) + 1;

export const nextMorning = (minutes) => DAY_START + dayNumber(minutes) * DAY_MINUTES;

export function advance(minutes) {
  return minutes + (isNightAt(minutes) ? NIGHT_RATE : DAY_RATE) * DT;
}

// True inside a window that may cross midnight.
export function inWindow(minutes, from, to) {
  const t = timeOfDay(minutes);
  return from < to ? t >= from && t < to : t >= from || t < to;
}

// Minutes until the next time the clock shows `at`.
export function minutesUntil(minutes, at) {
  const d = at - timeOfDay(minutes);
  return d >= 0 ? d : d + DAY_MINUTES;
}
