import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseFit } from '../src/parser/fitParser';
import { buildSyntheticFit } from './helpers/fitFixture';

describe('fitParser', () => {
  it('parses file_id, session and records from a synthetic FIT file', async () => {
    const data = await parseFit(buildSyntheticFit());

    assert.ok(data.fileId);
    assert.equal(data.fileId.manufacturer, 'magene');
    assert.equal(data.fileId.product, 50);
    assert.equal(data.fileId.serialNumber, 12345);
    assert.equal(data.fileId.productName, 'C706_25962');
    assert.equal(data.fileId.type, 'activity');

    assert.ok(data.session);
    assert.equal(data.session.totalElapsedTime, 1000);
    assert.equal(data.session.totalTimerTime, 900);
    assert.ok(Math.abs((data.session.totalDistance ?? 0) - 5000) < 1);
    assert.ok(Math.abs((data.session.avgSpeed ?? 0) - 19.98) < 0.05);
    assert.ok(Math.abs((data.session.maxSpeed ?? 0) - 29.988) < 0.05);
    assert.equal(data.session.totalAscent, 100);
    assert.equal(data.session.avgHeartRate, 150);
    assert.equal(data.session.maxHeartRate, 175);

    assert.equal(data.records.length, 3);
    assert.ok(Math.abs((data.records[0].positionLat ?? 0) - 34.23) < 0.001);
    assert.ok(Math.abs((data.records[0].positionLong ?? 0) - 108.92) < 0.001);
    assert.equal(data.records[0].heartRate, 120);
    assert.ok(Math.abs((data.records[2].distance ?? 0) - 20) < 0.01);
    assert.ok(Math.abs((data.records[0].speed ?? 0) - 19.8) < 0.05);
    assert.equal(data.records[0].power, 200);
    assert.equal(data.records[0].temperature, 29);

    assert.equal(data.laps.length, 2);
    assert.equal(data.laps[0].totalTimerTime, 400);
    assert.ok(Math.abs((data.laps[0].totalDistance ?? 0) - 2500) < 1);
    assert.ok(Math.abs((data.laps[0].avgSpeed ?? 0) - 22.5) < 0.05);
    assert.equal(data.laps[0].avgHeartRate, 140);
    assert.equal(data.laps[1].avgHeartRate, 141);
    assert.equal(data.laps[0].avgPower, 210);

    assert.ok(data.fileId.timeCreated);
    assert.ok(data.session.startTime);
    assert.equal(data.records[0].timestamp, '2026-08-21T00:21:48.000Z');
    assert.equal(data.records[2].timestamp, '2026-08-21T00:21:50.000Z');
    assert.equal(data.records[0].altitude, 420);
    assert.equal(data.session.totalCalories, 300);
    assert.equal(data.records[0].cadence, 80);
  });

  it('rejects non-FIT input with a readable error', async () => {
    await assert.rejects(() => parseFit(Buffer.from('not a fit file at all')), /FIT/i);
  });
});
