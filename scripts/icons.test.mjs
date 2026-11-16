import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), "../apps/home/public");
const TILE = [0x3b, 0x3b, 0xf0];
const SAFE_ZONE_RADIUS_RATIO = 0.4;

const manifestIcons = [
  { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

test("the manifest lists separate any and maskable icons at 192 and 512", async () => {
  const manifest = JSON.parse(await readFile(resolve(publicDir, "site.webmanifest"), "utf8"));
  assert.deepEqual(manifest.icons, manifestIcons);
  const srcs = manifest.icons.map((icon) => icon.src);
  assert.equal(new Set(srcs).size, srcs.length);
  for (const icon of manifest.icons) {
    assert.equal(icon.purpose === "any" || icon.purpose === "maskable", true);
    assert.equal(icon.purpose.includes(" "), false);
    const [width, height] = icon.sizes.split("x").map(Number);
    const png = decodePng(await readFile(resolve(publicDir, icon.src.slice(1))));
    assert.equal(png.width, width, icon.src);
    assert.equal(png.height, height, icon.src);
  }
});

test("apple-touch-icon.png is an opaque 180x180 tile", async () => {
  const png = decodePng(await readFile(resolve(publicDir, "apple-touch-icon.png")));
  assert.equal(png.width, 180);
  assert.equal(png.height, 180);
  assert.equal(png.colorType, 2);
  assert.deepEqual(pixel(png, 0, 0).slice(0, 3), TILE);
  assert.equal(touchesOuterMargin(png, 8), false);
});

test("maskable icons are full-bleed tiles and the mark stays inside the safe zone", async () => {
  for (const icon of manifestIcons.filter((entry) => entry.purpose === "maskable")) {
    const png = decodePng(await readFile(resolve(publicDir, icon.src.slice(1))));
    assert.equal(png.colorType, 2, icon.src);
    assert.deepEqual(pixel(png, 0, 0).slice(0, 3), TILE, icon.src);
    assert.ok(farthestContentRatio(png) <= SAFE_ZONE_RADIUS_RATIO, icon.src);
    assert.ok(farthestContentRatio(png) <= 0.38, `${icon.src} leaves no margin inside the safe zone`);
  }
});

test("any icons keep the rounded brand tile", async () => {
  for (const icon of manifestIcons.filter((entry) => entry.purpose === "any")) {
    const png = decodePng(await readFile(resolve(publicDir, icon.src.slice(1))));
    assert.equal(png.colorType, 6, icon.src);
    assert.equal(pixel(png, 0, 0)[3], 0, icon.src);
  }
});

function decodePng(buffer) {
  assert.equal(buffer.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const chunk = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      assert.equal(chunk[8], 8, "PNG bit depth");
      colorType = chunk[9];
    } else if (type === "IDAT") {
      idat.push(chunk);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }
  const channels = { 2: 3, 6: 4 }[colorType];
  assert.ok(channels, `unsupported PNG color type ${colorType}`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const data = Buffer.alloc(height * stride);
  let source = 0;
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[source];
    source += 1;
    const row = Buffer.from(raw.subarray(source, source + stride));
    source += stride;
    for (let index = 0; index < stride; index += 1) {
      const left = index >= channels ? row[index - channels] : 0;
      const up = previous[index];
      const upLeft = index >= channels ? previous[index - channels] : 0;
      if (filter === 1) row[index] = (row[index] + left) & 255;
      else if (filter === 2) row[index] = (row[index] + up) & 255;
      else if (filter === 3) row[index] = (row[index] + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) row[index] = (row[index] + paeth(left, up, upLeft)) & 255;
      else if (filter !== 0) throw new Error(`unsupported PNG filter ${filter}`);
    }
    row.copy(data, y * stride);
    previous = row;
  }
  return { width, height, colorType, channels, data };
}

function paeth(left, up, upLeft) {
  const estimate = left + up - upLeft;
  const distanceLeft = Math.abs(estimate - left);
  const distanceUp = Math.abs(estimate - up);
  const distanceUpLeft = Math.abs(estimate - upLeft);
  if (distanceLeft <= distanceUp && distanceLeft <= distanceUpLeft) return left;
  if (distanceUp <= distanceUpLeft) return up;
  return upLeft;
}

function pixel(png, x, y) {
  const start = (y * png.width + x) * png.channels;
  const channels = [...png.data.subarray(start, start + png.channels)];
  return png.channels === 4 ? channels : [...channels, 255];
}

function farthestContentRatio(png) {
  let farthest = 0;
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      const [red, green, blue] = pixel(png, x, y);
      const delta = Math.abs(red - TILE[0]) + Math.abs(green - TILE[1]) + Math.abs(blue - TILE[2]);
      if (delta <= 40) continue;
      const radius = Math.hypot(x + 0.5 - png.width / 2, y + 0.5 - png.height / 2);
      if (radius > farthest) farthest = radius;
    }
  }
  return farthest / png.width;
}

function touchesOuterMargin(png, margin) {
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      if (x >= margin && x < png.width - margin && y >= margin && y < png.height - margin) continue;
      const [red, green, blue] = pixel(png, x, y);
      const delta = Math.abs(red - TILE[0]) + Math.abs(green - TILE[1]) + Math.abs(blue - TILE[2]);
      if (delta > 40) return true;
    }
  }
  return false;
}
