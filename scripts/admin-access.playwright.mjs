import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";

const origin = process.env.SNICOL_ADMIN_ORIGIN ?? "http://127.0.0.1:3002";

async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test("login stays within the viewport at phone and desktop widths", async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [375, 390, 500, 1280]) {
      for (const theme of ["light", "dark"]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
        await page.goto(`${origin}/login`, { waitUntil: "networkidle" });
        await page.waitForFunction(() => document.querySelector("h1")?.textContent === "Sign in");
        assert.equal(await overflow(page), 0, `${width} ${theme}`);
        const password = page.getByLabel("Password");
        const box = await password.boundingBox();
        assert.ok(box && box.height >= 44, `${width} password tap target`);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});
