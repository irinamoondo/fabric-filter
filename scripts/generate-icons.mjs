import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const radius = size * 0.24;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: None

    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;

      // Rounded-square SDF
      const cx = Math.abs(x + 0.5 - size / 2) - (size / 2 - radius);
      const cy = Math.abs(y + 0.5 - size / 2) - (size / 2 - radius);
      const dist =
        Math.hypot(Math.max(cx, 0), Math.max(cy, 0)) + Math.min(Math.max(cx, cy), 0) - radius;

      if (dist > 0.5) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      const alpha = dist > -0.5 ? Math.round((0.5 - dist) * 255) : 255;

      // Normalized coordinates [-1, 1]
      const nx = (x + 0.5) / size * 2 - 1;
      const ny = (y + 0.5) / size * 2 - 1;

      // Minimalist charcoal background (#111827) with an emerald leaf/weave emblem (#34d399 -> #10b981)
      let r = 17;
      let g = 24;
      let b = 39;

      // Diagonal leaf silhouette: intersection of two offset circles
      const d1 = Math.hypot(nx - 0.16, ny - 0.16);
      const d2 = Math.hypot(nx + 0.16, ny + 0.16);
      const inLeaf = d1 < 0.72 && d2 < 0.72;

      if (inLeaf) {
        // Subtle gradient across leaf
        const t = (nx - ny + 1.2) / 2.4;
        r = Math.round(16 + t * 36);
        g = Math.round(185 + t * 28);
        b = Math.round(129 + t * 24);

        // Clean central stem & woven cross-vein in dark charcoal
        const stemDist = Math.abs(nx + ny) / Math.SQRT2;
        const vein1 = Math.abs(nx - ny + 0.24) / Math.SQRT2;
        const vein2 = Math.abs(nx - ny - 0.24) / Math.SQRT2;
        const lineWidth = Math.max(0.055, 1.4 / size);

        if (
          (stemDist < lineWidth && nx > -0.45 && nx < 0.45) ||
          (vein1 < lineWidth * 0.75 && Math.abs(nx + ny) < 0.55) ||
          (vein2 < lineWidth * 0.75 && Math.abs(nx + ny) < 0.55)
        ) {
          r = 17;
          g = 24;
          b = 39;
        }
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = alpha;
    }
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = resolve(process.cwd(), 'assets/icons');
mkdirSync(outDir, { recursive: true });
for (const sz of [16, 48, 128]) {
  writeFileSync(resolve(outDir, `icon${sz}.png`), renderIconPng(sz));
}
console.log('Generated extension icons in', outDir);
