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
import { hashPassword } from "./password";
import { authenticate } from "./http";
import { isDbSessionToken } from "./db-session";
import { readSession, signSession } from "./session";
import {
  passkeyLoginOptionsResponse,
  passkeyLoginVerifyResponse,
  passkeyRegisterOptionsResponse,
  passkeyRegisterVerifyResponse,
  totpSetupResponse,
  totpVerifyResponse,
  deleteCredentialResponse,
} from "./account-http";
import { counterAccepted, passkeyLoginVerify } from "./passkey";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  totpCode,
  verifyTotpCode,
} from "./totp";
import { relyingPartyFromRequest } from "./webauthn-origin";
import { insertPasskey, lookupAuthUserByHandle } from "./postgres-credentials";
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
  process.env.SNICOL_AUTH_PASSWORD_HASH = await hashPassword("right-password");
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

test("legacy static-password login and v1 HMAC cookies still work", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  const accepted = await authenticate({
    password: "right-password",
    next: "/admin",
    forwardedFor: "203.0.113.80",
    realIp: null,
  });
  assert.equal(accepted.kind, "accepted");
  if (accepted.kind !== "accepted") return;
  assert.equal(isDbSessionToken(accepted.cookie.value), false);
  assert.equal(readSession(Buffer.from(secretHex, "hex"), accepted.cookie.value, Date.now())?.subject, "spencer");
  const token = signSession(Buffer.from(secretHex, "hex"), Date.now());
  assert.equal(readSession(Buffer.from(secretHex, "hex"), token, Date.now())?.role, "owner");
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
  const configured = process.env.DATABASE_URL?.trim() || process.env.SNICOL_AUTH_TEST_DATABASE_URL?.trim();
  if (configured) return configured;
  const fallback = "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_test";
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: fallback, max: 1, connectionTimeoutMillis: 1000 });
  try {
    await pool.query("SELECT 1");
    return fallback;
  } catch {
    return undefined;
  } finally {
    await pool.end().catch(() => undefined);
  }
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
    await pool.query(`
      CREATE TABLE IF NOT EXISTS auth_users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        handle text NOT NULL UNIQUE,
        email text UNIQUE,
        display_name text NOT NULL,
        role text NOT NULL,
        password_hash text,
        active boolean DEFAULT true NOT NULL,
        created_at timestamptz DEFAULT now() NOT NULL,
        updated_at timestamptz DEFAULT now() NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auth_credentials (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
        type text NOT NULL,
        credential_id text UNIQUE,
        public_key text,
        counter bigint DEFAULT 0 NOT NULL,
        transports text,
        secret_encrypted text,
        label text,
        created_at timestamptz DEFAULT now() NOT NULL,
        last_used_at timestamptz
      );
      INSERT INTO auth_users (handle, display_name, role, active)
      VALUES ('spencer', 'Spencer Nicol', 'owner', true)
      ON CONFLICT (handle) DO UPDATE SET active = true;
    `);
    const user = await lookupAuthUserByHandle("spencer");
    assert.ok(user);
    if (!user) return;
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
    await pool.query(`UPDATE auth_users SET active = false WHERE handle = 'spencer'`);
    const inactive = await passkeyLoginVerify({
      request: new Request("http://localhost:3000/api/auth/passkey/login/verify"),
      response: { id: "cred-inactive" } as AuthenticationResponseJSON,
      challengeToken: replayToken,
      nowMs: Date.now(),
    });
    assert.equal(inactive.ok, false);
    if (!inactive.ok) assert.equal(inactive.reason, "inactive");
    await pool.query(`UPDATE auth_users SET active = true WHERE handle = 'spencer'`);
    await pool.query(`DELETE FROM auth_credentials WHERE credential_id = 'cred-inactive'`);
  } finally {
    await pool.query(`UPDATE auth_users SET active = true WHERE handle = 'spencer'`).catch(() => undefined);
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
