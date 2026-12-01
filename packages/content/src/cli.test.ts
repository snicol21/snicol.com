import assert from "node:assert/strict";
import { test } from "node:test";
import { lexicalFromText, run, textFromLexical } from "./cli.ts";

const collections = ["blog", "note", "journal"] as const;
const commands = ["create", "update", "list", "get"] as const;
const token = "sk_live_exampletokenvalue0001";

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    err,
    out,
    stderr: (text: string) => {
      err.push(text);
    },
    stdout: (text: string) => {
      out.push(text);
    },
    text() {
      return { stderr: err.join(""), stdout: out.join("") };
    },
  };
}

test("help is available on every command and does not need env", async () => {
  const root = capture();
  assert.equal(await run({ argv: ["--help"], env: {}, fetch: unusedFetch, ...root }), 0);
  assert.match(root.text().stdout, /snicol creates, updates, lists, and gets blog posts, notes, and journal entries on snicol\.com\./);
  assert.match(root.text().stdout, /SNICOL_CONTENT_URL     Site origin, such as https:\/\/snicol\.com/);
  assert.match(root.text().stdout, /The server returns 403\./);
  assert.match(root.text().stdout, /list prints at most 100 results\./);
  for (const collection of collections) {
    for (const command of commands) {
      const io = capture();
      const code = await run({ argv: [collection, command, "--help"], env: {}, fetch: unusedFetch, ...io });
      assert.equal(code, 0, `${collection} ${command}`);
      assert.match(io.text().stdout, new RegExp(`snicol ${collection} ${command}`));
      if (collection === "journal" && command !== "create") {
        assert.match(io.text().stdout, /API keys cannot run this command on journal entries\. The server returns 403\./);
        assert.doesNotMatch(io.text().stdout, /^Example$/m);
      }
      if (command === "create") assert.doesNotMatch(io.text().stdout, /--id/);
      if (collection === "blog" && command === "update") {
        assert.match(io.text().stdout, /--id <id>/);
        assert.match(io.text().stdout, /snicol blog update --slug queueing-theory --title "Queueing"/);
      }
    }
  }
});

test("missing env is named and the token is not printed", async () => {
  const io = capture();
  const code = await run({
    argv: ["blog", "list"],
    env: { SNICOL_CONTENT_TOKEN: token },
    fetch: unusedFetch,
    ...io,
  });
  assert.equal(code, 1);
  assert.match(io.text().stderr, /SNICOL_CONTENT_URL is not set/);
  assert.equal(io.text().stderr.includes(token), false);
  assert.equal(io.text().stdout.includes(token), false);
});

test("blog create sends a published post and scrubs the token from output", async () => {
  const seen: { authorization?: string; body?: unknown; url?: string } = {};
  const io = capture();
  const fetchImpl: typeof fetch = async (input, init) => {
    seen.url = String(input);
    seen.authorization = new Headers(init?.headers).get("authorization") ?? undefined;
    seen.body = JSON.parse(String(init?.body));
    const doc = {
      content: lexicalFromText("The first paragraph."),
      excerpt: "Why queues grow.",
      id: 4,
      slug: "queueing-theory",
      title: "Queueing theory",
    };
    return Response.json({ doc, echo: token });
  };
  const code = await run({
    argv: ["blog", "create", "--title", "Queueing theory", "--slug", "queueing-theory", "--excerpt", "Why queues grow.", "--body", "The first paragraph."],
    env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "http://127.0.0.1:3004" },
    fetch: fetchImpl,
    ...io,
  });
  assert.equal(code, 0);
  assert.equal(seen.authorization, `Bearer ${token}`);
  assert.match(seen.url ?? "", /\/cms\/api\/posts/);
  assert.match(seen.url ?? "", /draft=false/);
  assert.equal(typeof seen.body === "object" && seen.body !== null && "_status" in seen.body && seen.body._status, "published");
  const printed: unknown = JSON.parse(io.text().stdout);
  assert.equal(typeof printed === "object" && printed !== null && "id" in printed && printed.id, 4);
  assert.equal(typeof printed === "object" && printed !== null && "body" in printed && printed.body, "The first paragraph.");
  assert.equal(io.text().stdout.includes(token), false);
});

test("journal list and a revoked key are refused without echoing the token", async () => {
  const io = capture();
  const code = await run({
    argv: ["journal", "list"],
    env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "https://snicol.com" },
    fetch: async () => Response.json({ errors: [{ message: `nope ${token}` }] }, { status: 403 }),
    ...io,
  });
  assert.equal(code, 1);
  assert.match(io.text().stderr, /403/);
  assert.equal(io.text().stderr.includes(token), false);
  assert.match(io.text().stderr, /<redacted>/);

  const revoked = capture();
  const revokedCode = await run({
    argv: ["blog", "list"],
    env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "https://snicol.com" },
    fetch: async () => Response.json({ errors: [{ message: "Unauthorized" }] }, { status: 401 }),
    ...revoked,
  });
  assert.equal(revokedCode, 1);
  assert.match(revoked.text().stderr, /401 Unauthorized/);
  assert.equal(revoked.text().stderr.includes(token), false);
});

test("create rejects --id", async () => {
  const io = capture();
  const code = await run({
    argv: ["blog", "create", "--id", "5"],
    env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "https://snicol.com" },
    fetch: unusedFetch,
    ...io,
  });
  assert.equal(code, 1);
  assert.equal(io.text().stderr, "snicol: create does not take --id\n");
});

test("plain text round trips through a lexical paragraph", () => {
  assert.equal(textFromLexical(lexicalFromText("One paragraph.")), "One paragraph.");
  assert.equal(textFromLexical(lexicalFromText("First.\n\nSecond.")), "First.\n\nSecond.");
});

function unusedFetch(): Promise<Response> {
  throw new Error("fetch should not be called");
}
