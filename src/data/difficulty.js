// The host picks one of these before the game and may lower it later.
export const DIFFICULTY = {
  relaxed: { damage: 0.6, health: 0.65, windup: 1.4, rescue: 90, dropBonus: 0.15, wipeLoss: 0, baitBack: 0.5, soloRevives: 2 },
  normal: { damage: 0.8, health: 0.8, windup: 1.2, rescue: 60, dropBonus: 0.05, wipeLoss: 0.2, baitBack: 0, soloRevives: 1 },
  hard: { damage: 1.0, health: 1.0, windup: 1.0, rescue: 40, dropBonus: 0, wipeLoss: 0.35, baitBack: 0, soloRevives: 0 },
};
export const DIFFICULTY_ORDER = ['relaxed', 'normal', 'hard'];

// Creature health by number of players in the game.
export const PLAYER_SCALE = [1, 1, 1.6, 2.1, 2.6];

// Chance that a carcass gives a certain part.
export const DROP = { start: 0.5, soloStart: 0.7, miss: 0.15 };
