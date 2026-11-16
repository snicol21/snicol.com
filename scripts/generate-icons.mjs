import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = resolve(root, "apps/home/public");
const sourcePath = resolve(publicDir, "favicon.svg");
const previewPath = resolve(root, "docs/icon-maskable-safe-zone.png");

const TILE = "#3b3bf0";
const TILE_RGB = [0x3b, 0x3b, 0xf0];
const PROBE = 1024;
const ALPHA_MIN = 32;
// W3C maskable safe zone: a centered circle whose radius is 40% of the icon.
const MASKABLE_SAFE_RADIUS_RATIO = 0.4;
// Stop the mark short of that circle so the margin stays visible at 192 and 512.
const MASKABLE_MARK_RADIUS_RATIO = 0.36;
// iOS masks the corners by about 22% and adds no padding of its own.
// The mark's box stays inside the inner 64%, about 18% clear on every side.
const APPLE_MARK_BOX_RATIO = 0.64;

const source = readFileSync(sourcePath, "utf8");
const markMarkup = source
  .replace(/<svg[^>]*>/, "")
  .replace(/<\/svg>\s*$/, "")
  .replace(/<title>[\s\S]*?<\/title>/, "")
  .replace(/<style>[\s\S]*?<\/style>/, "")
  .replace(/<rect\b[^>]*\/>/, "")
  .trim();

if (!markMarkup.includes("<path") || !markMarkup.includes("<circle")) {
  throw new Error(`${sourcePath} is missing the S path or the lamp`);
}

const geometry = await measureMark();

const any192 = await renderAny(192);
const any512 = await renderAny(512);
const maskable192 = await renderPlaced(192, "maskable");
const maskable512 = await renderPlaced(512, "maskable");
const apple = await renderPlaced(180, "apple");

await assertIcon(any192, { size: 192, colorType: 6, transparentCorner: true });
await assertIcon(any512, { size: 512, colorType: 6, transparentCorner: true });
await assertIcon(maskable192, {
  size: 192,
  colorType: 2,
  opaqueTile: true,
  maxRadiusRatio: MASKABLE_SAFE_RADIUS_RATIO,
});
await assertIcon(maskable512, {
  size: 512,
  colorType: 2,
  opaqueTile: true,
  maxRadiusRatio: MASKABLE_SAFE_RADIUS_RATIO,
});
await assertIcon(apple, { size: 180, colorType: 2, opaqueTile: true });

writeFileSync(resolve(publicDir, "icon-192.png"), any192);
writeFileSync(resolve(publicDir, "icon-512.png"), any512);
writeFileSync(resolve(publicDir, "icon-maskable-192.png"), maskable192);
writeFileSync(resolve(publicDir, "icon-maskable-512.png"), maskable512);
writeFileSync(resolve(publicDir, "apple-touch-icon.png"), apple);

mkdirSync(dirname(previewPath), { recursive: true });
writeFileSync(previewPath, await preview(maskable512, maskable192));

console.log(`Wrote icons in ${publicDir}`);
console.log(`Wrote ${previewPath}`);

async function measureMark() {
  const probe = source
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<rect\b[^>]*\/>/, "")
    .replace("<svg ", `<svg width="${PROBE}" height="${PROBE}" `);
  const { data, info } = await sharp(Buffer.from(probe)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] > ALPHA_MIN) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) throw new Error("The S mark has no opaque pixels");
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  let farthest = 0;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] <= ALPHA_MIN) continue;
      const radius = Math.hypot(x - centerX, y - centerY);
      if (radius > farthest) farthest = radius;
    }
  }
  const unit = 64 / PROBE;
  return {
    centerX: centerX * unit,
    centerY: centerY * unit,
    farthest: farthest * unit,
    box: Math.max(maxX - minX + 1, maxY - minY + 1) * unit,
  };
}

function lightSvg(size) {
  return source.replace(/<style>[\s\S]*?<\/style>/, "").replace("<svg ", `<svg width="${size}" height="${size}" `);
}

function placedSvg(size, scale) {
  const tx = size / 2 - geometry.centerX * scale;
  const ty = size / 2 - geometry.centerY * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${TILE}"/><g transform="translate(${tx.toFixed(4)} ${ty.toFixed(4)}) scale(${scale.toFixed(6)})">${markMarkup}</g></svg>`;
}

async function renderAny(size) {
  return sharp(Buffer.from(lightSvg(size))).ensureAlpha().png({ compressionLevel: 9 }).toBuffer();
}

async function renderPlaced(size, kind) {
  const scale = kind === "apple"
    ? (APPLE_MARK_BOX_RATIO * size) / geometry.box
    : (MASKABLE_MARK_RADIUS_RATIO * size) / geometry.farthest;
  return sharp(Buffer.from(placedSvg(size, scale))).removeAlpha().png({ compressionLevel: 9 }).toBuffer();
}

function pngHeader(buffer) {
  if (buffer.length < 26 || buffer[0] !== 0x89) throw new Error("Not a PNG");
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    colorType: buffer[25],
  };
}

async function assertIcon(buffer, { size, colorType, transparentCorner, opaqueTile, maxRadiusRatio }) {
  const header = pngHeader(buffer);
  if (header.width !== size || header.height !== size) {
    throw new Error(`Expected ${size}x${size}, got ${header.width}x${header.height}`);
  }
  if (header.colorType !== colorType) {
    throw new Error(`Expected PNG color type ${colorType}, got ${header.colorType}`);
  }
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const corner = [data[0], data[1], data[2], data[3]];
  if (transparentCorner && corner[3] !== 0) {
    throw new Error(`Expected a transparent corner, got ${corner.join(",")}`);
  }
  if (opaqueTile) {
    const tile = TILE_RGB.every((channel, index) => corner[index] === channel) && corner[3] === 255;
    if (!tile) throw new Error(`Expected tile corner ${TILE}, got ${corner.join(",")}`);
  }
  if (maxRadiusRatio == null) return;
  let farthest = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const index = (y * info.width + x) * 4;
      const delta = Math.abs(data[index] - TILE_RGB[0])
        + Math.abs(data[index + 1] - TILE_RGB[1])
        + Math.abs(data[index + 2] - TILE_RGB[2]);
      if (delta <= 40) continue;
      const radius = Math.hypot(x + 0.5 - info.width / 2, y + 0.5 - info.height / 2);
      if (radius > farthest) farthest = radius;
    }
  }
  const ratio = farthest / info.width;
  if (ratio > maxRadiusRatio) {
    throw new Error(`Mark radius ${ratio.toFixed(3)} exceeds the safe zone ${maxRadiusRatio}`);
  }
  console.log(`${size}px mark radius ${ratio.toFixed(3)} (safe zone ${maxRadiusRatio})`);
}

async function preview(large, small) {
  const pad = 48;
  const gap = 48;
  const width = pad + 512 + gap + 192 + pad;
  const height = pad + 512 + pad;
  const circle = (iconSize, stroke) => Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${iconSize}" height="${iconSize}"><circle cx="${iconSize / 2}" cy="${iconSize / 2}" r="${MASKABLE_SAFE_RADIUS_RATIO * iconSize}" fill="none" stroke="#ffffff" stroke-width="${stroke}"/></svg>`,
  );
  const largeOverlay = await sharp(large).composite([{ input: circle(512, 4) }]).png().toBuffer();
  const smallOverlay = await sharp(small).composite([{ input: circle(192, 2) }]).png().toBuffer();
  return sharp({
    create: { width, height, channels: 3, background: "#fbfaf7" },
  }).composite([
    { input: largeOverlay, left: pad, top: pad },
    { input: smallOverlay, left: pad + 512 + gap, top: pad + (512 - 192) / 2 },
  ]).png().toBuffer();
}
