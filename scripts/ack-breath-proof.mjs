import { chromium } from "playwright";

const origin = process.env.PROOF_ORIGIN ?? "http://127.0.0.1:3002";
const holdMs = Number(process.env.PROOF_HOLD_MS ?? 3200);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const browser = await chromium.launch();

async function sample(reduced) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
  const samples = [];
  page.on("console", (message) => {
    const text = message.text();
    if (text.startsWith("SAMPLE ")) samples.push(JSON.parse(text.slice(7)));
  });
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.isNavigationRequest() && request.resourceType() === "document" && url.pathname !== new URL(origin).pathname) {
      await sleep(holdMs);
    }
    await route.continue();
  });
  await page.goto(`${origin}/`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    const card = document.querySelector('a.directory-link[href="/about"]');
    card.addEventListener(
      "click",
      () => {
        const start = performance.now();
        const frame = () => {
          const main = document.querySelector(".site-shell-main");
          const bar = document.querySelector(".site-shell-bar");
          const footer = document.querySelector(".site-footer");
          const cls = performance
            .getEntriesByType("layout-shift")
            .filter((entry) => !entry.hadRecentInput)
            .reduce((sum, entry) => sum + entry.value, 0);
          console.log(
            "SAMPLE " +
              JSON.stringify({
                t: Math.round(performance.now() - start),
                opacity: getComputedStyle(main).opacity,
                bar: getComputedStyle(bar).opacity,
                footer: getComputedStyle(footer).opacity,
                ack: card.getAttribute("data-ack"),
                pending: card.getAttribute("data-pending"),
                navigating: document.documentElement.getAttribute("data-navigating"),
                transform: getComputedStyle(card).transform,
                cls,
              }),
          );
          if (performance.now() - start < holdMs - 50) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      },
      true,
    );
  });
  const click = page.locator('a.directory-link[href="/about"]').click({ noWaitAfter: true });
  await sleep(holdMs);
  await click.catch(() => undefined);
  await context.close();
  return samples;
}

const motion = await sample(false);
const reduced = await sample(true);
await browser.close();

function nearest(samples, mark) {
  return samples.reduce((best, row) => (Math.abs(row.t - mark) < Math.abs(best.t - mark) ? row : best));
}

const marks = [60, 120, 300, 400, 450, 500, 720, 900, 3000];
console.log(
  JSON.stringify(
    {
      holdMs,
      motion: marks.map((mark) => ({ mark, ...nearest(motion, mark) })),
      reduced: {
        minOpacity: Math.min(...reduced.map((row) => Number(row.opacity))),
        transformAt120: nearest(reduced, 120).transform,
        opacityAt900: nearest(reduced, 900).opacity,
      },
      cls: Math.max(...motion.map((row) => row.cls), ...reduced.map((row) => row.cls)),
    },
    null,
    2,
  ),
);
