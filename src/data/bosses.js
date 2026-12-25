// The creatures. Damage, health and wind-ups are for Hard and one player; difficulty.js and
// PLAYER_SCALE change them from there. Times are seconds, distances metres.
//
// spheres: what bullets meet [up, forward, side, radius, part]. The part 'weak' counts
// WEAK_FACTOR times, but only while the creature's weak spot is open. Everything else is
// thick hide, and only a share of the damage gets through.
export const WEAK_FACTOR = 2.5;
export const HIDE = 0.4;

// What is left of the pauses between attacks with 1, 2, 3 and 4 players. The creatures' own
// `openings` say the same for the time their weak spot stays open. A crowd hits harder, so it
// gets less time to do it.
export const TEMPO = [1, 0.7, 0.55, 0.42];

export const BOSSES = {
  rabbit: {
    hp: 4200, radius: 1.3, phases: 2, speed: 5.2, openings: [1, 0.88, 0.8, 0.75],
    spheres: [[1.0, -0.2, 0, 1.05, 'body'], [1.95, 0.75, 0, 0.62, 'head'], [0.75, 0.75, 0, 0.6, 'weak']],
    ridge: { speed: 6.0, faster: 0.9, time: 6.5 },
    burst: { windup: 0.85, r: 2.9, damage: 30, stuck: 4.2 },
    leap: { windup: 0.9, r: 3.8, damage: 36, air: 0.95, rest: 1.25, first: [1, 2], angry: [2, 3] },
    kick: { windup: 0.55, r: 2.9, damage: 18 },
    storm: { windup: 0.9, shots: 9, speed: 12, damage: 11 },
  },
  frog: {
    hp: 4400, radius: 1.7, phases: 2, speed: 2.0, openings: [1.25, 0.72, 0.5, 0.31],
    spheres: [[1.2, -0.3, 0, 1.45, 'body'], [1.9, 0.7, 0, 0.85, 'head'], [0.9, 1.3, 0, 0.75, 'weak']],
    tongue: { windup: 1.0, range: 15, width: 0.75, damage: 8, out: 1.7 },
    belly: { dps: 3.5, time: 13, free: 0.05, gag: 3.4 },
    leap: { windup: 0.95, r: 2.9, damage: 21, air: 1.1, rest: 1.5 },
    croak: { windup: 2.0, r: 10, damage: 12, pop: 0.06, stun: 3.2 },
    spit: { delay: 0.7, speed: 17, damage: 14 },
  },
  deer: {
    hp: 5800, radius: 1.15, phases: 2, speed: 4.2, openings: [1, 0.91, 0.81, 0.72],
    spheres: [[1.7, -0.3, 0, 0.95, 'body'], [2.9, 1.15, 0, 0.5, 'head'], [2.25, 0.75, 0, 0.55, 'weak']],
    charge: { windup: 1.15, speed: 14.2, time: 2.5, damage: 42, stuck: 3.3, turn: 0.2 },
    sweep: { windup: 0.7, r: 3.9, damage: 22 },
    stomp: { windup: 0.95, r: 6.0, damage: 16 },
    call: { windup: 1.5, ghosts: 2, damage: 14, speed: 10.5 },
  },
  bear: {
    hp: 7400, radius: 1.45, phases: 2, speed: 3.1, openings: [1, 0.64, 0.46, 0.34],
    spheres: [[1.5, -0.2, 0, 1.25, 'body'], [2.35, 0.85, 0, 0.6, 'head'], [1.05, 0.85, 0, 0.75, 'weak']],
    swipe: { windup: 0.85, r: 3.7, damage: 32 },
    log: { windup: 1.4, speed: 13, r: 1.1, damage: 33, lock: 0.3, leads: [0, 0.5, 1] },
    topple: { windup: 1.05, reach: 9, width: 1.5, damage: 34 },
    roar: { time: 2.4 },
    eat: { reach: 14, raw: 3.6, cooked: 5.0, wait: 11 },
    rush: { windup: 0.8, speed: 8.8, time: 1.9, damage: 34, turn: 0.35 },
    vomit: { windup: 1.4, r: 2.1, time: 7, dps: 5, lock: 0.5 },
  },
  owl: {
    flies: true,
    hp: 4200, radius: 1.2, phases: 2, speed: 9, openings: [1, 0.78, 0.64, 0.53],
    spheres: [[1.2, 0, 0, 1.05, 'body'], [2.1, 0.25, 0, 0.75, 'head'], [2.15, 0.75, 0, 0.55, 'weak']],
    dive: { windup: 1.35, speed: 22, r: 2.1, damage: 32, grounded: 3.2, home: 0.5 },
    screech: { windup: 1.0, r: 9, damage: 12 },
    darts: { windup: 0.8, shots: 5, speed: 15, damage: 9 },
    dark: 48,
  },
  rade: {
    hp: 9000, radius: 1.0, phases: 3, speed: 4.4, openings: [1, 0.7, 0.57, 0.46],
    spheres: [[1.6, 0, 0, 0.75, 'body'], [2.85, 0.25, 0, 0.42, 'head'], [1.95, 0.5, 0, 0.5, 'weak']],
    junk: { windup: 1.0, shots: 3, speed: 13, damage: 27, lock: 0.35 },
    grab: { windup: 0.95, range: 13, width: 0.75, damage: 30 },
    burst: { windup: 0.95, r: 2.6, damage: 33, stuck: 3.4 },
    ridge: { speed: 6.6, faster: 0.4, time: 6 },
    leap: { windup: 0.9, r: 3.6, damage: 32, air: 0.95, rest: 1.3 },
    charge: { windup: 1.1, speed: 13.4, time: 2.2, damage: 38, stuck: 3.6, turn: 0.2 },
    swipe: { windup: 0.75, r: 3.5, damage: 30 },
    dive: { windup: 1.3, speed: 21, r: 2.0, damage: 34, grounded: 3.0, home: 0.5 },
    storm: { windup: 1.2, shots: 16, speed: 10, damage: 18 },
    tired: 3.0, stamina: [4, 5, 6, 7], dark: 48,
  },
};
