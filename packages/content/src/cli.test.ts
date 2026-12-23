import assert from "node:assert/strict";
import { test } from "node:test";
import { lexicalFromText, run, textFromLexical } from "./cli.ts";

const collections = ["blog", "note", "journal"] as const;
const commands = ["create", "update", "list", "get"] as const;
const token = "sk_live_exampletokenvalue0001";
const env = { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "http://127.0.0.1:3004" };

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

const terminalStdin = {
  isTTY: true,
  read: async () => {
    throw new Error("stdin was read");
  },
};

function unreadFile(): Promise<string> {
  throw new Error("file was read");
}

async function invoke(input: {
  readonly argv: readonly string[];
  readonly env?: NodeJS.ProcessEnv;
  readonly fetch?: typeof fetch;
  readonly readFile?: (path: string) => Promise<string>;
  readonly stdin?: { readonly isTTY: boolean; read: () => Promise<string> };
}) {
  const io = capture();
  const code = await run({
    argv: input.argv,
    env: input.env ?? {},
    fetch: input.fetch ?? unusedFetch,
    readFile: input.readFile ?? unreadFile,
    stderr: io.stderr,
    stdin: input.stdin ?? terminalStdin,
    stdout: io.stdout,
  });
  return { code, ...io.text() };
}

function docResponse(doc: { readonly body: string; readonly excerpt?: string; readonly id?: number; readonly slug: string; readonly title: string }) {
  return Response.json({
    doc: {
      content: lexicalFromText(doc.body),
      excerpt: doc.excerpt ?? null,
      id: doc.id ?? 4,
      slug: doc.slug,
      title: doc.title,
    },
  });
}

test("help is available on every command and does not need env", async () => {
  const root = await invoke({ argv: ["--help"] });
  assert.equal(root.code, 0);
  assert.match(
    root.stdout,
    /snicol creates, updates, lists, and gets blog posts, notes, journal entries, the Now page, and Today I Learned notes on snicol\.com\./,
  );
  assert.match(root.stdout, /SNICOL_CONTENT_URL     Site origin, such as https:\/\/snicol\.com/);
  assert.match(root.stdout, /the server returns 403\./);
  assert.match(root.stdout, /list prints at most 100 results\./);
  assert.match(root.stdout, /List and get need the blog scope and blog read/);
  assert.match(root.stdout, /List and get need the note scope and note read/);
  assert.match(root.stdout, /Update needs the journal scope and journal update/);
  assert.match(root.stdout, /For agents/);
  assert.match(root.stdout, /Exit codes/);
  assert.match(root.stdout, /snicol exits with one of these codes\./);
  assert.match(root.stdout, / {2}0 {2}Success\./);
  assert.match(root.stdout, / {2}1 {2}Unexpected internal error\./);
  assert.match(root.stdout, / {2}2 {2}Usage error\./);
  assert.match(root.stdout, / {2}3 {2}Auth error\./);
  assert.match(root.stdout, / {2}4 {2}API error\./);
  assert.match(root.stdout, /snicol never prompts\. A missing flag is a usage error, exit 2\./);
  assert.match(root.stdout, /Create, update, and get print the record\. List prints an array of at most 100 records\./);
  assert.match(root.stdout, /Passing --body and --file together is a usage error\./);
  assert.match(root.stdout, /Pass --body - to read stdin on update\./);
  for (const collection of collections) {
    for (const command of commands) {
      const io = await invoke({ argv: [collection, command, "--help"] });
      assert.equal(io.code, 0, `${collection} ${command}`);
      assert.match(io.stdout, new RegExp(`snicol ${collection} ${command}`));
      assert.match(io.stdout, /--json/);
      if (collection === "journal" && command !== "create") {
        assert.match(io.stdout, /returns 403\. snicol exits 3\./);
        assert.doesNotMatch(io.stdout, /^Example$/m);
      }
      if (command === "create") assert.match(io.stdout, /--date <YYYY-MM-DD>/);
      if (command === "create" || command === "update") {
        assert.match(io.stdout, /--file <path>/);
        assert.match(io.stdout, /--body -/);
        assert.match(io.stdout, /Passing --body and --file together is a usage error\./);
      }
      if (command === "update") assert.doesNotMatch(io.stdout, /Pass --body - to read stdin\./);
      if (command === "create") assert.doesNotMatch(io.stdout, /--id/);
      if (collection === "blog" && command === "update") {
        assert.match(io.stdout, /--id <id>/);
        assert.match(io.stdout, /snicol blog update --slug queueing-theory --title "Queueing"/);
      }
    }
  }
});

test("missing env is named and the token is not printed", async () => {
  const io = await invoke({ argv: ["blog", "list"], env: { SNICOL_CONTENT_TOKEN: token } });
  assert.equal(io.code, 2);
  assert.match(io.stderr, /SNICOL_CONTENT_URL is not set/);
  assert.equal(io.stderr.includes(token), false);
  assert.equal(io.stdout.includes(token), false);
});

test("a missing token is an auth error", async () => {
  const io = await invoke({ argv: ["blog", "list"], env: { SNICOL_CONTENT_URL: "http://127.0.0.1:3004" } });
  assert.equal(io.code, 3);
  assert.match(io.stderr, /SNICOL_CONTENT_TOKEN is not set/);
  assert.equal(io.stdout, "");
});

test("blog create sends a published post and scrubs the token from output", async () => {
  const seen: { authorization?: string; body?: unknown; url?: string } = {};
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
  const io = await invoke({
    argv: ["blog", "create", "--title", "Queueing theory", "--slug", "queueing-theory", "--excerpt", "Why queues grow.", "--body", "The first paragraph."],
    env,
    fetch: fetchImpl,
  });
  assert.equal(io.code, 0);
  assert.equal(seen.authorization, `Bearer ${token}`);
  assert.match(seen.url ?? "", /\/cms\/api\/posts/);
  assert.match(seen.url ?? "", /draft=false/);
  assert.equal(typeof seen.body === "object" && seen.body !== null && "_status" in seen.body && seen.body._status, "published");
  const printed: unknown = JSON.parse(io.stdout);
  assert.equal(typeof printed === "object" && printed !== null && "id" in printed && printed.id, 4);
  assert.equal(typeof printed === "object" && printed !== null && "body" in printed && printed.body, "The first paragraph.");
  assert.equal(io.stdout.includes(token), false);
  assert.equal(io.stderr, "");
});

test("journal list and a revoked key are refused without echoing the token", async () => {
  const io = await invoke({
    argv: ["journal", "list"],
    env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "https://snicol.com" },
    fetch: async () => Response.json({ errors: [{ message: `nope ${token}` }] }, { status: 403 }),
  });
  assert.equal(io.code, 3);
  assert.match(io.stderr, /403/);
  assert.equal(io.stderr.includes(token), false);
  assert.match(io.stderr, /<redacted>/);

  const revoked = await invoke({
    argv: ["blog", "list"],
    env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "https://snicol.com" },
    fetch: async () => Response.json({ errors: [{ message: "Unauthorized" }] }, { status: 401 }),
  });
  assert.equal(revoked.code, 3);
  assert.match(revoked.stderr, /401 Unauthorized/);
  assert.equal(revoked.stderr.includes(token), false);
});

test("journal get and update return 403 and exit 3", async () => {
  for (const argv of [
    ["journal", "get", "--slug", "tuesday"],
    ["journal", "update", "--slug", "tuesday", "--title", "Nope"],
  ]) {
    const io = await invoke({
      argv,
      env,
      fetch: async () => Response.json({ errors: [{ message: "You are not allowed to perform this action." }] }, { status: 403 }),
    });
    assert.equal(io.code, 3, argv.join(" "));
    assert.match(io.stderr, /403 You are not allowed to perform this action\./);
    assert.equal(io.stdout, "");
  }
});

test("create rejects --id", async () => {
  const io = await invoke({ argv: ["blog", "create", "--id", "5"], env });
  assert.equal(io.code, 2);
  assert.equal(io.stderr, "snicol: create does not take --id\n");
});

test("list rejects --id and get rejects --id together with --slug", async () => {
  let calls = 0;
  const fetchImpl: typeof fetch = async () => {
    calls += 1;
    return Response.json({ docs: [] });
  };
  const listed = await invoke({ argv: ["blog", "list", "--id", "4"], env, fetch: fetchImpl });
  assert.equal(listed.code, 2);
  assert.equal(listed.stderr, "snicol: list does not take --id\n");
  assert.equal(listed.stdout, "");
  const both = await invoke({ argv: ["note", "get", "--id", "4", "--slug", "pins"], env, fetch: fetchImpl });
  assert.equal(both.code, 2);
  assert.equal(both.stderr, "snicol: get takes --id or --slug, not both\n");
  assert.equal(both.stdout, "");
  assert.equal(calls, 0);
});

test("plain text round trips through a lexical paragraph", () => {
  assert.equal(textFromLexical(lexicalFromText("One paragraph.")), "One paragraph.");
  assert.equal(textFromLexical(lexicalFromText("First.\n\nSecond.")), "First.\n\nSecond.");
});

test("a non-TTY stdin does not prompt when a required flag is missing", async () => {
  let reads = 0;
  const io = await invoke({
    argv: ["blog", "create", "--slug", "queueing-theory", "--excerpt", "Why queues grow."],
    env,
    stdin: {
      isTTY: false,
      read: async () => {
        reads += 1;
        return "typed on a pipe";
      },
    },
  });
  assert.equal(io.code, 2);
  assert.equal(reads, 0);
  assert.match(io.stderr, /blog create needs --title/);
  assert.equal(io.stdout, "");
  assert.doesNotMatch(io.stderr, /enter|password|\?/i);
});

test("--body - and a piped create read stdin", async () => {
  const seen: unknown[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    const sent: unknown = JSON.parse(String(init?.body));
    seen.push(sent);
    return docResponse({
      body: textFromLexical(typeof sent === "object" && sent !== null && "content" in sent ? sent.content : undefined),
      excerpt: "Why queues grow.",
      slug: "queueing-theory",
      title: "Queueing theory",
    });
  };
  const flagged = await invoke({
    argv: ["blog", "create", "--title", "Queueing theory", "--slug", "queueing-theory", "--excerpt", "Why queues grow.", "--body", "-"],
    env,
    fetch: fetchImpl,
    stdin: { isTTY: false, read: async () => "From stdin." },
  });
  assert.equal(flagged.code, 0);
  assert.equal(bodyText(seen[0]), "From stdin.");

  const piped = await invoke({
    argv: ["note", "create", "--title", "Pins", "--slug", "pins"],
    env,
    fetch: fetchImpl,
    stdin: { isTTY: false, read: async () => "A private note." },
  });
  assert.equal(piped.code, 0);
  assert.equal(bodyText(seen[1]), "A private note.");
  const printed: unknown = JSON.parse(piped.stdout);
  assert.equal(typeof printed === "object" && printed !== null && "body" in printed && printed.body, "A private note.");
});

test("update reads stdin only for --body -", async () => {
  let reads = 0;
  const stdin = {
    isTTY: false,
    read: async () => {
      reads += 1;
      return "Replaced.";
    },
  };
  const fetchImpl: typeof fetch = async (input, init) => {
    if (init?.method === "GET") return Response.json({ docs: [{ id: 8, title: "Pins", slug: "pins", content: lexicalFromText("Old.") }] });
    assert.equal(String(input).includes("/notes/8"), true);
    return docResponse({ body: textFromLexical(JSON.parse(String(init?.body)).content), id: 8, slug: "pins", title: "Renamed" });
  };
  const implicit = await invoke({
    argv: ["note", "update", "--slug", "pins", "--title", "Renamed"],
    env,
    fetch: fetchImpl,
    stdin,
  });
  assert.equal(implicit.code, 0);
  assert.equal(reads, 0);
  const printed: unknown = JSON.parse(implicit.stdout);
  assert.equal(typeof printed === "object" && printed !== null && "title" in printed && printed.title, "Renamed");

  const flagged = await invoke({
    argv: ["note", "update", "--slug", "pins", "--body", "-"],
    env,
    fetch: async (input, init) => {
      if (init?.method === "GET") return Response.json({ docs: [{ id: 8, title: "Pins", slug: "pins", content: lexicalFromText("Old.") }] });
      assert.equal(bodyText(JSON.parse(String(init?.body))), "Replaced.");
      return docResponse({ body: "Replaced.", id: 8, slug: "pins", title: "Pins" });
    },
    stdin,
  });
  assert.equal(flagged.code, 0);
  assert.equal(reads, 1);
  const replaced: unknown = JSON.parse(flagged.stdout);
  assert.equal(typeof replaced === "object" && replaced !== null && "body" in replaced && replaced.body, "Replaced.");
});

test("--body text is used and stdin is not read", async () => {
  let reads = 0;
  let sent = "";
  const io = await invoke({
    argv: ["note", "create", "--title", "Pins", "--slug", "pins", "--body", "Typed."],
    env,
    fetch: async (_input, init) => {
      sent = bodyText(JSON.parse(String(init?.body)));
      return docResponse({ body: "Typed.", slug: "pins", title: "Pins" });
    },
    stdin: {
      isTTY: false,
      read: async () => {
        reads += 1;
        return "Piped.";
      },
    },
  });
  assert.equal(io.code, 0);
  assert.equal(reads, 0);
  assert.equal(sent, "Typed.");
});

test("--body - on a terminal is a usage error and does not read stdin", async () => {
  let reads = 0;
  const io = await invoke({
    argv: ["note", "create", "--title", "Pins", "--slug", "pins", "--body", "-"],
    env,
    stdin: {
      isTTY: true,
      read: async () => {
        reads += 1;
        return "typed";
      },
    },
  });
  assert.equal(io.code, 2);
  assert.equal(reads, 0);
  assert.match(io.stderr, /stdin is a terminal/);
});

test("--file supplies the body and a conflict with --body reads neither", async () => {
  let reads = 0;
  let files = 0;
  const fromFile = await invoke({
    argv: ["note", "update", "--slug", "pins", "--file", "pins.txt"],
    env,
    fetch: async (input, init) => {
      const url = String(input);
      if (init?.method === "GET") return Response.json({ docs: [{ id: 8, title: "Pins", slug: "pins", content: lexicalFromText("Old.") }] });
      assert.match(url, /\/cms\/api\/notes\/8/);
      assert.equal(bodyText(JSON.parse(String(init?.body))), "From a file.");
      return docResponse({ body: "From a file.", id: 8, slug: "pins", title: "Pins" });
    },
    readFile: async (path) => {
      files += 1;
      assert.equal(path, "pins.txt");
      return "From a file.";
    },
    stdin: {
      isTTY: false,
      read: async () => {
        reads += 1;
        return "Piped.";
      },
    },
  });
  assert.equal(fromFile.code, 0);
  assert.equal(files, 1);
  assert.equal(reads, 0);
  const printed: unknown = JSON.parse(fromFile.stdout);
  assert.equal(typeof printed === "object" && printed !== null && "body" in printed && printed.body, "From a file.");

  const conflict = await invoke({
    argv: ["note", "create", "--title", "Pins", "--slug", "pins", "--body", "Typed.", "--file", "pins.txt"],
    env,
    readFile: async () => {
      files += 1;
      return "From a file.";
    },
    stdin: {
      isTTY: false,
      read: async () => {
        reads += 1;
        return "Piped.";
      },
    },
  });
  assert.equal(conflict.code, 2);
  assert.equal(conflict.stderr, "snicol: --body and --file cannot be used together\n");
  assert.equal(files, 1);
  assert.equal(reads, 0);
  assert.equal(conflict.stdout, "");
});

test("--json prints one document on success and one error document on stderr", async () => {
  const created = await invoke({
    argv: ["note", "create", "--json", "--title", "Pins", "--slug", "pins", "--body", "A private note."],
    env,
    fetch: async () => docResponse({ body: "A private note.", id: 3, slug: "pins", title: "Pins" }),
  });
  assert.equal(created.code, 0);
  assert.equal(created.stderr, "");
  const record = jsonValue(created.stdout);
  assert.deepEqual(record, { id: 3, title: "Pins", slug: "pins", excerpt: null, body: "A private note." });

  const listed = await invoke({
    argv: ["blog", "list", "--json"],
    env,
    fetch: async () =>
      Response.json({
        docs: [{ id: 4, title: "Queueing theory", slug: "queueing-theory", excerpt: "Why queues grow.", content: lexicalFromText("The first paragraph.") }],
      }),
  });
  assert.equal(listed.code, 0);
  assert.deepEqual(jsonValue(listed.stdout), [
    { id: 4, title: "Queueing theory", slug: "queueing-theory", excerpt: "Why queues grow.", body: "The first paragraph." },
  ]);

  const missing = await invoke({ argv: ["blog", "create", "--json"], env });
  assert.equal(missing.code, 2);
  assert.equal(missing.stdout, "");
  assert.deepEqual(jsonValue(missing.stderr), {
    error: { code: "usage", message: "blog create needs --title, --slug, --excerpt", status: null },
  });

  const denied = await invoke({
    argv: ["journal", "list", "--json"],
    env,
    fetch: async () => Response.json({ errors: [{ message: "You are not allowed to perform this action." }] }, { status: 403 }),
  });
  assert.equal(denied.code, 3);
  assert.equal(denied.stdout, "");
  assert.deepEqual(jsonValue(denied.stderr), {
    error: { code: "auth", message: "403 You are not allowed to perform this action.", status: 403 },
  });

  const broken = await invoke({
    argv: ["blog", "list", "--json"],
    env,
    fetch: async () => Response.json({ errors: [{ message: "no" }] }, { status: 500 }),
  });
  assert.equal(broken.code, 4);
  assert.deepEqual(jsonValue(broken.stderr), { error: { code: "api", message: "500 no", status: 500 } });

  const offline = await invoke({
    argv: ["blog", "list", "--json"],
    env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "http://127.0.0.1:9" },
    fetch: async () => {
      throw new Error("connect failed");
    },
  });
  assert.equal(offline.code, 4);
  assert.deepEqual(jsonValue(offline.stderr), { error: { code: "api", message: "could not reach http://127.0.0.1:9", status: null } });

  const malformed = await invoke({
    argv: ["note", "list", "--json"],
    env,
    fetch: async () => Response.json({ docs: { not: "a list" } }),
  });
  assert.equal(malformed.code, 1);
  assert.equal(malformed.stdout, "");
  assert.deepEqual(jsonValue(malformed.stderr), {
    error: { code: "internal", message: "the list response was not a list", status: 200 },
  });
});

test("an unknown option is a usage error", async () => {
  const io = await invoke({ argv: ["blog", "list", "--nope"], env });
  assert.equal(io.code, 2);
  assert.equal(io.stderr, "snicol: unknown option --nope\n");
});

test("--date sets the entry date on create and a bad date exits 2", async () => {
  const seen: unknown[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    seen.push(JSON.parse(String(init?.body)));
    return docResponse({ body: "The first paragraph.", excerpt: "Why queues grow.", slug: "queueing-theory", title: "Queueing theory" });
  };
  const created = await invoke({
    argv: ["blog", "create", "--title", "Queueing theory", "--slug", "queueing-theory", "--excerpt", "Why queues grow.", "--body", "The first paragraph.", "--date", "2026-03-15"],
    env,
    fetch: fetchImpl,
  });
  assert.equal(created.code, 0, created.stderr);
  const sent = seen[0];
  assert.equal(typeof sent === "object" && sent !== null && "publishedAt" in sent && sent.publishedAt, "2026-03-15T12:00:00.000Z");

  const noted = await invoke({
    argv: ["note", "create", "--title", "Pins", "--slug", "pins", "--body", "A private note.", "--date", "2026-01-02"],
    env,
    fetch: async (_input, init) => {
      seen.push(JSON.parse(String(init?.body)));
      return docResponse({ body: "A private note.", slug: "pins", title: "Pins" });
    },
  });
  assert.equal(noted.code, 0, noted.stderr);
  const noteSent = seen[1];
  assert.equal(typeof noteSent === "object" && noteSent !== null && "date" in noteSent && noteSent.date, "2026-01-02T12:00:00.000Z");

  for (const date of ["2026-02-31", "2026-2-01", "15/03/2026", "2026-03-15T00:00:00.000Z"]) {
    const bad = await invoke({
      argv: ["journal", "create", "--title", "Tuesday", "--slug", "tuesday", "--body", "A private entry.", "--date", date],
      env,
    });
    assert.equal(bad.code, 2, date);
    assert.equal(bad.stderr, "snicol: --date must be YYYY-MM-DD\n");
    assert.equal(bad.stdout, "");
  }

  const update = await invoke({ argv: ["blog", "update", "--slug", "queueing-theory", "--date", "2026-03-15"], env });
  assert.equal(update.code, 2);
  assert.equal(update.stderr, "snicol: update does not take --date\n");
});

function bodyText(value: unknown): string {
  assert.equal(typeof value, "object");
  assert.notEqual(value, null);
  if (typeof value !== "object" || value === null || !("content" in value)) throw new Error("request has no content");
  return textFromLexical(value.content);
}

function jsonValue(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  assert.equal(text.trimEnd(), JSON.stringify(parsed, null, 2));
  return parsed;
}

function unusedFetch(): Promise<Response> {
  throw new Error("fetch should not be called");
}

test("now and til help print without env", async () => {
  const now = await invoke({ argv: ["now", "get", "--help"] });
  assert.equal(now.code, 0);
  assert.match(now.stdout, /snicol now get \[--json\]/);
  const til = await invoke({ argv: ["til", "create", "--help"] });
  assert.equal(til.code, 0);
  assert.match(til.stdout, /snicol til create --title <text>/);
});

test("now get and til create call the CMS with the API key", async () => {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url.includes("/cms/api/globals/now") && (init?.method ?? "GET") === "GET") {
      return Response.json({ lede: "Now lede", updatedAtLabel: "Last updated today.", items: [{ title: "A", body: "B" }] });
    }
    if (url.includes("/cms/api/til") && init?.method === "POST") {
      return Response.json({
        doc: { id: 9, title: "Cache tags", slug: "cache-tags", body: "Tag the fetch.", tags: [], _status: "published" },
      });
    }
    return new Response("missing", { status: 404 });
  };
  const now = await invoke({ argv: ["now", "get"], env, fetch: fetchImpl });
  assert.equal(now.code, 0);
  assert.match(now.stdout, /"lede": "Now lede"/);
  const created = await invoke({
    argv: ["til", "create", "--title", "Cache tags", "--slug", "cache-tags", "--body", "Tag the fetch."],
    env,
    fetch: fetchImpl,
  });
  assert.equal(created.code, 0);
  assert.match(created.stdout, /"slug": "cache-tags"/);
  assert.equal(calls.some((call) => call.includes("/cms/api/globals/now")), true);
  assert.equal(calls.some((call) => call.startsWith("POST ") && call.includes("/cms/api/til")), true);
});
