import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const origin = process.env.SNICOL_VERIFY_ORIGIN ?? process.env.ROUTING_ORIGIN ?? "http://127.0.0.1:3002";
const password = process.env.SNICOL_REVIEW_PASSWORD ?? "review-password";
const artifacts = "/opt/cursor/artifacts";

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
  await page.waitForFunction((next) => document.documentElement.getAttribute("data-theme") === next, theme);
}

async function tapHeight(page, label) {
  const box = await page.getByLabel(label).boundingBox();
  assert.ok(box, `${label} is missing`);
  return box.height;
}

mkdirSync(artifacts, { recursive: true });

const browser = await chromium.launch();
const measurements = {
  overflow: {},
  tapTargets: {},
  autocomplete: {},
};

try {
  for (const width of [375, 390, 500, 1280]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      await page.goto(`${origin}/login`, { waitUntil: "networkidle" });
      await page.waitForFunction(() => document.querySelector("h1")?.textContent === "Sign in");
      await setTheme(page, theme);
      const extra = await overflow(page);
      measurements.overflow[`${width}-${theme}`] = extra;
      assert.equal(extra, 0, `${width} ${theme} overflow`);
      const identifierHeight = await tapHeight(page, "Email or handle");
      const passwordHeight = await tapHeight(page, "Password");
      measurements.tapTargets[`${width}-${theme}`] = {
        identifier: identifierHeight,
        password: passwordHeight,
      };
      if (width === 375) {
        assert.ok(identifierHeight >= 44, `${width} identifier tap target`);
        assert.ok(passwordHeight >= 44, `${width} password tap target`);
      }
      const identifierAutocomplete = await page.getByLabel("Email or handle").getAttribute("autocomplete");
      const passwordAutocomplete = await page.getByLabel("Password").getAttribute("autocomplete");
      measurements.autocomplete.identifier = identifierAutocomplete;
      measurements.autocomplete.password = passwordAutocomplete;
      assert.equal(identifierAutocomplete, "username");
      assert.equal(passwordAutocomplete, "current-password");
      assert.equal(await page.getByLabel("Email or handle").getAttribute("name"), "identifier");

      const shot =
        width === 1280 && theme === "light"
          ? "login-1280-light.png"
          : width === 1280 && theme === "dark"
            ? "login-1280-dark.png"
            : width === 375 && theme === "light"
              ? "login-375-light.png"
              : width === 375 && theme === "dark"
                ? "login-375-dark.png"
                : undefined;
      if (shot) await page.screenshot({ path: `${artifacts}/${shot}`, fullPage: true });
      await page.close();
    }
  }

  const adminLight = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: "light" });
  await adminLight.goto(`${origin}/login?next=%2Fadmin`, { waitUntil: "networkidle" });
  await adminLight.waitForFunction(() => document.querySelector("h1")?.textContent === "Sign in");
  await setTheme(adminLight, "light");
  await adminLight.getByLabel("Password").fill(password);
  await adminLight.getByRole("button", { name: "Sign in", exact: true }).click();
  await adminLight.waitForFunction(() => document.querySelector("h1")?.textContent === "Admin");
  await adminLight.waitForFunction(() => (document.querySelector(".admin-user-list")?.textContent ?? "").includes("spencer"));
  assert.equal(await overflow(adminLight), 0, "admin 1280 overflow");
  await adminLight.screenshot({ path: `${artifacts}/admin-1280-light.png`, fullPage: true });
  await adminLight.close();

  const adminDark = await browser.newPage({ viewport: { width: 375, height: 900 }, colorScheme: "dark" });
  await adminDark.goto(`${origin}/login?next=%2Fadmin`, { waitUntil: "networkidle" });
  await adminDark.waitForFunction(() => document.querySelector("h1")?.textContent === "Sign in");
  await setTheme(adminDark, "dark");
  await adminDark.getByLabel("Password").fill(password);
  await adminDark.getByRole("button", { name: "Sign in", exact: true }).click();
  await adminDark.waitForFunction(() => document.querySelector("h1")?.textContent === "Admin");
  await adminDark.waitForFunction(() => (document.querySelector(".admin-user-list")?.textContent ?? "").includes("spencer"));
  await setTheme(adminDark, "dark");
  const adminOverflow = await overflow(adminDark);
  measurements.overflow["admin-375-dark"] = adminOverflow;
  assert.equal(adminOverflow, 0, "admin 375 overflow");
  await adminDark.screenshot({ path: `${artifacts}/admin-375-dark.png`, fullPage: true });
  await adminDark.close();

  writeFileSync(`${artifacts}/measured.json`, `${JSON.stringify(measurements, null, 2)}\n`);
} finally {
  await browser.close();
}
