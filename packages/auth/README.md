# @snicol/auth

Shared sign-in for snicol.com suite apps. Spencer is the only account. There is no sign-up.

The package checks a scrypt password hash, signs a session cookie with HMAC-SHA256, and exposes helpers that Next apps import. Apps do not copy the checks.

## Hash format

`snicol-scrypt-v1$N$r$p$keylen$salt$dk`

`N`, `r`, `p`, and `keylen` are decimal. `salt` and `dk` are unpadded base64url. `pnpm auth:hash` prints a hash with `N=16384`, `r=8`, `p=1`, `keylen=32`, and a 16-byte salt. Verification accepts only those parameters. The command prompts twice, writes the hash to standard output, and does not write the password.

`pnpm auth:secret` prints 32 random bytes as hex. Put that value in `SNICOL_AUTH_SECRET`. The secret must be at least 32 bytes, encoded as an even-length hex string.

## Environment

Set these on the Home app. Leave them unset on proxy, portfolio, and design.

- `SNICOL_AUTH_PASSWORD_HASH` is the hash from `pnpm auth:hash`.
- `SNICOL_AUTH_SECRET` is the hex from `pnpm auth:secret`.
- `SNICOL_AUTH_COOKIE_DOMAIN` is optional. Set `.snicol.com` in production when the cookie should be sent to suite hosts. Leave it unset for a host-only cookie. Preview hosts should leave it unset.

If either required variable is missing or invalid, sign-in does not grant a session. `/login` says sign-in is not configured.

## Cookie

The cookie name is `snicol_session`. It is `HttpOnly`, `SameSite=Lax`, `Path=/`, and has a 7-day max age. `Secure` is set when `NODE_ENV` is `production`. The value is `payload.hmac`, both unpadded base64url. The payload is JSON with `v` 1, `sub` `spencer`, and `exp` as a unix second. The HMAC is SHA-256 over the payload text. Comparisons use `timingSafeEqual`.

## What an app imports

- `@snicol/auth/login-page` renders the sign-in page. Pass the app's sign-in server action.
- `@snicol/auth/http` exports `authenticate` and `logoutResponse`.
- `@snicol/auth/require-session` exports `requireSession` for server components and route handlers. It redirects to `/login` when the session is missing.
- `@snicol/auth/proxy` exports `protectPrefixes` for the Next.js `proxy.ts` file.

Protect a path in both places. Next.js can skip `proxy.ts` for a server action, so the page or handler calls `requireSession` as well.

## Attempt limiter

A failed sign-in waits 400 ms. Eight failures from one address within 15 minutes are rejected without checking the password. The counter lives in process memory. On a serverless host each instance has its own counter, and a cold start clears it. This is best-effort, not a global lock.
