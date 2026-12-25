import { Quaternion, Vector3 } from 'three';
import { gunStats, kin } from '../../data/weapons.js';
import { shotSpread } from '../../sim/gunstate.js';
import { raycastWorld } from '../../sim/world/raycast.js';

// Own shots are seen and heard at once. What they hit is up to the host.

const IMPACT = { wood: 'hit_wood', leaves: 'hit_dirt', grass: 'hit_dirt', dirt: 'hit_dirt', rock: 'hit_rock', metal: 'hit_metal', water: 'splash_small', cloth: 'hit_dirt' };
const dir = new Vector3();
const point = new Vector3();
const to = new Vector3();
const spare = new Quaternion();

export class Gunfire {
  constructor(game) {
    this.game = game;
    this.since = 9; // seconds since the last own shot
  }

  update(dt) {
    this.since += dt;
  }

  own(stack) {
    const { game } = this;
    const stats = gunStats(stack);
    const { eye, hands, controls, client, sound, stage } = game;
    const { camera } = stage;
    this.since = 0;
    hands.shot(stats.recoil);
    eye.kick(stats.recoil * (game.aiming ? 0.8 : 1.1));
    controls.pitch = Math.min(1.54, controls.pitch + stats.recoil * 0.0035);
    if (stats.recoil > 3) eye.shake(stats.recoil * 0.05);
    sound.play(`shot_${kin(stack.type)}`);
    if (stats.bolt) sound.play('bolt', { delay: 0.42 });
    if (stack.type !== 'shotgun') sound.play(stats.bolt ? 'shell_big' : 'shell', { delay: (stats.bolt ? 0.95 : 0.4) + Math.random() * 0.12, gain: 0.8 });
    // From the overlay's space into the world, so that streaks start at the barrel.
    hands.muzzle(point);
    const from = camera.localToWorld(point.clone().multiplyScalar(game.scoped ? 1.5 : 1));
    camera.getWorldDirection(dir);
    this.muzzleFlash(from, dir, stats.pellets > 1 ? 1.7 : stats.recoil > 3 ? 1.5 : 1);
    if (stack.type !== 'shotgun') game.bursts.shell(from.x, from.y, from.z, Math.cos(controls.yaw) * 1.8, 1.9, -Math.sin(controls.yaw) * 1.8, false);
    const spread = shotSpread(stats, client.predictor.body, game.aiming);
    for (let i = 0; i < stats.pellets; i++) {
      const a = Math.random() * 6.28;
      const r = Math.sqrt(Math.random()) * spread;
      to.copy(dir).applyQuaternion(spare.setFromAxisAngle(camera.up, Math.cos(a) * r));
      to.y += Math.sin(a) * r;
      this.bullet(from, camera.position, to.normalize());
    }
  }

  bullet(from, eye, way) {
    const { game } = this;
    const hit = raycastWorld(game.world, eye.x, eye.y, eye.z, way.x, way.y, way.z, 220);
    const { t } = hit;
    const [x, y, z] = [eye.x + way.x * t, eye.y + way.y * t, eye.z + way.z * t];
    game.tracers.add(from.x, from.y, from.z, x, y, z);
    if (hit.hit && t < 90) this.impact(x, y, z, hit.nx, hit.ny, hit.nz, hit.mat, t / 260);
  }

  impact(x, y, z, nx, ny, nz, mat, later = 0) {
    this.game.bursts.chips(x, y, z, nx, ny, nz, mat);
    this.game.sound.play(IMPACT[mat] ?? 'hit_dirt', { at: { x, y, z }, delay: later });
  }

  muzzleFlash(at, way, big) {
    this.game.bursts.muzzle(at.x, at.y, at.z, way.x, way.y, way.z, big);
    this.game.stage.lights.ask(at.x + way.x * 0.4, at.y + way.y * 0.4, at.z + way.z * 0.4, '#ffd08a', 26 * big, 13, 5);
  }
}
