// What each quality preset draws. scale is multiplied with the player's own render scale.
export const QUALITY = {
  low: { scale: 0.75, samples: 0, bloom: false, hollows: false, shadow: 1024, shadowArea: 38, trees: [14, 48], view: 120, grass: 2000, grassArea: 10, meadow: 4500, meadowArea: 24, decor: 34, lights: 4, waves: false },
  medium: { scale: 1, samples: 4, bloom: true, hollows: true, shadow: 2048, shadowArea: 52, trees: [24, 72], view: 165, grass: 4400, grassArea: 13, meadow: 9000, meadowArea: 36, decor: 55, lights: 6, waves: true },
  high: { scale: 1, samples: 4, bloom: true, hollows: true, shadow: 3072, shadowArea: 56, trees: [26, 76], view: 190, grass: 4700, grassArea: 14, meadow: 11800, meadowArea: 41, decor: 59, lights: 8, waves: true },
};
