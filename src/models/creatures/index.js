import { Mesher } from '../mesher.js';
import { buildRig } from '../rig.js';
import { lucky } from './lucky.js';
import { croak, drawSac, drawSacInside, drawTongue, drawTongueTip } from './croak.js';
import { crown } from './crown.js';
import { rotgut, drawLog } from './rotgut.js';
import { quiet } from './quiet.js';
import { rade } from './rade.js';

// Creature name in data/bosses.js to its model.
export const CREATURE_MODELS = { rabbit: lucky, frog: croak, deer: crown, bear: rotgut, owl: quiet, rade };

export const creatureRig = (type, look = null) => buildRig(`creature-${type}-${look ? JSON.stringify(look) : ''}`, CREATURE_MODELS[type], look);

// Pieces that hang on a creature but are not part of its skin.
const PIECES = { sac: drawSac, sacInside: drawSacInside, tongue: drawTongue, tongueTip: drawTongueTip, log: drawLog };
const made = new Map();

export function pieceGeometry(name) {
  if (!made.has(name)) {
    const m = new Mesher(name.length * 5 + 1);
    PIECES[name](m);
    made.set(name, m.build());
  }
  return made.get(name);
}
