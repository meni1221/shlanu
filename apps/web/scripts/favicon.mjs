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
const sources = [
  { file: 'favicon-32.png', size: 32 },
  { file: 'favicon.png', size: 64 },
  { file: 'icon-192.png', size: 192 },
];

const pngSize = (buffer, file) => {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buffer.length < 24 || signature.some((byte, i) => buffer[i] !== byte)) {
    throw new Error(`favicon: ${file} is not a PNG`);
  }
  // IHDR is the first chunk: width and height are big-endian at bytes 16-24.
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
};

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

writeFileSync(join(distDir, 'favicon.ico'), Buffer.concat([header, ...images.map(({ data }) => data)]));
console.log(`favicon: wrote dist/favicon.ico (${images.map(({ size }) => `${size}x${size}`).join(', ')})`);
