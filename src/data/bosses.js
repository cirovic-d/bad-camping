// The creatures. Damage, health and wind-ups are for Hard and one player; difficulty.js and
// PLAYER_SCALE change them from there. Times are seconds, distances metres.
//
// spheres: what bullets meet [up, forward, side, radius, part]. The part 'weak' counts
// extra, but only while the creature's weak spot is open.
export const WEAK_FACTOR = 2.5;

export const BOSSES = {
  rabbit: {
    hp: 2300, radius: 1.3, phases: 2, speed: 5.2,
    spheres: [[1.0, -0.2, 0, 1.05, 'body'], [1.95, 0.75, 0, 0.62, 'head'], [0.75, 0.75, 0, 0.6, 'weak']],
    ridge: { speed: 6.0, faster: 0.9, time: 6.5 },
    burst: { windup: 0.95, r: 2.6, damage: 30, stuck: 4.2 },
    leap: { windup: 0.9, r: 3.4, damage: 26, air: 0.95, rest: 1.25 },
    kick: { windup: 0.55, r: 2.9, damage: 18 },
    storm: { windup: 0.9, shots: 9, speed: 11, damage: 9 },
  },
  frog: {
    hp: 2300, radius: 1.7, phases: 2, speed: 2.0,
    spheres: [[1.2, -0.3, 0, 1.45, 'body'], [1.9, 0.7, 0, 0.85, 'head'], [0.9, 1.3, 0, 0.75, 'weak']],
    tongue: { windup: 1.0, range: 15, width: 0.75, damage: 8, out: 1.7 },
    belly: { dps: 4.5, time: 13, free: 0.055, gag: 3.4 },
    leap: { windup: 0.95, r: 4.0, damage: 28, air: 1.05, rest: 1.4 },
    croak: { windup: 2.0, r: 10, damage: 14, pop: 0.05, stun: 3.2 },
    spit: { delay: 0.7, speed: 17, damage: 14 },
  },
  deer: {
    hp: 2300, radius: 1.15, phases: 2, speed: 4.2,
    spheres: [[1.7, -0.3, 0, 0.95, 'body'], [2.9, 1.15, 0, 0.5, 'head'], [2.25, 0.75, 0, 0.55, 'weak']],
    charge: { windup: 1.15, speed: 13.5, time: 2.6, damage: 34, stuck: 4.3, turn: 0.42 },
    sweep: { windup: 0.7, r: 3.9, damage: 22 },
    stomp: { windup: 0.95, r: 6.0, damage: 16 },
    call: { windup: 1.5, ghosts: 2, damage: 12, speed: 10.5 },
  },
  bear: {
    hp: 2700, radius: 1.45, phases: 2, speed: 3.1,
    spheres: [[1.5, -0.2, 0, 1.25, 'body'], [2.35, 0.85, 0, 0.6, 'head'], [1.05, 0.85, 0, 0.75, 'weak']],
    swipe: { windup: 0.85, r: 3.7, damage: 30 },
    log: { windup: 1.4, speed: 17, r: 1.15, damage: 26 },
    topple: { windup: 1.05, reach: 9, width: 1.5, damage: 28 },
    roar: { time: 2.4 },
    eat: { reach: 14, raw: 3.6, cooked: 5.0, wait: 11 },
    rush: { windup: 0.8, speed: 8.2, time: 1.9, damage: 26 },
    vomit: { windup: 1.0, r: 2.3, time: 8, dps: 7 },
  },
  owl: {
    hp: 2300, radius: 1.2, phases: 2, speed: 9,
    spheres: [[1.2, 0, 0, 1.05, 'body'], [2.1, 0.25, 0, 0.75, 'head'], [2.15, 0.75, 0, 0.55, 'weak']],
    dive: { windup: 1.35, speed: 19, r: 1.7, damage: 32, grounded: 3.2 },
    screech: { windup: 1.0, r: 9, damage: 12 },
    darts: { windup: 0.8, shots: 5, speed: 15, damage: 9 },
    dark: 48,
  },
  rade: {
    hp: 3900, radius: 1.0, phases: 3, speed: 4.4,
    spheres: [[1.6, 0, 0, 0.75, 'body'], [2.85, 0.25, 0, 0.42, 'head'], [1.95, 0.5, 0, 0.5, 'weak']],
    junk: { windup: 0.8, shots: 3, speed: 15, damage: 13 },
    grab: { windup: 0.95, range: 13, width: 0.75, damage: 20 },
    burst: { windup: 0.95, r: 2.6, damage: 28, stuck: 3.4 },
    ridge: { speed: 6.6, faster: 0.4, time: 6 },
    leap: { windup: 0.9, r: 3.6, damage: 26, air: 0.95, rest: 1.3 },
    charge: { windup: 1.1, speed: 13, time: 2.2, damage: 32, stuck: 3.6, turn: 0.4 },
    swipe: { windup: 0.75, r: 3.5, damage: 24 },
    dive: { windup: 1.3, speed: 18, r: 1.7, damage: 30, grounded: 3.0 },
    storm: { windup: 1.2, shots: 12, speed: 10, damage: 11 },
    tired: 3.0, dark: 48,
  },
};
