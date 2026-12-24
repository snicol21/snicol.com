import assert from "node:assert/strict";
import { test } from "node:test";
import { cmsPageFromPayload } from "@snicol/content/pages";
import { aboutPageFromCms, fallbackAboutPage, loadAboutPage } from "./about-page";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const publishedAbout = {
  docs: [
    {
      _status: "published",
      slug: "about",
      title: "About",
      subtitle: "Live lede.",
      metaDescription: "Live description.",
      leadPhoto: { portrait: "family" },
      sidebarPhoto: { portrait: "couple" },
      sections: [
        {
          blockType: "text",
          aside: "From Salt Lake City.",
          paragraphs: [
            "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should. I build design systems and front-end platforms at Mayo Clinic Platform. Off the clock, I'm a softball dad, a ballet chauffeur, and my son's biggest fan on the soccer sideline. I still play indoor soccer too. I'm quick, just older and a little short on wind.",
          ],
        },
        {
          blockType: "image",
          images: [{ portrait: "fishing" }, { portrait: "stadium" }],
        },
        {
          blockType: "cta",
          links: [
            { label: "See my resume", href: "/resume" },
            { label: "What I'm building", href: "/now" },
            { label: "See my work", href: "/portfolio" },
          ],
        },
        {
          blockType: "text",
          heading: "Principal Platform Engineer",
          subtitle: "Mayo Clinic Platform",
          meta: "Sep 2024 to present · Remote",
          bullets: ["Lead a team of three engineers building Automated Insights, a research app that turns plain-language requests into patient cohorts."],
        },
        {
          blockType: "text",
          heading: "Education",
          paragraphs: ["Full-Stack Web Development, DevMountain, 2017"],
        },
        {
          blockType: "text",
          heading: "Volunteering",
          entries: [
            {
              title: "Ward Executive Secretary",
              organization: "The Church of Jesus Christ of Latter-day Saints",
              meta: "Jul 2019 to Feb 2023 · West Jordan, Utah",
              body: "Managed ward leaders' calendars with Calendly and started a booking site so members could schedule their own appointments.",
            },
          ],
        },
      ],
    },
  ],
};

test("a published About document maps portraits, copy, and links", () => {
  const page = cmsPageFromPayload(publishedAbout.docs[0]);
  assert.ok(page);
  const about = aboutPageFromCms(page);
  assert.equal(about?.subtitle, "Live lede.");
  assert.equal(about?.leadPhoto.src, fallbackAboutPage.leadPhoto.src);
  assert.equal(about?.photos[0]?.src, fallbackAboutPage.photos[0].src);
  assert.equal(about?.links[0]?.href, "/resume");
});

test("About falls back to the current static page when CMS is missing or incomplete", async () => {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  try {
    const live = await loadAboutPage({ fetchImpl: async () => jsonResponse(publishedAbout) });
    assert.equal(live.subtitle, "Live lede.");
    const empty = await loadAboutPage({ fetchImpl: async () => jsonResponse({ docs: [] }) });
    assert.deepEqual(empty, fallbackAboutPage);
    const down = await loadAboutPage({ fetchImpl: async () => jsonResponse({ message: "down" }, 503) });
    assert.deepEqual(down, fallbackAboutPage);
    const incomplete = await loadAboutPage({
      fetchImpl: async () => jsonResponse({ docs: [{ _status: "published", slug: "about", title: "About" }] }),
    });
    assert.deepEqual(incomplete, fallbackAboutPage);
  } finally {
    console.error = previous;
  }
});
