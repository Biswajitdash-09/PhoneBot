/* Generates the PWA icons (standard, maskable and Apple touch) as PNGs with sharp. */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "icons");
const PRIMARY = "#1a40ff";
const WHITE = "#ffffff";
const INK = "#f5f5f5";
const BG = "#000000";

// Handset glyph on a 24-unit grid, scaled and centred inside the canvas.
function handset(scale, colour) {
  return `<path d="M5 3h3l2 5-2.5 1.5a12 12 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2.2 2A17 17 0 0 1 3 5.2 2 2 0 0 1 5 3Z" fill="none" stroke="${colour}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" transform="translate(${(24 - 24 * scale) / 2} ${(24 - 24 * scale) / 2}) scale(${scale})"/>`;
}

// Standard icon: rounded blue tile with the white handset and a small accent dot.
function standardSvg(size) {
  const radius = Math.round(size * 0.22);
  const dot = size * 0.13;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" rx="${radius}" fill="${PRIMARY}"/>
    <g transform="translate(${size * 0.2} ${size * 0.19}) scale(${(size * 0.6) / 24})">${handset(1, WHITE)}</g>
    <circle cx="${size * 0.76}" cy="${size * 0.24}" r="${dot / 2}" fill="${INK}"/>
  </svg>`;
}

// Maskable icon: full-bleed background with the glyph kept inside the 80% safe zone.
function maskableSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="${PRIMARY}"/>
    <g transform="translate(${size * 0.28} ${size * 0.28}) scale(${(size * 0.44) / 24})">${handset(1, WHITE)}</g>
  </svg>`;
}

// Apple touch icon: opaque dark tile so iOS does not add its own black corners.
function appleSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="${BG}"/>
    <rect x="${size * 0.08}" y="${size * 0.08}" width="${size * 0.84}" height="${size * 0.84}" rx="${size * 0.2}" fill="${PRIMARY}"/>
    <g transform="translate(${size * 0.25} ${size * 0.25}) scale(${(size * 0.5) / 24})">${handset(1, WHITE)}</g>
  </svg>`;
}

async function render(svg, size, file) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(path.join(outDir, file));
  console.log(`icons: wrote ${file} (${size}x${size})`);
}

await mkdir(outDir, { recursive: true });
await render(standardSvg(192), 192, "icon-192.png");
await render(standardSvg(512), 512, "icon-512.png");
await render(maskableSvg(512), 512, "icon-maskable-512.png");
await render(appleSvg(180), 180, "apple-touch-icon.png");
