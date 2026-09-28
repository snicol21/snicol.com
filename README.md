# Snicol local routing slice

This pnpm workspace has two independent Next.js apps and a shared `@snicol/ui` package for semantic design tokens and styles. Home owns `/`. Portfolio owns `/portfolio` and every path below it, including `/portfolio/projects/example`. The local gateway on port 3002 applies that rule without changing the request path. Next.js returns 404 for paths neither app defines.

## Shared UI components

Import components from `@snicol/ui` by default, for example `@snicol/ui/components/ui/button`. `packages/ui/src/components` is the canonical source.

Copy a component only when an app accepts ownership of a local fork and will maintain its changes. The registry metadata points at the canonical source. Run `pnpm registry:proof` to validate and build the registry, preview the copy, and refresh the fixture at `apps/design/src/registry-proof`.

## Run locally

Requires Node.js 20.9 or later and pnpm 10.

```sh
pnpm install
pnpm dev
```

Open http://localhost:3002. Home and portfolio also run independently on ports 3000 and 3001. Navigate between apps using ordinary anchors so each app loads its own document and assets. Portfolio uses `basePath: "/portfolio"`; its public image lives at `/portfolio/seed-mark.svg`.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:routes
```

Run `pnpm check:routes` while `pnpm dev` is running. It checks pages, nested paths, the public image rendered through `next/image`, and explicit 404 results.

## Production gateway

The [Vercel standalone proxy pattern](https://vercel.com/kb/guide/how-can-i-serve-multiple-projects-under-a-single-domain) forwards the portfolio rules before the home catch-all. Generate `apps/proxy/vercel.json` after either application origin changes:

```sh
HOME_ORIGIN=https://snicol-com-home.vercel.app \
PORTFOLIO_ORIGIN=https://snicol-com-portfolio.vercel.app \
pnpm config:vercel
```

`scripts/routes.mjs` defines route order, prefix, local port, and required deployment origin names. The generator retains `/portfolio` in forwarded paths, matching the app's base path. It fails if origins are missing. The `snicol-com-proxy` Vercel project deploys only `apps/proxy`. The local gateway proxies HTTP and WebSocket requests, but it does not emulate Vercel's edge runtime, deployment domain, or production image optimization.
