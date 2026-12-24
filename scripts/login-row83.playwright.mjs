import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const origin = process.env.SNICOL_VERIFY_ORIGIN ?? process.env.ROUTING_ORIGIN ?? "http://127.0.0.1:3002";
const artifacts = process.env.SNICOL_LOGIN_ARTIFACTS ?? "/cursor/stores/bot/row-83-retire-legacy";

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

function handleCount(text) {
  return (text.toLowerCase().match(/\bhandle\b/g) ?? []).length;
}

mkdirSync(artifacts, { recursive: true });

const browser = await chromium.launch();
const measurements = {};

try {
  for (const width of [1280, 375]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      await page.goto(`${origin}/login`, { waitUntil: "networkidle" });
      await page.waitForFunction(() => document.querySelector("h1")?.textContent === "Sign in");
      await page.waitForFunction(() => {
        const passkey = [...document.querySelectorAll("button")].find((button) => button.textContent === "Sign in with passkey");
        const email = document.querySelector("#email");
        const password = document.querySelector("#password");
        return Boolean(passkey && email instanceof HTMLInputElement && password instanceof HTMLInputElement);
      });
      await setTheme(page, theme);
      await page.waitForFunction(() => {
        const passkey = [...document.querySelectorAll("button")].find((button) => button.textContent === "Sign in with passkey");
        return passkey instanceof HTMLElement && passkey.getBoundingClientRect().height >= 44;
      });

      const extra = await overflow(page);
      assert.equal(extra, 0, `${width} ${theme} overflow`);

      const passkeyButton = page.getByRole("button", { name: "Sign in with passkey" });
      const emailField = page.getByLabel("Email");
      const passwordField = page.getByLabel("Password");
      const passkeyBox = await passkeyButton.boundingBox();
      const emailBox = await emailField.boundingBox();
      const passwordBox = await passwordField.boundingBox();
      assert.ok(passkeyBox && emailBox && passwordBox, `${width} ${theme} login controls`);

      const emailInputType = await emailField.getAttribute("type");
      const emailAutocomplete = await emailField.getAttribute("autocomplete");
      const passwordAutocomplete = await passwordField.getAttribute("autocomplete");
      const loginText = await page.locator("main").innerText();
      const handleMentions = handleCount(loginText);

      assert.equal(emailInputType, "email");
      assert.equal(emailAutocomplete, "username");
      assert.equal(passwordAutocomplete, "current-password");
      assert.ok(passkeyBox.height >= 44, `${width} ${theme} passkey height ${passkeyBox.height}`);
      assert.ok(emailBox.height >= 44, `${width} ${theme} email height ${emailBox.height}`);
      assert.ok(passwordBox.height >= 44, `${width} ${theme} password height ${passwordBox.height}`);
      assert.equal(passkeyBox.y < emailBox.y, true, `${width} ${theme} passkey is above the password form`);
      assert.equal(handleMentions, 0, `${width} ${theme} login mentions handle`);

      measurements[`${width}-${theme}`] = {
        overflowPx: extra,
        passkeyButtonHeightPx: passkeyBox.height,
        passkeyIsAbovePasswordForm: passkeyBox.y < emailBox.y,
        emailInputType,
        emailAutocomplete,
        passwordAutocomplete,
        emailHeightPx: emailBox.height,
        passwordHeightPx: passwordBox.height,
        handleMentions,
      };

      await page.screenshot({ path: `${artifacts}/login-${width}-${theme}.png`, fullPage: true });
      await page.close();
    }
  }

  writeFileSync(`${artifacts}/measured.json`, `${JSON.stringify(measurements, null, 2)}\n`);
} finally {
  await browser.close();
}
