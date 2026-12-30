/**
 * Writes dist/favicon.ico after Vite has built the app.
 *
 * Google Search and older browsers ask for /favicon.ico by name. Without a
 * real file there, the single-page-app fallback answers with index.html, so
 * Google sees HTML where the icon should be and shows a generic globe in
 * search results. The PNG icons in public/ are already the right artwork, so
 * this packs them into an ICO container (PNG-compressed entries, supported
 * since Windows Vista) instead of committing another binary copy that could
 * drift from them.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(webRoot, 'dist');

// Smallest first; every entry is a square PNG already shipped in public/.
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

const crc32 = (buffer) => {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};

const encodePng = (size, pixels) => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
const over = (base, color, alpha) => mix(base, color, alpha);

const inRoundedRect = (x, y, x0, y0, x1, y1, radius) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + radius), x1 - radius);
  const cy = Math.min(Math.max(y, y0 + radius), y1 - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
};

const inPolygon = (x, y, points) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const renderGlassIcon = (size) => {
  const scale = 2;
  const big = size * scale;
  const pixels = Buffer.alloc(size * size * 4);
  const forest = [33, 72, 60];
  const sage = [110, 146, 122];
  const gold = [217, 160, 91];
  const roof = [[10, 32], [32, 12], [54, 32], [54, 38], [32, 19], [10, 38]];
  const heads = [[22, 36, 5, forest], [42, 36, 5, sage], [32, 42, 4, gold]];
  const bodies = [[22, 8, forest], [42, 8, sage], [32, 5, gold]];
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const x = ((px * scale + sx + 0.5) / big) * 64;
          const y = ((py * scale + sy + 0.5) / big) * 64;
          if (!inRoundedRect(x, y, 0, 0, 64, 64, 14)) continue;
          const t = (x + y) / 128;
          let color = t < 0.5
            ? mix([168, 199, 178], [232, 237, 228], t * 2)
            : mix([232, 237, 228], [232, 190, 138], (t - 0.5) * 2);
          const glowGreen = Math.max(0, 1 - Math.hypot(x - 50, y - 10) / 26);
          const glowGold = Math.max(0, 1 - Math.hypot(x - 8, y - 52) / 24);
          color = over(color, [101, 138, 115], glowGreen * 0.45);
          color = over(color, gold, glowGold * 0.42);
          if (inRoundedRect(x, y, 2, 2, 62, 62, 13)) {
            color = over(color, [255, 255, 255], 0.34 - (y / 64) * 0.24);
            const edge = !inRoundedRect(x, y, 3.2, 3.2, 60.8, 60.8, 12);
            if (edge) color = over(color, [255, 255, 255], 0.75);
          }
          if (inPolygon(x, y, roof)) color = over(color, forest, 0.92);
          for (const [cx, cy, r, tone] of heads) {
            if (Math.hypot(x - cx, y - cy) <= r) color = over(color, tone, 0.94);
          }
          for (const [cx, r, tone] of bodies) {
            if (y <= 54 && Math.hypot(x - cx, y - 54) <= r) color = over(color, tone, 0.94);
          }
          const leafX = (x - 50) * Math.cos(-0.7) - (y - 11.5) * Math.sin(-0.7);
          const leafY = (x - 50) * Math.sin(-0.7) + (y - 11.5) * Math.cos(-0.7);
          if ((leafX / 2.2) ** 2 + (leafY / 4.2) ** 2 <= 1) color = over(color, gold, 0.95);
          const shine = Math.max(0, 1 - Math.hypot((x - 23) / 16, (y - 9.5) / 5));
          color = over(color, [255, 255, 255], shine * 0.28);
          red += color[0];
          green += color[1];
          blue += color[2];
          alpha += 255;
        }
      }
      const at = (py * size + px) * 4;
      const samples = scale * scale;
      pixels[at] = Math.round(red / samples);
      pixels[at + 1] = Math.round(green / samples);
      pixels[at + 2] = Math.round(blue / samples);
      pixels[at + 3] = Math.round(alpha / samples);
    }
  }
  return encodePng(size, pixels);
};

const glassPngs = [
  { file: 'favicon-glass-32.png', size: 32 },
  { file: 'favicon-glass.png', size: 64 },
  { file: 'apple-touch-icon-glass.png', size: 192 },
  { file: 'icon-glass-192.png', size: 192 },
  { file: 'icon-glass-512.png', size: 512 },
];

for (const { file, size } of glassPngs) {
  writeFileSync(join(distDir, file), renderGlassIcon(size));
  console.log(`favicon: wrote dist/${file} (${size}x${size})`);
}

const variants = [
  {
    output: 'favicon.ico',
    sources: [
      { file: 'favicon-32.png', size: 32 },
      { file: 'favicon.png', size: 64 },
      { file: 'icon-192.png', size: 192 },
    ],
  },
  {
    output: 'favicon-glass.ico',
    sources: [
      { file: 'favicon-glass-32.png', size: 32 },
      { file: 'favicon-glass.png', size: 64 },
      { file: 'icon-glass-192.png', size: 192 },
    ],
  },
];

const pngSize = (buffer, file) => {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buffer.length < 24 || signature.some((byte, i) => buffer[i] !== byte)) {
    throw new Error(`favicon: ${file} is not a PNG`);
  }
  // IHDR is the first chunk: width and height are big-endian at bytes 16-24.
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
};

const writeIco = ({ output, sources }) => {
const images = sources.map(({ file, size }) => {
  const data = readFileSync(join(distDir, file));
  const { width, height } = pngSize(data, file);
  if (width !== size || height !== size) {
    throw new Error(`favicon: ${file} is ${width}x${height}, expected ${size}x${size}`);
  }
  return { data, size };
});

// ICONDIR (6 bytes) + one ICONDIRENTRY (16 bytes) per image, then the PNGs.
const header = Buffer.alloc(6 + images.length * 16);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);

let offset = header.length;
images.forEach(({ data, size }, i) => {
  const entry = 6 + i * 16;
  header.writeUInt8(size === 256 ? 0 : size, entry); // width (0 means 256)
  header.writeUInt8(size === 256 ? 0 : size, entry + 1); // height
  header.writeUInt8(0, entry + 2); // palette colours (none, truecolour)
  header.writeUInt8(0, entry + 3); // reserved
  header.writeUInt16LE(1, entry + 4); // colour planes
  header.writeUInt16LE(32, entry + 6); // bits per pixel
  header.writeUInt32LE(data.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += data.length;
});

writeFileSync(join(distDir, output), Buffer.concat([header, ...images.map(({ data }) => data)]));
console.log(`favicon: wrote dist/${output} (${images.map(({ size }) => `${size}x${size}`).join(', ')})`);
};

variants.forEach(writeIco);
