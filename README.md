# Snicol local routing slice

This pnpm workspace has three independent Next.js apps and a shared `@snicol/ui` package for semantic design tokens and styles. Home owns `/`. Design owns `/design` and its descendants. Portfolio owns `/portfolio` and its descendants, including `/portfolio/automated-insights`. The local gateway on port 3002 applies those rules without changing request paths. Next.js returns 404 for paths the owning app does not define. `/work` is one of those paths.

## Shared UI components

Import components from `@snicol/ui` by default, for example `@snicol/ui/components/ui/button`. `packages/ui/src/components` is the canonical source.

Copy a component only when an app accepts ownership of a local fork and will maintain its changes. The registry metadata points at the canonical source. Run `pnpm registry:proof` to validate and build the registry, preview the copy, and refresh the fixture at `apps/design/src/registry-proof`.

## Run locally

Requires Node.js 22.23.5 or later and pnpm 10.

```sh
pnpm install
pnpm dev
```

Open http://localhost:3002. Home, portfolio, and design also run independently on ports 3000, 3001, and 3003. Navigate between apps using ordinary anchors so each app loads its own document and assets. Portfolio and design use base paths that match their public route prefixes.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:routes
```

Run `pnpm check:routes` while `pnpm dev` is running. It checks pages, nested paths, the public image rendered through `next/image`, explicit 404 results, `/login`, and the signed-out `/admin` redirect.

Home, portfolio, and design share one frame from `@snicol/ui`. `.site-frame` is 70rem wide and centered, and the header, the page, and the footer all use it, so their edges line up. Prose inside that frame stays at 65ch, aligned to the same start edge.

## Sign-in

Home serves `/login`, `/logout`, `/admin`, and `GET /api/session`. The password check, session cookie, and route gate live in `@snicol/auth`. Run `pnpm auth:hash` and `pnpm auth:secret`, then copy the values into `apps/home/.env.local`. The format and the Vercel variables are in `packages/auth/README.md`.

`GET /api/session` returns `{"signedIn":true}` or `{"signedIn":false}` and sets `Cache-Control: no-store`. Home reads the cookie in its layout and passes that boolean into the shared bar. That layout is dynamic, so a prerender cannot freeze the signed-out bar. Portfolio and Design ask the same path from the browser. They do not read the secret. A signed-in visit to `/login` redirects to the safe `next` path, or to `/admin`. The bar shows an Account link to `/admin` and a Sign out form only after that check succeeds.

## Production gateway

The [Vercel standalone proxy pattern](https://vercel.com/kb/guide/how-can-i-serve-multiple-projects-under-a-single-domain) forwards the design and portfolio rules before the home catch-all. `/work` and `/work/automated-insights` reach home, which returns 404. Generate `apps/proxy/vercel.json` after any application origin changes:

```sh
HOME_ORIGIN=https://snicol-com-home.vercel.app \
PORTFOLIO_ORIGIN=https://snicol-com-portfolio.vercel.app \
DESIGN_ORIGIN=https://snicol-com-design.vercel.app \
pnpm config:vercel
```

`scripts/routes.mjs` defines route order, prefix, local port, and required deployment origin names. The generator retains `/design` and `/portfolio` in forwarded paths, matching each app's base path. It fails if origins are missing. The `snicol-com-proxy` Vercel project deploys only `apps/proxy`. The local gateway proxies HTTP and WebSocket requests, but it does not emulate Vercel's edge runtime, deployment domain, or production image optimization.
