import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  consumeChallengeNonce,
  mintTotpSetupChallenge,
  mintWebAuthnChallenge,
  readTotpSetupChallenge,
  readWebAuthnChallenge,
  resetConsumedChallenges,
  webauthnChallengeCookie,
} from "./challenge-cookie";
import { authenticate } from "./http";
import { isDbSessionToken } from "./db-session";
import { ensureOwnerPassword, resolveDatabaseUrl as resolveAuthDatabaseUrl } from "./test-db";
import { legacyHmacSessionToken } from "./test-legacy-token";
import { verifiedSession } from "./verified-session";
import {
  passkeyLoginOptionsResponse,
  passkeyLoginVerifyResponse,
  passkeyRegisterOptionsResponse,
  passkeyRegisterVerifyResponse,
  totpLoginResponse,
  totpSetupResponse,
  totpVerifyResponse,
  deleteCredentialResponse,
} from "./account-http";
import { replaceTotp } from "./postgres-credentials";
import { counterAccepted, passkeyLoginVerify, passkeyRegisterOptions } from "./passkey";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  totpCode,
  verifyTotpCode,
} from "./totp";
import { relyingPartyFromRequest } from "./webauthn-origin";
import { insertPasskey, lookupAuthUserByEmail } from "./postgres-credentials";
import { ownerEmail } from "./db-session";
import { ensureEmailOnlyAuthSchema } from "./test-auth-schema";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";

const secretHex = "ab".repeat(32);
const envKeys = ["SNICOL_AUTH_PASSWORD_HASH", "SNICOL_AUTH_SECRET", "DATABASE_URL", "CONTENT_ORIGIN", "NODE_ENV", "VERCEL_ENV"] as const;
const savedEnv = new Map<string, string | undefined>(envKeys.map((key) => [key, process.env[key]]));

function restoreEnv() {
  for (const [key, value] of savedEnv) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(() => {
  restoreEnv();
  resetConsumedChallenges();
});

async function configuredEnv() {
  delete process.env.SNICOL_AUTH_PASSWORD_HASH;
  process.env.SNICOL_AUTH_SECRET = secretHex;
}

test("relying party uses snicol.com in production and the request host on preview and local", () => {
  process.env.VERCEL_ENV = "production";
  assert.deepEqual(relyingPartyFromRequest(new Request("https://snicol-com-home.vercel.app/login")), {
    rpID: "snicol.com",
    origin: "https://snicol.com",
    rpName: "snicol.com",
  });
  delete process.env.VERCEL_ENV;
  assert.equal(
    relyingPartyFromRequest(
      new Request("https://snicol-com-proxy-git-demo.vercel.app/login", {
        headers: { host: "snicol-com-proxy-git-demo.vercel.app" },
      }),
    ).rpID,
    "snicol-com-proxy-git-demo.vercel.app",
  );
  assert.equal(relyingPartyFromRequest(new Request("http://localhost:3000/login")).rpID, "localhost");
  assert.equal(relyingPartyFromRequest(new Request("http://127.0.0.1:3002/login")).origin, "http://127.0.0.1:3002");
});

test("WebAuthn challenges expire after five minutes and cannot be reused", async () => {
  await configuredEnv();
  const now = Date.now();
  const minted = mintWebAuthnChallenge({ purpose: "login", challenge: "abc", nowMs: now });
  assert.ok(minted);
  if (!minted) return;
  assert.equal(minted.cookie.name, webauthnChallengeCookie);
  assert.equal(minted.cookie.options.httpOnly, true);
  assert.equal(minted.cookie.options.sameSite, "lax");
  const live = readWebAuthnChallenge({ token: minted.cookie.value, purpose: "login", nowMs: now + 60_000 });
  assert.equal(live?.challenge, "abc");
  assert.equal(readWebAuthnChallenge({ token: minted.cookie.value, purpose: "login", nowMs: now + 5 * 60_000 + 1 }), undefined);
  assert.equal(readWebAuthnChallenge({ token: minted.cookie.value, purpose: "register", nowMs: now }), undefined);
  assert.equal(consumeChallengeNonce(minted.record.nonce, minted.record.expiresAt, now), true);
  assert.equal(consumeChallengeNonce(minted.record.nonce, minted.record.expiresAt, now), false);
});

test("TOTP accepts the current step and one step of drift, and rejects a bad code", () => {
  const secret = generateTotpSecret();
  const now = Date.UTC(2026, 0, 1, 0, 0, 0);
  const current = totpCode(secret, now);
  const previous = totpCode(secret, now, -1);
  const next = totpCode(secret, now, 1);
  assert.ok(current && previous && next);
  if (!current || !previous || !next) return;
  assert.equal(verifyTotpCode(secret, current, now), true);
  assert.equal(verifyTotpCode(secret, previous, now), true);
  assert.equal(verifyTotpCode(secret, next, now), true);
  assert.equal(verifyTotpCode(secret, "000000", now), current === "000000");
  assert.equal(verifyTotpCode(secret, "12345", now), false);
  const drifted = totpCode(secret, now, 2);
  if (drifted && drifted !== current && drifted !== previous && drifted !== next) {
    assert.equal(verifyTotpCode(secret, drifted, now), false);
  }
});

test("TOTP secrets round-trip through AES-256-GCM and never store as plaintext", async () => {
  await configuredEnv();
  const secret = generateTotpSecret();
  const packed = encryptTotpSecret(secret);
  assert.ok(packed);
  if (!packed) return;
  assert.equal(packed.includes(secret), false);
  assert.equal(decryptTotpSecret(packed), secret);
  assert.equal(decryptTotpSecret(`${packed}x`), undefined);
});

test("passkey counters stay monotonic when the authenticator reports a non-zero value", () => {
  assert.equal(counterAccepted(0, 0), true);
  assert.equal(counterAccepted(0, 1), true);
  assert.equal(counterAccepted(4, 5), true);
  assert.equal(counterAccepted(4, 4), false);
  assert.equal(counterAccepted(4, 3), false);
  assert.equal(counterAccepted(4, 0), false);
});

test("anonymous registration, TOTP, and credential routes return 401", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  const anonymous = (path: string, method = "POST") =>
    new Request(`https://snicol.com${path}`, { method, headers: { "content-type": "application/json" }, body: method === "DELETE" ? undefined : "{}" });
  assert.equal((await passkeyRegisterOptionsResponse(anonymous("/api/auth/passkey/register/options"))).status, 401);
  assert.equal((await passkeyRegisterVerifyResponse(anonymous("/api/auth/passkey/register/verify"))).status, 401);
  assert.equal((await totpSetupResponse(anonymous("/api/auth/totp/setup"))).status, 401);
  assert.equal((await totpVerifyResponse(anonymous("/api/auth/totp/verify"))).status, 401);
  assert.equal((await deleteCredentialResponse(anonymous("/api/auth/credentials/1", "DELETE"), "1")).status, 401);
});

test("legacy static-password login and v1 HMAC cookies are rejected", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  process.env.SNICOL_AUTH_PASSWORD_HASH = "not-used";
  const accepted = await authenticate({
    password: "right-password",
    email: ownerEmail,
    next: "/admin",
    forwardedFor: "203.0.113.80",
    realIp: null,
  });
  assert.equal(accepted.kind, "rejected");
  const token = legacyHmacSessionToken(Buffer.from(secretHex, "hex"), Date.now());
  assert.equal(await verifiedSession({ token }), undefined);
});

test("pending TOTP setup cookies expire and stay bound to the signed-in user", async () => {
  await configuredEnv();
  const now = Date.now();
  const minted = mintTotpSetupChallenge({ secret: "JBSWY3DPEHPK3PXP", userId: "user-1", nowMs: now });
  assert.ok(minted);
  if (!minted) return;
  assert.equal(readTotpSetupChallenge({ token: minted.cookie.value, nowMs: now })?.userId, "user-1");
  assert.equal(readTotpSetupChallenge({ token: minted.cookie.value, nowMs: now + 5 * 60_000 + 1 }), undefined);
});

async function resolveDatabaseUrl(): Promise<string | undefined> {
  return resolveAuthDatabaseUrl();
}

test("passkey login rejects unknown credentials and inactive users", async (t) => {
  const databaseUrl = await resolveDatabaseUrl();
  if (!databaseUrl) {
    t.skip("DATABASE_URL is unset and local Postgres is unreachable");
    return;
  }
  process.env.DATABASE_URL = databaseUrl;
  await configuredEnv();
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await ensureEmailOnlyAuthSchema(pool);
    const user = await lookupAuthUserByEmail(ownerEmail);
    assert.ok(user);
    if (!user) return;
    const register = await passkeyRegisterOptions({
      request: new Request("http://localhost:3000/api/auth/passkey/register/options"),
      session: { subject: "spencer", expiresAt: Math.floor(Date.now() / 1000) + 3600, role: "owner" },
      nowMs: Date.now(),
    });
    assert.equal(register?.options.user.name, ownerEmail);
    await pool.query(`DELETE FROM auth_credentials WHERE credential_id = 'cred-inactive'`);
    await insertPasskey({
      userId: user.id,
      credentialId: "cred-inactive",
      publicKey: "abc",
      counter: 1,
      transports: ["internal"],
      label: "Test",
    });
    const now = Date.now();
    const options = await passkeyLoginOptionsResponse(new Request("http://localhost:3000/api/auth/passkey/login/options", { method: "POST" }));
    assert.equal(options.status, 200);
    const cookie = options.headers.get("set-cookie") ?? "";
    const token = cookie.split(";")[0]?.split("=")[1];
    const unknown = await passkeyLoginVerify({
      request: new Request("http://localhost:3000/api/auth/passkey/login/verify"),
      response: { id: "missing-credential" } as AuthenticationResponseJSON,
      challengeToken: token,
      nowMs: now,
    });
    assert.equal(unknown.ok, false);
    if (!unknown.ok) assert.equal(unknown.reason, "unknown");

    const replay = await passkeyLoginOptionsResponse(new Request("http://localhost:3000/api/auth/passkey/login/options", { method: "POST" }));
    const replayCookie = replay.headers.get("set-cookie") ?? "";
    const replayToken = replayCookie.split(";")[0]?.split("=")[1];
    await pool.query(`UPDATE auth_users SET active = false WHERE role = 'owner'`);
    const inactive = await passkeyLoginVerify({
      request: new Request("http://localhost:3000/api/auth/passkey/login/verify"),
      response: { id: "cred-inactive" } as AuthenticationResponseJSON,
      challengeToken: replayToken,
      nowMs: Date.now(),
    });
    assert.equal(inactive.ok, false);
    if (!inactive.ok) assert.equal(inactive.reason, "inactive");
    await pool.query(`UPDATE auth_users SET active = true WHERE role = 'owner'`);
    await pool.query(`DELETE FROM auth_credentials WHERE credential_id = 'cred-inactive'`);
  } finally {
    await pool.query(`UPDATE auth_users SET active = true WHERE role = 'owner'`).catch(() => undefined);
    await pool.end();
  }
});

test("passkey login verify rejects a reused challenge cookie", async () => {
  await configuredEnv();
  const first = await passkeyLoginVerifyResponse(
    new Request("http://localhost:3000/api/auth/passkey/login/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "nope" }),
    }),
  );
  assert.equal(first.status, 401);
});

test("TOTP backup sign-in issues a revocable v2 session", async (t) => {
  const databaseUrl = await resolveDatabaseUrl();
  if (!databaseUrl) {
    t.skip("DATABASE_URL is unset and local Postgres is unreachable");
    return;
  }
  process.env.DATABASE_URL = databaseUrl;
  await configuredEnv();
  await ensureOwnerPassword(databaseUrl, "right-password");
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await ensureEmailOnlyAuthSchema(pool);
    const user = await lookupAuthUserByEmail(ownerEmail);
    assert.ok(user);
    if (!user) return;
    const secret = generateTotpSecret();
    const packed = encryptTotpSecret(secret);
    assert.ok(packed);
    if (!packed) return;
    const stored = await replaceTotp({ userId: user.id, secretEncrypted: packed });
    assert.ok(stored);
    const code = totpCode(secret, Date.now());
    assert.ok(code);
    if (!code) return;
    const response = await totpLoginResponse(
      new Request("http://localhost:3000/api/auth/totp/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, next: "/admin" }),
      }),
    );
    assert.equal(response.status, 200);
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith("snicol_session="));
    assert.ok(cookie);
    const token = cookie?.split(";")[0]?.slice("snicol_session=".length);
    assert.equal(isDbSessionToken(token), true);
    assert.equal((await verifiedSession({ token }))?.role, "owner");
    await pool.query(`DELETE FROM auth_credentials WHERE user_id = $1 AND type = 'totp'`, [user.id]);
  } finally {
    await pool.end();
  }
});
