import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { afterEach, test } from "node:test";
import { NextRequest } from "next/server";
import { readAuthConfig } from "./config";
import { authenticate, failureDelayMs, logoutResponse } from "./http";
import { sessionGate, verifiedSessionGate } from "./gate";
import { loginView, signedInDestination } from "./login-view";
import { sessionStatusResponse } from "./session-status";
import { safeNextPath } from "./next-path";
import { hashPassword, verifyPassword } from "./password";
import { protectPrefixes } from "./proxy";
import {
  readSession,
  serializeSessionCookie,
  sessionCookieName,
  sessionMaxAgeSeconds,
  signSession,
} from "./session";
import { verifiedSession } from "./verified-session";

const envKeys = ["SNICOL_AUTH_PASSWORD_HASH", "SNICOL_AUTH_SECRET", "SNICOL_AUTH_COOKIE_DOMAIN", "NODE_ENV", "VERCEL_ENV"] as const;
const savedEnv = new Map<string, string | undefined>(envKeys.map((key) => [key, process.env[key]]));

function restoreEnv() {
  for (const [key, value] of savedEnv) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(() => {
  restoreEnv();
});

const secretHex = "ab".repeat(32);

async function configuredEnv(domain?: string) {
  process.env.SNICOL_AUTH_PASSWORD_HASH = await hashPassword("right-password");
  process.env.SNICOL_AUTH_SECRET = secretHex;
  if (domain) process.env.SNICOL_AUTH_COOKIE_DOMAIN = domain;
  else delete process.env.SNICOL_AUTH_COOKIE_DOMAIN;
}

function clearAuthEnv() {
  delete process.env.SNICOL_AUTH_PASSWORD_HASH;
  delete process.env.SNICOL_AUTH_SECRET;
  delete process.env.SNICOL_AUTH_COOKIE_DOMAIN;
}

test("verifyPassword accepts the right password and rejects a wrong one", async () => {
  const encoded = await hashPassword("right-password");
  const hash = readHash(encoded);
  assert.equal(await verifyPassword("right-password", hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});

test("a tampered or expired session cookie is rejected", async () => {
  await configuredEnv();
  const config = readAuthConfig();
  assert.equal(config.ok, true);
  if (!config.ok) return;
  const now = Date.now();
  const token = signSession(config.config.secret, now);
  assert.equal(readSession(config.config.secret, token, now)?.subject, "spencer");

  const [payload, mac] = token.split(".");
  assert.ok(payload && mac);
  const flipped = (mac.startsWith("A") ? "B" : "A") + mac.slice(1);
  assert.equal(readSession(config.config.secret, `${payload}.${flipped}`, now), undefined);
  assert.equal(readSession(config.config.secret, `${payload}${payload}.${mac}`, now), undefined);

  const expired = signSession(config.config.secret, now - (sessionMaxAgeSeconds + 60) * 1000);
  assert.equal(readSession(config.config.secret, expired, now), undefined);
});

test("missing or invalid auth env fails closed and grants no session", async () => {
  clearAuthEnv();
  const missing = await authenticate({
    password: "right-password",
    next: "/admin",
    forwardedFor: "203.0.113.10",
    realIp: null,
  });
  assert.equal(missing.kind, "unconfigured");
  assert.equal("cookie" in missing, false);

  process.env.SNICOL_AUTH_PASSWORD_HASH = "not-a-hash";
  process.env.SNICOL_AUTH_SECRET = secretHex;
  const invalid = await authenticate({
    password: "right-password",
    next: "/admin",
    forwardedFor: "203.0.113.11",
    realIp: null,
  });
  assert.equal(invalid.kind, "unconfigured");
  assert.equal(loginView({}).status, "unconfigured");

  delete process.env.SNICOL_AUTH_SECRET;
  const request = new NextRequest("http://localhost/admin");
  const response = await protectPrefixes(request, ["/admin"]);
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), "http://localhost/login?next=%2Fadmin");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});

test("open redirect next values fall back to /admin", () => {
  assert.equal(safeNextPath("/admin"), "/admin");
  assert.equal(safeNextPath("/admin/notes?tab=1"), "/admin/notes?tab=1");
  assert.equal(safeNextPath("/resume"), "/resume");
  for (const value of [
    "https://evil.example/admin",
    "http://evil.example",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "/admin\r\nSet-Cookie: a=b",
    "https://snicol.com/admin",
    " /admin",
    "%2F%2Fevil.example",
    "/%2f%2fevil.example",
    "/%5cevil.example",
    null,
    "",
  ]) {
    assert.equal(safeNextPath(value), "/admin", `rejected ${value}`);
  }
});

test("/admin without a session redirects to /login", async () => {
  await configuredEnv();
  const unsigned = await sessionGate({
    pathname: "/admin",
    token: undefined,
    nowMs: Date.now(),
    prefixes: ["/admin"],
  });
  assert.deepEqual(unsigned, { kind: "redirect", location: "/login?next=%2Fadmin" });

  const nested = await protectPrefixes(new NextRequest("http://localhost/admin/notes"), ["/admin"]);
  assert.equal(nested.status, 307);
  assert.equal(nested.headers.get("location"), "http://localhost/login?next=%2Fadmin%2Fnotes");
  assert.equal(nested.headers.get("cache-control"), "private, no-store");

  const outside = await protectPrefixes(new NextRequest("http://localhost/administrator"), ["/admin"]);
  assert.equal(outside.status, 200);
  assert.equal(outside.headers.get("location"), null);
});

test("a wrong password is delayed and does not set a cookie, and the right password does", async () => {
  await configuredEnv(".snicol.com");
  const started = Date.now();
  const rejected = await authenticate({
    password: "wrong-password",
    next: "https://evil.example",
    forwardedFor: "203.0.113.20",
    realIp: null,
  });
  assert.ok(Date.now() - started >= failureDelayMs - 30);
  assert.equal(rejected.kind, "rejected");
  if (rejected.kind !== "rejected") return;
  assert.equal(rejected.location, "/login?error=invalid&next=%2Fadmin");

  const accepted = await authenticate({
    password: "right-password",
    next: "/resume",
    forwardedFor: "203.0.113.20",
    realIp: null,
  });
  assert.equal(accepted.kind, "accepted");
  if (accepted.kind !== "accepted") return;
  assert.equal(accepted.location, "/resume");
  assert.equal(accepted.cookie.options.httpOnly, true);
  assert.equal(accepted.cookie.options.sameSite, "lax");
  assert.equal(accepted.cookie.options.path, "/");
  assert.equal(accepted.cookie.options.maxAge, sessionMaxAgeSeconds);
  assert.equal(accepted.cookie.options.domain, ".snicol.com");
  assert.equal(accepted.cookie.options.secure, false);

  process.env.NODE_ENV = "production";
  const production = await authenticate({
    password: "right-password",
    next: "/admin",
    forwardedFor: "203.0.113.21",
    realIp: null,
  });
  assert.equal(production.kind, "accepted");
  if (production.kind !== "accepted") return;
  assert.equal(production.cookie.options.secure, true);
  assert.match(serializeSessionCookie(production.cookie), /Secure/);
  assert.match(serializeSessionCookie(production.cookie), /HttpOnly/);
  assert.match(serializeSessionCookie(production.cookie), /SameSite=Lax/);
});

test("eight failures from one address block the next attempt", async () => {
  await configuredEnv();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const result = await authenticate({
      password: "wrong-password",
      next: "/admin",
      forwardedFor: "203.0.113.30",
      realIp: null,
      nowMs: 1_000_000 + attempt,
    });
    assert.equal(result.kind, "rejected");
  }
  const blocked = await authenticate({
    password: "right-password",
    next: "/admin",
    forwardedFor: "203.0.113.30",
    realIp: null,
    nowMs: 1_000_100,
  });
  assert.equal(blocked.kind, "rejected");
});

test("a preview cookie stays host-only and production still sends the configured domain", async () => {
  await configuredEnv(".snicol.com");
  process.env.NODE_ENV = "production";
  process.env.VERCEL_ENV = "production";
  const production = await authenticate({
    password: "right-password",
    next: "/cms",
    forwardedFor: "203.0.113.40",
    realIp: null,
  });
  assert.equal(production.kind, "accepted");
  if (production.kind !== "accepted") return;
  assert.equal(production.cookie.options.domain, ".snicol.com");
  assert.match(serializeSessionCookie(production.cookie), /Domain=\.snicol\.com/);
  assert.match(serializeSessionCookie(production.cookie), /Secure/);

  process.env.VERCEL_ENV = "preview";
  const preview = await authenticate({
    password: "right-password",
    next: "/cms",
    forwardedFor: "203.0.113.41",
    realIp: null,
  });
  assert.equal(preview.kind, "accepted");
  if (preview.kind !== "accepted") return;
  assert.equal(preview.cookie.options.domain, undefined);
  assert.equal(preview.cookie.options.secure, true);
  assert.doesNotMatch(serializeSessionCookie(preview.cookie), /Domain=/);
  const cleared = await logoutResponse(new Request("https://preview.example/logout", { method: "POST" }));
  const clearedCookie = cleared.headers.getSetCookie().find((cookie) => cookie.startsWith(`${sessionCookieName}=`));
  assert.ok(clearedCookie);
  assert.doesNotMatch(clearedCookie, /Domain=/);
});

test("logout clears the cookie and returns to /login", async () => {
  process.env.NODE_ENV = "production";
  process.env.SNICOL_AUTH_COOKIE_DOMAIN = ".snicol.com";
  const response = await logoutResponse(new Request("https://snicol.com/logout", { method: "POST" }));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "/login");
  const cookies = response.headers.getSetCookie();
  const site = cookies.find((cookie) => cookie.startsWith(`${sessionCookieName}=`));
  const payload = cookies.find((cookie) => cookie.startsWith("payload-token="));
  assert.ok(site, cookies.join("\n"));
  assert.match(site, new RegExp(`^${sessionCookieName}=;`));
  assert.match(site, /Max-Age=0/);
  assert.match(site, /HttpOnly/);
  assert.match(site, /Secure/);
  assert.match(site, /SameSite=Lax/);
  assert.match(site, /Path=\//);
  assert.match(site, /Domain=\.snicol\.com/);
  assert.ok(payload, cookies.join("\n"));
  assert.match(payload, /^payload-token=;/);
  assert.match(payload, /Max-Age=0/);
  assert.match(payload, /HttpOnly/);
  assert.match(payload, /Secure/);
  assert.match(payload, /SameSite=Lax/);
  assert.match(payload, /Path=\//);
  assert.match(payload, /Domain=\.snicol\.com/);
  assert.equal(
    cookies.some((cookie) => cookie.startsWith("payload-token=") && !cookie.includes("Domain=")),
    true,
  );
});

test("GET /api/session reports only signedIn and does not store the response", async () => {
  await configuredEnv();
  const config = readAuthConfig();
  assert.equal(config.ok, true);
  if (!config.ok) return;
  const now = Date.now();
  const token = signSession(config.config.secret, now);
  const { GET } = await import("../../../apps/home/src/app/api/session/route");

  async function status(cookie: string | undefined) {
    const headers = new Headers();
    if (cookie) headers.set("cookie", cookie);
    const response = await GET(new Request("https://snicol.com/api/session", { headers }));
    const text = await response.text();
    return { response, text };
  }

  const valid = await status(`${sessionCookieName}=${token}`);
  assert.equal(valid.response.status, 200);
  assert.equal(valid.response.headers.get("cache-control"), "private, no-store");
  assert.equal(valid.response.headers.get("vary"), "Cookie");
  assert.equal(valid.response.headers.get("set-cookie"), null);
  assert.equal(valid.text, '{"signedIn":true}');

  const direct = await sessionStatusResponse(new Request("https://snicol.com/api/session", {
    headers: { cookie: `${sessionCookieName}=${token}` },
  }), now);
  assert.equal(await direct.text(), '{"signedIn":true}');

  const missing = await status(undefined);
  assert.equal(missing.response.status, 200);
  assert.equal(missing.response.headers.get("cache-control"), "private, no-store");
  assert.equal(missing.text, '{"signedIn":false}');

  const [payload, mac] = token.split(".");
  assert.ok(payload && mac);
  const flipped = (mac.startsWith("A") ? "B" : "A") + mac.slice(1);
  const tampered = await status(`${sessionCookieName}=${payload}.${flipped}; theme=dark`);
  assert.equal(tampered.response.status, 200);
  assert.equal(tampered.response.headers.get("cache-control"), "private, no-store");
  assert.equal(tampered.text, '{"signedIn":false}');
  assert.equal(tampered.text.includes(token), false);
  assert.equal(tampered.text.includes("spencer"), false);

  clearAuthEnv();
  const unconfigured = await status(`${sessionCookieName}=${token}`);
  assert.equal(unconfigured.text, '{"signedIn":false}');
  assert.equal(unconfigured.response.headers.get("cache-control"), "private, no-store");
});

test("a signed-in visit to /login redirects to a safe next path", () => {
  assert.equal(signedInDestination({}, true), "/admin");
  assert.equal(signedInDestination({ next: "/cms" }, true), "/cms");
  assert.equal(signedInDestination({ next: "/resume" }, true), "/resume");
  assert.equal(signedInDestination({ next: "/admin/notes?tab=1" }, true), "/admin/notes?tab=1");
  assert.equal(signedInDestination({ next: ["/portfolio"] }, true), "/portfolio");
  assert.equal(signedInDestination({ next: "//evil.example" }, true), "/admin");
  assert.equal(signedInDestination({ next: "https://evil.example/admin" }, true), "/admin");
  assert.equal(signedInDestination({ next: "/login" }, true), "/admin");
  assert.equal(signedInDestination({ next: "/login?next=%2Fresume" }, true), "/admin");
  assert.equal(signedInDestination({ next: "/resume" }, false), undefined);
  assert.equal(signedInDestination({ next: "//evil.example" }, false), undefined);
});

test("configured login view keeps a safe next path and shows an invalid password", async () => {
  await configuredEnv();
  assert.deepEqual(loginView({ next: "/resume" }), { status: "ready", nextPath: "/resume" });
  assert.deepEqual(loginView({ next: "//evil.example", error: "invalid" }), {
    status: "invalid",
    nextPath: "/admin",
  });
});

test("auth:hash prints a scrypt hash and does not print the password", () => {
  const script = fileURLToPath(new URL("../scripts/hash.mjs", import.meta.url));
  const password = "horse-battery-staple";
  const result = spawnSync(process.execPath, ["--import", "tsx", script], {
    input: `${password}\n${password}\n`,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.includes(password), false);
  assert.equal(result.stderr.includes(password), false);
  assert.match(result.stdout.trim(), /^snicol-scrypt-v1\$16384\$8\$1\$32\$/);
});

test("verifiedSession trusts the cookie with the secret alone", async () => {
  clearAuthEnv();
  process.env.SNICOL_AUTH_SECRET = secretHex;
  const now = Date.now();
  const secret = Buffer.from(secretHex, "hex");
  const token = signSession(secret, now);
  assert.equal((await verifiedSession({ token, nowMs: now }))?.subject, "spencer");
  assert.equal(
    (await verifiedSession({ cookieHeader: `theme=dark; ${sessionCookieName}=${token}; other=1`, nowMs: now }))?.subject,
    "spencer",
  );
  assert.equal(await verifiedSession({ cookieHeader: `snicol_session_extra=${token}`, nowMs: now }), undefined);
  const [payload, mac] = token.split(".");
  assert.ok(payload && mac);
  const flipped = (mac.startsWith("A") ? "B" : "A") + mac.slice(1);
  assert.equal(await verifiedSession({ token: `${payload}.${flipped}`, nowMs: now }), undefined);
  delete process.env.SNICOL_AUTH_SECRET;
  assert.equal(await verifiedSession({ token, nowMs: now }), undefined);
});

test("verifiedSessionGate allows a protected path only with a valid cookie", async () => {
  clearAuthEnv();
  process.env.SNICOL_AUTH_SECRET = secretHex;
  const now = Date.now();
  const token = signSession(Buffer.from(secretHex, "hex"), now);
  const prefixes = ["/cms", "/notes", "/journal"] as const;
  assert.deepEqual(await verifiedSessionGate({ pathname: "/blog", token: undefined, nowMs: now, prefixes }), {
    kind: "allow",
  });
  assert.deepEqual(await verifiedSessionGate({ pathname: "/cms", token: undefined, nowMs: now, prefixes }), {
    kind: "redirect",
    location: "/login?next=%2Fcms",
  });
  assert.deepEqual(await verifiedSessionGate({ pathname: "/cms", token, nowMs: now, prefixes }), { kind: "allow" });
  assert.deepEqual(await verifiedSessionGate({ pathname: "/notes/today", token: undefined, nowMs: now, prefixes }), {
    kind: "redirect",
    location: "/login?next=%2Fnotes%2Ftoday",
  });
  delete process.env.SNICOL_AUTH_SECRET;
  assert.deepEqual(await sessionGate({ pathname: "/cms", token, nowMs: now, prefixes }), {
    kind: "redirect",
    location: "/login?next=%2Fcms",
  });
});

function readHash(encoded: string) {
  process.env.SNICOL_AUTH_PASSWORD_HASH = encoded;
  process.env.SNICOL_AUTH_SECRET = secretHex;
  const config = readAuthConfig();
  if (!config.ok) throw new Error(config.reason);
  return config.config.passwordHash;
}
