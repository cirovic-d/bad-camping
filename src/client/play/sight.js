import { Vector3 } from 'three';
import { gunStats } from '../../data/weapons.js';
import { raycastWorld } from '../../sim/world/raycast.js';
import { BELLY_HEIGHT } from '../views/belly.js';

const AHEAD = 2.15; // how far before the own camper the camera stands at the mirror

// Decides where the camera is: in the own head, over a friend's shoulder, in a tent, in a
// stomach, or in front of the mirror. What it finds out is kept on the game for everybody.
export class Sight {
  constructor(game) {
    this.game = game;
  }

  update(dt) {
    const { game } = this;
    const { eye, how } = game;
    game.watchingFriend = false;
    if (how === 'up' || how === 'down') {
      this.standing(dt, game.client.predictor.body);
      eye.lean(dt, game.peek);
    } else if (how === 'tumble' || (how === 'dead' && game.deadFor < 3.2)) eye.tumble(dt, game.me, game.campers.turnOf(game.index));
    else if (how === 'dead') this.friend(dt);
    else if (how === 'bed') eye.bed(dt, game.world.tents[game.bedIn ?? game.index]);
    else if (how === 'inside') this.belly(dt);
    game.deadFor = how === 'dead' ? (game.deadFor ?? 0) + dt : 0;
  }

  standing(dt, body) {
    const { game } = this;
    const { controls, eye, deeds, how, settings } = game;
    const speed = Math.hypot(body.vx, body.vz);
    const aiming = deeds.armed && controls.active && controls.down.has('alt') && deeds.gun.reload <= 0 && how === 'up';
    const stats = deeds.armed ? gunStats(deeds.held) : null;
    game.aiming = aiming;
    game.speed = speed;
    game.scoped = !!stats?.scope && eye.aim > 0.86;
    const c = Math.cos(controls.yaw);
    const s = Math.sin(controls.yaw);
    eye.own(dt, {
      feet: game.feet, yaw: controls.yaw, pitch: controls.pitch, state: how, crouch: body.crouch, speed, sprint: body.sprinting, ground: body.ground, swim: body.swimming,
      strafe: body.vx * c - body.vz * s, turn: controls.turned.x, aim: aiming ? 1 : 0, zoom: stats?.zoom ?? 1, scope: stats?.scope, sway: stats?.sway ?? 0, steady: controls.down.has('sprint'),
    });
    controls.zoom = game.scoped ? settings.scopeSensitivity * 0.55 : eye.aim > 0.4 ? settings.aimSensitivity : 1;
    const { feet } = game;
    if (game.me.last.lantern) game.stage.lights.ask(feet.x + s * -0.3 - c * 0.35, feet.y + 1.15, feet.z - c * 0.3 + s * 0.35, '#ffb768', 11, 15, 2);
    if (stats?.scope && aiming) controls.blocked.add('sprint');
    else controls.blocked.delete('sprint');
  }

  friend(dt) {
    const { game } = this;
    const { mirror, eye, controls, me } = game;
    const list = mirror.players.filter((p) => p?.last?.online && p.index !== game.index && p.last.state !== 'dead');
    const friend = list[game.watching % Math.max(1, list.length)] ?? me;
    game.watchingFriend = true;
    game.standing = list.length;
    game.friend = friend === me ? null : friend;
    controls.zoom = 1;
    eye.watch(dt, friend, controls.yaw, controls.pitch, friend.last.state === 'down' || friend === me ? 0.7 : 1.5);
  }

  // The belly is a room of its own, high over the place where she sits.
  belly(dt) {
    const { game } = this;
    const { controls } = game;
    const { camera } = game.stage;
    const at = game.mirror.boss ?? game.me;
    game.eye.own(dt, { feet: { x: at.x, y: at.y + BELLY_HEIGHT, z: at.z }, yaw: controls.yaw, pitch: controls.pitch, state: 'down', speed: 0, strafe: 0, aim: 0, ground: false });
    camera.rotation.z += Math.sin(game.t * 1.7) * 0.09;
    camera.rotation.x += Math.sin(game.t * 2.3) * 0.05;
  }

  // At the mirror the camera steps in front of the own camper.
  self(yes) {
    const { game } = this;
    game.crowd.showOwn(game.index, yes);
    if (!yes) {
      game.peek = null;
      return;
    }
    const { x, y, z } = game.feet;
    const yaw = this.openView();
    game.controls.yaw = yaw;
    const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const at = (ahead, side, up) => new Vector3(x - Math.sin(yaw) * ahead + right.x * side, y + up, z - Math.cos(yaw) * ahead + right.z * side);
    game.peek = { from: at(AHEAD, 0, 1.45), to: at(0, -0.5, 1.12), fov: 50 };
  }

  // The first way to turn in which nothing stands between the own camper and the camera.
  openView() {
    const { feet: { x, y, z }, controls: { yaw }, world } = this.game;
    const clear = (ox, oy, oz, a, far) => !raycastWorld(world, ox, oy, oz, -Math.sin(a), 0, -Math.cos(a), far).hit;
    const free = (a) => {
      const cx = x - Math.sin(a) * AHEAD;
      const cz = z - Math.cos(a) * AHEAD;
      return clear(x, y + 0.5, z, a, 3) && clear(x, y + 1.3, z, a, 3) && clear(cx, y + 1.4, cz, a + Math.PI / 2, 1) && clear(cx, y + 1.4, cz, a - Math.PI / 2, 1);
    };
    const turn = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI].find((t) => free(yaw + t));
    return yaw + (turn ?? 0);
  }
}
