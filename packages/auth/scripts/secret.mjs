import { randomBytes } from "node:crypto";
import { stderr, stdout } from "node:process";

stderr.write("Set SNICOL_AUTH_SECRET to this value.\n");
stdout.write(`${randomBytes(32).toString("hex")}\n`);
