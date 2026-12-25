import { BufferAttribute, BufferGeometry, CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import { worldMaterial } from './material.js';

// Painted words on planks. All words share one picture, so any number of signs is one mesh.

const ROW = 96; // pixels
const WIDTH = 1024;

export class Lettering {
  // carved: cut into the wood, with light on the lower edge of every letter.
  constructor(words, { carved = false } = {}) {
    this.carved = carved;
    this.words = [...new Set(words)];
    this.canvas = document.createElement('canvas');
    this.canvas.width = WIDTH;
    this.rows = Math.max(1, 2 ** Math.ceil(Math.log2(Math.ceil(this.words.length / 2))));
    this.canvas.height = this.rows * ROW;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.anisotropy = 4;
    this.pos = [];
    this.uv = [];
    this.nor = [];
    this.paint();
  }

  paint() {
    const g = this.canvas.getContext('2d');
    g.clearRect(0, 0, WIDTH, this.canvas.height);
    g.fillStyle = '#3a2c24';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    this.words.forEach((word, i) => {
      const size = Math.min(62, (62 * (WIDTH / 2 - 30)) / Math.max(1, this.measure(g, word)));
      g.font = `${size}px 'Camp Cut'`;
      const x = (i % 2) * (WIDTH / 2) + WIDTH / 4;
      const y = Math.floor(i / 2) * ROW + ROW / 2 + 4;
      if (this.carved) {
        g.fillStyle = '#f3e6cc';
        g.fillText(word, x + 1.5, y + 3);
        g.fillStyle = '#3a2c24';
      }
      g.fillText(word, x, y);
    });
    this.texture.needsUpdate = true;
  }

  measure(g, word) {
    g.font = "62px 'Camp Cut'";
    return g.measureText(word).width;
  }

  // Adds a word on the plane of `matrix` (x to the right, y up), w by h, a little in front.
  add(word, matrix, w, h, Vector) {
    const i = this.words.indexOf(word);
    if (i < 0) return;
    const u0 = (i % 2) * 0.5;
    const v1 = 1 - Math.floor(i / 2) / this.rows;
    const v0 = v1 - 1 / this.rows;
    const corner = (x, y) => new Vector(x * w, y * h, 0).applyMatrix4(matrix);
    const n = new Vector(0, 0, 1).transformDirection(matrix);
    const p = [corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5)];
    const uv = [[u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(p[k].x, p[k].y, p[k].z);
      this.uv.push(...uv[k]);
      this.nor.push(n.x, n.y, n.z);
    }
  }

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    return g;
  }

  material() {
    const material = worldMaterial({ plain: true, own: true });
    material.map = this.texture;
    // Blended instead of cut out, so that a word stays readable from afar.
    material.transparent = true;
    material.depthWrite = false;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
    return material;
  }
}
