import { Reader, Writer, packShare, unpackShare } from './bytes.js';
import { FAST } from './protocol.js';

// Each packet repeats the last few inputs, so a lost one is not missed.
export const REPEAT = 4;
const writer = new Writer(256);

export function encodeInputs(inputs, loud) {
  const w = writer.reset();
  const list = inputs.slice(-REPEAT);
  w.u8(FAST.INPUT);
  w.u8(packShare(loud));
  w.u8(list.length);
  for (const i of list) {
    w.u32(i.seq);
    w.i8(i.mx);
    w.i8(i.mz);
    w.f32(i.yaw);
    w.f32(i.pitch);
    w.u8(i.b);
    w.u8(i.sel);
    w.u8(i.selN);
    w.f32(i.view);
  }
  return w.done();
}

export function decodeInputs(buffer) {
  const r = new Reader(buffer);
  r.u8();
  const loud = unpackShare(r.u8());
  const inputs = [];
  for (let n = Math.min(r.u8(), 16); n > 0; n--) {
    inputs.push({ seq: r.u32(), mx: r.i8(), mz: r.i8(), yaw: r.f32(), pitch: r.f32(), b: r.u8(), sel: r.u8(), selN: r.u8(), view: r.f32() });
  }
  for (const i of inputs) if (!Number.isFinite(i.yaw) || !Number.isFinite(i.pitch)) return { loud, inputs: [] };
  return { loud, inputs };
}
