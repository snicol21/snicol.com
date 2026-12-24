import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import sharp from "sharp";
import { menuArtIds, pageArtIds } from "../packages/ui/src/page-art.ts";

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), "../apps/home/public");
const CREAM = [0xfb, 0xfa, 0xf7];

const manifestIcons = [
  { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

const shortcutIcons = [
  { src: "/shortcut-new-note-96.png", sizes: "96x96", type: "image/png" },
  { src: "/shortcut-new-note-192.png", sizes: "192x192", type: "image/png" },
  { src: "/shortcut-journal-96.png", sizes: "96x96", type: "image/png" },
  { src: "/shortcut-journal-192.png", sizes: "192x192", type: "image/png" },
];

test("the manifest is a standalone Snicol app with portrait icons and shortcuts", async () => {
  const manifest = JSON.parse(await readFile(resolve(publicDir, "site.webmanifest"), "utf8"));
  assert.equal(manifest.name, "Snicol");
  assert.equal(manifest.short_name, "Snicol");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.theme_color, "#fbfaf7");
  assert.equal(manifest.background_color, "#fbfaf7");
  assert.equal(Object.hasOwn(manifest, "theme_color_meta"), false);
  assert.deepEqual(manifest.icons, manifestIcons);
  assert.deepEqual(
    manifest.shortcuts.map((shortcut) => ({ name: shortcut.name, url: shortcut.url, icons: shortcut.icons })),
    [
      { name: "New note", url: "/cms/collections/notes/create", icons: shortcutIcons.slice(0, 2) },
      { name: "Journal", url: "/journal", icons: shortcutIcons.slice(2) },
    ],
  );
  for (const icon of [...manifest.icons, ...manifest.shortcuts.flatMap((shortcut) => shortcut.icons)]) {
    assert.equal(icon.purpose === undefined || icon.purpose === "any" || icon.purpose === "maskable", true);
    assert.equal(String(icon.purpose ?? "").includes(" "), false);
    const [width, height] = icon.sizes.split("x").map(Number);
    const png = decodePng(await readFile(resolve(publicDir, icon.src.slice(1))));
    assert.equal(png.width, width, icon.src);
    assert.equal(png.height, height, icon.src);
    assert.equal(png.colorType, 2, icon.src);
    assert.deepEqual(pixel(png, 0, 0).slice(0, 3), CREAM, icon.src);
  }
});

test("apple-touch-icon.png is an opaque 180x180 cream tile", async () => {
  const png = decodePng(await readFile(resolve(publicDir, "apple-touch-icon.png")));
  assert.equal(png.width, 180);
  assert.equal(png.height, 180);
  assert.equal(png.colorType, 2);
  assert.deepEqual(pixel(png, 0, 0).slice(0, 3), CREAM);
  const margins = markMargins(png);
  for (const [side, margin] of Object.entries(margins)) {
    assert.ok(margin >= 0.17, `${side} margin ${(margin * 100).toFixed(1)}% is under 17%`);
  }
});

test("maskable icons stay on the cream tile and are not full bleed", async () => {
  for (const icon of manifestIcons.filter((entry) => entry.purpose === "maskable")) {
    const png = decodePng(await readFile(resolve(publicDir, icon.src.slice(1))));
    assert.equal(png.colorType, 2, icon.src);
    assert.deepEqual(pixel(png, 0, 0).slice(0, 3), CREAM, icon.src);
    assert.ok(farthestContentRatio(png) <= 0.45, icon.src);
    assert.ok(farthestContentRatio(png) > 0.2, icon.src);
  }
});

test("each page ships the approved raster sizes and a cream favicon pair", async () => {
  const home32 = decodePng(await readFile(resolve(publicDir, "icons/home-32.png")));
  assert.equal(home32.width, 32);
  assert.equal(home32.height, 32);
  for (const id of menuArtIds) {
    for (const [name, size] of [
      [`${id}-16.png`, 16],
      [`${id}-32.png`, 32],
      [`${id}-48.png`, 48],
      [`${id}-96.png`, 96],
      [`${id}-160.png`, 160],
      [`${id}-320.png`, 320],
      [`${id}-favicon-32.png`, 32],
      [`${id}-apple-touch-180.png`, 180],
    ]) {
      const png = decodePng(await readFile(resolve(publicDir, `icons/${name}`)));
      assert.equal(png.width, size, name);
      assert.equal(png.height, size, name);
    }
    const favicon = decodePng(await readFile(resolve(publicDir, `icons/${id}-favicon-32.png`)));
    const apple = decodePng(await readFile(resolve(publicDir, `icons/${id}-apple-touch-180.png`)));
    if (id === "family-story") {
      assert.equal(pixel(favicon, 0, 0)[3], 0, id);
      assert.equal(pixel(apple, 0, 0)[3], 0, id);
    } else {
      assert.deepEqual(pixel(favicon, 0, 0).slice(0, 3), CREAM, id);
      assert.deepEqual(pixel(apple, 0, 0).slice(0, 3), CREAM, id);
    }
    await assert.rejects(readFile(resolve(publicDir, `icons/${id}.svg`)), id);
  }
});

test("family story icons keep transparent corners on every raster size", async () => {
  const names = [
    "family-story-16.png",
    "family-story-16.webp",
    "family-story-32.png",
    "family-story-32.webp",
    "family-story-48.png",
    "family-story-48.webp",
    "family-story-96.png",
    "family-story-96.webp",
    "family-story-160.png",
    "family-story-160.webp",
    "family-story-320.png",
    "family-story-320.webp",
    "family-story-favicon-32.png",
    "family-story-apple-touch-180.png",
  ];
  for (const name of names) {
    const { data, info } = await sharp(resolve(publicDir, "icons", name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const alpha = (x, y) => data[(y * info.width + x) * info.channels + 3];
    for (const [x, y] of [
      [0, 0],
      [info.width - 1, 0],
      [0, info.height - 1],
      [info.width - 1, info.height - 1],
    ]) {
      assert.equal(alpha(x, y), 0, `${name} corner ${x},${y}`);
    }
  }
});

test("page icon metadata points at the generated files", async () => {
  const sources = {
    blog: [
      "apps/content/src/app/(site)/blog/page.tsx",
      "apps/content/src/app/(site)/blog/[slug]/page.tsx",
    ],
    til: ["apps/content/src/app/(site)/til/page.tsx"],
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
    uses: ["apps/home/src/app/uses/page.tsx"],
    resume: ["apps/home/src/app/resume/page.tsx"],
    login: ["apps/home/src/app/login/page.tsx"],
    admin: ["apps/home/src/app/admin/page.tsx"],
  };
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  for (const id of pageArtIds) {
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
      const delta = Math.abs(red - CREAM[0]) + Math.abs(green - CREAM[1]) + Math.abs(blue - CREAM[2]);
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
      const delta = Math.abs(red - CREAM[0]) + Math.abs(green - CREAM[1]) + Math.abs(blue - CREAM[2]);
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
