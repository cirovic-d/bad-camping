// Small helpers for building the screen by hand, without a framework.

// el('p.note', { text, title, onclick }, child, child)
export function el(name, props = {}, ...children) {
  const [tag, ...classes] = name.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  for (const key in props) {
    const value = props[key];
    if (value === undefined || value === null) continue;
    if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'style') Object.assign(node.style, value);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children.flat(3)) if (child !== null && child !== undefined && child !== false) node.append(child);
  return node;
}

export function clear(node) {
  while (node.firstChild) node.firstChild.remove();
  return node;
}

// The same crooked edge every time for the same seed.
export function dice(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

// A clip-path for paper that was torn or cut by hand. deep: how far the edge strays, in em.
export function rough(seed, deep = 0.35, nx = 9, ny = 6) {
  const roll = dice(seed);
  const off = () => (roll() * deep).toFixed(2);
  const points = [];
  for (let i = 0; i <= nx; i++) points.push(`${((i / nx) * 100).toFixed(1)}% ${off()}em`);
  for (let i = 1; i < ny; i++) points.push(`calc(100% - ${off()}em) ${((i / ny) * 100).toFixed(1)}%`);
  for (let i = nx; i >= 0; i--) points.push(`${((i / nx) * 100).toFixed(1)}% calc(100% - ${off()}em)`);
  for (let i = ny - 1; i > 0; i--) points.push(`${off()}em ${((i / ny) * 100).toFixed(1)}%`);
  return `polygon(${points.join(',')})`;
}

// A pencil line drawn around something, as an SVG that stretches with it.
export function pencilRing(seed, turns = 1.12) {
  const roll = dice(seed);
  const points = [];
  const n = 26;
  for (let i = 0; i <= n * turns; i++) {
    const a = (i / n) * Math.PI * 2 - 2.2;
    const r = 46 + (roll() - 0.5) * 3 - (i / n) * 2.5;
    points.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
  }
  return `<svg class="ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${curve(points)}"/></svg>`;
}

// A smooth path through points.
export function curve(points) {
  let d = `M${points[0].map((v) => v.toFixed(1)).join(' ')}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`;
  }
  const last = points[points.length - 1];
  return `${d}L${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
}

export const money = (n) => `$${Math.round(n)}`;
