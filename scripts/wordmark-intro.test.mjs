import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "playwright";

const shellCss = readFileSync(new URL("../packages/ui/src/styles/site-shell.css", import.meta.url), "utf8");

const markup = `<!doctype html>
<html>
<head>
  <style>
    :root {
      --foreground: #111;
      --muted-foreground: #555;
      --snicol-wordmark-accent: #d1005c;
      --font-display: sans-serif;
      --snicol-text-lg: 18px;
      --snicol-font-weight-semibold: 600;
      --snicol-letter-spacing-tight: -0.05em;
      --snicol-line-height-normal: 1.5;
      --snicol-ease-out: cubic-bezier(0.3, 0.7, 0.4, 1);
    }
    ${shellCss}
  </style>
</head>
<body>
  <span class="site-shell-wordmark-slot">
    <a class="site-shell-wordmark snicol-bar" href="/" aria-label="snicol.com, home">
      <span class="site-shell-mark">
        <span class="site-shell-wordmark-s">s</span>
        <span class="site-shell-wordmark-n">n</span>
        <span class="site-shell-wordmark-icol">icol</span>
        <span class="site-shell-wordmark-com">.com</span>
      </span>
    </a>
    <span class="site-shell-wordmark-intro" aria-hidden="true">
      <span class="site-shell-wordmark-intro-s">S</span>
      <span class="site-shell-wordmark-intro-collapse"><span>pencer</span></span>
      <span class="site-shell-wordmark-intro-collapse"><span> </span></span>
      <span class="site-shell-wordmark-intro-n">N</span>
      <span>icol</span>
    </span>
  </span>
</body>
</html>`;

async function widthOf(page) {
  return page.locator(".site-shell-wordmark").evaluate((element) => element.getBoundingClientRect().width);
}

test("the wordmark box keeps the same width through the intro", async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.setContent(markup);
    const resting = await widthOf(page);
    assert.ok(resting > 0, "the static wordmark has no width");
    await page.evaluate(() => document.documentElement.setAttribute("data-intro", "play"));
    const atStart = await widthOf(page);
    await page.waitForTimeout(1600);
    const atEnd = await widthOf(page);
    assert.equal(atStart, resting);
    assert.equal(atEnd, resting);
    const text = await page.locator(".site-shell-wordmark").evaluate((element) =>
      (element.textContent ?? "").replace(/\s/g, ""),
    );
    assert.equal(text, "snicol.com");
  } finally {
    await browser.close();
  }
});
