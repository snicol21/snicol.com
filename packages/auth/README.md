# @snicol/auth

Shared sign-in for snicol.com suite apps. There is no public sign-up.

The package checks per-user scrypt password hashes in the database, issues revocable `v2` session cookies, and exposes helpers that Next apps import. Apps do not copy the checks. Passkeys and a TOTP backup can also open a session.

## Hash format

`snicol-scrypt-v1$N$r$p$keylen$salt$dk`

`N`, `r`, `p`, and `keylen` are decimal. `salt` and `dk` are unpadded base64url. `pnpm auth:hash` prints a hash with `N=16384`, `r=8`, `p=1`, `keylen=32`, and a 16-byte salt. Verification accepts only those parameters. The command prompts twice, writes the hash to standard output, and does not write the password. Per-user hashes live on `auth_users.password_hash`.

`pnpm auth:secret` prints 32 random bytes as hex. Put that value in `SNICOL_AUTH_SECRET`. The secret must be at least 32 bytes, encoded as an even-length hex string.

## Environment

Set these on the Home app. Leave them unset on proxy, portfolio, and design.

- `SNICOL_AUTH_SECRET` is the hex from `pnpm auth:secret`. Home uses it to sign WebAuthn and TOTP challenge cookies and to call Content's internal auth API. Content uses it to encrypt TOTP secrets at rest and to authenticate that internal API.
- `SNICOL_AUTH_COOKIE_DOMAIN` is optional. Set `.snicol.com` in production when the cookie should be sent to suite hosts. Leave it unset for a host-only cookie. Preview hosts should leave it unset. A Vercel preview (`VERCEL_ENV` is `preview`) always sets a host-only cookie, including when this variable is present. Production and local development still use the configured domain.

If `SNICOL_AUTH_SECRET` is missing or invalid, sign-in does not grant a session. `/login` says sign-in is not configured.

## Cookie

The cookie name is `snicol_session`. It is `HttpOnly`, `SameSite=Lax`, `Path=/`, and has a 7-day max age. `Secure` is set when `NODE_ENV` is `production`. A successful sign-in issues a revocable `v2.<token>` value. The database stores only the SHA-256 hex of that token. A session is accepted only when `auth_sessions.revoked_at` is null, `expires_at` is still in the future, and the user is active.

## What an app imports

- `@snicol/auth/login-page` renders the sign-in page. Pass the app's sign-in server action. When a session is already present, it redirects to the safe `next` path. With no `next`, an unsafe `next`, or a `next` of `/login`, the destination is `/admin`.
- `@snicol/auth/http` exports `authenticate` and `logoutResponse`.
- `@snicol/auth/require-session` exports `requireSession` for server components and route handlers. It redirects to `/login` when the session is missing. `readCurrentSession` returns the session, or `undefined` when the cookie is missing, invalid, or the env is not configured. `readVerifiedSession` and `requireVerifiedSession` check the cookie with the secret only.
- `@snicol/auth/session-status` exports `sessionStatusResponse`. Home's `GET /api/session` returns that response: `{"signedIn":true}` or `{"signedIn":false}`, with `Cache-Control: no-store`.
- `@snicol/auth/session` exports `verifiedSession`. It checks a `v2` `snicol_session` and does not read a password hash. Content uses it so Payload can trust the Home session.
- `@snicol/auth/gate` exports `verifiedSessionGate` for that check in a Next.js `proxy.ts` file.
- `@snicol/auth/proxy` exports `protectPrefixes` for the Next.js `proxy.ts` file.

Protect a path in both places. Next.js can skip `proxy.ts` for a server action, so the page or handler calls `requireSession` as well.

## Attempt limiter

A failed sign-in waits 400 ms. Eight failures from one address within 15 minutes are rejected without checking the password. The counter lives in process memory. On a serverless host each instance has its own counter, and a cold start clears it. This is best-effort, not a global lock.
