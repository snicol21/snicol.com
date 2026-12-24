import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import {
  clearChallengeCookie,
  readTotpSetupChallenge,
  serializeChallengeCookie,
  totpSetupCookie,
  webauthnChallengeCookie,
  mintTotpSetupChallenge,
} from "./challenge-cookie";
import { readAuthConfig } from "./config";
import {
  storeDeleteCredential,
  storeListPasskeys,
  storeListSessions,
  storeLookupTotp,
  storeLookupUser,
  storeReplaceTotp,
  storeRevokeOtherSessions,
  storeTouchTotp,
} from "./credentials-store";
import { ownerEmail } from "./db-session";
import {
  clearSignInFailures,
  clientAddress,
  failureDelayMs,
  issueAcceptedSession,
  recordSignInFailure,
  signInDelay,
  signInLimited,
} from "./http";
import { safeNextPath } from "./next-path";
import { passkeyLoginOptions, passkeyLoginVerify, passkeyRegisterOptions, passkeyRegisterVerify } from "./passkey";
import { serializeSessionCookie, sessionCookieName, type Session } from "./session";
import { readAuthSession } from "./session-lookup";
import { decryptTotpSecret, encryptTotpSecret, generateTotpSecret, totpAuthUri, verifyTotpCode } from "./totp";
import { cookieValue } from "./verified-session";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};

function json(body: unknown, status = 200, cookies: readonly string[] = []): Response {
  const headers = new Headers(privateHeaders);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return Response.json(body, { status, headers });
}

function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function readJson(request: Request): Promise<Record<string, unknown> | undefined> {
  try {
    const value: unknown = await request.json();
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export async function sessionFromRequest(request: Request): Promise<Session | undefined> {
  const config = readAuthConfig();
  if (!config.ok) return undefined;
  return readAuthSession({
    token: cookieValue(request.headers.get("cookie"), sessionCookieName),
    nowMs: Date.now(),
  });
}

async function requireUser(session: Session) {
  if (session.userId) {
    const byId = await storeLookupUser({ userId: session.userId });
    if (byId?.active) return byId;
  }
  if (session.subject.includes("@")) {
    const byEmail = await storeLookupUser({ email: session.subject });
    if (byEmail?.active) return byEmail;
  }
  if (session.role === "owner" || session.subject === "spencer") {
    const owner = await storeLookupUser({ email: ownerEmail });
    return owner?.active ? owner : undefined;
  }
  return undefined;
}

function requestAddress(request: Request): string {
  return clientAddress(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
}

export async function passkeyRegisterOptionsResponse(request: Request): Promise<Response> {
  const session = await sessionFromRequest(request);
  if (!session) return unauthorized();
  const started = await passkeyRegisterOptions({ request, session, nowMs: Date.now() });
  if (!started) return json({ error: "unavailable" }, 503);
  return json(started.options, 200, [serializeChallengeCookie(started.cookie)]);
}

export async function passkeyRegisterVerifyResponse(request: Request): Promise<Response> {
  const session = await sessionFromRequest(request);
  if (!session) return unauthorized();
  const body = await readJson(request);
  if (!body) return json({ error: "invalid" }, 400, [serializeChallengeCookie(clearChallengeCookie(webauthnChallengeCookie))]);
  const result = await passkeyRegisterVerify({
    request,
    session,
    response: body as unknown as RegistrationResponseJSON,
    challengeToken: cookieValue(request.headers.get("cookie"), webauthnChallengeCookie),
    label: typeof body.label === "string" ? body.label : undefined,
    nowMs: Date.now(),
  });
  const clear = serializeChallengeCookie(clearChallengeCookie(webauthnChallengeCookie));
  if (!result.ok) return json({ error: result.reason }, 400, [clear]);
  return json({ ok: true, passkey: { id: result.passkey.id, label: result.passkey.label } }, 200, [clear]);
}

export async function passkeyLoginOptionsResponse(request: Request): Promise<Response> {
  const config = readAuthConfig();
  if (!config.ok) return json({ error: "unconfigured" }, 503);
  const started = await passkeyLoginOptions({ request, nowMs: Date.now() });
  if (!started) return json({ error: "unavailable" }, 503);
  return json(started.options, 200, [serializeChallengeCookie(started.cookie)]);
}

export async function passkeyLoginVerifyResponse(request: Request): Promise<Response> {
  const config = readAuthConfig();
  if (!config.ok) return json({ error: "unconfigured" }, 503);
  const now = Date.now();
  const ip = requestAddress(request);
  const clear = serializeChallengeCookie(clearChallengeCookie(webauthnChallengeCookie));
  if (signInLimited(ip, now)) {
    await signInDelay(failureDelayMs);
    return json({ error: "invalid" }, 401, [clear]);
  }
  const body = await readJson(request);
  if (!body) {
    recordSignInFailure(ip, now);
    await signInDelay(failureDelayMs);
    return json({ error: "invalid" }, 400, [clear]);
  }
  const verified = await passkeyLoginVerify({
    request,
    response: body as unknown as AuthenticationResponseJSON,
    challengeToken: cookieValue(request.headers.get("cookie"), webauthnChallengeCookie),
    nowMs: now,
  });
  if (!verified.ok) {
    recordSignInFailure(ip, now);
    await signInDelay(failureDelayMs);
    return json({ error: "invalid" }, 401, [clear]);
  }
  clearSignInFailures(ip);
  const next = typeof body.next === "string" ? body.next : null;
  const accepted = await issueAcceptedSession({
    email: verified.email,
    userId: verified.userId,
    nextPath: safeNextPath(next),
    userAgent: request.headers.get("user-agent"),
    nowMs: now,
    config: config.config,
  });
  if (!accepted.cookie.value) return json({ error: "unavailable" }, 503, [clear]);
  return json({ ok: true, redirectTo: accepted.location }, 200, [clear, serializeSessionCookie(accepted.cookie)]);
}

export async function totpSetupResponse(request: Request): Promise<Response> {
  const session = await sessionFromRequest(request);
  if (!session) return unauthorized();
  const user = await requireUser(session);
  if (!user) return json({ error: "unavailable" }, 503);
  const secret = generateTotpSecret();
  const minted = mintTotpSetupChallenge({ secret, userId: user.id, nowMs: Date.now() });
  if (!minted) return json({ error: "unavailable" }, 503);
  return json(
    {
      secret,
      uri: totpAuthUri({ email: user.email, secret }),
    },
    200,
    [serializeChallengeCookie(minted.cookie)],
  );
}

export async function totpVerifyResponse(request: Request): Promise<Response> {
  const session = await sessionFromRequest(request);
  if (!session) return unauthorized();
  const user = await requireUser(session);
  if (!user) return json({ error: "unavailable" }, 503);
  const body = await readJson(request);
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const pending = readTotpSetupChallenge({
    token: cookieValue(request.headers.get("cookie"), totpSetupCookie),
    nowMs: Date.now(),
  });
  const clear = serializeChallengeCookie(clearChallengeCookie(totpSetupCookie));
  if (!pending || pending.userId !== user.id || !verifyTotpCode(pending.secret, code, Date.now())) {
    return json({ error: "invalid" }, 400, [clear]);
  }
  const encrypted = encryptTotpSecret(pending.secret);
  if (!encrypted) return json({ error: "unavailable" }, 503, [clear]);
  const stored = await storeReplaceTotp({ userId: user.id, secretEncrypted: encrypted });
  if (!stored) return json({ error: "unavailable" }, 503, [clear]);
  return json({ ok: true }, 200, [clear]);
}

export async function totpLoginResponse(request: Request): Promise<Response> {
  const config = readAuthConfig();
  if (!config.ok) return json({ error: "unconfigured" }, 503);
  const now = Date.now();
  const ip = requestAddress(request);
  if (signInLimited(ip, now)) {
    await signInDelay(failureDelayMs);
    return json({ error: "invalid" }, 401);
  }
  const body = await readJson(request);
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const user = await storeLookupUser({ email: ownerEmail });
  const totp = user?.active ? await storeLookupTotp(user.id) : undefined;
  const secret = totp ? decryptTotpSecret(totp.secretEncrypted) : undefined;
  if (!user?.active || !totp || !secret || !verifyTotpCode(secret, code, now)) {
    recordSignInFailure(ip, now);
    await signInDelay(failureDelayMs);
    return json({ error: "invalid" }, 401);
  }
  await storeTouchTotp(totp.id);
  clearSignInFailures(ip);
  const next = typeof body?.next === "string" ? body.next : null;
  const accepted = await issueAcceptedSession({
    email: user.email,
    userId: user.id,
    nextPath: safeNextPath(next),
    userAgent: request.headers.get("user-agent"),
    nowMs: now,
    config: config.config,
  });
  if (!accepted.cookie.value) return json({ error: "unavailable" }, 503);
  return json({ ok: true, redirectTo: accepted.location }, 200, [serializeSessionCookie(accepted.cookie)]);
}

export async function deleteCredentialResponse(request: Request, credentialRowId: string): Promise<Response> {
  const session = await sessionFromRequest(request);
  if (!session) return unauthorized();
  const user = await requireUser(session);
  if (!user) return unauthorized();
  const deleted = await storeDeleteCredential({ userId: user.id, credentialRowId });
  if (!deleted) return json({ error: "missing" }, 404);
  return json({ ok: true });
}

export async function accountSecurityState(session: Session) {
  const user = await requireUser(session);
  if (!user) {
    return { passkeys: [], totp: undefined, sessions: [] };
  }
  const [passkeys, totp, sessions] = await Promise.all([
    storeListPasskeys(user.id),
    storeLookupTotp(user.id),
    storeListSessions({ userId: user.id, currentSessionId: session.sessionId }),
  ]);
  return {
    passkeys: passkeys.map((passkey) => ({
      id: passkey.id,
      label: passkey.label ?? "Passkey",
      createdAt: passkey.createdAt,
      lastUsedAt: passkey.lastUsedAt,
    })),
    totp: totp ? { id: totp.id, createdAt: totp.createdAt, lastUsedAt: totp.lastUsedAt } : undefined,
    sessions,
  };
}

export async function revokeOtherSessionsResponse(request: Request): Promise<Response> {
  const session = await sessionFromRequest(request);
  if (!session) return unauthorized();
  const user = await requireUser(session);
  if (!user) return unauthorized();
  const revoked = await storeRevokeOtherSessions({ userId: user.id, currentSessionId: session.sessionId });
  return json({ ok: true, revoked });
}
