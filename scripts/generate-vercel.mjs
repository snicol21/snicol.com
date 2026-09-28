import { writeFileSync } from "node:fs";
import { rewrites } from "./routes.mjs";

const config = { $schema: "https://openapi.vercel.sh/vercel.json", rewrites: rewrites(process.env) };
writeFileSync(new URL("../vercel.json", import.meta.url), `${JSON.stringify(config, null, 2)}\n`);
console.log("Wrote vercel.json");
