import { buildRig } from '../rig.js';
import { drawHead, EYE_Y } from './head.js';
import { drawBody, SHOULDER, ELBOW, WRIST } from './body.js';
import { cleanLook } from './looks.js';

// A camper, facing +z, eyes at about 1.66 m.

const side = ([x, y, z], s) => [x * s, y, z];

const spec = {
  seed: 3,
  bones: {
    root: [null, [0, 0, 0]], hips: ['root', [0, 0.86, 0]], chest: ['hips', [0, 1.02, 0]], head: ['chest', [0, 1.32, 0]],
    eyeL: ['head', [0.058, EYE_Y, 0.11]], eyeR: ['head', [-0.058, EYE_Y, 0.11]], lidL: ['head', [0.058, EYE_Y + 0.02, 0.11]], lidR: ['head', [-0.058, EYE_Y + 0.02, 0.11]],
    mouth: ['head', [0, 1.49, 0.14]], brows: ['head', [0, 1.73, 0.14]], hat: ['head', [0, 1.8, 0]],
    armL: ['chest', side(SHOULDER, 1)], armL2: ['armL', side(ELBOW, 1)], handL: ['armL2', side(WRIST, 1)], armR: ['chest', side(SHOULDER, -1)], armR2: ['armR', side(ELBOW, -1)], handR: ['armR2', side(WRIST, -1)],
    legL: ['hips', [0.095, 0.82, 0]], legL2: ['legL', [0.1, 0.46, 0.01]], legR: ['hips', [-0.095, 0.82, 0]], legR2: ['legR', [-0.1, 0.46, 0.01]],
    footL: ['legL2', [0.106, 0.1, 0]], footR: ['legR2', [-0.106, 0.1, 0]],
  },
  limbs: {
    hat: { tip: [0, 0.16, 0], stiff: 170, drag: 8, limit: 0.5 },
    head: { tip: [0, 0.35, 0], dead: true, limit: 0.8 },
    armL: { tip: [0.045, -0.255, 0], dead: true, limit: 2.4 }, armL2: { tip: [0.017, -0.33, 0.02], dead: true, limit: 1.5 }, armR: { tip: [-0.045, -0.255, 0], dead: true, limit: 2.4 }, armR2: { tip: [-0.017, -0.33, 0.02], dead: true, limit: 1.5 },
    legL: { tip: [0, -0.36, 0], dead: true, limit: 1.3 }, legL2: { tip: [0, -0.36, 0], dead: true, limit: 1.2 }, legR: { tip: [0, -0.36, 0], dead: true, limit: 1.3 }, legR2: { tip: [0, -0.36, 0], dead: true, limit: 1.2 },
  },
  draw(m, b, look) {
    drawBody(m, b, look);
    drawHead(m, b, look);
  },
};

export function camperRig(look) {
  const l = cleanLook(look);
  return buildRig(`camper-${l.color}${l.outfit}${l.hat}${l.face}`, spec, l);
}

export const ARM = {
  upper: Math.hypot(ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2]),
  lower: Math.hypot(WRIST[0] - ELBOW[0], WRIST[1] - ELBOW[1], WRIST[2] - ELBOW[2]),
};
