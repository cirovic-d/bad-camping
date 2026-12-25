import * as camp from './camp.js';
import { van } from './van.js';
import { hut, barrel, crate } from './hut.js';
import * as wild from './wild.js';
import * as ruins from './ruins.js';
import { wreck } from './wreck.js';

// Prop name in layout.js to the function that draws it. Tents, chests, coolers and the road's
// root knots change during the game, so scenery.js draws those by itself.
export const PROP_MODELS = {
  firepit: camp.firepit, logseat: camp.logseat, trophypost: camp.trophypost, noticeboard: camp.noticeboard, mirror: camp.mirror, radio: camp.radio,
  camptable: camp.camptable, woodpile: camp.woodpile, lightpole: camp.lightpole, van, hut, barrel, crate,
  giantstump: wild.giantstump, smallstump: wild.smallstump, logpile: wild.logpile, hangingoak: wild.hangingoak, altar: wild.altar, slab: wild.slab, cairn: wild.cairn,
  deadtree: wild.deadtree, watchtower: wild.watchtower, menhir: wild.menhir, menhirtall: wild.menhirtall, menhirfallen: wild.menhirfallen, boulder: wild.boulder, fallenlog: wild.fallenlog,
  jetty: ruins.jetty, rowboat: ruins.rowboat, cave: ruins.cave, torntent: ruins.torntent, coldfire: ruins.coldfire, gianttree: ruins.gianttree, splittree: ruins.splittree,
  ruin: ruins.ruin, wreck, meteor: ruins.meteor, roadblock: ruins.roadblock,
};
