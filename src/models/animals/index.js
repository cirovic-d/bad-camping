import { buildRig } from '../rig.js';
import { rabbit, frog } from './small.js';
import { fox, wolf, cerberus } from './dogs.js';
import { deer, boar, unicorn, centaur } from './hoofed.js';
import { pheasant, owl, bat } from './winged.js';
import { tearOpen } from './torn.js';

// Animal name in data/animals.js to its model.
export const ANIMAL_MODELS = { rabbit, frog, pheasant, fox, deer, boar, wolf, owl, bat, unicorn, centaur, cerberus };

export const animalRig = (type, look = 0) => buildRig(`${type}-${look % 4}`, ANIMAL_MODELS[type], look % 4);

export function tornRig(type, look = 0, bloody = true) {
  return buildRig(`${type}-${look % 4}-torn${bloody ? '' : '-leaves'}`, tearOpen(ANIMAL_MODELS[type], type, bloody), look % 4);
}
