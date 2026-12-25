import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Something for the browser's pretend microphone to hear: a hum with the rhythm of speech.
// Only the checks use it. The game itself plays recordings.

const RATE = 48000;

export function pretendVoice({ seconds = 3, pitch = 150 } = {}) {
  const n = RATE * seconds;
  const wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // plain samples
  wav.writeUInt16LE(1, 22); // one channel
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(n * 2, 40);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    phase += (2 * Math.PI * pitch * (1 + 0.12 * Math.sin(2 * Math.PI * 0.7 * t))) / RATE;
    const syllable = Math.max(0, Math.sin(2 * Math.PI * 3.3333 * t)) ** 0.6;
    let v = 0;
    for (let k = 1; k <= 14; k++) v += Math.sin(phase * k) / (1 + Math.abs(k - 4) * 0.8);
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * 0.22 * syllable)) * 24000), 44 + i * 2);
  }
  const folder = mkdtempSync(join(tmpdir(), 'camp-mic-'));
  const file = join(folder, 'voice.wav');
  writeFileSync(file, wav);
  return { file, forget: () => rmSync(folder, { recursive: true, force: true }) };
}
