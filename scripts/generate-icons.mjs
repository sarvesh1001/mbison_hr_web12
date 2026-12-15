import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function makePng(width, height, pixelFn) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 4);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x / width, y / height);
      const off = row + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function iconPixel(u, v) {
  // Rounded square mask
  const rCorner = 0.22;
  const cx = Math.max(0, Math.abs(u - 0.5) - (0.5 - rCorner));
  const cy = Math.max(0, Math.abs(v - 0.5) - (0.5 - rCorner));
  if (cx * cx + cy * cy > rCorner * rCorner) return [0, 0, 0, 0];

  // Diagonal navy gradient (#10243B -> #1E3A5F)
  const t = (u + v) * 0.5;
  let r = Math.round(16 + 14 * t);
  let g = Math.round(36 + 22 * t);
  let b = Math.round(59 + 36 * t);

  // Two person head dots
  const d1 = Math.hypot(u - 0.34, v - 0.31);
  const d2 = Math.hypot(u - 0.66, v - 0.31);
  if (d1 < 0.08) return [73, 185, 223, 255]; // #49B9DF
  if (d2 < 0.08) return [142, 220, 243, 255]; // #8EDCF3

  // Geometric "M" bridge mark
  const inLeftLeg = u >= 0.21 && u <= 0.31 && v >= 0.44 && v <= 0.74;
  const inRightLeg = u >= 0.69 && u <= 0.79 && v >= 0.44 && v <= 0.74;
  const inLeftDiag =
    v >= 0.44 && v <= 0.66 && Math.abs(v - (0.44 + (u - 0.28) * 0.95)) < 0.055 && u >= 0.26 && u <= 0.5;
  const inRightDiag =
    v >= 0.44 && v <= 0.66 && Math.abs(v - (0.44 + (0.72 - u) * 0.95)) < 0.055 && u >= 0.5 && u <= 0.74;

  if (inLeftLeg || inRightLeg || inLeftDiag || inRightDiag) {
    return [73, 185, 223, 255];
  }

  return [r, g, b, 255];
}

const sizes = [
  ["logo.png", 128, 128],
  ["icon-192.png", 192, 192],
  ["icon-512.png", 512, 512],
  ["apple-touch-icon.png", 180, 180],
];

for (const [name, w, h] of sizes) {
  fs.writeFileSync(path.join(outDir, name), makePng(w, h, iconPixel));
}

fs.writeFileSync(
  path.join(outDir, "og-image.png"),
  makePng(600, 315, (u, v) => {
    const uSq = (u - 0.5) * (600 / 315) + 0.5;
    if (uSq >= 0.15 && uSq <= 0.85 && v >= 0.15 && v <= 0.85) {
      return iconPixel((uSq - 0.15) / 0.7, (v - 0.15) / 0.7);
    }
    return [16, 36, 59, 255];
  })
);
console.log("Generated HR PWA icons in public/icons/");