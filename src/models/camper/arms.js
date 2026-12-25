import { buildRig } from '../rig.js';
import { shade } from '../palette.js';
import { OUTFITS, SKINS, cleanLook } from './looks.js';

// The hands a player sees of themselves. The wrist is at the origin, fingers point toward -z,
// the palm of the right hand faces -x and the thumb is on top. The sleeve runs back along +z.

// Points with a radius each, swollen at the joints and round at the end.
const finger = (m, points) => m.loft(points.map(([x, y, z, r]) => ({ p: [x, y, z], r })), { sides: 8, rough: 0.025, ref: [0, 1, 0] });

const spec = (s) => ({
  seed: 9,
  bones: {
    sleeve: [null, [0, 0, 0]], hand: [null, [0, 0, 0]], fingers: ['hand', [0, 0, -0.112]], tips: ['fingers', [0, 0, -0.166]],
    thumb: ['hand', [-0.006 * s, 0.046, -0.035]], thumb2: ['thumb', [-0.012 * s, 0.078, -0.082]],
  },
  draw(m, b, look) {
    const skin = SKINS[look.color];
    const o = OUTFITS[look.outfit];
    m.bone(b.sleeve).color(o.top, 0.07).loft([{ p: [0, 0, 0.045], r: [0.056, 0.062] }, { p: [0, -0.004, 0.15], r: [0.062, 0.066] }, { p: [0.004, 0.0, 0.3], r: [0.072, 0.076] }, { p: [0, 0, 0.56], r: 0.088 }], { sides: 8, rough: 0.06, ref: [0, 1, 0] });
    m.color(shade(o.top, 0.86), 0.05).loft([{ p: [0, 0, 0.03], r: [0.059, 0.065] }, { p: [0, 0, 0.075], r: [0.063, 0.069] }], { sides: 8, rough: 0.05, ref: [0, 1, 0] });
    if (o.cut === 'flannel' || o.cut === 'pyjamas') for (const z of [0.13, 0.2, 0.28]) m.color(o.accent, 0.05).loft([{ p: [0, -0.002, z], r: [0.066, 0.07] }, { p: [0, -0.002, z + 0.018], r: [0.067, 0.071] }], { sides: 8, rough: 0.04, ref: [0, 1, 0], cap: false });
    if (o.cut === 'tracksuit') for (const y of [-0.016, 0.004, 0.024]) m.color(o.accent, 0.04).stick([[0.066 * s, y, 0.08], [0.084 * s, y * 1.2, 0.4]], 0.006, 0.006, { sides: 3 });
    m.bone(b.hand).color(shade(skin, 0.97), 0.04).loft([{ p: [0, 0, 0.1], r: [0.036, 0.04], bone: [b.sleeve, 0, 0] }, { p: [0, 0, 0.045], r: [0.035, 0.04], bone: [b.sleeve, b.hand, 0.3] }, { p: [0, 0, 0.0], r: [0.034, 0.043], bone: [b.sleeve, b.hand, 0.75] }, { p: [0, -0.002, -0.05], r: [0.036, 0.062] }, { p: [0, -0.002, -0.105], r: [0.034, 0.066] }, { p: [0, -0.002, -0.122], r: [0.024, 0.06] }], { sides: 8, rough: 0.05, ref: [0, 1, 0] });
    for (let i = 0; i < 3; i++) {
      const y = 0.042 - i * 0.042;
      const long = [0.98, 1.06, 0.9][i];
      const top = -0.166 - (long - 1) * 0.05;
      finger(m.bone(b.fingers).color(skin, 0.03), [[0, y, -0.098, 0.0235], [0, y * 1.01, -0.12, 0.0222], [0, y * 1.02, -0.146, 0.0202], [0, y * 1.03, top + 0.004, 0.0216], [0, y * 1.03, top - 0.012, 0.012]]);
      const end = -0.166 - 0.052 * long;
      finger(m.bone(b.tips).color(shade(skin, 1.03), 0.03), [[0, y * 1.03, -0.156, 0.012], [0, y * 1.03, -0.168, 0.0212], [0, y * 1.03, -0.19, 0.0186], [-0.001 * s, y * 1.03, end, 0.0168], [-0.001 * s, y * 1.03, end - 0.009, 0.0115], [-0.001 * s, y * 1.03, end - 0.012, 0.003]]);
      m.color(shade(skin, 1.24), 0.02).disc([0.0172 * s, y * 1.03, end + 0.009], 0.0102, [s, 0, -0.3], 7);
    }
    finger(m.bone(b.thumb).color(skin, 0.03), [[-0.004 * s, 0.026, -0.016, 0.027], [-0.008 * s, 0.052, -0.05, 0.0255], [-0.012 * s, 0.078, -0.082, 0.0232], [-0.0125 * s, 0.081, -0.092, 0.013]]);
    finger(m.bone(b.thumb2).color(shade(skin, 1.03), 0.03), [[-0.012 * s, 0.077, -0.074, 0.013], [-0.012 * s, 0.079, -0.086, 0.0228], [-0.014 * s, 0.085, -0.116, 0.0205], [-0.016 * s, 0.09, -0.142, 0.0186], [-0.0165 * s, 0.0915, -0.152, 0.012], [-0.0165 * s, 0.092, -0.155, 0.003]]);
    m.color(shade(skin, 1.24), 0.02).disc([-0.0155 * s, 0.1075, -0.134], 0.0112, [0, 1, -0.22], 7);
  },
});

const SPECS = { R: spec(1), L: spec(-1) };

export function armRig(look, side) {
  const l = cleanLook(look);
  return buildRig(`arm-${side}-${l.color}-${l.outfit}`, SPECS[side], l);
}
