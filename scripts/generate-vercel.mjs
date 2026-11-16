import { mkdirSync, writeFileSync } from "node:fs";
import { redirects, rewrites } from "./routes.mjs";

const config = {
  $schema: "https://openapi.vercel.sh/vercel.json",
  ignoreCommand: 'node "$(git rev-parse --show-toplevel)/scripts/vercel-ignore.mjs" apps/proxy',
  redirects,
  rewrites: rewrites(process.env),
};
const output = new URL("../apps/proxy/vercel.json", import.meta.url);
mkdirSync(new URL(".", output), { recursive: true });
writeFileSync(output, `${JSON.stringify(config, null, 2)}\n`);
console.log("Wrote apps/proxy/vercel.json");
