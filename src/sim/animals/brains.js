import { rabbit } from './rabbit.js';
import { frog } from './frog.js';
import { pheasant } from './pheasant.js';
import { fox } from './fox.js';
import { deer } from './deer.js';
import { boar } from './boar.js';
import { wolf } from './wolf.js';
import { owl, bat } from './nightflyers.js';
import { unicorn, centaur, cerberus } from './legendary.js';

// A brain has think (a few times a second), move (every tick) and optionally
// heard, hurt and spawn. Animals in data/animals.js name the brain they use.
export const BRAINS = { rabbit, frog, pheasant, fox, deer, boar, wolf, owl, bat, unicorn, centaur, cerberus };
