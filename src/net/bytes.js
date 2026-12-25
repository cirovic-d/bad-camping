// Small helpers for packing numbers into bytes.

export class Writer {
  constructor(size = 4096) {
    this.view = new DataView(new ArrayBuffer(size));
    this.at = 0;
  }

  reset() {
    this.at = 0;
    return this;
  }

  u8(v) {
    this.view.setUint8(this.at, v);
    this.at += 1;
  }

  i8(v) {
    this.view.setInt8(this.at, v);
    this.at += 1;
  }

  u16(v) {
    this.view.setUint16(this.at, v);
    this.at += 2;
  }

  i16(v) {
    this.view.setInt16(this.at, v);
    this.at += 2;
  }

  u32(v) {
    this.view.setUint32(this.at, v);
    this.at += 4;
  }

  f32(v) {
    this.view.setFloat32(this.at, v);
    this.at += 4;
  }

  // Changes a byte that was written earlier, such as a count.
  patch(at, v) {
    this.view.setUint8(at, v);
  }

  done() {
    return this.view.buffer.slice(0, this.at);
  }
}

export class Reader {
  constructor(buffer) {
    this.view = new DataView(buffer);
    this.at = 0;
  }

  u8() {
    return this.view.getUint8((this.at += 1) - 1);
  }

  i8() {
    return this.view.getInt8((this.at += 1) - 1);
  }

  u16() {
    return this.view.getUint16((this.at += 2) - 2);
  }

  i16() {
    return this.view.getInt16((this.at += 2) - 2);
  }

  u32() {
    return this.view.getUint32((this.at += 4) - 4);
  }

  f32() {
    return this.view.getFloat32((this.at += 4) - 4);
  }
}

const TAU = Math.PI * 2;
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

// Positions fit 16 bits at 8 mm, which is plenty for a 400 m map.
export const packPos = (v) => clampInt(v * 128, -32768, 32767);
export const unpackPos = (v) => v / 128;
export const packAngle = (a) => Math.round((((a % TAU) + TAU) % TAU) * (65536 / TAU)) & 65535;
export const unpackAngle = (v) => v * (TAU / 65536);
export const packUnit = (v) => clampInt(v * 127, -127, 127);
export const unpackUnit = (v) => v / 127;
export const packShare = (v) => clampInt(v * 255, 0, 255);
export const unpackShare = (v) => v / 255;
