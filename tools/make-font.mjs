// Cuts the curves of an open font into short straight snips, so that the lettering looks as
// if somebody had used scissors. Only needed when the letters should change:
//
//   npm install --no-save opentype.js @fontsource/grandstander @fontsource/patrick-hand
//   node tools/make-font.mjs
//
// Both source fonts are under the SIL Open Font License, see public/fonts/OFL.txt.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const modules = process.env.FONT_MODULES ?? join(root, 'node_modules');
const opentype = createRequire(join(modules, 'x.js'))('opentype.js');
const files = join(modules, '@fontsource');
const FAMILY = 'Camp Cut';
const WOBBLE = 7; // font units out of 1000

const load = (path) => {
  const data = readFileSync(path);
  return opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
};

let seed = 1;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647 - 0.5;
};

const between = (a, b, t) => a + (b - a) * t;

// Points of one outline, with every curve replaced by a few corners.
function snip(commands) {
  const outlines = [];
  let now = [];
  let at = { x: 0, y: 0 };
  const add = (x, y) => {
    const last = now[now.length - 1];
    if (!last || Math.hypot(last.x - x, last.y - y) > 14) now.push({ x, y });
  };
  for (const c of commands) {
    if (c.type === 'M') now = [{ x: c.x, y: c.y }];
    else if (c.type === 'L') add(c.x, c.y);
    else if (c.type === 'Q' || c.type === 'C') {
      const long = Math.hypot(c.x - at.x, c.y - at.y);
      const steps = long > 170 ? 3 : long > 60 ? 2 : 1;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const x2 = c.x2 ?? c.x1;
        const y2 = c.y2 ?? c.y1;
        const mix = (p0, p1, p2, p3) => (c.type === 'Q'
          ? between(between(p0, p1, t), between(p1, p3, t), t)
          : between(between(between(p0, p1, t), between(p1, p2, t), t), between(between(p1, p2, t), between(p2, p3, t), t), t));
        add(mix(at.x, c.x1, x2, c.x), mix(at.y, c.y1, y2, c.y));
      }
    } else if (c.type === 'Z') outlines.push(now);
    if (c.x !== undefined) at = c;
  }
  return outlines.filter((o) => o.length > 2);
}

function cutGlyph(glyph, index) {
  seed = 977 + glyph.unicode * 131;
  const path = new opentype.Path();
  for (const outline of snip(glyph.path.commands)) {
    const first = outline[0];
    const last = outline[outline.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 14) outline.pop();
    outline.forEach((p, i) => {
      const x = Math.round(p.x + random() * WOBBLE * 2);
      const y = Math.round(p.y + random() * WOBBLE * 2);
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    path.close();
  }
  return new opentype.Glyph({ name: `g${index}`, unicode: glyph.unicode, advanceWidth: Math.round(glyph.advanceWidth), path });
}

function collect(paths) {
  const known = new Map();
  let font = null;
  for (const path of paths) {
    const part = load(path);
    font ??= part;
    for (let i = 0; i < part.glyphs.length; i++) {
      const g = part.glyphs.get(i);
      if (g.unicode && g.unicode >= 32 && !known.has(g.unicode)) known.set(g.unicode, g);
    }
  }
  return { font, glyphs: [...known.values()].sort((a, b) => a.unicode - b.unicode) };
}

const source = (name) => join(files, 'grandstander', 'files', `grandstander-${name}-800-normal.woff`);
const { font, glyphs } = collect([source('latin'), source('latin-ext')]);
const empty = new opentype.Path();
const cut = new opentype.Font({
  familyName: FAMILY, styleName: 'Bold', unitsPerEm: font.unitsPerEm, ascender: font.ascender, descender: font.descender,
  copyright: 'Copyright 2020 The Grandstander Project Authors. Outlines recut for Bad Camping.', license: 'SIL Open Font License 1.1',
  glyphs: [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: empty }), ...glyphs.map(cutGlyph)],
});
const out = join(root, 'public', 'fonts');
writeFileSync(join(out, 'camp-cut.otf'), Buffer.from(cut.toArrayBuffer()));
for (const part of ['latin', 'latin-ext']) {
  copyFileSync(join(files, 'patrick-hand', 'files', `patrick-hand-${part}-400-normal.woff2`), join(out, `patrick-hand-${part}.woff2`));
}
console.log(`${FAMILY}: ${glyphs.length} letters`);
