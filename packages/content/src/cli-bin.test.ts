import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { lexicalFromText } from "./cli.ts";

const bin = fileURLToPath(new URL("./bin.ts", import.meta.url));
const token = "sk_live_exampletokenvalue0001";

type Finished = {
  readonly status: number | null;
  readonly stderr: string;
  readonly stdout: string;
  readonly timedOut: boolean;
};

function spawnCli(input: {
  readonly args: readonly string[];
  readonly env?: NodeJS.ProcessEnv;
  readonly leaveStdinOpen?: boolean;
  readonly stdin?: string;
}): Promise<Finished> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [bin, ...input.args], {
      env: { PATH: process.env.PATH ?? "", ...input.env },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (result: Finished) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({ status: null, stderr, stdout, timedOut: true });
    }, 1500);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("close", (status) => {
      finish({ status, stderr, stdout, timedOut: false });
    });
    if (!input.leaveStdinOpen) child.stdin.end(input.stdin ?? "");
  });
}

function listen(handler: (req: IncomingMessage, res: ServerResponse) => void): Promise<{ readonly url: string; close: () => Promise<void> }> {
  const server = createServer(handler);
  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (typeof address !== "object" || address === null) {
        reject(new Error("test server did not bind"));
        return;
      }
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

test("the bin reads stdin and --file, prints --json, and uses the exit codes", async () => {
  const seen: { method?: string; body?: unknown }[] = [];
  const server = await listen((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const body: unknown = raw.length === 0 ? undefined : JSON.parse(raw);
      seen.push({ method: req.method, body });
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (url.pathname.startsWith("/denied/")) {
        res.writeHead(403, { "content-type": "application/json" });
        res.end(JSON.stringify({ errors: [{ message: "You are not allowed to perform this action." }] }));
        return;
      }
      if (url.pathname.startsWith("/missing/")) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ errors: [{ message: "down" }] }));
        return;
      }
      if (url.pathname.startsWith("/odd/")) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ docs: { not: "a list" } }));
        return;
      }
      const text = typeof body === "object" && body !== null && "content" in body ? textOf(body.content) : "Listed.";
      const doc = {
        content: lexicalFromText(text),
        excerpt: "Why queues grow.",
        id: 4,
        slug: "queueing-theory",
        title: "Queueing theory",
      };
      if (req.method === "GET") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ docs: [doc] }));
        return;
      }
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ doc }));
    });
  });

  try {
    const base = { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: server.url };
    const piped = await spawnCli({
      args: ["blog", "create", "--title", "Queueing theory", "--slug", "queueing-theory", "--excerpt", "Why queues grow.", "--body", "-"],
      env: base,
      stdin: "From the pipe.\n",
    });
    assert.equal(piped.timedOut, false);
    assert.equal(piped.status, 0);
    assert.equal(textOf(seen[0]?.body && typeof seen[0].body === "object" && "content" in seen[0].body ? seen[0].body.content : undefined), "From the pipe.\n");
    const created: unknown = JSON.parse(piped.stdout);
    assert.equal(typeof created === "object" && created !== null && "body" in created && created.body, "From the pipe.\n");
    assert.equal(piped.stderr, "");

    const dir = await mkdtemp(join(tmpdir(), "snicol-cli-"));
    const path = join(dir, "post.txt");
    await writeFile(path, "From a file.");
    const filed = await spawnCli({
      args: ["blog", "create", "--json", "--title", "Queueing theory", "--slug", "queueing-theory", "--excerpt", "Why queues grow.", "--file", path],
      env: base,
    });
    assert.equal(filed.status, 0);
    assert.equal(filed.stderr, "");
    const filedDoc = oneJson(filed.stdout);
    assert.equal(typeof filedDoc === "object" && filedDoc !== null && "body" in filedDoc && filedDoc.body, "From a file.");

    const conflict = await spawnCli({
      args: ["blog", "create", "--title", "Queueing theory", "--slug", "queueing-theory", "--excerpt", "Why queues grow.", "--body", "Typed.", "--file", path],
      env: base,
    });
    assert.equal(conflict.status, 2);
    assert.equal(conflict.stdout, "");
    assert.match(conflict.stderr, /--body and --file cannot be used together/);

    const usage = await spawnCli({
      args: ["blog", "create", "--json", "--slug", "queueing-theory"],
      env: base,
      leaveStdinOpen: true,
    });
    assert.equal(usage.timedOut, false);
    assert.equal(usage.status, 2);
    assert.equal(usage.stdout, "");
    assert.deepEqual(oneJson(usage.stderr), {
      error: { code: "usage", message: "blog create needs --title, --excerpt", status: null },
    });
    assert.doesNotMatch(usage.stderr, /enter|password|\?/i);

    const auth = await spawnCli({ args: ["blog", "list", "--json"], env: { SNICOL_CONTENT_URL: server.url } });
    assert.equal(auth.status, 3);
    assert.equal(oneJson(auth.stderr) && errorCode(auth.stderr), "auth");

    const forbidden = await spawnCli({
      args: ["journal", "list", "--json"],
      env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: `${server.url}/denied` },
    });
    assert.equal(forbidden.status, 3);
    assert.deepEqual(oneJson(forbidden.stderr), {
      error: { code: "auth", message: "403 You are not allowed to perform this action.", status: 403 },
    });

    const api = await spawnCli({
      args: ["blog", "list", "--json"],
      env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: `${server.url}/missing` },
    });
    assert.equal(api.status, 4);
    assert.equal(errorCode(api.stderr), "api");

    const internal = await spawnCli({
      args: ["note", "list", "--json"],
      env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: `${server.url}/odd` },
    });
    assert.equal(internal.status, 1);
    assert.equal(errorCode(internal.stderr), "internal");

    const offline = await spawnCli({
      args: ["blog", "list"],
      env: { SNICOL_CONTENT_TOKEN: token, SNICOL_CONTENT_URL: "http://127.0.0.1:9" },
    });
    assert.equal(offline.status, 4);
    assert.match(offline.stderr, /^snicol: could not reach http:\/\/127\.0\.0\.1:9\n$/);
    assert.equal(offline.stdout, "");
  } finally {
    await server.close();
  }
});

function textOf(value: unknown): string {
  if (typeof value !== "object" || value === null || !("root" in value)) return "";
  const { root } = value;
  if (typeof root !== "object" || root === null || !("children" in root) || !Array.isArray(root.children)) return "";
  return root.children
    .map((node: unknown) => {
      if (typeof node !== "object" || node === null || !("children" in node) || !Array.isArray(node.children)) return "";
      const first = node.children[0];
      return typeof first === "object" && first !== null && "text" in first && typeof first.text === "string" ? first.text : "";
    })
    .join("\n\n");
}

function oneJson(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  assert.equal(`${JSON.stringify(parsed, null, 2)}\n`, text);
  return parsed;
}

function errorCode(text: string): string {
  const parsed = oneJson(text);
  assert.equal(typeof parsed, "object");
  assert.notEqual(parsed, null);
  if (typeof parsed !== "object" || parsed === null || !("error" in parsed)) throw new Error("stderr is not an error document");
  const { error } = parsed;
  assert.equal(typeof error, "object");
  assert.notEqual(error, null);
  if (typeof error !== "object" || error === null || !("code" in error) || typeof error.code !== "string") throw new Error("error has no code");
  return error.code;
}
