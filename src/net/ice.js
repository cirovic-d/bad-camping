// How two browsers find each other. Change servers here, nowhere else.
//
// STUN servers tell a browser its own address on the internet. If friends sit behind a very
// strict router (some schools and mobile networks), add a TURN server of your own:
//   { urls: 'turn:example.org:3478', username: 'name', credential: 'word' }
export const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

// The server that introduces players to each other by party code. No entry means the free
// public one of PeerJS. For your own, set for example { host: 'example.org', port: 443, secure: true }.
export const PEER_SERVER = {};

// Codes live in a namespace shared with every other game that uses the public server.
export const CODE_PREFIX = 'bad-camping-v1-';
