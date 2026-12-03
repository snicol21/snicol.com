import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const root = new URL("..", import.meta.url);
const linkSource = readFileSync(new URL("apps/content/src/app/(site)/start-reading-link.tsx", root), "utf8");
const css = readFileSync(new URL("apps/content/src/app/(site)/globals.css", root), "utf8");
const privatePage = readFileSync(new URL("apps/content/src/app/(site)/private-writing-view.tsx", root), "utf8");

test("Start reading marks a pointer jump on the article", () => {
  assert.match(linkSource, /target\.dataset\.pointerJump = ""/);
  assert.match(linkSource, /onPointerDown=\{markPointerJump\}/);
  assert.match(privatePage, /<StartReadingLink \/>/);
  assert.match(css, /#content\[data-pointer-jump\]:focus\s*\{[^}]*outline:\s*none;/);
});

const pageHtml = `<!doctype html>
<html>
  <head>
    <style>
      :focus-visible { outline: 2px solid rgb(59, 59, 240); outline-offset: 3px; }
      #content:focus:not(:focus-visible),
      #content[data-pointer-jump]:focus { outline: none; }
      #content { margin-top: 120vh; padding: 24px; }
    </style>
  </head>
  <body>
    <a id="start" href="#content">Start reading</a>
    <div id="content" tabindex="-1">Article body</div>
    <script>
      document.getElementById("start").addEventListener("pointerdown", () => {
        const target = document.getElementById("content");
        target.dataset.pointerJump = "";
        const clear = () => { delete target.dataset.pointerJump; };
        target.addEventListener("blur", clear, { once: true });
        window.addEventListener("keydown", () => {
          if (document.activeElement === target) return;
          clear();
        }, { once: true });
      });
    </script>
  </body>
</html>`;

async function outline(page) {
  return page.evaluate(() => {
    const el = document.getElementById("content");
    const style = getComputedStyle(el);
    return {
      focusVisible: el.matches(":focus-visible"),
      outlineStyle: style.outlineStyle,
      pointerJump: el.hasAttribute("data-pointer-jump"),
    };
  });
}

for (const [name, browserType] of [
  ["chromium", chromium],
  ["webkit", webkit],
]) {
  test(`a pointer jump draws no article outline, and the keyboard still does, in ${name}`, async () => {
    const browser = await browserType.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.setContent(pageHtml);
      await page.getByRole("link", { name: "Start reading" }).click();
      const clicked = await outline(page);
      assert.equal(clicked.outlineStyle, "none", `${name} pointer outline ${clicked.outlineStyle}`);
      assert.equal(clicked.pointerJump, true, `${name} pointer jump marker`);

      await page.setContent(pageHtml);
      await page.getByRole("link", { name: "Start reading" }).focus();
      await page.keyboard.press("Enter");
      const keyed = await outline(page);
      assert.equal(keyed.focusVisible, true, `${name} keyboard focus-visible`);
      assert.equal(keyed.outlineStyle, "solid", `${name} keyboard outline ${keyed.outlineStyle}`);
      assert.equal(keyed.pointerJump, false, `${name} keyboard should not set the pointer marker`);
    } finally {
      await browser.close();
    }
  });
}
