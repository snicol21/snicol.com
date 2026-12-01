#!/usr/bin/env node
import { run } from "./cli.ts";

const code = await run({
  argv: process.argv.slice(2),
  env: process.env,
  fetch: globalThis.fetch,
  stderr: (text) => {
    process.stderr.write(text);
  },
  stdout: (text) => {
    process.stdout.write(text);
  },
});

process.exit(code);
