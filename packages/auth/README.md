# @snicol/auth

Shared sign-in for snicol.com suite apps. Spencer is the only account. There is no sign-up.

The package checks a scrypt password hash, signs a session cookie with HMAC-SHA256, and exposes helpers that Next apps import. Apps do not copy the checks. Passkeys and a TOTP backup can also open a session. The legacy password hash and `v1` HMAC cookies stay active.

## Hash format

`snicol-scrypt-v1$N$r$p$keylen$salt$dk`

`N`, `r`, `p`, and `keylen` are decimal. `salt` and `dk` are unpadded base64url. `pnpm auth:hash` prints a hash with `N=16384`, `r=8`, `p=1`, `keylen=32`, and a 16-byte salt. Verification accepts only those parameters. The command prompts twice, writes the hash to standard output, and does not write the password.

`pnpm auth:secret` prints 32 random bytes as hex. Put that value in `SNICOL_AUTH_SECRET`. The secret must be at least 32 bytes, encoded as an even-length hex string.

## Environment

Set these on the Home app. Leave them unset on proxy, portfolio, and design.

- `SNICOL_AUTH_PASSWORD_HASH` is the hash from `pnpm auth:hash`. In `apps/home/.env.local`, write each `$` in the hash as `\$`. Next expands `$` in that file, and quotes do not stop it. An expanded hash leaves sign-in unconfigured. Vercel stores the value as entered, so the production variable keeps the plain `$`.
- `SNICOL_AUTH_SECRET` is the hex from `pnpm auth:secret`.
- `SNICOL_AUTH_COOKIE_DOMAIN` is optional. Set `.snicol.com` in production when the cookie should be sent to suite hosts. Leave it unset for a host-only cookie. Preview hosts should leave it unset. A Vercel preview (`VERCEL_ENV` is `preview`) always sets a host-only cookie, including when this variable is present. Production and local development still use the configured domain.

If either required variable is missing or invalid, sign-in does not grant a session. `/login` says sign-in is not configured.

## Cookie

The cookie name is `snicol_session`. It is `HttpOnly`, `SameSite=Lax`, `Path=/`, and has a 7-day max age. `Secure` is set when `NODE_ENV` is `production`. A successful sign-in prefers a revocable `v2.<token>` value. The database stores only the SHA-256 hex of that token. Legacy `payload.hmac` cookies stay valid: both parts are unpadded base64url, the payload is JSON with `v` 1, `sub` `spencer`, and `exp` as a unix second, and the HMAC is SHA-256 over the payload text. Comparisons use `timingSafeEqual`. If the database session store is unset or unreachable, sign-in falls back to the legacy cookie so the owner is not locked out.

## What an app imports

- `@snicol/auth/login-page` renders the sign-in page. Pass the app's sign-in server action. When a session is already present, it redirects to the safe `next` path. With no `next`, an unsafe `next`, or a `next` of `/login`, the destination is `/admin`.
- `@snicol/auth/http` exports `authenticate` and `logoutResponse`.
- `@snicol/auth/require-session` exports `requireSession` for server components and route handlers. It redirects to `/login` when the session is missing. `readCurrentSession` returns the session, or `undefined` when the cookie is missing, invalid, or the env is not configured. `readVerifiedSession` and `requireVerifiedSession` check the cookie with the secret only.
- `@snicol/auth/session-status` exports `sessionStatusResponse`. Home's `GET /api/session` returns that response: `{"signedIn":true}` or `{"signedIn":false}`, with `Cache-Control: no-store`.
- `@snicol/auth/session` exports `verifiedSession`. It checks `snicol_session` with `SNICOL_AUTH_SECRET` and does not read the password hash. Content uses it so Payload can trust the Home session.
- `@snicol/auth/gate` exports `verifiedSessionGate` for that check in a Next.js `proxy.ts` file.
- `@snicol/auth/proxy` exports `protectPrefixes` for the Next.js `proxy.ts` file. Home's gate still requires the password hash.

Protect a path in both places. Next.js can skip `proxy.ts` for a server action, so the page or handler calls `requireSession` as well.

## Attempt limiter

A failed sign-in waits 400 ms. Eight failures from one address within 15 minutes are rejected without checking the password. The counter lives in process memory. On a serverless host each instance has its own counter, and a cold start clears it. This is best-effort, not a global lock.
