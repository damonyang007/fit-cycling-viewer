import { FitBaseType, FitEncoder } from 'fit-file-parser';

const SEMICIRCLES = (2 ** 31) / 180;

function padString(s: string, size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  const b = Buffer.from(s, 'utf8');
  b.copy(bytes, 0);
  return bytes;
}

function fix(n: number): number {
  return Math.round(n);
}

export function buildSyntheticFit(): Buffer {
  const enc = new FitEncoder();

  // file_id (global message 0)
  enc.writeMessage(0, [
    { number: 0, size: 1, baseType: FitBaseType.Enum, value: 4 },
    { number: 1, size: 2, baseType: FitBaseType.Uint16, value: 107 },
    { number: 2, size: 2, baseType: FitBaseType.Uint16, value: 50 },
    { number: 3, size: 4, baseType: FitBaseType.Uint32z, value: 12345 },
    { number: 4, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date('2026-08-21T00:21:48Z')) },
    { number: 8, size: 16, baseType: FitBaseType.String, value: padString('C706_25962', 16) },
  ]);

  // session (global message 18)
  enc.writeMessage(18, [
    { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date('2026-08-21T00:21:48Z')) },
    { number: 2, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date('2026-08-21T00:21:48Z')) },
    { number: 7, size: 4, baseType: FitBaseType.Uint32, value: fix(1000 * 1000) },
    { number: 8, size: 4, baseType: FitBaseType.Uint32, value: fix(900 * 1000) },
    { number: 9, size: 4, baseType: FitBaseType.Uint32, value: fix(5000 * 100) },
    { number: 11, size: 2, baseType: FitBaseType.Uint16, value: 300 },
    { number: 14, size: 2, baseType: FitBaseType.Uint16, value: fix(5.55 * 1000) },
    { number: 15, size: 2, baseType: FitBaseType.Uint16, value: fix(8.33 * 1000) },
    { number: 16, size: 1, baseType: FitBaseType.Uint8, value: 150 },
    { number: 17, size: 1, baseType: FitBaseType.Uint8, value: 175 },
    { number: 22, size: 2, baseType: FitBaseType.Uint16, value: 100 },
  ]);

  // records (global message 20), three of them
  for (let i = 0; i < 3; i++) {
    const ts = new Date(Date.UTC(2026, 7, 21, 0, 21, 48 + i));
    enc.writeMessage(20, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(ts) },
      { number: 0, size: 4, baseType: FitBaseType.Sint32, value: fix(34.23 * SEMICIRCLES) },
      { number: 1, size: 4, baseType: FitBaseType.Sint32, value: fix(108.92 * SEMICIRCLES) },
      { number: 2, size: 2, baseType: FitBaseType.Uint16, value: fix((420 + 500) * 5) },
      { number: 3, size: 1, baseType: FitBaseType.Uint8, value: 120 + i },
      { number: 4, size: 1, baseType: FitBaseType.Uint8, value: 80 },
      { number: 5, size: 4, baseType: FitBaseType.Uint32, value: fix(i * 10 * 100) },
      { number: 6, size: 2, baseType: FitBaseType.Uint16, value: fix(5.5 * 1000) },
      { number: 7, size: 2, baseType: FitBaseType.Uint16, value: 200 },
      { number: 13, size: 1, baseType: FitBaseType.Sint8, value: 29 },
    ]);
  }

  // laps (global message 19), 2 of them
  for (let i = 0; i < 2; i++) {
    const ts = new Date(Date.UTC(2026, 7, 21, 0, 21, 48 + i * 60));
    enc.writeMessage(19, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(ts) },
      { number: 2, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(ts) },
      { number: 8, size: 4, baseType: FitBaseType.Uint32, value: fix(400 * 1000) },
      { number: 9, size: 4, baseType: FitBaseType.Uint32, value: fix(2500 * 100) },
      { number: 13, size: 2, baseType: FitBaseType.Uint16, value: fix(6.25 * 1000) },
      { number: 15, size: 1, baseType: FitBaseType.Uint8, value: 140 + i },
      { number: 19, size: 2, baseType: FitBaseType.Uint16, value: 210 },
    ]);
  }

  return Buffer.from(enc.close());
}
