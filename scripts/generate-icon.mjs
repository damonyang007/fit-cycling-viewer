import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const W = 128, H = 128;
const px = new Uint8Array(W * H * 4);

function set(x, y, r, g, b, a = 255) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const na = a / 255;
  px[i] = Math.round(px[i] * (1 - na) + r * na);
  px[i + 1] = Math.round(px[i + 1] * (1 - na) + g * na);
  px[i + 2] = Math.round(px[i + 2] * (1 - na) + b * na);
  px[i + 3] = Math.min(255, px[i + 3] + a);
}

function inRoundedRect(x, y, r) {
  const x0 = 4, y0 = 4, x1 = W - 4, y1 = H - 4;
  if (x < x0 || y < y0 || x >= x1 || y >= y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy <= r * r || (x >= x0 + r && x < x1 - r) || (y >= y0 + r && y < y1 - r);
}

function distToSegment(px_, py_, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px_ - ax) * dx + (py_ - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px_ - cx, py_ - cy);
}

function drawLine(points, width, r, g, b, a = 255) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let d = Infinity;
      for (let i = 0; i < points.length - 1; i++) {
        d = Math.min(d, distToSegment(x, y, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]));
      }
      if (d <= width / 2) {
        const alpha = Math.min(1, width / 2 - d + 1) * a;
        set(x, y, r, g, b, alpha);
      }
    }
  }
}

// background: rounded rect with vertical gradient
for (let y = 0; y < H; y++) {
  const t = y / H;
  const r = Math.round(20 + t * 10);
  const g = Math.round(26 + t * 14);
  const b = Math.round(40 + t * 22);
  for (let x = 0; x < W; x++) {
    if (inRoundedRect(x, y, 24)) set(x, y, r, g, b);
  }
}

// subtle grid of dots (top area)
for (let y = 20; y < 45; y += 8) {
  for (let x = 16; x < 112; x += 8) {
    set(x, y, 255, 255, 255, 26);
  }
}

// track polyline
const track = [];
for (let i = 0; i <= 24; i++) {
  const t = i / 24;
  const x = 18 + t * 92;
  const y = 96 - Math.sin(t * Math.PI * 1.15) * 38 - t * 14;
  track.push([x, y]);
}
drawLine(track, 11, 255, 255, 255, 200);
drawLine(track, 6.5, 77, 163, 255, 255);

// start dot (green), end dot (red)
const s = track[0], e = track[track.length - 1];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (Math.hypot(x - s[0], y - s[1]) <= 5.5) set(x, y, 46, 194, 126);
    if (Math.hypot(x - e[0], y - e[1]) <= 5.5) set(x, y, 255, 95, 109);
  }
}

// PNG encoding
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type RGBA
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);

writeFileSync(new URL('../icon.png', import.meta.url), png);
console.log('icon.png written', png.length, 'bytes');
