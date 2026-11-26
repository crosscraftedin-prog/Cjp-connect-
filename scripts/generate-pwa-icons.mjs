import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Minimal dependency-free RGBA PNG generator for crisp PWA icons
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderIcon(size, maskable = false) {
  const pixels = Buffer.alloc(size * size * 4);
  const bg = [22, 38, 66, 255]; // #162642 deep civic navy
  const gold = [241, 196, 15, 255]; // #F1C40F
  const saffron = [217, 107, 22, 255]; // #D96B16
  const cream = [248, 247, 244, 255];

  const pad = maskable ? 0.16 : 0.08;
  const cx = size / 2;
  const cy = size / 2;
  const inner = size * (1 - pad * 2);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col = bg;
      const nx = (x - cx) / (inner / 2); // -1..1 inside safe area
      const ny = (y - cy) / (inner / 2);

      // Subtle inner shield border ring
      const dist = Math.hypot(nx, ny);
      if (dist >= 0.88 && dist <= 0.94) {
        col = gold;
      }
      // Rising sun semicircle in upper middle
      const sunDist = Math.hypot(nx, ny + 0.12);
      if (sunDist <= 0.34 && ny <= -0.12) {
        col = saffron;
      }
      // Horizontal civic bar
      if (Math.abs(nx) <= 0.62 && ny >= -0.06 && ny <= 0.04) {
        col = gold;
      }
      // Left & right civic pillars
      if (((nx >= -0.52 && nx <= -0.34) || (nx >= 0.34 && nx <= 0.52)) && ny >= 0.08 && ny <= 0.56) {
        col = cream;
      }
      // Center torch / pillar
      if (Math.abs(nx) <= 0.11 && ny >= 0.12 && ny <= 0.52) {
        col = saffron;
      }
      // Base foundation bar
      if (Math.abs(nx) <= 0.66 && ny >= 0.58 && ny <= 0.70) {
        col = gold;
      }

      const idx = (y * size + x) * 4;
      pixels[idx] = col[0];
      pixels[idx + 1] = col[1];
      pixels[idx + 2] = col[2];
      pixels[idx + 3] = col[3];
    }
  }
  return encodePNG(size, size, pixels);
}

const pubDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(pubDir, { recursive: true });
fs.writeFileSync(path.join(pubDir, 'pwa-192x192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(pubDir, 'pwa-512x512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(pubDir, 'pwa-maskable-512x512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(pubDir, 'apple-touch-icon.png'), renderIcon(180, false));
console.log('Generated PWA PNG icons in /public');
