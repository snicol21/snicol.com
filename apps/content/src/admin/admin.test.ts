import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "node:test";
import { shellMode } from "./shell-mode";
import { CmsIcon, CmsLogo } from "./graphics";
import { CmsIntro } from "./intro";
import { CmsLoginFallback } from "./login-fallback";
import { CmsSignOut } from "./sign-out";
import {
  payloadChoiceForPreference,
  preferenceForPayloadChoice,
  sitePreferenceFromStored,
} from "./theme-choice";

function html(element: ReactElement): string {
  return renderToStaticMarkup(element);
}

test("the header icon names the dashboard and loads from the site origin", () => {
  const markup = html(createElement(CmsIcon));
  assert.match(markup, /alt="CMS dashboard"/);
  assert.match(markup, /src="https:\/\/snicol.com\/favicon.svg"/);
  assert.match(markup, /width="18"/);
  assert.match(markup, /height="18"/);
  assert.match(markup, /class="snicol-cms-icon"/);
});

test("the login logo does not repeat the bar wordmark", () => {
  assert.equal(html(createElement(CmsLogo)), "");
});

test("the dashboard intro links the blog phrase", () => {
  const markup = html(createElement(CmsIntro));
  assert.match(markup, /data-snicol-page-header=""/);
  assert.match(markup, /data-first-line="breadcrumb"/);
  assert.match(markup, /<a href="\/">Home<\/a>/);
  assert.match(markup, /<span aria-current="page">CMS<\/span>/);
  assert.match(markup, /<p class="section-label">Editor<\/p>/);
  assert.match(markup, /<h1>CMS<\/h1>/);
  assert.match(
    markup,
    /<p class="snicol-cms-intro">Write posts, notes, and journal entries here\. Published posts appear on <a href="\/blog">the Blog<\/a>\. Notes and journal stay private\. Create and revoke API keys in <a href="\/cms\/collections\/api-keys">API keys<\/a>\.<\/p>/,
  );
  assert.equal(markup.match(/<h1/g)?.length, 1);
  assert.doesNotMatch(markup, /snicol-cms-title/);
});

test("sign out posts home", () => {
  const signOut = html(createElement(CmsSignOut));
  assert.match(signOut, /<form class="snicol-cms-sign-out" action="\/logout" method="post">/);
  assert.match(signOut, /<button type="submit">Sign out<\/button>/);
});

test("the login fallback explains the missing account", () => {
  const markup = html(createElement(CmsLoginFallback));
  assert.match(markup, /You&#x27;re signed in, but the CMS couldn&#x27;t load your account\./);
  assert.match(markup, /<a href="\/cms">Try again<\/a>/);
  assert.match(markup, /<a href="\/">Back to snicol.com<\/a>/);
});

test("the CMS shell uses the shared menu and the editor hides the footer", async () => {
  assert.equal(shellMode("/cms"), "page");
  assert.equal(shellMode("/cms/collections/posts"), "page");
  assert.equal(shellMode("/cms/collections/posts/2"), "editor");
  assert.equal(shellMode("/cms/login"), "login");
  const shell = await readFile(new URL("./cms-shell.tsx", import.meta.url), "utf8");
  const nav = await readFile(new URL("./collection-nav.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(shell, /menuItems|Back to snicol\.com|Admin hub/);
  assert.match(shell, /session=\{\{ kind: "known", signedIn: true \}\}/);
  assert.doesNotMatch(nav, /Back to snicol\.com|Admin hub|cmsMenuLinks/);
});

test("api key permissions use the form spacing", async () => {
  const css = await readFile(new URL("../../../../packages/ui/src/styles/payload-admin.css", import.meta.url), "utf8");
  assert.match(css, /\.snicol-cms-api-key-permissions \{[^}]*gap: var\(--snicol-space-2\)/);
  assert.match(css, /\.snicol-cms-api-key-permission-label \{[^}]*gap: var\(--snicol-space-2\)/);
  assert.match(css, /\.snicol-cms-api-key-permission \{[^}]*margin-bottom: var\(--snicol-space-6\)/);
  assert.match(
    css,
    /\.snicol-cms-shell \[class~="render-fields"\] > \.snicol-cms-api-key-permissions \{[^}]*border-top: 1px solid var\(--border\);[^}]*padding-top: var\(--snicol-space-8\)/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \[class~="render-fields"\] > \.snicol-cms-api-key-permission-collection \{[^}]*margin-top: var\(--snicol-space-8\);[^}]*border-top: 1px solid var\(--border\);[^}]*padding-top: var\(--snicol-space-8\)/,
  );
});

test("theme choices map system to auto in both directions", () => {
  assert.equal(sitePreferenceFromStored(null), "system");
  assert.equal(sitePreferenceFromStored("nope"), "system");
  assert.equal(payloadChoiceForPreference("system"), "auto");
  assert.equal(payloadChoiceForPreference("dark"), "dark");
  assert.equal(preferenceForPayloadChoice("auto"), "system");
  assert.equal(preferenceForPayloadChoice("light"), "light");
});

async function sourceFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) files.push(...(await sourceFiles(path)));
    else if (/\.(?:css|ts|tsx|js)$/.test(entry.name) && !entry.name.includes("importMap") && !entry.name.includes(".test.")) {
      files.push(path);
    }
  }
  return files;
}

test("admin source keeps theme values out of the content app", async () => {
  const layout = await readFile(new URL("../app/(payload)/layout.tsx", import.meta.url), "utf8");
  const custom = await readFile(new URL("../app/(payload)/custom.css", import.meta.url), "utf8");
  assert.doesNotMatch(layout, /@snicol\/ui\/styles\.css/);
  assert.equal(custom.trim(), '@import "@snicol/ui/payload-admin.css";');
  const files = [
    ...(await sourceFiles(new URL("../app/(payload)", import.meta.url).pathname)),
    ...(await sourceFiles(new URL(".", import.meta.url).pathname)),
  ];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(text, /#[0-9a-fA-F]{3,8}\b/, file);
    assert.doesNotMatch(text, /color-mix/, file);
    assert.doesNotMatch(text, /IBM Plex|Bricolage|Caveat/, file);
  }
});
