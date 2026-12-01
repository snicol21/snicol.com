#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { argv, env, exit, stderr, stdin, stdout } from "node:process";
import { run } from "./cli.ts";

function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stdin.on("data", (chunk: Buffer | string) => {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    });
    stdin.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    stdin.on("error", reject);
  });
}

const code = await run({
  argv: argv.slice(2),
  env,
  fetch: globalThis.fetch,
  readFile: (path) => readFile(path, "utf8"),
  stderr: (text) => {
    stderr.write(text);
  },
  stdin: {
    isTTY: stdin.isTTY === true,
    read: readStdin,
  },
  stdout: (text) => {
    stdout.write(text);
  },
});

exit(code);
