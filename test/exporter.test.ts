import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv, toGpx } from '../src/parser/exporter';
import { ActivityData } from '../src/parser/types';

const sample: ActivityData = {
  fileId: { manufacturer: 'magene', product: 50, productName: 'C706<Test>', serialNumber: 1 },
  session: { sport: 'cycling' },
  records: [
    { timestamp: '2026-08-21T00:21:48.000Z', positionLat: 34.23, positionLong: 108.92, altitude: 420, distance: 0, speed: 19.8, heartRate: 120, cadence: 80, power: 200, temperature: 29 },
    { timestamp: '2026-08-21T00:21:49.000Z', positionLat: 34.2301, positionLong: 108.9201, altitude: 421, distance: 10, speed: 20.1, heartRate: 121, cadence: 81, power: 205, temperature: 29 },
  ],
  laps: [],
};

describe('exporter', () => {
  it('generates a valid GPX 1.1 with escaped name and track points', () => {
    const gpx = toGpx(sample);
    assert.ok(gpx.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(gpx.includes('<gpx version="1.1"'));
    assert.ok(gpx.includes('<name>C706&lt;Test&gt;</name>'));
    assert.ok(gpx.includes('lat="34.230000" lon="108.920000"'));
    assert.ok(gpx.includes('<ele>420.0</ele>'));
    assert.ok(gpx.includes('<time>2026-08-21T00:21:48.000Z</time>'));
    assert.equal((gpx.match(/<trkpt/g) ?? []).length, 2);
  });

  it('skips records without GPS coordinates in GPX', () => {
    const gpx = toGpx({
      ...sample,
      records: [{ timestamp: 'x', heartRate: 1 }, { positionLat: 1, positionLong: 2 }],
    });
    assert.equal((gpx.match(/<trkpt/g) ?? []).length, 1);
  });

  it('generates CSV with header and one row per record', () => {
    const csv = toCsv(sample);
    const lines = csv.trim().split('\n');
    assert.equal(lines[0], 'time,lat,lon,altitude_m,distance_m,speed_kmh,heart_rate,cadence,power_w,temperature_c');
    assert.equal(lines.length, 3);
    assert.equal(lines[1], '2026-08-21T00:21:48.000Z,34.230000,108.920000,420,0,19.8,120,80,200,29');
  });

  it('keeps full coordinate precision in CSV', () => {
    const csv = toCsv({
      ...sample,
      records: [{ positionLat: 34.230123, positionLong: 108.920987, speed: 19.835 }],
    });
    const row = csv.trim().split('\n')[1];
    assert.equal(row, ',34.230123,108.920987,,,19.84,,,,');
  });

  it('leaves missing values empty in CSV', () => {
    const csv = toCsv({ ...sample, records: [{ timestamp: 'x', heartRate: 90 }] });
    assert.equal(csv.trim().split('\n')[1], 'x,,,,,,90,,,');
  });
});
