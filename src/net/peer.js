import { Peer } from 'peerjs';
import { CODE_ALPHABET, CODE_LENGTH } from '../config.js';
import { ICE_SERVERS, PEER_SERVER, CODE_PREFIX } from './ice.js';

// Links between browsers, over PeerJS. Each guest has two channels to the host: a careful
// one for everything that must arrive, and a fast one where late packets are simply lost.

const FAST_CHANNEL = { ordered: false, maxRetransmits: 0, negotiated: true, id: 100 };
const PATIENCE = 15000;

// server: another introduction server than the usual one, for tests.
const options = (server) => ({ debug: 0, config: { iceServers: server ? [] : ICE_SERVERS }, ...PEER_SERVER, ...server });

export const newCode = (random = Math.random) => Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]).join('');

export const cleanCode = (text) => String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);

// One end of a connection, with the shape that Host and Client expect.
class PeerLink {
  constructor(conn) {
    this.conn = conn;
    this.onMessage = null;
    this.onFast = null;
    this.onClose = null;
    this.open = true;
    this.fast = conn.peerConnection.createDataChannel('fast', FAST_CHANNEL);
    this.fast.binaryType = 'arraybuffer';
    this.fast.onmessage = (e) => this.onFast?.(e.data);
    conn.on('data', (data) => typeof data === 'string' && this.onMessage?.(data));
    conn.on('close', () => this.end());
    conn.on('error', () => this.end());
    conn.on('iceStateChanged', (state) => state === 'failed' && this.end());
  }

  send(text) {
    if (this.open && this.conn.open) this.conn.send(text);
  }

  sendFast(buffer) {
    if (this.open && this.fast.readyState === 'open' && this.fast.bufferedAmount < 60000) this.fast.send(buffer);
  }

  // Lets the last words get out before hanging up.
  close() {
    if (!this.open) return;
    this.open = false;
    setTimeout(() => this.conn.close(), 250);
  }

  end() {
    if (!this.open) return;
    this.open = false;
    this.onClose?.();
  }
}

// Takes a party code and waits for guests. Fails with noServer.
export function openParty({ code = newCode(), server, onLink }) {
  return new Promise((done, fail) => {
    const attempt = (tries) => {
      const peer = new Peer(CODE_PREFIX + code, options(server));
      let opened = false;
      peer.on('open', () => {
        if (opened) return;
        opened = true;
        done({ code, peer });
      });
      peer.on('connection', (conn) => conn.on('open', () => onLink(new PeerLink(conn))));
      peer.on('disconnected', () => !peer.destroyed && setTimeout(() => !peer.destroyed && peer.disconnected && peer.reconnect(), 2000));
      peer.on('error', (e) => {
        if (opened) return; // guests come and go. The party goes on.
        peer.destroy();
        if (e.type === 'unavailable-id' && tries > 0) {
          code = newCode();
          attempt(tries - 1);
        } else fail(new Error('noServer'));
      });
    };
    attempt(4);
  });
}

// Knocks on a party's door. Fails with wrongCode, noServer or failed.
export function joinParty({ code, server }) {
  return new Promise((done, fail) => {
    const peer = new Peer(options(server));
    let over = false;
    const finish = (error, value) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (error) {
        peer.destroy();
        fail(new Error(error));
      } else done(value);
    };
    const timer = setTimeout(() => finish('failed'), PATIENCE);
    peer.on('open', () => {
      if (over) return;
      const conn = peer.connect(CODE_PREFIX + code, { reliable: true, serialization: 'raw' });
      conn.on('open', () => finish(null, { peer, link: new PeerLink(conn) }));
      conn.on('error', () => finish('failed'));
    });
    peer.on('disconnected', () => over && !peer.destroyed && setTimeout(() => !peer.destroyed && peer.disconnected && peer.reconnect(), 2000));
    peer.on('error', (e) => finish(e.type === 'peer-unavailable' ? 'wrongCode' : ['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) ? 'noServer' : 'failed'));
  });
}
