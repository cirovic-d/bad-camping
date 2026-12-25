// Ways for a host and a client to talk. Real ones over the internet are in peer.js.

class Link {
  constructor() {
    this.onMessage = null;
    this.onFast = null;
    this.onClose = null;
    this.other = null;
    this.open = true;
  }

  send(text) {
    if (this.open) this.other.onMessage?.(text);
  }

  sendFast(buffer) {
    if (this.open) this.other.onFast?.(buffer);
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.other.open = false;
    this.other.onClose?.();
  }
}

// Two ends in the same page: the host's own client.
export function loopback() {
  const a = new Link();
  const b = new Link();
  a.other = b;
  b.other = a;
  return [a, b];
}

// Wraps a link so that packets arrive late, and fast ones sometimes not at all. A lost
// reliable message comes later instead, as it would after being sent again.
export function slowLink(link, { delay = 0, jitter = 0, loss = 0, random = Math.random, later = setTimeout, now = () => performance.now() } = {}) {
  let lastArrival = 0;
  const queue = []; // timers are not exact, but these must never overtake each other
  const wrapped = {
    onMessage: null, onFast: null, onClose: null,
    get open() {
      return link.open;
    },
    send(text) {
      const lost = random() < loss ? delay * 2 : 0;
      const at = Math.max(lastArrival, now() + delay + random() * jitter + lost);
      lastArrival = at;
      queue.push(text);
      later(() => link.send(queue.shift()), at - now());
    },
    sendFast(buffer) {
      if (random() < loss) return;
      later(() => link.sendFast(buffer), delay + random() * jitter);
    },
    close: () => link.close(),
  };
  link.onMessage = (text) => wrapped.onMessage?.(text);
  link.onFast = (buffer) => wrapped.onFast?.(buffer);
  link.onClose = () => wrapped.onClose?.();
  return wrapped;
}
