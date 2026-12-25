import { Group, Mesh, Vector3 } from 'three';
import { itemGeometry } from '../../models/items/index.js';
import { BOX_INSIDE } from '../../models/props/camp.js';
import { worldMaterial } from '../render/material.js';
import { follow } from '../anim/ease.js';

// An open chest or cooler: the lid goes up, the head leans over it, and the things inside
// lie there for real, shrunk just enough to fit.

// Which recordings the lids borrow, and how fast they are played.
const LIDS = { chest: { open: ['door_open', 1.55], shut: ['door_shut', 1.4] }, cooler: { open: ['plastic', 0.8], shut: ['plastic', 0.62] } };
const v = new Vector3();

export class BoxView {
  constructor(game) {
    this.game = game;
    this.root = new Group();
    game.layer.add(this.root);
    this.material = worldMaterial({ glow: true });
    this.name = null;
    this.items = [];
    this.lift = -1; // the thing under the mouse is held up a little
  }

  // name: chest0, cooler2 and so on.
  open(name) {
    this.close();
    this.name = name;
    this.kind = name.startsWith('chest') ? 'chest' : 'cooler';
    this.inside = BOX_INSIDE[this.kind];
    this.at = this.game.world.tents[+name.slice(-1)][this.kind];
    this.root.position.set(this.at.x, this.at.y, this.at.z);
    this.root.rotation.y = this.at.yaw;
    this.game.land.scenery.openLid(name, true);
    this.creak('open');
    this.lean();
    this.fill();
  }

  close() {
    if (!this.name) return;
    this.game.land.scenery.openLid(this.name, false);
    this.creak('shut');
    this.game.peek = null;
    this.root.clear();
    this.items = [];
    this.name = null;
  }

  creak(way) {
    const [name, rate] = LIDS[this.kind][way];
    this.game.sound.play(name, { at: this.at, rate, gain: 0.55 });
  }

  // The camera looks down into it from the front.
  lean() {
    this.root.updateMatrixWorld();
    const from = this.root.localToWorld(new Vector3(0, 1.32, 0.62));
    const to = this.root.localToWorld(new Vector3(0, 0.16, 0.0));
    this.game.peek = { from, to, fov: 48 };
  }

  get slots() {
    return this.game.state[`box:${this.name}`] ?? [];
  }

  // Where slot i lies, in the box's own space.
  cell(i, out) {
    const { cols, rows, w, d, y } = this.inside;
    const c = i % cols;
    const r = Math.floor(i / cols);
    return out.set(((c + 0.5) / cols - 0.5) * w, y, ((r + 0.5) / rows - 0.5) * d);
  }

  // Four corners of a slot on the screen are found by the overlay through this.
  corner(i, sx, sz, out) {
    const { cols, rows, w, d } = this.inside;
    this.cell(i, out);
    out.x += (sx * w) / cols / 2;
    out.z += (sz * d) / rows / 2;
    out.y += 0.04;
    return this.root.localToWorld(out);
  }

  fill() {
    if (!this.name) return;
    this.slots.forEach((stack, i) => {
      const key = stack ? `${stack.type}|${stack.st ?? ''}|${stack.up ? 1 : 0}|${Math.min(3, stack.n)}` : '';
      const old = this.items[i];
      if (old?.key === key) return;
      if (old?.group) this.root.remove(old.group);
      this.items[i] = { key, group: stack ? this.lay(stack, i) : null, up: 0 };
    });
  }

  lay(stack, i) {
    const { cols, rows, w, d } = this.inside;
    const g = itemGeometry(stack.type, stack);
    if (!g.boundingBox) g.computeBoundingBox();
    const box = g.boundingBox;
    const size = box.getSize(v).clone();
    const cw = (w / cols) * 0.92;
    const cd = (d / rows) * 0.92;
    // Long things lie across the slot, tall ones on their back.
    const tall = size.y > Math.max(size.x, size.z) * 1.25;
    const flat = tall ? [size.x, size.y] : [size.x, size.z];
    const across = flat[1] > flat[0] * 1.15;
    const [fw, fd] = across ? [flat[1], flat[0]] : flat;
    const k = Math.min(1.25, cw / fw, cd / fd);
    const group = new Group();
    this.cell(i, group.position);
    const n = Math.min(3, stack.n);
    for (let c = 0; c < n; c++) {
      const holder = new Group();
      const mesh = new Mesh(g, this.material);
      mesh.receiveShadow = true;
      mesh.position.set(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -(box.min.z + box.max.z) / 2);
      holder.add(mesh);
      holder.rotation.order = 'YXZ';
      holder.rotation.set(tall ? -Math.PI / 2 : 0, (across ? Math.PI / 2 : 0) + ((i * 37) % 11) * 0.02 - 0.1 + c * 0.16, 0);
      const s = k * (n > 1 ? 0.86 : 1);
      holder.scale.setScalar(s);
      holder.position.set((c - (n - 1) / 2) * 0.035, (tall ? size.z : size.y) * s * 0.5 + c * 0.018, (c - (n - 1) / 2) * 0.02);
      group.add(holder);
    }
    this.root.add(group);
    return group;
  }

  update(dt) {
    if (!this.name) return;
    this.items.forEach((item, i) => {
      if (!item?.group) return;
      item.up = follow(item.up, i === this.lift ? 1 : 0, 14, dt);
      item.group.position.y = this.inside.y + item.up * 0.07;
      item.group.rotation.y = item.up * 0.12;
    });
  }
}
