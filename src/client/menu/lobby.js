import { Vector3 } from 'three';
import { STR } from '../../data/strings.js';
import { el } from '../../ui/dom.js';
import { onScreen } from '../../ui/floating.js';
import { LobbyNotes } from '../../ui/lobby.js';
import { LookEditor } from '../../ui/looks.js';
import { linkFor } from '../../ui/ui.js';
import { Session } from '../session.js';
import { eraseSlot, exportSave, importSave, listSlots, writeSlot } from '../saves.js';
import { Trip } from '../trip.js';
import { MenuScene } from './scene.js';

// The evening before the trip. Everybody sits round the fire, the code is carved into a
// plank, and what was agreed on hangs on the board.

const BOARD = { x: 0.045, y: 0.02, w: 0.6, h: 0.78 };
const head = new Vector3();

export class Lobby {
  // party: friends may come. session: a guest's, already connected.
  constructor(app, { party = true, session = null }) {
    this.app = app;
    this.party = party;
    this.session = session;
    this.slots = [null, null, null];
    this.slot = app.settings.slot ?? 0;
    this.options = { difficulty: 'normal', friendlyFire: true, mods: {} };
    this.scene = new MenuScene(app.land, app.settings);
  }

  async enter() {
    const { app } = this;
    this.scene.show('lobby');
    this.names = el('div.crowd-names.chalk');
    this.say = el('div.lobby-say.chalk');
    app.root.append(this.names, this.say);
    this.fire = app.sound.loop('fire', { gain: 0.6 });
    this.night = app.sound.loop('bed_dusk', { gain: 0.7 });
    app.planks.onPress = (id) => this[`do_${id}`]?.();
    if (!this.session) await this.host();
    if (this.gone) return;
    this.listen();
    this.showPlanks();
    this.showParty();
    this.askForMic();
  }

  get newTrip() {
    return { ...this.options, golden: this.app.settings.unlocked, seed: crypto.getRandomValues(new Uint32Array(1))[0] };
  }

  async host() {
    const { app } = this;
    this.slots = await listSlots();
    this.session = await Session.host({
      me: app.me, options: this.newTrip, save: this.slots[this.slot]?.save, party: this.party, ...app.wire,
      onSave: (save) => writeSlot(this.slot, save).catch(() => app.ui.note(STR.errors.notSaved)),
    });
    if (this.gone) this.session.leave();
  }

  listen() {
    const { session, app } = this;
    const { client } = session;
    session.onEnd = (why) => app.home(why);
    client.on('state', ({ key }) => {
      if (this.gone) return;
      if (key === 'players') this.showParty();
      if (key === 'rules') this.showNotes();
    });
    client.on('ready', () => !this.gone && this.showParty());
    client.on('start', () => !this.gone && this.setOff());
    client.on('seats', (seats) => app.voice.setSeats(seats));
    if (session.peer) {
      app.voice.connect(session.peer, client.index);
      app.voice.setSeats(client.seats);
    }
    this.scene.loud = (i) => (i === client.index ? app.voice.heard : app.voice.levelOf(i));
    if (client.started) this.setOff();
  }

  // Alone as well: the forest listens too.
  async askForMic() {
    const { voice, ui } = this.app;
    if (voice.state === 'on') return;
    if ((await voice.openMic()) === 'denied' && this.party && !this.app.settings.hints.mic) {
      this.app.settings.hints.mic = 1;
      ui.slip(STR.errors.micDenied);
    }
  }

  // ---- planks

  showPlanks() {
    const { session, app } = this;
    const { code, hosting } = session;
    const list = [];
    let y = 0.41;
    const add = (id, word, long, high, yaw, tilt, more) => {
      y -= high / 2;
      list.push({ id, word, x: 0.1, y, long, high, yaw, tilt, ...more });
      y -= high / 2 + 0.016;
    };
    if (code) {
      add('label', STR.lobby.code, 0.3, 0.056, 0.06, 0.016, { still: true });
      add('code', [...code].join(' '), 0.6, 0.142, -0.05, -0.012, { still: true, tone: 'plankWhite' });
      add('copyCode', STR.lobby.copyCode, 0.35, 0.064, 0.09, 0.02);
      add('copyLink', STR.lobby.copyLink, 0.33, 0.062, -0.07, -0.016);
      y -= 0.05;
    }
    add('look', STR.menu.look, 0.36, 0.072, 0.07, -0.02);
    if (hosting) add('start', this.slots[this.slot] ? STR.lobby.carryOn : STR.lobby.start, 0.5, 0.108, -0.06, 0.016);
    add('back', STR.menu.back, 0.29, 0.064, 0.1, 0.024);
    app.planks.show(list, { post: { x: 0.1, top: 0.43 }, board: { ...BOARD, node: this.notes?.node }, carved: true });
    if (!this.notes) {
      this.notes = new LobbyNotes(app.ui, { slot: (i) => this.pickSlot(i), option: (k, v) => this.pickOption(k, v), exportSave: () => exportSave(this.slots[this.slot].save), importSave: () => this.bringSave(), erase: () => this.erase() });
      app.planks.boardAt.node = this.notes.node;
    }
    this.showNotes();
    this.say.textContent = session.offline && this.party ? STR.lobby.offline : hosting ? '' : STR.lobby.waiting;
  }

  showNotes() {
    const { client, hosting } = this.session;
    const { rules } = client.mirror.state;
    if (!this.notes || !rules) return;
    this.notes.show({ hosting, slots: this.slots, slot: this.slot, rules, unlocked: this.app.settings.unlocked, fixed: !!this.slots[this.slot] });
  }

  do_copyCode() {
    this.copy(this.session.code);
  }

  do_copyLink() {
    this.copy(linkFor(this.session.code));
  }

  copy(text) {
    const say = (t) => {
      this.say.textContent = t;
      clearTimeout(this.sayT);
      this.sayT = setTimeout(() => (this.say.textContent = ''), 2600);
    };
    navigator.clipboard?.writeText(text).then(() => say(STR.lobby.copied)).catch(() => say(text));
  }

  do_back() {
    this.app.home();
  }

  escape() {
    if (this.app.ui.screen) this.app.ui.close();
  }

  do_start() {
    this.app.settings.slot = this.slot;
    this.session.start();
  }

  // ---- what the host may change

  pack() {
    const { app, session } = this;
    app.sound.play('ui_chalk');
    session.host.setup({ options: this.newTrip, save: this.slots[this.slot]?.save });
    this.showPlanks();
  }

  pickSlot(i) {
    if (i === this.slot) return;
    this.slot = i;
    this.pack();
  }

  pickOption(key, value) {
    this.options = { ...this.options, [key]: value };
    this.pack();
  }

  // Goes into this slip if it is empty, or else into another empty one. A trip is never
  // written over.
  async bringSave() {
    const free = this.slots[this.slot] ? this.slots.indexOf(null) : this.slot;
    if (free < 0) {
      this.app.ui.slip(STR.errors.noSlot);
      return;
    }
    const save = await importSave();
    if (save === undefined || this.gone) return;
    if (!save) {
      this.app.ui.slip(STR.errors.badSave);
      return;
    }
    await writeSlot(free, save);
    this.slot = free;
    await this.reread();
  }

  async erase() {
    this.app.sound.play('ui_paper');
    await eraseSlot(this.slot);
    await this.reread();
  }

  async reread() {
    this.slots = await listSlots();
    if (!this.gone) this.pack();
  }

  // ---- who sits here

  showParty() {
    const { client } = this.session;
    const players = (client.mirror.state.players ?? []).map((p, i) => ({ ...p, i }));
    const here = players.filter((p) => p.online);
    this.scene.setParty(here);
    this.names.replaceChildren(...here.map((p) => el('div', { text: p.name })));
    if (this.scene.closeTo !== null) this.scene.closeTo = here.findIndex((p) => p.i === client.index);
  }

  do_look() {
    const { app, session } = this;
    if (this.editor) return;
    const { settings } = app;
    app.planks.show([]);
    this.notes.node.classList.add('gone');
    this.scene.closeTo = this.scene.party.findIndex((p) => p.i === session.client.index);
    this.editor = new LookEditor(app.ui, {
      look: settings.look, name: settings.name,
      onChange: (look, name) => {
        Object.assign(settings, { look, name });
        app.applySetting('look');
        session.command('look', { look, name: name.trim() || 'Camper' });
      },
    });
    app.ui.stack.push({ name: 'look', view: { frame: () => {}, close: () => this.closeEditor() } });
  }

  closeEditor() {
    if (!this.editor) return;
    this.editor.node.remove();
    this.editor = null;
    this.scene.closeTo = null;
    if (this.gone) return;
    this.notes.node.classList.remove('gone');
    this.showPlanks();
  }

  // ---- every frame

  frame(dt) {
    const { app, scene } = this;
    const { stage } = app.land;
    this.session?.frame(dt);
    if (this.gone) return;
    scene.update(dt);
    app.planks.update(dt, stage, 1);
    this.placeNames(stage.camera);
    app.sound.listen(stage.camera);
    app.sound.update(dt);
    app.voice.update((i, out) => scene.headOf(i, out ? Object.assign(head, out) : head) && Object.assign(out, { x: head.x, y: head.y, z: head.z }));
    app.land.render(dt, app.planks);
  }

  placeNames(camera) {
    for (let i = 0; i < this.names.children.length; i++) {
      if (!this.scene.headOf(i, head)) continue;
      const at = onScreen(camera, head.x, head.y + 0.35, head.z);
      this.names.children[i].style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-100%)`;
      this.names.children[i].style.opacity = 1 - this.scene.close;
    }
  }

  setOff() {
    this.off = true;
    this.app.go(new Trip(this.app, this.session));
  }

  leave() {
    this.gone = true;
    while (this.app.ui.stack.length) this.app.ui.pop();
    this.closeEditor();
    this.fire?.stop();
    this.night?.stop();
    this.names.remove();
    this.say.remove();
    this.notes?.close();
    this.app.planks.clear();
    this.scene.dispose();
    if (this.off) return;
    this.app.voice.close();
    this.session?.leave();
  }
}
