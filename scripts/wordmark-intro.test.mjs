import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "playwright";

const shellCss = readFileSync(new URL("../packages/ui/src/styles/site-shell.css", import.meta.url), "utf8");
const navRule = shellCss.indexOf('html[data-intro="play"] .site-shell-nav');
const navMedia = shellCss.lastIndexOf("@media (prefers-reduced-motion: no-preference)", navRule);
assert.ok(navRule > 0 && navMedia > 0 && navMedia < navRule, "nav offset must sit in the no-preference query");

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
      --snicol-text-sm: 14px;
      --snicol-font-weight-semibold: 600;
      --snicol-font-weight-medium: 500;
      --snicol-letter-spacing-tight: -0.055em;
      --snicol-line-height-normal: 1.5;
      --snicol-ease-out: cubic-bezier(0.3, 0.7, 0.4, 1);
      --snicol-space-1: 0.25rem;
      --snicol-space-2: 0.5rem;
      --snicol-space-3: 0.75rem;
      --snicol-space-4: 2rem;
      --snicol-space-6: 1.5rem;
      --snicol-radius-sm: 0.25rem;
      --border: #ddd;
      --background: #fff;
    }
    ${shellCss}
  </style>
</head>
<body>
  <header class="site-shell-bar">
    <span class="site-shell-wordmark-slot">
      <a class="site-shell-wordmark snicol-bar" href="/" aria-label="snicol.com, home">
        <span class="site-shell-mark">
          <span class="site-shell-wordmark-s">s</span><span class="site-shell-wordmark-n">n</span><span class="site-shell-wordmark-icol">icol</span><span class="site-shell-wordmark-com">.com</span>
        </span>
      </a>
      <span class="site-shell-wordmark-intro" aria-hidden="true"><span class="site-shell-wordmark-intro-pair site-shell-wordmark-intro-s"><span class="site-shell-wordmark-intro-lower">s</span><span class="site-shell-wordmark-intro-upper">S</span></span><span class="site-shell-wordmark-intro-collapse"><span>pencer\u00a0</span></span><span class="site-shell-wordmark-intro-pair site-shell-wordmark-intro-n"><span class="site-shell-wordmark-intro-lower">n</span><span class="site-shell-wordmark-intro-upper">N</span></span><span class="site-shell-wordmark-intro-icol">icol</span><span class="site-shell-wordmark-intro-com"><span>.com</span></span></span>
    </span>
    <nav class="site-shell-nav"><a class="site-shell-route">Home</a></nav>
  </header>
</body>
</html>`;

async function widthOf(page) {
  return page.locator(".site-shell-wordmark").evaluate((element) => element.getBoundingClientRect().width);
}

test("the wordmark box keeps the same width and mid-intro letters stay butted", async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.setContent(markup);
    const resting = await widthOf(page);
    assert.ok(resting > 0, "the static wordmark has no width");
    const measured = await page.evaluate(() => {
      document.documentElement.setAttribute("data-intro", "play");
      for (const animation of document.getAnimations()) animation.currentTime = 0;
      const bar = document.querySelector(".site-shell-bar");
      const intro = document.querySelector(".site-shell-wordmark-intro");
      const mark = document.querySelector(".site-shell-wordmark");
      const pencer = document.querySelector(".site-shell-wordmark-intro-collapse > span");
      const com = document.querySelector(".site-shell-wordmark-intro-com > span");
      const pencerWidth = pencer.offsetWidth;
      const comWidth = com.offsetWidth;
      intro.style.setProperty("--snicol-intro-pencer", `${pencerWidth}px`);
      intro.style.setProperty("--snicol-intro-com", `${comWidth}px`);
      const gap = Number.parseFloat(getComputedStyle(bar).columnGap) || 0;
      const full = intro.getBoundingClientRect().width;
      const finalWidth = mark.getBoundingClientRect().width;
      const shift = Math.max(0, full - finalWidth + gap);
      bar.style.setProperty("--snicol-intro-nav-shift", `${shift}px`);
      for (const animation of document.getAnimations()) animation.currentTime = 0;
      const nav = document.querySelector(".site-shell-nav");
      const collapse = document.querySelector(".site-shell-wordmark-intro-collapse");
      return {
        shift,
        pencerWidth,
        collapseWidth: collapse.getBoundingClientRect().width,
        translateX: new DOMMatrix(getComputedStyle(nav).transform).m41,
        introRight: intro.getBoundingClientRect().right,
        navLeft: nav.getBoundingClientRect().left,
      };
    });
    assert.ok(measured.pencerWidth > 8, "pencer has no intrinsic width");
    assert.ok(Math.abs(measured.collapseWidth - measured.pencerWidth) < 1, "the collapse starts at the full pencer width");
    assert.ok(measured.shift > 0, "the full name should be wider than the final mark");
    assert.ok(measured.introRight <= measured.navLeft + 0.5, "the full name overlaps the nav");
    assert.ok(Math.abs(measured.translateX - measured.shift) < 1, `nav shift ${measured.translateX} != ${measured.shift}`);
    const atStart = await widthOf(page);

    const gaps = await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.currentTime = 1000;
      const intro = document.querySelector(".site-shell-wordmark-intro");
      const tracking = Number.parseFloat(getComputedStyle(intro).letterSpacing);
      const limit = (Number.isFinite(tracking) ? Math.max(tracking, 0) : 0) + 1;
      const boxes = [];
      const walker = document.createTreeWalker(intro, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const text = node.textContent ?? "";
        let opacity = 1;
        let clip = null;
        for (let element = node.parentElement; element; element = element.parentElement) {
          const style = getComputedStyle(element);
          opacity *= Number.parseFloat(style.opacity);
          if (style.display === "none" || style.visibility === "hidden") opacity = 0;
          if (style.overflowX === "hidden" || style.overflow === "hidden") clip = element.getBoundingClientRect();
        }
        if (opacity >= 0.35) {
          for (let index = 0; index < text.length; index += 1) {
            if (/\s/.test(text[index])) continue;
            const range = document.createRange();
            range.setStart(node, index);
            range.setEnd(node, index + 1);
            const rect = range.getBoundingClientRect();
            let left = rect.left;
            let right = rect.right;
            if (clip) {
              left = Math.max(left, clip.left);
              right = Math.min(right, clip.right);
            }
            if (right - left >= 0.5) boxes.push({ left, right, glyph: text[index] });
          }
        }
        node = walker.nextNode();
      }
      boxes.sort((a, b) => a.left - b.left);
      const holes = [];
      for (let index = 1; index < boxes.length; index += 1) {
        const gap = boxes[index].left - boxes[index - 1].right;
        if (gap > limit) holes.push({ gap, limit, from: boxes[index - 1].glyph, to: boxes[index].glyph });
      }
      const collapse = document.querySelector(".site-shell-wordmark-intro-collapse");
      const full = Number.parseFloat(getComputedStyle(intro).getPropertyValue("--snicol-intro-pencer"));
      const doubled = [...document.querySelectorAll(".site-shell-wordmark-intro-pair")].filter((pair) => {
        const shown = [...pair.children].filter((child) => Number.parseFloat(getComputedStyle(child).opacity) > 0.3);
        return shown.length > 1;
      });
      return { holes, glyphs: boxes.map((box) => box.glyph).join(""), width: collapse.getBoundingClientRect().width, full, doubled: doubled.length };
    });
    assert.ok(gaps.width > 1 && gaps.width < gaps.full - 1, `mid-intro collapse should be partial, got ${gaps.width} of ${gaps.full}`);
    assert.match(gaps.glyphs, /^[sS].*icol$/, `mid-intro glyphs "${gaps.glyphs}" left the name`);
    assert.deepEqual(gaps.holes, [], `mid-intro glyphs "${gaps.glyphs}" have a stray gap`);
    assert.equal(gaps.doubled, 0, "a mid-intro slot shows two glyphs above 30% opacity");

    const swap = await page.evaluate(() => {
      const samples = [];
      for (const time of [0, 800, 830, 860, 900, 1100, 1200, 1400]) {
        for (const animation of document.getAnimations()) animation.currentTime = time;
        const doubled = [...document.querySelectorAll(".site-shell-wordmark-intro-pair")].filter((pair) => {
          const shown = [...pair.children].filter((child) => Number.parseFloat(getComputedStyle(child).opacity) > 0.3);
          return shown.length > 1;
        }).map((pair) => pair.className);
        samples.push({ time, doubled });
      }
      for (const animation of document.getAnimations()) animation.currentTime = 0;
      const upper = document.querySelector(".site-shell-wordmark-intro-s .site-shell-wordmark-intro-upper");
      const collapse = document.querySelector(".site-shell-wordmark-intro-collapse");
      const nav = document.querySelector(".site-shell-nav");
      const collapseTiming = collapse.getAnimations()[0].effect.getComputedTiming();
      const navTiming = nav.getAnimations()[0].effect.getComputedTiming();
      for (const animation of document.getAnimations()) animation.currentTime = 1100;
      const faded = Number.parseFloat(getComputedStyle(collapse).opacity);
      for (const animation of document.getAnimations()) animation.currentTime = 1400;
      return {
        accent: getComputedStyle(upper).color,
        samples,
        faded,
        collapseDelay: collapseTiming.delay,
        navDelay: navTiming.delay,
        collapseDuration: collapseTiming.duration,
        navDuration: navTiming.duration,
        collapseEasing: collapse.getAnimations()[0].effect.getTiming().easing,
        navEasing: nav.getAnimations()[0].effect.getTiming().easing,
        endShift: new DOMMatrix(getComputedStyle(nav).transform).m41,
        endWidth: collapse.getBoundingClientRect().width,
      };
    });
    assert.equal(swap.accent, "rgb(209, 0, 92)", "S is not the wordmark accent at the first frame");
    for (const sample of swap.samples) {
      assert.deepEqual(sample.doubled, [], `time ${sample.time} shows two glyphs in one slot`);
    }
    assert.ok(swap.faded < 0.02, `leaving letters are still visible at 40% of the collapse (${swap.faded})`);
    assert.equal(swap.collapseDelay, swap.navDelay);
    assert.equal(swap.collapseDuration, swap.navDuration);
    assert.equal(swap.collapseEasing, swap.navEasing);
    assert.equal(swap.collapseDelay + swap.collapseDuration, 1400);
    assert.ok(Math.abs(swap.endShift) < 1, "the nav and the collapse do not finish together");
    assert.ok(swap.endWidth < 1, "the collapse has not finished when the nav returns");

    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.currentTime = 1600;
    });
    const atEnd = await widthOf(page);
    const endShift = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector(".site-shell-nav")).transform).m41);
    assert.equal(atStart, resting);
    assert.equal(atEnd, resting);
    assert.ok(Math.abs(endShift) < 1, "the nav returns to its resting place");
  } finally {
    await browser.close();
  }
});
