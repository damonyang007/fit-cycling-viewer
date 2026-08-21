import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import FitParser, { FitBaseType, FitEncoder } from 'fit-file-parser';
import { applyEditToFile, getFileIdInfo, locateFileId, patchFileId } from '../src/parser/deviceEditor';
import { buildSyntheticFit } from './helpers/fitFixture';

function parseStrict(buf: Buffer): Promise<any> {
  const content: Buffer<ArrayBuffer> = buf as Buffer<ArrayBuffer>;
  return new Promise((resolve, reject) => {
    new FitParser({ force: false }).parse(content, (err, data) => {
      if (err) reject(new Error(String(err)));
      else resolve(data);
    });
  });
}

function buildFitWith12ByteHeader(): Buffer {
  const base = buildSyntheticFit();
  const headerSize = base[0];
  const dataSize = base.readUInt32LE(4);
  const data = base.subarray(headerSize, headerSize + dataSize);
  const header = Buffer.alloc(12);
  base.copy(header, 0, 0, 12);
  header[0] = 0x0c;
  const body = Buffer.concat([header, data]);
  const crc = FitEncoder.calculateCRC(body);
  const out = Buffer.concat([body, Buffer.alloc(2)]);
  out.writeUInt16LE(crc, body.length);
  return out;
}

describe('deviceEditor', () => {
  it('locates the first file_id message in a synthetic FIT file', () => {
    const buf = buildSyntheticFit();
    const loc = locateFileId(buf);
    assert.ok(loc);
    assert.ok(loc.fields.has(1));
    assert.ok(loc.fields.has(2));
    assert.ok(loc.fields.has(8));
  });

  it('patches manufacturer, product and product name; file stays valid with correct CRC', async () => {
    const buf = buildSyntheticFit();
    const loc = locateFileId(buf)!;
    const patched = patchFileId(buf, loc, {
      manufacturer: 1,
      product: 3121,
      productName: 'Edge 530',
    });

    // original buffer untouched
    const data0 = await parseStrict(buf);
    assert.equal(data0.file_ids[0].manufacturer, 'magene');

    // patched file passes strict parse (CRC validation) and fields changed
    const data1 = await parseStrict(patched);
    assert.equal(data1.file_ids[0].manufacturer, 'garmin');
    assert.equal(data1.file_ids[0].product, 3121);
    assert.equal(data1.file_ids[0].product_name, 'Edge 530');
  });

  it('rejects product names longer than the declared field size', () => {
    const buf = buildSyntheticFit();
    const loc = locateFileId(buf)!;
    assert.throws(
      () => patchFileId(buf, loc, { productName: 'this name is way too long for the field size' }),
      /too long/
    );
  });

  it('throws when the file has no file_id message', () => {
    const encoder = new FitEncoder();
    encoder.writeMessage(20, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: 0 },
    ]);
    const buf = Buffer.from(encoder.close());
    assert.throws(() => patchFileId(buf, locateFileId(buf), { manufacturer: 1 }), /file_id/i);
  });

  it('applyEditToFile writes backup and patched file', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fit-edit-'));
    const filePath = path.join(dir, 'activity.fit');
    await fs.writeFile(filePath, buildSyntheticFit());

    await applyEditToFile(filePath, { manufacturer: 115, product: 42, productName: 'iGS630' });

    const bak = await fs.readFile(filePath + '.bak');
    const patched = await fs.readFile(filePath);
    assert.deepEqual(bak, buildSyntheticFit());

    const data = await parseStrict(patched);
    assert.equal(data.file_ids[0].manufacturer, 'igpsport');
    assert.equal(data.file_ids[0].product, 42);
    assert.equal(data.file_ids[0].product_name, 'iGS630');

    await fs.rm(dir, { recursive: true, force: true });
  });

  it('getFileIdInfo reads current values and max name length', () => {
    const info = getFileIdInfo(buildSyntheticFit());
    assert.ok(info);
    assert.equal(info.manufacturer, 107);
    assert.equal(info.product, 50);
    assert.equal(info.productName, 'C706_25962');
    assert.equal(info.maxNameLength, 15);
  });

  it('keeps file valid when header is 12 bytes (no header CRC)', async () => {
    const buf = buildFitWith12ByteHeader();
    const loc = locateFileId(buf);
    assert.ok(loc);
    const patched = patchFileId(buf, loc, { manufacturer: 1, product: 3121 });
    const data = await parseStrict(patched);
    assert.equal(data.file_ids[0].manufacturer, 'garmin');
  });
});
