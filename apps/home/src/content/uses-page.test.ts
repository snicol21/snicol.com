import assert from "node:assert/strict";
import { test } from "node:test";
import { fallbackUsesPage, loadUsesPage, usesPageFromPayload, usesUpdatedLine } from "./uses-page";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function load(fetchImpl: typeof fetch) {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  try {
    const page = await loadUsesPage({ fetchImpl });
    return { page, logs };
  } finally {
    console.error = previous;
  }
}

test("a live Uses global renders its groups and last-updated line", async () => {
  const { page, logs } = await load(async () =>
    jsonResponse({
      lede: "Live lede.",
      updatedAtLabel: "Last updated December 23, 2026.",
      groups: [{ title: "Workflow", items: [{ name: "GitHub", description: "Source.", href: "https://github.com/snicol21" }] }],
    }),
  );
  assert.equal(page.lede, "Live lede.");
  assert.equal(page.updatedLine, "Last updated December 23, 2026.");
  assert.equal(page.groups[0]?.title, "Workflow");
  assert.equal(page.groups[0]?.items[0]?.name, "GitHub");
  assert.deepEqual(logs, []);
});

test("an empty or unreachable Uses global falls back to the verified seed", async () => {
  const empty = await load(async () => jsonResponse({ lede: "Empty", groups: [] }));
  assert.deepEqual(empty.page, fallbackUsesPage);
  const down = await load(async () => jsonResponse({ message: "down" }, 503));
  assert.deepEqual(down.page, fallbackUsesPage);
  const broken = await load(async () => {
    throw new Error("offline");
  });
  assert.deepEqual(broken.page, fallbackUsesPage);
});

test("Uses payload parsing keeps optional hrefs and formats a save date", () => {
  assert.equal(usesUpdatedLine(null, "2026-12-23T12:00:00.000Z"), "Last updated December 23, 2026.");
  const parsed = usesPageFromPayload({
    lede: "Hello",
    groups: [{ title: "Stack", items: [{ name: "pnpm", description: "Packages." }] }],
  });
  assert.equal(parsed?.groups[0]?.items[0]?.href, null);
});

test("the Uses fallback lists only verified snicol.com tools", () => {
  const names = fallbackUsesPage.groups.flatMap((group) => group.items.map((item) => item.name));
  assert.deepEqual(names, [
    "Next.js",
    "TypeScript",
    "pnpm",
    "Payload CMS",
    "Neon Postgres",
    "Vercel",
    "@snicol/ui",
    "GitHub",
    "snicol CLI",
  ]);
  const blob = JSON.stringify(fallbackUsesPage).toLowerCase();
  for (const invented of ["macbook", "monitor", "desk chair", "ipad", "keyboard"]) {
    assert.equal(blob.includes(invented), false, invented);
  }
});
