import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { pageMarkIds, pageMarks } from "../packages/ui/src/page-mark-data.ts";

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
  const margins = markMargins(png);
  for (const [side, margin] of Object.entries(margins)) {
    assert.ok(margin >= 0.17, `${side} margin ${(margin * 100).toFixed(1)}% is under 17%`);
  }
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

test("each first-level route other than home has an svg, a 32px png, and an apple touch png", async () => {
  for (const id of pageMarkIds) {
    const svg = await readFile(resolve(publicDir, `icons/${id}.svg`), "utf8");
    assert.match(svg, /prefers-color-scheme:\s*dark/, id);
    assert.match(svg, /#3b3bf0/, id);
    assert.match(svg, /#ffffff/, id);
    assert.match(svg, /#8fa3ff/, id);
    assert.match(svg, /#12151c/, id);
    const shape = pageMarks[id][0];
    assert.ok(shape, id);
    if (shape.kind === "path") assert.equal(svg.includes(shape.d), true, id);
    if (shape.kind === "rect") assert.equal(svg.includes(`width="${shape.width}"`), true, id);
    if (shape.kind === "circle") assert.equal(svg.includes(`r="${shape.r}"`), true, id);
    const png32 = decodePng(await readFile(resolve(publicDir, `icons/${id}-32.png`)));
    assert.equal(png32.width, 32, id);
    assert.equal(png32.height, 32, id);
    assert.equal(png32.colorType, 2, id);
    assert.deepEqual(pixel(png32, 0, 0).slice(0, 3), TILE, id);
    const apple = decodePng(await readFile(resolve(publicDir, `icons/${id}-apple-touch.png`)));
    assert.equal(apple.width, 180, id);
    assert.equal(apple.height, 180, id);
    assert.equal(apple.colorType, 2, id);
    assert.deepEqual(pixel(apple, 0, 0).slice(0, 3), TILE, id);
    const margins = markMargins(apple);
    for (const [side, margin] of Object.entries(margins)) {
      assert.ok(margin >= 0.17, `${id} ${side} margin ${(margin * 100).toFixed(1)}% is under 17%`);
    }
  }
});

test("page icon metadata points at the generated files", async () => {
  const sources = {
    blog: [
      "apps/content/src/app/(site)/blog/page.tsx",
      "apps/content/src/app/(site)/blog/[slug]/page.tsx",
    ],
    notes: [
      "apps/content/src/app/(site)/notes/page.tsx",
      "apps/content/src/app/(site)/notes/[slug]/page.tsx",
    ],
    journal: [
      "apps/content/src/app/(site)/journal/page.tsx",
      "apps/content/src/app/(site)/journal/[slug]/page.tsx",
    ],
    cms: ["apps/content/src/payload.config.ts"],
    portfolio: ["apps/portfolio/src/app/layout.tsx"],
    design: ["apps/design/src/app/layout.tsx"],
    cli: ["apps/home/src/app/cli/page.tsx"],
    about: ["apps/home/src/app/about/page.tsx"],
    now: ["apps/home/src/app/now/page.tsx"],
    resume: ["apps/home/src/app/resume/page.tsx"],
    login: ["apps/home/src/app/login/page.tsx"],
    admin: ["apps/home/src/app/admin/page.tsx"],
  };
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  for (const id of pageMarkIds) {
    const files = sources[id];
    assert.ok(files, id);
    for (const file of files) {
      const source = await readFile(resolve(root, file), "utf8");
      assert.match(source, new RegExp(`pageIcons\\("${id}"\\)`), file);
    }
  }
  const homeLayout = await readFile(resolve(root, "apps/home/src/app/layout.tsx"), "utf8");
  assert.match(homeLayout, /icons:\s*siteIcons/);
  const cmsIcon = await readFile(resolve(root, "apps/content/src/admin/graphics.tsx"), "utf8");
  assert.match(cmsIcon, /favicon\.svg/);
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

function markMargins(png) {
  let minX = png.width;
  let minY = png.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      const [red, green, blue] = pixel(png, x, y);
      const delta = Math.abs(red - TILE[0]) + Math.abs(green - TILE[1]) + Math.abs(blue - TILE[2]);
      if (delta <= 40) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  assert.ok(maxX >= minX && maxY >= minY, "apple-touch-icon.png has no mark");
  return {
    left: minX / png.width,
    right: (png.width - 1 - maxX) / png.width,
    top: minY / png.height,
    bottom: (png.height - 1 - maxY) / png.height,
  };
}
