// Everything that names the game or fixes its basic rates lives here.
export const GAME_TITLE = 'Bad Camping';
export const SAVE_VERSION = 1;

export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;
export const SNAPSHOT_EVERY = 2; // ticks between snapshots to guests (15 Hz)
export const MAX_PLAYERS = 4;

export const CODE_LENGTH = 5;
// No 0/O, 1/I/L, and no U/V pair, so a shouted code survives a bad microphone.
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
