import RAPIER from '@dimforge/rapier3d-compat';
import { DT } from '../config.js';
import { MAP_SIZE } from '../data/map.js';

let ready = null;

// Rapier is WebAssembly and has to load once before the first Physics is made.
export function loadPhysics() {
  ready ??= RAPIER.init();
  return ready;
}

const GRAVITY = 14;
const MIN_HALF = 0.03;
const FORGET_AFTER = 90; // steps

// For whatever was alive once: shot animals and dead friends. Such a body falls over like
// anything else, but it is a sack and not a barrel: once it is slow it does not roll about its
// long side, or it would go down every slope for half a minute. Returns whether it lies so
// quietly that it may as well stay there.
export function likeASack(body, speed) {
  if (speed > 2) return false;
  const q = body.rotation();
  const w = body.angvel();
  const x = 2 * (q.x * q.y - q.w * q.z);
  const y = 1 - 2 * (q.x * q.x + q.z * q.z);
  const z = 2 * (q.y * q.z + q.w * q.x);
  const roll = w.x * x + w.y * y + w.z * z;
  body.setAngvel({ x: w.x - x * roll, y: w.y - y * roll, z: w.z - z * roll }, false);
  return Math.abs(y) < 0.4 && speed < 0.5;
}

// Moves loose things: items, carcasses and limp campers. Only moving things have a body here.
// Rapier slows down with every static shape it holds, so trees and walls are added when
// something moves near them and forgotten soon after.
export class Physics {
  constructor(world, gravityScale = 1) {
    this.world = world;
    this.rapier = new RAPIER.World({ x: 0, y: -GRAVITY * gravityScale, z: 0 });
    this.rapier.timestep = DT;
    this.solids = new Map(); // our collider -> { made, seen }
    this.bodies = new Set();
    this.steps = 0;
    this.useSolid = this.useSolid.bind(this);
    this.addGround(world.terrain);
  }

  addGround(terrain) {
    const { n, heights } = terrain.heightfield(2);
    const scale = { x: MAP_SIZE, y: 1, z: MAP_SIZE };
    this.rapier.createCollider(RAPIER.ColliderDesc.heightfield(n, n, heights, scale).setFriction(0.9));
  }

  useSolid(col) {
    const known = this.solids.get(col);
    if (known) known.seen = this.steps;
    else this.solids.set(col, { made: this.rapier.createCollider(solidDesc(col)), seen: this.steps });
  }

  forgetSolids() {
    for (const [col, entry] of this.solids) {
      if (col.on && this.steps - entry.seen < FORGET_AFTER) continue;
      this.rapier.removeCollider(entry.made, true);
      this.solids.delete(col);
    }
  }

  // shape: { r } ball, { capsule: [half length, radius] } or [hx, hy, hz] box.
  addBody(shape, mass, x, y, z, options = {}) {
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setCcdEnabled(true)
      .setLinearDamping(options.drag ?? 0.12)
      .setAngularDamping(options.spinDrag ?? 0.9);
    if (options.q) desc.setRotation(options.q);
    const body = this.rapier.createRigidBody(desc);
    const col = shapeDesc(shape).setMass(Math.max(0.15, mass));
    col.setFriction(options.friction ?? 0.8).setRestitution(options.bounce ?? 0.25);
    this.rapier.createCollider(col, body);
    this.bodies.add(body);
    return body;
  }

  removeBody(body) {
    if (!this.bodies.delete(body)) return;
    this.rapier.removeRigidBody(body);
  }

  step() {
    if (this.bodies.size === 0) return;
    this.steps++;
    for (const body of this.bodies) {
      const p = body.translation();
      const v = body.linvel();
      this.world.colliders.forNear(p.x, p.z, 1.5 + Math.hypot(v.x, v.z) * 0.12, this.useSolid);
    }
    if (this.steps % 30 === 0) this.forgetSolids();
    this.rapier.step();
  }

  free() {
    this.rapier.free();
  }
}

function solidDesc(col) {
  const half = (col.y1 - col.y0) / 2;
  const desc = col.box ? RAPIER.ColliderDesc.cuboid(col.hx, half, col.hz) : RAPIER.ColliderDesc.cylinder(half, col.r);
  desc.setTranslation(col.x, col.y0 + half, col.z).setFriction(0.7).setRestitution(0.2);
  if (col.box) desc.setRotation({ x: 0, y: Math.sin(col.yaw / 2), z: 0, w: Math.cos(col.yaw / 2) });
  return desc;
}

function shapeDesc(shape) {
  if (shape.r) return RAPIER.ColliderDesc.ball(Math.max(MIN_HALF, shape.r));
  if (shape.capsule) return RAPIER.ColliderDesc.capsule(shape.capsule[0], shape.capsule[1]);
  const [x, y, z] = shape;
  return RAPIER.ColliderDesc.cuboid(Math.max(MIN_HALF, x), Math.max(MIN_HALF, y), Math.max(MIN_HALF, z));
}
