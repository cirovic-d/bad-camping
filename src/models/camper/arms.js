import { buildRig } from '../rig.js';
import { shade } from '../palette.js';
import { OUTFITS, SKINS, cleanLook } from './looks.js';

// The hands a player sees of themselves. The wrist is at the origin, fingers point toward -z,
// the palm of the right hand faces -x and the thumb is on top. The sleeve runs back along +z.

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
      m.bone(b.fingers).color(skin, 0.05).stick([[0, y, -0.104], [0, y * 1.03, -0.166 - (long - 1) * 0.05]], 0.0235, 0.0215, { sides: 7, rough: 0.05 });
      m.bone(b.tips).stick([[0, y * 1.03, -0.166], [-0.001 * s, y * 1.03, -0.166 - 0.052 * long]], 0.0215, 0.017, { sides: 7, rough: 0.05 });
      m.color(shade(skin, 1.16), 0.02).disc([0.0185 * s, y * 1.03, -0.2 - (long - 1) * 0.06], 0.0105, [s, 0, -0.35], 6);
    }
    m.bone(b.thumb).color(skin, 0.05).stick([[-0.004 * s, 0.03, -0.022], [-0.012 * s, 0.078, -0.082]], 0.028, 0.0225, { sides: 7, rough: 0.05 });
    m.bone(b.thumb2).stick([[-0.012 * s, 0.078, -0.082], [-0.016 * s, 0.09, -0.142]], 0.0225, 0.0175, { sides: 7, rough: 0.05 });
  },
});

const SPECS = { R: spec(1), L: spec(-1) };

export function armRig(look, side) {
  const l = cleanLook(look);
  return buildRig(`arm-${side}-${l.color}-${l.outfit}`, SPECS[side], l);
}
