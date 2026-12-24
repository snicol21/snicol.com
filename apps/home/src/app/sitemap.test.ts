import assert from "node:assert/strict";
import test from "node:test";
import { signInRoute, siteMenuRoutes } from "@snicol/ui/site-routes";
import { catalog } from "../../../design/src/content/catalog";
import { workProjects } from "../../../portfolio/src/content/projects";
import sitemap from "./sitemap";

const siteOrigin = "https://snicol.com";

test("sitemap lists the public pages and omits lastmod", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  assert.equal(urls.length, siteMenuRoutes.length + workProjects.length + catalog.length + 2);
  assert.equal(new Set(urls).size, urls.length);

  for (const entry of entries) {
    assert.deepEqual(Object.keys(entry), ["url"]);
    const url = new URL(entry.url);
    assert.equal(url.origin, siteOrigin);
    assert.equal(url.search, "");
    assert.equal(url.hash, "");
  }

  for (const route of siteMenuRoutes) {
    assert.ok(urls.includes(new URL(route.path, siteOrigin).href), route.path);
  }
  for (const project of workProjects) {
    assert.ok(urls.includes(new URL(`/portfolio/${project.slug}`, siteOrigin).href), project.slug);
  }
  for (const entry of catalog) {
    assert.ok(urls.includes(new URL(`/design/catalog/${entry.slug}`, siteOrigin).href), entry.slug);
  }
  assert.ok(urls.includes(`${siteOrigin}/design/motion`));
  assert.ok(urls.includes(`${siteOrigin}/design/registry-proof`));

  const blocked = [signInRoute.path, "/admin", "/account", "/api", "/logout", "/work", "/resume.pdf"];
  for (const url of urls) {
    const path = new URL(url).pathname;
    const hidden = blocked.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
    assert.equal(hidden, false, url);
  }
});
