/**
 * Local freshness check for the Blog cache. Not part of CI.
 *
 * Build first, from apps/content:
 *   pnpm exec next build
 * Then:
 *   DATABASE_URL=postgresql://payload:payload_local_test@127.0.0.1:55432/payload_blog_fresh \
 *     DELAY_MS=1500 pnpm exec tsx scripts/blog-freshness.mts
 *
 * The database must be on 127.0.0.1 and must not be port 5432.
 * The script mints its own secrets and starts next plus a slow stand-in for Home.
 */
import { randomBytes } from "node:crypto";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import { fileURLToPath } from "node:url";
import { parseAuthSecret } from "../../../packages/auth/src/config";
import { createPostgresSession } from "../../../packages/auth/src/postgres-sessions";
import { sessionCookieName } from "../../../packages/auth/src/session";

const databaseUrl = process.env.DATABASE_URL ?? "";
const database = new URL(databaseUrl);
if (database.hostname !== "127.0.0.1" || database.port === "" || database.port === "5432") {
  throw new Error("DATABASE_URL must be a throwaway Postgres on 127.0.0.1 and not port 5432");
}

const delayMs = Number(process.env.DELAY_MS ?? "0");
if (!Number.isInteger(delayMs) || delayMs < 0) throw new Error("DELAY_MS must be a non-negative integer");

const contentPort = Number(process.env.CONTENT_PORT ?? "56482");
const homePort = Number(process.env.HOME_PORT ?? "56481");
const authSecret = randomBytes(32).toString("hex");
const payloadSecret = randomBytes(32).toString("hex");
const revalidateSecret = randomBytes(32).toString("hex");
const secret = parseAuthSecret(authSecret);
if (!secret) throw new Error("minted auth secret did not parse");
let cookie = "";
const origin = `http://127.0.0.1:${contentPort}`;

function editor(text: string) {
  return {
    root: {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [{ type: "text", detail: 0, format: 0, mode: "normal", style: "", text, version: 1 }],
          direction: "ltr",
          format: "",
          indent: 0,
          textFormat: 0,
          textStyle: "",
          version: 1,
        },
      ],
      direction: "ltr",
      format: "",
      indent: 0,
      version: 1,
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function textOf(path: string): Promise<{ status: number; text: string }> {
  const response = await fetch(`${origin}${path}`);
  return { status: response.status, text: await response.text() };
}

async function warm(paths: readonly string[]): Promise<void> {
  for (const path of paths) await textOf(path);
}

type Verdict = "FRESH" | "LATE" | "NEVER";

async function watch(
  label: string,
  path: string,
  matches: (status: number, text: string) => boolean,
): Promise<Verdict> {
  const started = Date.now();
  let found: number | null = null;
  while (Date.now() - started <= 8000) {
    const read = await textOf(path);
    if (matches(read.status, read.text)) {
      found = Date.now() - started;
      break;
    }
    const remaining = 8000 - (Date.now() - started);
    if (remaining <= 0) break;
    await sleep(Math.min(50, remaining));
  }
  const verdict: Verdict = found === null ? "NEVER" : found <= 120 ? "FRESH" : "LATE";
  const detail = found === null ? "none" : `${found}ms`;
  console.log(`delay=${delayMs} ${label} ${path} ${verdict} ${detail}`);
  return verdict;
}

async function cms(method: string, path: string, body?: unknown): Promise<{ status: number; body: unknown }> {
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: {
      cookie,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await response.text();
  let parsed: unknown = raw;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = raw;
  }
  if (response.status >= 400) {
    throw new Error(`${method} ${path} -> ${response.status} ${raw.slice(0, 500)}`);
  }
  return { status: response.status, body: parsed };
}

function documentId(body: unknown): number {
  if (typeof body === "object" && body !== null) {
    const record = body as { doc?: { id?: unknown }; id?: unknown };
    const id = record.doc?.id ?? record.id;
    if (typeof id === "number") return id;
  }
  throw new Error(`save response had no id: ${JSON.stringify(body).slice(0, 400)}`);
}

function listen(port: number, delay: number): Promise<Server> {
  const server = createServer((request, response) => {
    if (request.method === "POST" && request.url === "/api/revalidate") {
      setTimeout(() => {
        response.writeHead(200, { "content-type": "text/plain" });
        response.end("ok");
      }, delay);
      return;
    }
    response.writeHead(404);
    response.end();
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

const contentRoot = fileURLToPath(new URL("..", import.meta.url));

function childEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    DATABASE_URL_UNPOOLED: databaseUrl,
    PAYLOAD_SECRET: payloadSecret,
    SNICOL_AUTH_SECRET: authSecret,
    REVALIDATE_SECRET: revalidateSecret,
    HOME_ORIGIN: `http://127.0.0.1:${homePort}`,
  };
  delete env.BLOB_READ_WRITE_TOKEN;
  return env;
}

function startNext(): ChildProcess {
  const child = spawn("pnpm", ["exec", "next", "start", "-H", "127.0.0.1", "-p", String(contentPort)], {
    cwd: contentRoot,
    detached: true,
    env: childEnv(),
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (chunk: Buffer) => process.stderr.write(chunk));
  child.stderr?.on("data", (chunk: Buffer) => process.stderr.write(chunk));
  return child;
}

async function ready(): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 30000) {
    try {
      const response = await fetch(`${origin}/blog`);
      if (response.status === 200) {
        await response.arrayBuffer();
        return;
      }
      await response.arrayBuffer();
    } catch {
      // server still booting
    }
    await sleep(200);
  }
  throw new Error("content server did not answer /blog");
}

const slug = "fresh-cache-post";
const renamed = "fresh-cache-renamed";
const firstTitle = "Fresh title alpha";
const firstBody = "Fresh body alpha";
const editedTitle = "Fresh title beta";
const editedBody = "Fresh body beta";
const verdicts: Verdict[] = [];

function keep(verdict: Verdict): void {
  verdicts.push(verdict);
}

const migrated = spawnSync("pnpm", ["exec", "payload", "migrate"], {
  cwd: contentRoot,
  env: childEnv(),
  stdio: "inherit",
});
if (migrated.status !== 0) process.exit(migrated.status ?? 1);
process.env.DATABASE_URL = databaseUrl;
const issued = await createPostgresSession({ nowMs: Date.now() });
if (!issued) throw new Error("could not issue an owner session");
cookie = `${sessionCookieName}=${issued.token}`;

const home = await listen(homePort, delayMs);
const content = startNext();
try {
  await ready();
  const created = await cms("POST", "/cms/api/posts?draft=true", {
    title: firstTitle,
    slug,
    excerpt: "Fresh excerpt alpha",
    content: editor(firstBody),
    _status: "draft",
  });
  const id = documentId(created.body);
  await warm([`/blog`, `/blog/${slug}`]);

  await cms("PATCH", `/cms/api/posts/${id}`, { _status: "published" });
  keep(await watch("publish", "/blog", (_status, text) => text.includes(firstTitle) && text.includes(`/blog/${slug}`)));
  keep(await watch("publish", `/blog/${slug}`, (status, text) => status === 200 && text.includes(firstTitle)));
  keep(await watch("publish", "/blog/rss.xml", (_status, text) => text.includes(firstTitle) && text.includes(`/blog/${slug}`)));
  keep(await watch("publish", "/blog/sitemap.xml", (_status, text) => text.includes(`/blog/${slug}`)));

  await sleep(2500);
  await warm(["/blog", `/blog/${slug}`, "/blog/rss.xml", "/blog/sitemap.xml"]);
  await cms("PATCH", `/cms/api/posts/${id}`, { title: editedTitle, content: editor(editedBody) });
  keep(await watch("edit", "/blog", (_status, text) => text.includes(editedTitle)));
  keep(await watch("edit", `/blog/${slug}`, (status, text) => status === 200 && text.includes(editedBody)));
  keep(await watch("edit", "/blog/rss.xml", (_status, text) => text.includes(editedTitle)));
  keep(await watch("edit", "/blog/sitemap.xml", (_status, text) => text.includes(`/blog/${slug}`)));

  await warm(["/blog", `/blog/${slug}`, "/blog/rss.xml", "/blog/sitemap.xml"]);
  await cms("PATCH", `/cms/api/posts/${id}`, { slug: renamed });
  keep(await watch("slug", `/blog/${slug}`, (status) => status === 404));
  keep(await watch("slug", `/blog/${renamed}`, (status, text) => status === 200 && text.includes(editedTitle)));
  keep(await watch("slug", "/blog", (_status, text) => text.includes(`/blog/${renamed}`) && !text.includes(`/blog/${slug}`)));
  keep(await watch("slug", "/blog/rss.xml", (_status, text) => text.includes(`/blog/${renamed}`) && !text.includes(`/blog/${slug}`)));
  keep(await watch("slug", "/blog/sitemap.xml", (_status, text) => text.includes(`/blog/${renamed}`) && !text.includes(`/blog/${slug}`)));

  await warm(["/blog", `/blog/${renamed}`, "/blog/rss.xml", "/blog/sitemap.xml"]);
  await cms("PATCH", `/cms/api/posts/${id}`, { _status: "draft" });
  keep(await watch("unpublish", "/blog", (_status, text) => !text.includes(editedTitle) && !text.includes(`/blog/${renamed}`)));
  keep(await watch("unpublish", `/blog/${renamed}`, (status) => status === 404));
  keep(await watch("unpublish", "/blog/rss.xml", (_status, text) => !text.includes(editedTitle) && !text.includes(`/blog/${renamed}`)));
  keep(await watch("unpublish", "/blog/sitemap.xml", (_status, text) => !text.includes(`/blog/${renamed}`)));

  await cms("PATCH", `/cms/api/posts/${id}`, { _status: "published" });
  await warm(["/blog", `/blog/${renamed}`, "/blog/rss.xml", "/blog/sitemap.xml"]);
  await cms("DELETE", `/cms/api/posts/${id}`);
  keep(await watch("delete", "/blog", (_status, text) => !text.includes(editedTitle) && !text.includes(`/blog/${renamed}`)));
  keep(await watch("delete", `/blog/${renamed}`, (status) => status === 404));
  keep(await watch("delete", "/blog/rss.xml", (_status, text) => !text.includes(editedTitle)));
  keep(await watch("delete", "/blog/sitemap.xml", (_status, text) => !text.includes(`/blog/${renamed}`)));
} finally {
  if (content.pid) {
    try {
      process.kill(-content.pid, "SIGTERM");
    } catch {
      content.kill("SIGTERM");
    }
  }
  await new Promise<void>((resolve) => home.close(() => resolve()));
}

if (verdicts.some((verdict) => verdict !== "FRESH")) {
  process.exitCode = 1;
}
