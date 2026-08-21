import { FitEncoder } from 'fit-file-parser';
import { promises as fs } from 'node:fs';

export interface DeviceEdit {
  manufacturer?: number;
  product?: number;
  productName?: string;
}

export interface FileIdField {
  offset: number;
  size: number;
}

export interface FileIdLocation {
  headerSize: number;
  dataSize: number;
  fields: Map<number, FileIdField>;
  hasFileCrc: boolean;
}

export interface FileIdInfo {
  manufacturer?: number;
  product?: number;
  productName?: string;
  maxNameLength: number;
}

const FILE_ID_GLOBAL_NUM = 0;
const MANUFACTURER_FIELD = 1;
const PRODUCT_FIELD = 2;
const PRODUCT_NAME_FIELD = 8;

export function locateFileId(buf: Buffer): FileIdLocation | null {
  if (buf.length < 12) return null;
  const headerSize = buf[0];
  if (headerSize < 12 || headerSize > 16) return null;
  const dataSize = buf.readUInt32LE(4);
  const end = headerSize + dataSize;
  if (end > buf.length) return null;
  const hasFileCrc = buf.length >= end + 2;

  const definitions = new Map<number, Map<number, FileIdField>>();
  let fileIdFields: Map<number, FileIdField> | undefined;
  let offset = headerSize;

  while (offset < end) {
    const header = buf[offset];

    if ((header & 0x40) !== 0) {
      // definition message
      const localNum = header & 0x0f;
      offset += 3; // header + reserved + arch
      const globalNum = buf.readUInt16LE(offset);
      offset += 2;
      const numFields = buf[offset];
      offset += 1;
      const fields = new Map<number, FileIdField>();
      for (let i = 0; i < numFields; i++) {
        const fieldNum = buf[offset];
        const size = buf[offset + 1];
        fields.set(fieldNum, { offset: 0, size });
        offset += 3;
      }
      if (offset < end && (buf[offset] & 0x20) !== 0) {
        const devCount = buf[offset] & 0x1f;
        offset += 1 + devCount * 3;
      }
      definitions.set(localNum, fields);
      if (globalNum === FILE_ID_GLOBAL_NUM) {
        fileIdFields = fields;
      }
    } else if ((header & 0x80) !== 0) {
      // compressed timestamp message
      offset += 1;
      let n = 0;
      while (offset < end && (buf[offset] & 0x80) !== 0 && n < 3) {
        offset += 1;
        n++;
      }
      if (offset < end) offset += 1;
    } else {
      // data message
      const localNum = header & 0x0f;
      const fields = definitions.get(localNum);
      if (!fields) return null;
      offset += 1;
      const layout = new Map<number, FileIdField>();
      for (const [num, f] of fields) {
        layout.set(num, { offset, size: f.size });
        offset += f.size;
      }
      if (fields === fileIdFields) {
        return { headerSize, dataSize, fields: layout, hasFileCrc };
      }
    }
  }
  return null;
}

function writeUint(buf: Buffer, offset: number, size: number, value: number): void {
  if (size === 2) {
    if (value < 0 || value > 0xffff) throw new Error(`value ${value} out of range for uint16`);
    buf.writeUInt16LE(value, offset);
  } else if (size === 4) {
    if (value < 0 || value > 0xffffffff) throw new Error(`value ${value} out of range for uint32`);
    buf.writeUInt32LE(value, offset);
  } else {
    throw new Error(`unsupported field size ${size}`);
  }
}

export function patchFileId(buf: Buffer, loc: FileIdLocation | null, edit: DeviceEdit): Buffer {
  if (!loc) throw new Error('no file_id message found in FIT file');
  const out = Buffer.from(buf);

  if (edit.manufacturer !== undefined) {
    const f = loc.fields.get(MANUFACTURER_FIELD);
    if (!f) throw new Error('file_id message has no manufacturer field');
    writeUint(out, f.offset, f.size, edit.manufacturer);
  }

  if (edit.product !== undefined) {
    const f = loc.fields.get(PRODUCT_FIELD);
    if (!f) throw new Error('file_id message has no product field');
    writeUint(out, f.offset, f.size, edit.product);
  }

  if (edit.productName !== undefined) {
    const f = loc.fields.get(PRODUCT_NAME_FIELD);
    if (!f) throw new Error('file_id message has no product_name field');
    const nameBytes = Buffer.from(edit.productName, 'utf8');
    if (nameBytes.length > f.size - 1) {
      throw new Error(`product name too long: max ${f.size - 1} bytes, got ${nameBytes.length}`);
    }
    out.fill(0, f.offset, f.offset + f.size);
    nameBytes.copy(out, f.offset);
  }

  if (loc.hasFileCrc) {
    const end = loc.headerSize + loc.dataSize;
    const crc = FitEncoder.calculateCRC(out.subarray(0, end));
    out.writeUInt16LE(crc, end);
  }

  return out;
}

export async function applyEditToFile(filePath: string, edit: DeviceEdit): Promise<void> {
  const buf = await fs.readFile(filePath);
  const loc = locateFileId(buf);
  if (!loc) throw new Error('no file_id message found in FIT file');
  const patched = patchFileId(buf, loc, edit);
  try {
    await fs.access(filePath + '.bak');
  } catch {
    await fs.writeFile(filePath + '.bak', buf);
  }
  await fs.writeFile(filePath, patched);
}

export function getFileIdInfo(buf: Buffer): FileIdInfo | null {
  const loc = locateFileId(buf);
  if (!loc) return null;
  const info: FileIdInfo = { maxNameLength: 0 };
  const mf = loc.fields.get(MANUFACTURER_FIELD);
  if (mf) {
    info.manufacturer = mf.size === 4 ? buf.readUInt32LE(mf.offset) : buf.readUInt16LE(mf.offset);
  }
  const pf = loc.fields.get(PRODUCT_FIELD);
  if (pf) {
    info.product = pf.size === 4 ? buf.readUInt32LE(pf.offset) : buf.readUInt16LE(pf.offset);
  }
  const nf = loc.fields.get(PRODUCT_NAME_FIELD);
  if (nf) {
    const end = buf.indexOf(0, nf.offset);
    const raw = buf.subarray(nf.offset, end === -1 || end > nf.offset + nf.size ? nf.offset + nf.size : end);
    info.productName = raw.toString('utf8');
    info.maxNameLength = nf.size - 1;
  }
  return info;
}
