import { Vector3 } from 'three';
import { el } from './dom.js';
import { icon } from './icons.js';

// Words and names that hang in the world: damage, what was picked up, who that is.

const WORDS = 26;
const LIFE = { hurt: 0.85, crit: 1.1, got: 1.5, money: 1.7 };
const p = new Vector3();

// Where a point of the world is on the screen, in pixels. z is above 1 behind the camera.
export function onScreen(camera, x, y, z, out = p) {
  out.set(x, y, z).project(camera);
  out.x = (out.x * 0.5 + 0.5) * window.innerWidth;
  out.y = (0.5 - out.y * 0.5) * window.innerHeight;
  return out;
}

export class Floating {
  constructor(root) {
    this.root = root;
    this.layer = el('div.words');
    this.tagLayer = el('div.tags.chalk');
    root.append(this.tagLayer, this.layer);
    this.words = Array.from({ length: WORDS }, () => {
      const node = el('span.chalk.gone');
      this.layer.append(node);
      return { node, t: 9, life: 1, x: 0, y: 0, z: 0, side: 0, kind: '' };
    });
    this.next = 0;
    this.tags = [];
  }

  word(text, x, y, z, { kind = 'got' } = {}) {
    const w = this.words[this.next];
    this.next = (this.next + 1) % WORDS;
    Object.assign(w, { t: 0, life: LIFE[kind], x, y, z, side: (Math.random() - 0.5) * 0.5, kind });
    w.node.textContent = text;
    w.node.className = `chalk ${kind}`;
  }

  update(dt, g) {
    const { camera } = g.stage;
    for (const w of this.words) {
      if (w.t >= w.life) continue;
      w.t += dt;
      if (w.t >= w.life) {
        w.node.classList.add('gone');
        continue;
      }
      const k = w.t / w.life;
      const rise = (1 - (1 - k) ** 3) * (w.kind === 'got' ? 0.35 : 0.6);
      const at = onScreen(camera, w.x + w.side * k, w.y + rise, w.z);
      const pop = Math.min(1, w.t * 9) * (1 + Math.max(0, 0.14 - w.t) * 3);
      w.node.style.transform = at.z > 1 ? 'translate(-999px)' : `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-50%) rotate(${(w.side * 14).toFixed(1)}deg) scale(${pop.toFixed(3)})`;
      w.node.style.opacity = Math.min(1, (1 - k) * 3).toFixed(2);
    }
    this.names(g);
  }

  // Names over heads that are near, and over friends who need help however far they are.
  names(g) {
    const { mirror, index, stage } = g;
    const list = mirror.state.players ?? [];
    const eye = stage.camera.position;
    for (let i = 0; i < 4; i++) {
      const friend = mirror.players[i];
      const info = list[i];
      const tag = (this.tags[i] ??= this.makeTag());
      const last = friend?.last;
      const down = last?.state === 'down' || last?.state === 'dead';
      const far = last ? Math.hypot(friend.x - eye.x, friend.z - eye.z) : 999;
      const show = i !== index && last && info?.online && !g.film && last.state !== 'inside' && (down || far < 16);
      if (!show) {
        tag.node.classList.add('gone');
        continue;
      }
      const at = onScreen(stage.camera, friend.x, friend.y + (down ? 0.95 : last.crouch ? 1.55 : 2.08), friend.z);
      const hidden = at.z > 1;
      tag.node.classList.toggle('gone', hidden);
      if (hidden) continue;
      this.fill(tag, info.name, last, down, g.voice.levelOf(i));
      tag.node.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
      tag.node.style.opacity = down ? 1 : Math.max(0, Math.min(1, (16 - far) / 5)).toFixed(2);
    }
  }

  makeTag() {
    const inner = el('div.inner');
    const node = el('div.gone', {}, inner);
    this.tagLayer.append(node);
    return { node, inner, key: '' };
  }

  fill(tag, name, last, down, level) {
    const talks = level > 0.06;
    const count = last.state === 'down' ? ` ${Math.ceil(last.timer)}` : '';
    const key = `${name}|${last.state}|${count}|${talks}`;
    if (tag.key === key) return;
    tag.key = key;
    tag.inner.innerHTML = down ? icon('heart') : talks ? icon('waves') : '';
    tag.inner.append(name + count);
    tag.node.className = down ? 'down' : '';
  }

  clear() {
    for (const w of this.words) {
      w.t = 9;
      w.node.className = 'gone';
    }
    for (const tag of this.tags) tag.node.classList.add('gone');
  }
}
