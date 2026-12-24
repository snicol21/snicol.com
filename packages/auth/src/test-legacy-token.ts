import { createHmac } from "node:crypto";
import { sessionMaxAgeSeconds } from "./session";

/** Builds a retired v1 HMAC cookie so tests can assert it is rejected. */
export function legacyHmacSessionToken(secret: Uint8Array, nowMs: number): string {
  const exp = Math.floor(nowMs / 1000) + sessionMaxAgeSeconds;
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: "spencer", exp }), "utf8").toString("base64url");
  const mac = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}
