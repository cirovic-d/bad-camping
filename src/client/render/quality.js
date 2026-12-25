// What each quality preset draws. scale is multiplied with the player's own render scale.
export const QUALITY = {
  low: { scale: 0.75, samples: 0, bloom: false, shadow: 1024, shadowArea: 38, trees: [14, 48], view: 120, grass: 3500, grassArea: 20, decor: 34, lights: 4, waves: false },
  medium: { scale: 1, samples: 4, bloom: true, shadow: 2048, shadowArea: 52, trees: [24, 72], view: 165, grass: 9000, grassArea: 30, decor: 55, lights: 6, waves: true },
  high: { scale: 1, samples: 4, bloom: true, shadow: 3072, shadowArea: 66, trees: [36, 105], view: 215, grass: 20000, grassArea: 42, decor: 80, lights: 8, waves: true },
};
