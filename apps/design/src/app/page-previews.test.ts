import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { pageHeaderLabel } from "@snicol/ui/site-routes";
import { HomePreview } from "../components/home-preview";
import { PortfolioPreview } from "../components/portfolio-preview";

const homePage = readFileSync(new URL("../../../home/src/app/page.tsx", import.meta.url), "utf8");
const portfolioPage = readFileSync(new URL("../../../portfolio/src/app/page.tsx", import.meta.url), "utf8");
const projects = readFileSync(new URL("../../../portfolio/src/content/projects.ts", import.meta.url), "utf8");

const homeIntro = "I build design systems and front-end platforms at Mayo Clinic Platform.";
const homeLede =
  "Off the clock I'm a softball dad, a ballet chauffeur, and my son's biggest fan on the soccer sideline. I still play indoor soccer too, just older and a little short on wind.";
const portfolioSubtitle =
  "Useful things, made with care. A small selection of digital products and systems shaped around people, not process.";
const homeAside = "From Salt Lake City.";
const projectTitle = "Automated Insights";
const projectLabel = "Mayo Clinic Platform, 2024 to now";
const projectSummary = "A research app that turns plain-language requests into patient cohorts.";

function flat(source: string): string {
  return source.replaceAll("&apos;", "'").replaceAll("&#x27;", "'").replace(/\s+/g, " ");
}

test("the home preview uses the live home label, title, and lede", () => {
  assert.equal(pageHeaderLabel("/"), "Spencer Nicol");
  assert.match(homePage, /label="Spencer Nicol"/);
  const markup = renderToStaticMarkup(createElement(HomePreview));
  assert.match(markup, /<p class="section-label">Spencer Nicol<\/p>/);
  const rendered = flat(markup);
  const live = flat(homePage);
  assert.ok(live.includes(homeIntro));
  assert.ok(rendered.includes(homeIntro));
  assert.ok(live.includes(homeLede));
  assert.ok(rendered.includes(homeLede));
  assert.match(homePage, /<aside className="font-hand home-aside">From Salt Lake City\.<\/aside>/);
  assert.match(markup, /<aside class="font-hand preview-aside">From Salt Lake City\.<\/aside>/);
  assert.ok(rendered.includes(homeAside));
  assert.doesNotMatch(rendered, /Independent maker|Ideas made clear|small digital home/);
});

test("the portfolio preview eyebrow uses the live Work label", () => {
  assert.equal(pageHeaderLabel("/portfolio"), "Work");
  assert.match(portfolioPage, /label=\{pageHeaderLabel\("\/portfolio"\)\}/);
  assert.match(portfolioPage, /title="Portfolio"/);
  assert.ok(portfolioPage.includes(portfolioSubtitle));
  assert.ok(projects.includes(`title: "${projectTitle}"`));
  assert.ok(projects.includes(`label: "${projectLabel}"`));
  assert.ok(projects.includes(projectSummary));
  assert.match(portfolioPage, /<p className="section-label">\{project\.label\}<\/p>/);
  const markup = renderToStaticMarkup(createElement(PortfolioPreview));
  assert.match(markup, /<p class="section-label">Work<\/p>/);
  const rendered = flat(markup);
  assert.ok(rendered.includes("Portfolio"));
  assert.ok(rendered.includes(portfolioSubtitle));
  assert.match(markup, /<p class="section-label">Mayo Clinic Platform, 2024 to now<\/p>/);
  assert.ok(rendered.includes(projectTitle));
  assert.ok(rendered.includes(projectSummary));
  assert.doesNotMatch(rendered, /Selected portfolio|↗/);
});
