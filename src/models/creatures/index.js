import { buildRig } from '../rig.js';
import { rade } from './rade.js';

// Creature name in data/bosses.js to its model.
export const CREATURE_MODELS = { rade };

export const creatureRig = (type, look = null) => buildRig(`creature-${type}-${look ? JSON.stringify(look) : ''}`, CREATURE_MODELS[type], look);
