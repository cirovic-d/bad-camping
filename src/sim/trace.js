import { raycastWorld } from './world/raycast.js';
import { ANIMALS } from '../data/animals.js';
import { headScale } from '../data/mods.js';
import { bossSpheres } from './bosses/shape.js';

// Finds what a bullet or a blade meets first: scenery, animals, creatures or friends.
// `rewind` is how many ticks behind the shooter was looking, so fair hits stay hits.

const NECK = 1.32;

export const trace = { kind: 'none', ref: null, part: 'body', t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, mat: '', col: null };

let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 0;

export function traceRay(sim, shooter, sx, sy, sz, ux, uy, uz, range, rewind = 0) {
  ox = sx; oy = sy; oz = sz; dx = ux; dy = uy; dz = uz;
  const world = raycastWorld(sim.world, ox, oy, oz, dx, dy, dz, range);
  trace.kind = world.hit ? 'world' : 'none';
  trace.ref = null;
  trace.part = 'body';
  trace.t = world.t;
  trace.mat = world.mat;
  trace.col = world.col;
  trace.nx = world.nx;
  trace.ny = world.ny;
  trace.nz = world.nz;
  const at = ((sim.tick - rewind) & 15) * 3;
  traceAnimals(sim, at);
  traceBoss(sim);
  tracePlayers(sim, shooter, at);
  trace.x = ox + dx * trace.t;
  trace.y = oy + dy * trace.t;
  trace.z = oz + dz * trace.t;
  return trace;
}

function sphere(cx, cy, cz, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const fz = oz - cz;
  const b = fx * dx + fy * dy + fz * dz;
  const c = fx * fx + fy * fy + fz * fz - r * r;
  if (c > 0 && b > 0) return -1;
  const disc = b * b - c;
  if (disc < 0) return -1;
  return Math.max(0, -b - Math.sqrt(disc));
}

function accept(t, kind, ref, part, cx, cy, cz) {
  if (!(t >= 0 && t < trace.t)) return;
  trace.t = t;
  trace.kind = kind;
  trace.ref = ref;
  trace.part = part;
  trace.mat = 'flesh';
  trace.col = null;
  const hx = ox + dx * t - cx;
  const hy = oy + dy * t - cy;
  const hz = oz + dz * t - cz;
  const len = Math.hypot(hx, hy, hz) || 1;
  trace.nx = hx / len;
  trace.ny = hy / len;
  trace.nz = hz / len;
}

function traceAnimals(sim, at) {
  const big = headScale(sim.mods, 'animal');
  for (const a of sim.animals.values()) {
    if (a.gone) continue;
    const x = a.trail[at];
    const y = a.trail[at + 1];
    const z = a.trail[at + 2];
    // Quick reject before the exact spheres.
    const along = (x - ox) * dx + (y - oy) * dy + (z - oz) * dz;
    if (along < -2.5 || along > trace.t + 2.5) continue;
    const def = sim.animalDef(a);
    const [bu, bf, br] = def.body;
    const [hu, hf, hr] = def.head;
    const s = a.size;
    const fx = -Math.sin(a.yaw) * s;
    const fz = -Math.cos(a.yaw) * s;
    accept(sphere(x + fx * bf, y + bu * s, z + fz * bf, br * s), 'animal', a, 'body', x + fx * bf, y + bu * s, z + fz * bf);
    accept(sphere(x + fx * hf, y + hu * s, z + fz * hf, hr * s * big), 'animal', a, 'head', x + fx * hf, y + hu * s, z + fz * hf);
  }
}

function traceBoss(sim) {
  const boss = sim.boss;
  if (!boss || boss.hidden) return;
  for (const s of bossSpheres(boss, headScale(sim.mods, 'creature'))) accept(sphere(s.x, s.y, s.z, s.r), 'boss', boss, s.part, s.x, s.y, s.z);
  for (const m of boss.minions) accept(sphere(m.x, m.y + 1.0, m.z, 0.75), 'minion', m, 'body', m.x, m.y + 1, m.z);
}

function tracePlayers(sim, shooter, at) {
  const big = headScale(sim.mods, 'camper');
  for (const p of sim.playerList) {
    if (p === shooter || !p.online || p.state === 'dead' || p.state === 'bed' || p.state === 'inside') continue;
    const x = p.trail[at];
    const y = p.trail[at + 1];
    const z = p.trail[at + 2];
    if (p.state === 'down') {
      accept(sphere(x, y + 0.3, z, 0.4), 'player', p, 'body', x, y + 0.3, z);
      continue;
    }
    const low = p.body.crouch ? 0.6 : 1;
    accept(sphere(x, y + 0.5 * low, z, 0.34), 'player', p, 'body', x, y + 0.5 * low, z);
    accept(sphere(x, y + 1.05 * low, z, 0.36), 'player', p, 'body', x, y + 1.05 * low, z);
    // A head grows from the neck up.
    const head = y + (NECK + (1.58 - NECK) * big) * low;
    accept(sphere(x, head, z, 0.24 * big), 'player', p, 'head', x, head, z);
  }
}

export const animalStats = (type) => ANIMALS[type];
