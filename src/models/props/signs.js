import { shade } from '../palette.js';

// Wooden signposts. The arms point at places, the lettering is a separate mesh that takes
// its pictures from one sheet of painted words (see client/render/lettering.js).

const ARM = { long: 1.5, high: 0.3 };

// One arrow plank with its left end at the post and its tip toward +x.
export function plankShape(m, { long = ARM.long, high = ARM.high, tone = 'plankWhite', worn = 0.09, tip = 0.22 } = {}) {
  const h = high / 2;
  const edge = [[-0.18, -h * 0.94], [long * 0.35, -h * 1.03], [long - tip, -h * 0.96], [long, 0.01], [long - tip * 0.96, h * 1.0], [long * 0.4, h * 0.95], [-0.16, h * 1.04], [-0.12, h * 0.3]];
  m.color(tone, worn).slab2d(edge, -0.03, 0.03, { side: shade(tone, 0.7) });
  m.color(shade(tone, 0.8), 0.05);
  for (const s of [1, -1]) {
    for (const [y, a, b] of [[h * 0.52, 0.1, 0.72], [-h * 0.42, 0.3, 0.92], [h * 0.02, 0.02, 0.22]]) {
      const q = [[long * a, y - 0.005, 0.0315 * s], [long * b, y + 0.004, 0.0315 * s], [long * b, y + 0.012, 0.0315 * s], [long * a, y + 0.006, 0.0315 * s]];
      m.poly(s > 0 ? q : q.reverse());
    }
  }
  m.color('metalDark', 0.04);
  for (const y of [h * 0.5, -h * 0.5]) m.blob([-0.02, y, 0.036], 0.014, { detail: 0 }).blob([-0.02, y, -0.036], 0.014, { detail: 0 });
}

// arms: [{ yaw, faded }] in the sign's own space, highest first.
export function signpost(m, { arms, big = false }) {
  const top = big ? 2.75 : 2.35;
  m.color('woodGrey', 0.09).loft([{ p: [0, -0.3, 0], r: 0.13 }, { p: [0.02, 0.9, 0], r: 0.1 }, { p: [-0.02, top, 0.01], r: 0.085 }], { sides: 7, rough: 0.07, ref: [0, 0, 1] });
  m.color('plank', 0.06).loft([{ p: [-0.02, top, 0.01], r: 0.12 }, { p: [-0.02, top + 0.1, 0.01], r: 0.02 }], { sides: 7, ref: [0, 0, 1] });
  m.color('rock', 0.09).blob([0.2, 0.02, 0.1], [0.2, 0.14, 0.17], { detail: 0 }).blob([-0.17, 0.0, 0.14], [0.16, 0.12, 0.15], { detail: 0 });
  arms.forEach((arm, i) => {
    const { y, tilt } = armPlace(i, big);
    m.at([0, y, 0], [0, arm.yaw, tilt], big ? 1.25 : 1, () => m.at([0, 0, 0.11], [0, 0, 0], 1, () => plankShape(m, { tone: arm.faded ? 'woodOld' : i % 2 ? 'plank' : 'plankWhite', worn: arm.faded ? 0.14 : 0.08 })));
  });
}

export const armPlace = (i, big) => ({ y: (big ? 2.4 : 2.12) - i * 0.4, tilt: [0.03, -0.05, 0.02][i % 3] });
export const ARM_SIZE = ARM;
