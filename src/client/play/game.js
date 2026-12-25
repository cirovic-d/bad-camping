import { Group, Vector3 } from 'three';
import { gunStats } from '../../data/weapons.js';
import { PLACES } from '../../data/map.js';
import { BOSSES } from '../../data/bosses.js';
import { BTN } from '../../sim/movement.js';
import { clamp01, ease, follow } from '../anim/ease.js';
import { Particles } from '../effects/particles.js';
import { Bursts } from '../effects/bursts.js';
import { Tracers } from '../effects/tracers.js';
import { AnimalsView } from '../views/animals.js';
import { Belly, BELLY_HEIGHT } from '../views/belly.js';
import { CampersView } from '../views/campers.js';
import { CampLife } from '../views/camplife.js';
import { Falls } from '../views/falls.js';
import { FoeView } from '../views/foe.js';
import { Hands } from '../views/hands.js';
import { HutLife } from '../views/hutlife.js';
import { Omens } from '../views/omens.js';
import { ThingsView } from '../views/things.js';
import { Eye } from './eye.js';
import { Reach } from './reach.js';
import { Deeds } from './deeds.js';
import { Campers } from './campers.js';
import { Steps } from './steps.js';
import { Gunfire } from './gunfire.js';
import { Talk } from './talk.js';
import { Voices } from './voices.js';
import { Ambience } from './ambience.js';
import { EVENTS, onState } from './events.js';
import { Film } from './film.js';

// The trip as one player sees it. Takes what the client knows and turns it into pictures,
// sounds and words, once per drawn frame.

const dir = new Vector3();
const point = new Vector3();
const warm = new Vector3();
const DARK_ACTS = new Set(['eyes', 'dive', 'grounded', 'climb', 'glide']);

export class Game {
  // land: the drawn valley. ui: shows words, screens and the HUD (see ui/hud.js).
  constructor({ land, session, controls, settings, sound, voice, ui }) {
    Object.assign(this, { land, session, controls, settings, sound, voice, ui });
    this.client = session.client;
    this.mirror = this.client.mirror;
    this.world = this.client.world;
    this.stage = land.stage;
    const { camera } = this.stage;
    // Everything this trip adds to the world hangs in one place, and is gone with it.
    const scene = new Group();
    this.layer = scene;
    this.stage.scene.add(scene);
    this.particles = new Particles(scene, this.world);
    this.bursts = new Bursts(this.particles, settings);
    this.tracers = new Tracers(scene);
    this.things = new ThingsView(scene, this.world, this.bursts);
    this.animals = new AnimalsView(scene, this.world);
    this.crowd = new CampersView(scene, this.world);
    this.camp = new CampLife(scene, this.world, this.bursts, land.scenery.bulbs);
    this.hut = new HutLife(scene, this.world);
    this.omens = new Omens(scene, this.world);
    this.foe = new FoeView(scene, this.world, this.bursts, this.stage);
    this.falls = new Falls(scene, this.world, this.bursts);
    this.belly = new Belly(scene);
    this.eye = new Eye(camera, this.world, settings);
    this.hands = new Hands();
    this.reach = new Reach(this.client);
    this.deeds = new Deeds(this);
    this.campers = new Campers(this);
    this.steps = new Steps(this);
    this.gunfire = new Gunfire(this);
    this.talk = new Talk(this);
    this.voices = new Voices(this);
    this.ambience = new Ambience(this);
    this.feet = { x: 0, y: 0, z: 0 };
    this.watching = 0; // whom a dead player looks over the shoulder of
    this.nightEyes = false;
    this.mood = { hurt: 0, black: 1, belly: 0, night: 0, pale: 0 };
    this.wasYaw = 0;
    this.t = 0;
    this.sudden = true;
    this.peek = null; // { from, to, fov }: the head leans over something
    this.film = null; // an ending that is being shown
    session.gather = (out) => controls.gather(out);
    session.afterTick = (input) => this.tick(input);
    this.listen();
  }

  listen() {
    const { client } = this;
    client.on('*', (type, data) => EVENTS[type]?.(this, data ?? {}));
    client.on('state', ({ key, value, old }) => onState(this, key, value, old));
    client.on('pockets', (pockets) => this.controls.follow(pockets));
    this.controls.on('nightEyes', () => {
      if (this.controls.active && this.state.trophies?.hung.owl) this.nightEyes = !this.nightEyes;
    });
    if (client.index >= 0) this.begin();
    else client.on('ready', () => this.begin());
  }

  // The whole state is here: set everything up without a fuss.
  begin() {
    for (const key in this.state) onState(this, key, this.state[key], undefined);
    this.controls.yaw = this.me?.last?.yaw ?? 0;
    this.controls.pitch = 0;
    const { sel, selN } = this.pockets;
    Object.assign(this.controls, { sel, selN });
    this.begun = true;
    this.sudden = true;
  }

  get me() {
    return this.client.me;
  }

  get index() {
    return this.client.index;
  }

  get state() {
    return this.mirror.state;
  }

  get pockets() {
    return this.mirror.pockets;
  }

  get maxHp() {
    return this.state.trophies?.hung.bear ? 140 : 100;
  }

  // up, down, tumble, dead, bed or inside
  get how() {
    return this.me?.last?.state ?? 'up';
  }

  open(screen, data) {
    this.ui.open(screen, data);
  }

  // ---- thirty times a second

  tick(input) {
    this.deeds.tick(input);
    this.client.loud = this.voice.heard;
    const { body } = this.client.predictor;
    if (!body.landed || this.how !== 'up') return;
    this.eye.landed(body.landed);
    this.hands.landed(body.landed);
    this.steps.land(this.feet, body.landed, body.mat);
    if (body.landed > 7) this.eye.shake(0.25);
  }

  // ---- every frame

  frame(dt) {
    const alpha = this.session.frame(dt);
    if (!this.begun || !this.me) return;
    this.t += dt;
    this.alpha = alpha;
    if (this.film) return this.film.frame(dt);
    const { client, stage } = this;
    client.predictor.view(alpha, this.feet);
    this.minutes = client.minutesAt(alpha);
    this.deeds.update(dt);
    this.see(dt);
    stage.camera.updateMatrixWorld();
    const at = stage.camera.position;
    this.campers.update(dt);
    this.animals.update(dt, this.mirror, at);
    this.things.update(dt, this.mirror, at, this.campers.carriedAt);
    this.steps.update(dt);
    this.foe.update(dt, this.mirror, at);
    this.falls.update(dt);
    this.talk.update(dt);
    this.voices.update(dt);
    this.updateCamp(dt, at);
    this.gunfire.update(dt);
    this.particles.update(dt);
    this.tracers.update(dt);
    this.lookAround();
    this.updateHands(dt);
    this.updateMood(dt);
    this.belly.update(dt, this.how === 'inside' ? at : null, stage, this.hands.stabbing ?? 0);
    this.updateLand(dt);
    this.hear(dt);
    this.ui.frame(dt, this);
    this.land.render(dt, this.overlay);
    this.controls.turned.x = this.controls.turned.y = 0;
    this.sudden = false;
    return undefined;
  }

  // What is drawn on top of the world: the signpost, the own hands, or nothing.
  get overlay() {
    if (this.ui.planksUp) return this.ui.planks;
    return this.how === 'up' && !this.watchingFriend && this.eye.leaning < 0.35 ? this.hands : null;
  }

  // Where the camera is depends on what became of the player.
  see(dt) {
    const { controls, eye, how, client } = this;
    const { body } = client.predictor;
    this.watchingFriend = false;
    if (how === 'up' || how === 'down') {
      this.seeStanding(dt, body);
      eye.lean(dt, this.peek);
    } else if (how === 'tumble' || (how === 'dead' && this.deadFor < 3.2)) eye.tumble(dt, this.me, this.campers.turnOf(this.index));
    else if (how === 'dead') this.seeFriend(dt);
    else if (how === 'bed') eye.bed(dt, this.world.tents[this.bedIn ?? this.index]);
    else if (how === 'inside') this.seeBelly(dt, controls);
    this.deadFor = how === 'dead' ? (this.deadFor ?? 0) + dt : 0;
  }

  seeStanding(dt, body) {
    const { controls, eye, deeds, how } = this;
    const speed = Math.hypot(body.vx, body.vz);
    const aiming = deeds.armed && controls.active && controls.down.has('alt') && deeds.gun.reload <= 0 && how === 'up';
    const stats = deeds.armed ? gunStats(deeds.held) : null;
    this.aiming = aiming;
    this.speed = speed;
    this.scoped = !!stats?.scope && eye.aim > 0.86;
    const c = Math.cos(controls.yaw);
    const s = Math.sin(controls.yaw);
    eye.own(dt, {
      feet: this.feet, yaw: controls.yaw, pitch: controls.pitch, state: how, crouch: body.crouch, speed, sprint: body.sprinting, ground: body.ground, swim: body.swimming,
      strafe: body.vx * c - body.vz * s, turn: controls.turned.x, aim: aiming ? 1 : 0, zoom: stats?.zoom ?? 1, scope: stats?.scope, sway: stats?.sway ?? 0, steady: controls.down.has('sprint'),
    });
    const { settings } = this;
    controls.zoom = this.scoped ? settings.scopeSensitivity * 0.55 : eye.aim > 0.4 ? settings.aimSensitivity : 1;
    if (this.me.last.lantern) this.stage.lights.ask(this.feet.x + s * -0.3 - c * 0.35, this.feet.y + 1.15, this.feet.z - c * 0.3 + s * 0.35, '#ffb768', 11, 15, 2);
    if (stats?.scope && aiming) controls.blocked.add('sprint');
    else controls.blocked.delete('sprint');
  }

  seeFriend(dt) {
    const { mirror, eye, controls } = this;
    const list = mirror.players.filter((p) => p?.last?.online && p.index !== this.index && p.last.state !== 'dead');
    const friend = list[this.watching % Math.max(1, list.length)] ?? this.me;
    this.watchingFriend = true;
    this.friend = friend === this.me ? null : friend;
    controls.zoom = 1;
    eye.watch(dt, friend, controls.yaw, controls.pitch, friend.last.state === 'down' || friend === this.me ? 0.7 : 1.5);
  }

  // The belly is a room of its own, high over the place where she sits.
  seeBelly(dt, controls) {
    const { camera } = this.stage;
    const { boss } = this.mirror;
    const at = boss ?? this.me;
    this.eye.own(dt, { feet: { x: at.x, y: at.y + BELLY_HEIGHT, z: at.z }, yaw: controls.yaw, pitch: controls.pitch, state: 'down', speed: 0, strafe: 0, aim: 0, ground: false });
    camera.rotation.z += Math.sin(this.t * 1.7) * 0.09;
    camera.rotation.x += Math.sin(this.t * 2.3) * 0.05;
  }

  // At the mirror the camera steps in front of the own camper.
  lookAtSelf(yes) {
    this.crowd.showOwn(this.index, yes);
    if (!yes) {
      this.peek = null;
      return;
    }
    const { x, y, z } = this.feet;
    const { yaw } = this.controls;
    const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const at = (ahead, side, up) => new Vector3(x - Math.sin(yaw) * ahead + right.x * side, y + up, z - Math.cos(yaw) * ahead + right.z * side);
    this.peek = { from: at(2.15, 0.1, 1.45), to: at(0, 0.55, 1.15), fov: 50 };
  }

  // ---- the two endings

  startFilm({ which, stats }) {
    const { ui, controls, settings, talk } = this;
    while (ui.screen) ui.close();
    ui.hud.show(false);
    controls.active = false;
    controls.letGo();
    talk.hush();
    this.found = null;
    this.film = new Film(this, which, stats);
    if (which !== 'secret' || settings.unlocked) return;
    settings.unlocked = true;
    ui.onSetting?.('unlocked');
  }

  // Everybody has seen it. The trip goes on where people wake up.
  endFilm() {
    this.film.end();
    this.film = null;
    this.curtain = 0;
    this.mood.black = 1;
    this.sudden = true;
    this.hut.gloveOn();
    this.ui.hud.show(true);
    this.eye.jump();
    this.controls.active = true;
    this.controls.lock();
  }

  // Takes everything this trip brought out of the world again.
  end() {
    this.film?.end();
    this.film = null;
    this.ambience.end();
    this.controls.handlers.clear();
    this.controls.active = false;
    this.controls.unlock();
    this.stage.scene.remove(this.layer);
    this.layer.traverse((o) => o.isInstancedMesh && o.dispose());
    const { scenery } = this.land;
    for (const name in scenery.lids) scenery.openLid(name, false);
    Object.assign(this.stage.post.mood.uBlack, { value: 0 });
    for (const k of ['uHurt', 'uBelly', 'uNightEyes', 'uPale']) this.stage.post.mood[k].value = 0;
    this.sound.muffle(0);
  }

  lookAround() {
    const { camera } = this.stage;
    camera.getWorldDirection(dir);
    this.found = this.controls.active && this.how === 'up' ? this.reach.look(camera.position, dir, this.feet, this.controls.sel) : null;
  }

  updateHands(dt) {
    const { hands, deeds, controls, client, stage, me } = this;
    const { body } = client.predictor;
    const { last } = me;
    const { held } = deeds;
    hands.setHeld(controls.sel === 6 ? { type: 'bayonet', st: this.state.rules?.golden ? 'golden' : '' } : held, deeds.carrying);
    if (!deeds.held && deeds.charge >= 0 && !deeds.carrying) deeds.cancel();
    hands.update(dt, {
      speed: this.speed ?? 0, sprint: body.sprinting, ground: body.ground, crouch: body.crouch, aim: this.aiming, turnX: controls.turned.x, turnY: controls.turned.y,
      reload: deeds.reloading, charge: deeds.power, eating: deeds.eating, busy: last.progress > 0 && !deeds.eating, lantern: last.lantern, hidden: body.swimming || this.scoped,
    });
    const near = this.nearestGlow();
    hands.light(stage, warm, near);
    const { since } = this.gunfire;
    if (since < 0.06) {
      warm.set(0.1, 0, -0.7);
      hands.light(stage, warm, 9 * (1 - since / 0.06));
    }
  }

  // How strongly the fire or the lantern lights the hands, and from where.
  nearestGlow() {
    const { camera } = this.stage;
    const { camp } = this;
    const lantern = this.me.last.lantern ? 1.6 : 0;
    const d = camera.position.distanceTo(point.set(camp.at.x, camp.at.y + 0.8, camp.at.z));
    const fire = camp.heat * clamp01(1 - d / 13) * (2 + this.land.day?.night * 6 || 2);
    if (fire > lantern) warm.copy(point).applyMatrix4(camera.matrixWorldInverse).clampLength(0.6, 2.4);
    else warm.set(-0.3, -0.1, -0.5);
    return Math.max(fire, lantern);
  }

  updateCamp(dt, eye) {
    const { land, state, camp, hut } = this;
    const night = land.day?.night ?? 0;
    const far = Math.hypot(eye.x - PLACES.camp.x, eye.z - PLACES.camp.z);
    const vendor = state.vendor ?? {};
    const dark = this.darkArea(PLACES.camp.x, PLACES.camp.z);
    camp.update(dt, { lit: state.fire?.lit && !dark, evening: ease(0.25, 0.8, night), far, stage: this.stage, dark });
    const nearHut = Math.hypot(eye.x - this.world.hut.x, eye.z - this.world.hut.z);
    this.hutLight = vendor.open && !vendor.fighting ? 1 : vendor.fighting ? 0.35 : 0;
    this.inHut = nearHut < 4.4;
    hut.update(dt, {
      here: vendor.open && !vendor.gone && !vendor.fighting, near: nearHut < 45, light: this.hutLight * (0.55 + night * 0.6), folk: this.campers.eyes, loud: this.talk.away ? 0 : this.talk.level, thing: (id) => this.mirror.things.get(id), stage: this.stage,
    });
  }

  updateLand(dt) {
    const { land, state } = this;
    const { mods } = state.rules ?? {};
    land.setWalkers(this.campers.walkers);
    land.update(dt, { minutes: this.minutes, weather: state.time?.weather, hush: this.hush(), hutLight: this.hutLight, hutOpen: !!state.vendor?.open, night: mods?.endlessNight, sudden: this.sudden });
    land.look();
  }

  // Close to a place where a bait is growing, the wind holds its breath.
  hush() {
    let k = 0;
    const { x, z } = this.stage.camera.position;
    for (const { spot, v } of this.state.hush ?? []) {
      const at = this.world.baitSpot(spot);
      if (at) k = Math.max(k, v * clamp01(1.4 - Math.hypot(x - at.x, z - at.z) / 34));
    }
    return this.mirror.boss ? 0.35 : k;
  }

  // The Quiet puts out every flame around it.
  darkArea(x, z) {
    const { boss } = this.mirror;
    const reach = boss && BOSSES[boss.type].dark;
    if (!reach || (boss.type === 'rade' && !DARK_ACTS.has(boss.act))) return false;
    return Math.hypot(boss.x - x, boss.z - z) < reach;
  }

  updateMood(dt) {
    const { mood, how, me } = this;
    const uniforms = this.stage.post.mood;
    const low = how === 'up' ? clamp01(1 - me.last.hp / 34) * 0.55 : how === 'down' ? 0.8 : 0;
    mood.hurt = follow(mood.hurt, low, 2.6, dt);
    mood.black = follow(mood.black, this.curtain ?? 0, this.curtain ? 2.4 : 1.8, dt);
    mood.belly = follow(mood.belly, how === 'inside' ? 1 : 0, 6, dt);
    mood.night = follow(mood.night, this.nightEyes && how === 'up' ? 1 : 0, 7, dt);
    mood.pale = follow(mood.pale, how === 'dead' ? 0.8 : how === 'down' ? 0.45 : 0, 1.6, dt);
    uniforms.uHurt.value = clamp01(mood.hurt + Math.sin(this.t * 5) * 0.06 * mood.hurt);
    uniforms.uBlack.value = mood.black;
    uniforms.uBelly.value = mood.belly;
    uniforms.uNightEyes.value = mood.night;
    uniforms.uPale.value = mood.pale;
  }

  hear(dt) {
    const { sound, voice, how } = this;
    sound.listen(this.stage.camera, how === 'inside' ? BELLY_HEIGHT : 0);
    sound.muffle(how === 'inside' ? 0.8 : how === 'dead' ? 0.35 : this.mood.black * 0.5);
    this.ambience.update(dt);
    voice.update((i, out) => this.campers.mouthOf(i, out));
    sound.update(dt);
  }

  get buttons() {
    return this.session.controls.b;
  }

  get wantsAim() {
    return !!(this.buttons & BTN.ALT);
  }
}

