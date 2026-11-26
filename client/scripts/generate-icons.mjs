// Generates PWA PNG icons from the GateFlow mark without external dependencies.
// Usage: node scripts/generate-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(out, { recursive: true });

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const GREEN = hex('#174C34');
const IVORY = hex('#F7F7F3');
const LIME = hex('#C8F36B');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Sample the 64-unit logo at (u,v); returns rgba or null (transparent). */
function sample(u, v, { maskable }) {
  const inRounded = (x, y, x0, y0, w, h, r) => {
    const cx = Math.min(Math.max(x, x0 + r), x0 + w - r);
    const cy = Math.min(Math.max(y, y0 + r), y0 + h - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r && x >= x0 && x <= x0 + w && y >= y0 && y <= y0 + h;
  };
  const bg = maskable ? u >= 0 && u <= 64 && v >= 0 && v <= 64 : inRounded(u, v, 0, 0, 64, 64, 15);
  if (!bg) return null;
  // Scale artwork into the maskable safe zone (80%)
  const s = maskable ? 0.72 : 1;
  const x = (u - 32) / s + 32;
  const y = (v - 32) / s + 32;
  const sw = 4;
  const onFrame = x >= 20 - sw / 2 && x <= 44 + sw / 2 && y >= 17 - sw / 2 && y <= 47 + sw / 2 && !(x > 20 + sw / 2 && x < 44 - sw / 2 && y > 17 + sw / 2 && y < 47 - sw / 2);
  const onBar = x >= 30 && x <= 34 && y >= 17 && y <= 47;
  const onDot = (x - 37.5) ** 2 + (y - 32) ** 2 <= 2.6 ** 2;
  if (onBar || onDot) return [...LIME, 255];
  if (onFrame) return [...IVORY, 255];
  return [...GREEN, 255];
}

function render(size, opts) {
  const ss = 4;
  return png(size, (px, py) => {
    let r = 0, g = 0, b = 0, a = 0;
    for (let i = 0; i < ss; i++)
      for (let j = 0; j < ss; j++) {
        const c = sample(((px + (i + 0.5) / ss) / size) * 64, ((py + (j + 0.5) / ss) / size) * 64, opts);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
      }
    const n = ss * ss;
    const alpha = a / n;
    return alpha ? [Math.round(r / (a / 255)), Math.round(g / (a / 255)), Math.round(b / (a / 255)), Math.round(alpha)] : [0, 0, 0, 0];
  });
}

writeFileSync(join(out, 'icon-192.png'), render(192, { maskable: false }));
writeFileSync(join(out, 'icon-512.png'), render(512, { maskable: false }));
writeFileSync(join(out, 'icon-maskable-512.png'), render(512, { maskable: true }));
writeFileSync(join(out, 'apple-touch-icon.png'), render(180, { maskable: true }));
console.log('Icons written to', out);
