import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.SNICOL_VERIFY_ORIGIN ?? process.env.ROUTING_ORIGIN ?? "http://127.0.0.1:3002";

async function overflow(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return Math.max(0, root.scrollWidth - root.clientWidth);
  });
}

async function setTheme(page, theme) {
  await page.evaluate((next) => {
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.style.colorScheme = next;
  }, theme);
  await page.waitForFunction(
    (next) => document.documentElement.getAttribute("data-theme") === next,
    theme,
  );
}

const browser = await chromium.launch();
try {
  const family = await fetch(new URL("/family", origin), { redirect: "manual" });
  assert.equal(family.status, 308, `/family returned ${family.status}`);
  assert.equal(family.headers.get("location"), "https://family.snicol.com/");

  const nested = await fetch(new URL("/family/slides", origin), { redirect: "manual" });
  assert.equal(nested.status, 308, `/family/slides returned ${nested.status}`);
  assert.equal(nested.headers.get("location"), "https://family.snicol.com/slides");

  for (const width of [1280, 375]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: width === 375 ? 812 : 900 } });
      await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
      await setTheme(page, theme);
      assert.equal(await overflow(page), 0, `home ${width} ${theme} overflow`);
      assert.equal(
        await page.locator('.directory a[href="https://family.snicol.com"]').count(),
        1,
        `home directory ${width} ${theme}`,
      );
      const footerHrefs = await page.locator(".site-footer-links a").evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("href")),
      );
      assert.equal(footerHrefs.includes("https://family.snicol.com"), true, `footer ${width} ${theme}`);
      if (width === 375) {
        const box = await page.locator('.site-footer a[href="https://family.snicol.com"]').boundingBox();
        assert.ok(box && box.height >= 44, `footer tap target ${theme}`);
      }

      await page.goto(new URL("/portfolio", origin).href, { waitUntil: "networkidle" });
      await setTheme(page, theme);
      assert.equal(await overflow(page), 0, `portfolio ${width} ${theme} overflow`);
      assert.equal(await page.getByRole("link", { name: /The Nicol Family Story/ }).count() > 0, true);

      const detail = await page.goto(new URL("/portfolio/nicol-family-story", origin).href, {
        waitUntil: "networkidle",
      });
      assert.equal(detail?.status(), 200);
      await setTheme(page, theme);
      assert.equal(await overflow(page), 0, `project ${width} ${theme} overflow`);
      assert.equal(
        await page.locator('a[href="https://family.snicol.com"]').count() > 0,
        true,
        `project link ${width} ${theme}`,
      );
      await page.close();
    }
  }
} finally {
  await browser.close();
}
