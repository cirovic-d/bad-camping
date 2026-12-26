import { DT } from '../config.js';
import { HARVEST_TIME, harvest } from './harvest.js';
import { canAct, holdsKnife, isSolo, nearFire, getUp, HELP_TIME, REVIVE_TIME } from './players.js';
import { BTN } from './movement.js';
import { RANGE, SLACK } from './range.js';

// Things that need the key held down: cutting up a carcass, helping a friend up, bringing
// one back at the campfire, and dragging yourself up when you are alone.

const KINDS = {
  harvest: {
    time: HARVEST_TIME,
    target: (sim, p, id) => {
      const t = sim.things.get(id);
      return canAct(p) && holdsKnife(p) && t?.kind === 'carcass' && !t.holder && close(p, t.x, t.z, RANGE.thing) ? t : null;
    },
    done: (sim, p, t) => harvest(sim, p, t),
  },
  help: {
    time: HELP_TIME,
    target: (sim, p, id) => {
      const o = sim.playerById(id);
      return canAct(p) && o?.online && o.state === 'down' && close(p, o.body.x, o.body.z, RANGE.down) ? o : null;
    },
    during: (sim, o) => (o.helped = true),
    done: (sim, p, o) => {
      getUp(sim, o, 35);
      sim.stat(p, 'revives', 1);
    },
  },
  revive: {
    time: REVIVE_TIME,
    target: (sim, p, id) => {
      const o = sim.playerById(id);
      const ok = canAct(p) && !p.carry && o?.online && o.state === 'dead' && !o.carriedBy && sim.fire.lit;
      return ok && close(p, o.body.x, o.body.z, RANGE.dead) && nearFire(o.body.x, o.body.z, 5) ? o : null;
    },
    done: (sim, p, o) => {
      getUp(sim, o, 60);
      sim.stat(p, 'revives', 1);
      sim.event('revived', { p: o.index });
    },
  },
  self: {
    time: HELP_TIME,
    target: (sim, p) => (p.state === 'down' && isSolo(sim) && p.soloRevives > 0 ? p : null),
    during: (sim, p) => (p.helped = true),
    done: (sim, p) => {
      p.soloRevives--;
      getUp(sim, p, 45);
    },
  },
};

const close = (p, x, z, r) => Math.hypot(p.body.x - x, p.body.z - z) < r + SLACK;

export function startHold(sim, p, kind, id) {
  const def = KINDS[kind];
  if (!def || !def.target(sim, p, id)) return false;
  p.hold = { kind, id, t: 0, time: def.time, grace: 8 };
  return true;
}

export function stopHold(p) {
  p.hold = null;
}

export function stepHolds(sim) {
  for (const p of sim.playerList) {
    const { hold } = p;
    if (!hold) continue;
    const def = KINDS[hold.kind];
    // The key state travels on another channel than the command, so allow it a moment.
    const held = p.input.b & BTN.INTERACT || hold.grace-- > 0;
    const target = held && p.online ? def.target(sim, p, hold.id) : null;
    if (!target) {
      p.hold = null;
      continue;
    }
    def.during?.(sim, target);
    hold.t += DT;
    if (hold.t < hold.time) continue;
    p.hold = null;
    def.done(sim, p, target);
  }
}
