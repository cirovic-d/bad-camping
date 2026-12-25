// Ready-made handfuls of particles for the things that happen in the forest.

const r = (a) => (Math.random() - 0.5) * 2 * a;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const RED = ['#b3262a', '#8f1d24', '#cf3a35'];
const AUTUMN = ['#c8622d', '#d99a3a', '#8f5a34', '#b5483a'];
const DUST = { dirt: '#a08663', leaves: '#8a7350', grass: '#87955f', rock: '#9a9a96', wood: '#b48a5c', water: '#cfe2e2', metal: '#c9c9c4', cloth: '#b9ab92', '': '#a08663' };
// What hangs in the air is paler than what it came from.
const PALE = { dirt: '#cdb38c', leaves: '#b8a47c', grass: '#bfbca2', rock: '#bdbcb6', wood: '#cfb288', water: '#dfeeee', metal: '#d6d6d0', cloth: '#d2c6ae', '': '#cdb38c' };
const MUTANT = ['#3fb8a6', '#7a4ea8', '#58d0b4'];

export class Bursts {
  constructor(particles, settings) {
    this.p = particles;
    this.settings = settings;
  }

  // Bits of whatever was hit. n: how badly. strange: teal and purple for the creatures.
  gore(x, y, z, n = 8, { strange = false, power = 1 } = {}) {
    const leaves = this.settings.blood === false;
    for (let i = 0; i < n; i++) {
      const color = strange && i % 3 ? pick(MUTANT) : leaves ? pick(AUTUMN) : pick(RED);
      const o = { x: x + r(0.08), y: y + r(0.08), z: z + r(0.08), vx: r(2.2) * power, vy: (1 + Math.random() * 2.6) * power, vz: r(2.2) * power, color, spin: r(12) };
      if (leaves) this.p.add('leaf', { ...o, size: 0.13 + Math.random() * 0.1, life: 1.6 + Math.random(), fall: 3.5, drag: 2, flutter: 0.8, floor: true });
      else this.p.add('chunk', { ...o, size: 0.045 + Math.random() * 0.075, life: 1.3 + Math.random() * 1.4, fall: 12, floor: true, curve: 2 });
    }
  }

  feathers(x, y, z, n, colors) {
    for (let i = 0; i < n; i++) this.p.add('leaf', { x: x + r(0.15), y: y + r(0.15), z: z + r(0.15), vx: r(1.8), vy: 0.6 + Math.random() * 1.8, vz: r(1.8), color: pick(colors), size: 0.12 + Math.random() * 0.12, life: 2 + Math.random() * 1.5, fall: 1.6, drag: 1.9, flutter: 1.1, spin: r(6), floor: true });
  }

  dust(x, y, z, n = 5, { mat = '', size = 0.22, power = 1, color = null } = {}) {
    const many = Math.ceil(n * 1.5);
    for (let i = 0; i < many; i++) this.p.add('puff', { x: x + r(0.14), y: y + Math.random() * 0.1, z: z + r(0.14), vx: r(1.3) * power, vy: (0.35 + Math.random() * 0.8) * power, vz: r(1.3) * power, color: color ?? PALE[mat] ?? PALE.dirt, size: size * (0.3 + Math.random() * 0.65), life: 0.4 + Math.random() * 0.5, drag: 3.4, spin: r(3), curve: 1 });
  }

  chips(x, y, z, nx, ny, nz, mat, n = 6) {
    if (mat === 'water') return this.splash(x, y, z, 0.5);
    const color = DUST[mat] ?? DUST.dirt;
    for (let i = 0; i < n; i++) this.p.add('chunk', { x, y, z, vx: nx * 2 + r(1.6), vy: ny * 2 + 0.6 + Math.random() * 1.8, vz: nz * 2 + r(1.6), color, size: 0.03 + Math.random() * 0.045, life: 0.7 + Math.random() * 0.7, fall: 11, spin: r(16), floor: true, curve: 2 });
    if (mat === 'metal' || mat === 'rock') this.sparks(x, y, z, 5, 3);
    this.dust(x, y, z, 3, { mat, size: 0.16, power: 0.7 });
    return undefined;
  }

  sparks(x, y, z, n, power = 3, color = '#ffb347') {
    for (let i = 0; i < n; i++) this.p.add('glow', { x, y, z, vx: r(power), vy: r(power * 0.6) + power * 0.5, vz: r(power), color, bright: 2.4, to: '#b3362a', size: 0.02 + Math.random() * 0.016, stretch: 5, life: 0.18 + Math.random() * 0.28, fall: 9, drag: 1.2 });
  }

  splash(x, y, z, v = 1) {
    const n = Math.round(6 + v * 14);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const out = (0.5 + Math.random()) * (0.8 + v);
      this.p.add('chunk', { x: x + Math.cos(a) * 0.12, y: y + 0.03, z: z + Math.sin(a) * 0.12, vx: Math.cos(a) * out, vy: 1.4 + Math.random() * 2.2 * (0.6 + v), vz: Math.sin(a) * out, color: pick(['#dfeeee', '#a9cfcf', '#86b5b8']), size: 0.05 + Math.random() * 0.06 * (0.5 + v), life: 0.55 + Math.random() * 0.4, fall: 11, spin: r(9) });
    }
  }

  leaves(x, y, z, n = 10, spread = 0.8, up = 1.6) {
    for (let i = 0; i < n; i++) this.p.add('leaf', { x: x + r(spread), y: y + Math.random() * 0.2, z: z + r(spread), vx: r(1.6), vy: up * (0.4 + Math.random()), vz: r(1.6), color: pick([...AUTUMN, '#7d8f4a', '#94a25a']), size: 0.12 + Math.random() * 0.12, life: 1.4 + Math.random() * 1.4, fall: 3.2, drag: 1.8, flutter: 0.9, spin: r(8), floor: true });
  }

  muzzle(x, y, z, dx, dy, dz, big = 1) {
    for (let i = 0; i < 5; i++) this.p.add('glow', { x, y, z, vx: dx * (4 + i * 2) + r(1.4), vy: dy * (4 + i * 2) + r(1.4), vz: dz * (4 + i * 2) + r(1.4), color: '#ffe9a8', to: '#ff7a2e', bright: 3, size: 0.07 * big, stretch: 2.4, life: 0.05 + Math.random() * 0.05 });
    this.dust(x + dx * 0.2, y + dy * 0.2, z + dz * 0.2, Math.round(2 * big), { color: '#cfcac0', size: 0.13 * big, power: 0.6 });
  }

  shell(x, y, z, vx, vy, vz, red) {
    this.p.add('shell', { x, y, z, vx, vy, vz, color: red ? '#b5483a' : '#d9ab4c', size: red ? 0.05 : 0.036, stretch: 1, life: 3.5, fall: 11, spin: 18, floor: true, curve: 2 });
  }

  flame(x, y, z, size = 1, spread = 0.2) {
    const hot = Math.random();
    this.p.add('glow', { x: x + r(spread), y, z: z + r(spread), vx: r(0.14), vy: 0.7 + Math.random() * 0.8, vz: r(0.14), color: hot > 0.45 ? '#ffd257' : '#ff9a2e', to: '#d9381e', bright: 1.7, size: size * (0.16 + Math.random() * 0.17), stretch: 1.75, life: 0.34 + Math.random() * 0.38, drag: 0.4 });
  }

  ember(x, y, z) {
    this.p.add('glow', { x: x + r(0.2), y, z: z + r(0.2), vx: r(0.3), vy: 0.9 + Math.random() * 0.9, vz: r(0.3), color: '#ffb04a', to: '#c43a1c', bright: 2.4, size: 0.016 + Math.random() * 0.016, life: 1.2 + Math.random() * 1.6, flutter: 0.5, drag: 0.25 });
  }

  smoke(x, y, z, color = '#8d8a88', size = 0.28) {
    this.p.add('smoke', { x: x + r(0.12), y, z: z + r(0.12), vx: r(0.12) + 0.12, vy: 0.55 + Math.random() * 0.4, vz: r(0.12) + 0.05, color, size, grow: 2.4, life: 2.4 + Math.random() * 1.6, spin: r(0.8), curve: 1 });
  }

  spore(x, y, z) {
    this.p.add('glow', { x: x + r(9), y: y + Math.random() * 3.4, z: z + r(9), vx: r(0.16), vy: 0.05 + Math.random() * 0.12, vz: r(0.16), color: Math.random() > 0.4 ? '#58e0c4' : '#a878e8', bright: 1.5, size: 0.025 + Math.random() * 0.03, life: 5 + Math.random() * 4, flutter: 0.35, curve: 1 });
  }

  firefly(x, y, z) {
    this.p.add('glow', { x: x + r(12), y: y + 0.3 + Math.random() * 1.8, z: z + r(12), vx: r(0.25), vy: r(0.08), vz: r(0.25), color: '#e6f07a', bright: 1.8, size: 0.022, life: 3 + Math.random() * 3, flutter: 0.6, curve: 1 });
  }

  fly(x, y, z) {
    this.p.add('chunk', { x: x + r(0.16), y: y + 0.08 + Math.random() * 0.2, z: z + r(0.16), vx: r(0.5), vy: r(0.3), vz: r(0.5), color: '#1f1c1c', size: 0.016, life: 0.6 + Math.random() * 0.5, flutter: 1.6, spin: 20, curve: 2 });
  }

  goo(x, y, z, n, color = '#58d0b4') {
    for (let i = 0; i < n; i++) this.p.add('glow', { x: x + r(0.1), y: y + r(0.08), z: z + r(0.1), vx: r(1.6), vy: 0.6 + Math.random() * 2, vz: r(1.6), color, bright: 1.2, size: 0.05 + Math.random() * 0.07, life: 0.6 + Math.random() * 0.5, fall: 9, spin: r(8) });
  }

  // A thread of cold light.
  wisp(x, y, z, power = 0.6) {
    this.p.add('glow', { x: x + r(0.5), y: y + r(0.7), z: z + r(0.7), vx: r(power), vy: 0.3 + Math.random() * power, vz: r(power), color: '#8ff0e0', bright: 1.5, size: 0.03 + Math.random() * 0.04, stretch: 2, life: 0.7 + Math.random() * 0.7, drag: 1.4, flutter: 0.4 });
  }

  // Earth thrown up from below.
  soil(x, y, z, n, power = 1, spread = 0.6) {
    for (let i = 0; i < n; i++) this.p.add('chunk', { x: x + r(spread), y: y + 0.05, z: z + r(spread), vx: r(2) * power, vy: (2 + Math.random() * 3) * power, vz: r(2) * power, color: pick(['#5a4433', '#6b523c', '#4a382b', '#7d8f4a']), size: 0.08 + Math.random() * 0.17, life: 1 + Math.random() * 1.3, fall: 13, spin: r(9), floor: true, curve: 2 });
  }

  // A circle of dust that runs outward along the ground.
  ring(x, y, z, n, speed, color = '#b6a283') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      this.p.add('puff', { x: x + Math.cos(a) * 0.8, y, z: z + Math.sin(a) * 0.8, vx: Math.cos(a) * speed, vy: 0.5, vz: Math.sin(a) * speed, color, size: 0.42, grow: 0.8, life: 0.62, drag: 2.4, spin: r(3), curve: 1 });
    }
  }

  coins(x, y, z, n) {
    for (let i = 0; i < Math.min(12, n); i++) this.p.add('glow', { x: x + r(0.1), y, z: z + r(0.1), vx: r(0.8), vy: 1.4 + Math.random() * 1.2, vz: r(0.8), color: '#f0c04a', bright: 1.15, size: 0.045, stretch: 0.35, life: 0.5 + Math.random() * 0.3, fall: 8, spin: r(20) });
  }

  rain(x, y, z) {
    for (let i = 0; i < 9; i++) this.p.add('glow', { x: x + r(11), y: y + 5 + Math.random() * 5, z: z + r(11), vx: 0.9, vy: -13, vz: 0.4, color: '#8fa3b0', bright: 0.75, size: 0.011, stretch: 26, life: 0.62 });
  }
}
