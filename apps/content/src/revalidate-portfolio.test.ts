import assert from "node:assert/strict";
import { test } from "node:test";
import {
  notifyPortfolioOnProjectChange,
  notifyPortfolioOnProjectDelete,
  portfolioRevalidateUrl,
  sendPortfolioRevalidate,
} from "./revalidate-portfolio";

const testSecret = "test-only-revalidate-secret";

function captureLogs(): { readonly logs: unknown[][]; restore: () => void } {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  return {
    logs,
    restore: () => {
      console.error = previous;
    },
  };
}

test("portfolio revalidation uses the public origin unless PORTFOLIO_ORIGIN is set", () => {
  assert.equal(portfolioRevalidateUrl({}), "https://snicol.com/portfolio/api/revalidate");
  assert.equal(
    portfolioRevalidateUrl({ PORTFOLIO_ORIGIN: "http://127.0.0.1:3001" }),
    "http://127.0.0.1:3001/portfolio/api/revalidate",
  );
  assert.equal(
    portfolioRevalidateUrl({ PORTFOLIO_ORIGIN: " https://snicol.com/ " }),
    "https://snicol.com/portfolio/api/revalidate",
  );
  assert.equal(portfolioRevalidateUrl({ PORTFOLIO_ORIGIN: "https://snicol.com/portfolio/api/revalidate" }), undefined);
  assert.equal(portfolioRevalidateUrl({ PORTFOLIO_ORIGIN: "not a url" }), undefined);
});

test("the hook calls portfolio when a published project changes", async () => {
  const calls: string[] = [];
  const notify = async () => {
    calls.push("notify");
  };
  await notifyPortfolioOnProjectChange({
    doc: { id: 1, _status: "draft" },
    publishedBefore: false,
    findLiveStatus: async () => "published",
    notify,
  });
  await notifyPortfolioOnProjectChange({
    doc: { id: 2, _status: "published" },
    publishedBefore: false,
    findLiveStatus: async () => "published",
    notify,
  });
  await notifyPortfolioOnProjectChange({
    doc: { id: 3, _status: "draft" },
    publishedBefore: true,
    findLiveStatus: async () => "draft",
    notify,
  });
  await notifyPortfolioOnProjectDelete({
    doc: { id: 4, _status: "published" },
    notify,
  });
  await notifyPortfolioOnProjectDelete({
    doc: { id: 5, _status: "draft" },
    notify,
  });
  assert.deepEqual(calls, ["notify", "notify", "notify"]);
});

test("portfolio revalidation posts the shared secret", async () => {
  const captured = captureLogs();
  try {
    const calls: Array<{ url: string; secret: string | null }> = [];
    await sendPortfolioRevalidate({ REVALIDATE_SECRET: testSecret, PORTFOLIO_ORIGIN: "http://127.0.0.1:3001" }, async (input, init) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), secret: headers.get("x-revalidate-secret") });
      return new Response(null, { status: 200 });
    });
    await sendPortfolioRevalidate({ PORTFOLIO_ORIGIN: "http://127.0.0.1:3001" }, async () => {
      throw new Error("should not fetch");
    });
    assert.deepEqual(calls, [{ url: "http://127.0.0.1:3001/portfolio/api/revalidate", secret: testSecret }]);
    assert.equal(captured.logs.length > 0, true);
  } finally {
    captured.restore();
  }
});
