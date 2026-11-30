/**
 * Generates the raster brand icons from public/logo.svg (run after a logo change, commit the output):
 *   node scripts/generate-brand-icons.mjs
 *
 * - src/app/icon.svg          the "T" of the wordmark (browsers' tab icon, scalable)
 * - src/app/favicon.ico       16/32/48 px of the same (older browsers, Google's search result icon)
 * - src/app/apple-icon.png    180 px on the dark background (iOS home screen)
 * - public/icons/icon-*.png   192/512 px for the web app manifest and push notifications, plus a maskable 512
 * - public/logo-square.png    512 px wordmark on the dark background (Organization logo in schema.org data)
 *
 * sharp comes with Next.js (node_modules/sharp).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const logo = readFileSync(path.join(root, "public/logo.svg"), "utf8");
const ORANGE = "#ED6F1A";
const DARK = "#111111";

// The first shape of the wordmark is the "T" (viewBox 0 0 522.5 601.5 holds exactly that letter).
const tPath = /<path[^>]*d="(M218\.8,599\.7[^"]*)"/.exec(logo)?.[1];
if (!tPath) throw new Error("the T of public/logo.svg was not found");

/** The T centred in a square; `scale` is the share of the square's height it fills. */
function markSvg({ size, scale, background = null, radius = 0 }) {
  const h = 601.5;
  const w = 522.5;
  const s = (size * scale) / h;
  const x = (size - w * s) / 2;
  const y = (size - h * s) / 2;
  const bg = background ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${bg}<path transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(5)})" fill="${ORANGE}" d="${tPath}"/></svg>`;
}

const png = (svg, size) => sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

/** ICO with PNG-encoded images (supported by every browser since IE Vista-era). */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

const out = (rel, data) => {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, data);
  console.log(`${rel} (${data.length} bytes)`);
};

// Tab icon: transparent, the T nearly fills the square (reads at 16 px, works on light and dark tabs).
out("src/app/icon.svg", markSvg({ size: 64, scale: 0.94 }));
out("src/app/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(markSvg({ size: 256, scale: 0.94 }), size) })))));

// Home screen / manifest / notifications: dark tile (iOS rounds the corners itself).
out("src/app/apple-icon.png", await png(markSvg({ size: 512, scale: 0.62, background: DARK }), 180));
for (const size of [192, 512]) out(`public/icons/icon-${size}.png`, await png(markSvg({ size: 512, scale: 0.62, background: DARK, radius: 96 }), size));
// Maskable: full-bleed background, the mark inside the 80 % safe zone.
out("public/icons/maskable-512.png", await png(markSvg({ size: 512, scale: 0.5, background: DARK }), 512));

// Organization logo: the whole wordmark on the dark tile.
const wordmark = await sharp(Buffer.from(logo), { density: 300 }).resize({ width: 420 }).png().toBuffer();
const square = await sharp({ create: { width: 512, height: 512, channels: 4, background: DARK } })
  .composite([{ input: wordmark, gravity: "center" }])
  .png({ compressionLevel: 9 })
  .toBuffer();
out("public/logo-square.png", square);
