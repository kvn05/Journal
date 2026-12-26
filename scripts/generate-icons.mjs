import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function roundedRect(x, y, rx, ry, rw, rh, rad) {
  const cx = Math.min(Math.max(x, rx + rad), rx + rw - rad);
  const cy = Math.min(Math.max(y, ry + rad), ry + rh - rad);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}

function blend(bg, fg, alpha) {
  return [
    Math.round(bg[0] * (1 - alpha) + fg[0] * alpha),
    Math.round(bg[1] * (1 - alpha) + fg[1] * alpha),
    Math.round(bg[2] * (1 - alpha) + fg[2] * alpha),
  ];
}

function renderIcon(size, { maskable = false, radiusRatio = 0.22 } = {}) {
  const bg = [42, 36, 30]; // #2A241E espresso
  const paper = [250, 247, 242]; // #FAF7F2 warm ivory
  const accent = [180, 105, 58]; // #B4693A terracotta
  const clear = [250, 247, 242];

  const pad = maskable ? size * 0.14 : 0;
  const scale = maskable ? 0.72 : 1;
  const toDesign = (v) => ((v - size * 0.5) / scale) + size * 0.5;
  const s = (v) => (v / 512) * size;

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < size; x++) {
      let col = bg;
      let a = 255;

      if (!maskable && radiusRatio > 0) {
        if (!roundedRect(x + 0.5, y + 0.5, 0, 0, size, size, size * radiusRatio)) {
          col = clear;
          a = 0;
        }
      }

      if (a > 0) {
        const dx = toDesign(x + 0.5);
        const dy = toDesign(y + 0.5);
        // Book page
        if (roundedRect(dx, dy, s(116), s(88), s(280), s(336), s(28))) {
          col = paper;
          // Terracotta spine
          if (dx < s(162)) {
            col = accent;
          } else {
            // Subtle ruled lines
            const lineX = dx >= s(196) && dx <= s(344);
            const shortLineX = dx >= s(196) && dx <= s(300);
            const inLine1 = lineX && Math.abs(dy - s(176)) <= s(9);
            const inLine2 = lineX && Math.abs(dy - s(232)) <= s(9);
            const inLine3 = shortLineX && Math.abs(dy - s(288)) <= s(9);
            if (inLine1 || inLine2 || inLine3) {
              col = blend(paper, accent, 0.85);
            }
            // Small dot
            const ddx = dx - s(328);
            const ddy = dy - s(348);
            if (ddx * ddx + ddy * ddy <= s(24) * s(24)) {
              col = accent;
            }
          }
        }
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = col[0];
      raw[idx + 1] = col[1];
      raw[idx + 2] = col[2];
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
}

const outDir = path.join(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), renderIcon(512, { maskable: true, radiusRatio: 0 }));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, { radiusRatio: 0 }));
console.log('Generated PWA icons in', outDir);
