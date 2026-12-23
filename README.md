# Snicol local routing slice

This pnpm workspace has four independent Next.js apps and a shared `@snicol/ui` package for semantic design tokens and styles. Home owns `/`. Design owns `/design` and its descendants. Portfolio owns `/portfolio` and its descendants, including `/portfolio/automated-insights`. Content owns `/blog`, `/notes`, `/journal`, and `/cms`. The local gateway on port 3002 applies those rules without changing request paths. Next.js returns 404 for paths the owning app does not define. `/work` is one of those paths.

## Shared UI components

Import components from `@snicol/ui` by default, for example `@snicol/ui/components/ui/button`. `packages/ui/src/components` is the canonical source.

Copy a component only when an app accepts ownership of a local fork and will maintain its changes. The registry metadata points at the canonical source. Run `pnpm registry:proof` to validate and build the registry, preview the copy, and refresh the fixture at `apps/design/src/registry-proof`.

## Run locally

Requires Node.js 22.23.5 or later and pnpm 10.

```sh
pnpm install
pnpm dev
```

Open http://localhost:3002. Home, portfolio, design, and content also run independently on ports 3000, 3001, 3003, and 3004. Navigate between apps using ordinary anchors so each app loads its own document and assets. Portfolio and design use base paths that match their public route prefixes. Content keeps its public paths at the root and serves Next assets from `/content-static`.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:routes
```

Content tests that open Postgres use a local server at `127.0.0.1:5432`, user `payload`, password `payload_local_test`, and the databases `payload_edit_link` and `payload_columns`.

Run `pnpm check:routes` while `pnpm dev` is running. It checks pages, nested paths, the public image rendered through `next/image`, explicit 404 results, `/login`, the signed-out `/admin` redirect, `/blog`, and the signed-out `/cms` redirect. Content needs a local Postgres database before `pnpm dev`, because its dev and build scripts run `payload migrate`.

Home, portfolio, and design share one frame from `@snicol/ui`. `.site-frame` is 70rem wide and centered, and the header, the page, and the footer all use it, so their edges line up. Prose inside that frame stays at `--snicol-measure` (65ch), aligned to the same start edge.

## Sign-in

Home serves `/login`, `/logout`, `/admin`, and `GET /api/session`. The password check, session cookie, and route gate live in `@snicol/auth`. Run `pnpm auth:hash` and `pnpm auth:secret`, then copy the values into `apps/home/.env.local`. The format and the Vercel variables are in `packages/auth/README.md`.

`GET /api/session` returns `{"signedIn":true}` or `{"signedIn":false}` and sets `Cache-Control: no-store`. Home reads the cookie in its layout and passes that boolean into the shared bar. That layout is dynamic, so a prerender cannot freeze the signed-out bar. Portfolio and Design ask the same path from the browser. They do not read the secret. A signed-in visit to `/login` redirects to the safe `next` path, or to `/admin`. The bar shows an Account link to `/admin` and a Sign out form only after that check succeeds. `/cms` is a safe `next` path, so a signed-out visit returns to the Payload admin after sign-in.

On a pull request preview, sign in through the proxy's git branch URL, at `/login?next=/cms`, with the same password as snicol.com. The preview home deployment checks that password and sets a host-only `snicol_session` cookie on the proxy host. The preview content deployment reads that cookie and creates Spencer's CMS user on the preview database. There is no separate preview password. Opening the content deployment's own `/cms` URL sends you to that same proxy login. `/design` and `/portfolio` on a proxy preview still come from the production apps.

## Content

`apps/content` is the Payload 3 app. It deploys as its own Vercel project, `snicol-com-content`, and the proxy forwards `/blog`, `/til`, `/notes`, `/journal`, `/cms`, and `/content-static` to it. The planned production origin is `https://snicol-com-content.vercel.app`.

`/blog`, `/blog/[slug]`, and `/til` are public. `/notes` and `/journal` are private. A signed-out visit redirects to `/login`, and the REST, GraphQL, and preview paths for those collections return 403. Signed-in admins read them on the site and create or edit them in `/cms`. GraphQL stays disabled. There is no Blog link in the top bar or the footer.

Payload does not ask for a second password. A custom strategy reads the `snicol_session` cookie through `@snicol/auth` and maps that session to a Payload user in `identityFromSession`. Spencer's session is the admin role. The other roles are editor and viewer. Signed out, `/cms` redirects to `/login?next=%2Fcms`.

Anonymous REST can read published posts, and a media file only when a published post references it. Drafts stay off that response. Users, notes, journal, unreferenced media, and anonymous writes return 403. A signed-in admin can read every media file. An agent key can create a post, a note, or a journal entry when it has that scope. List and get need that scope and the read toggle. Update needs that scope and the update toggle. A new key can read and update blog posts and notes when it has those scopes. Journal read and journal update start off. Without the scope and the toggle, the server returns 403. Media update needs the blog scope and blog update. Media create stays on the blog scope. The CMS stores a hash of the key. A revoked key receives 401. `@snicol/content` provides the `snicol` command. See `packages/content/README.md`. The public pages read published posts through one query that filters on `_status: published`.

Posts use Lexical rich text, drafts, a slug, an excerpt, `publishedAt`, tags, and a cover image. Media uses Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set, and local disk when it is not. The running app uses the pooled `DATABASE_URL`. `payload migrate` uses `DATABASE_URL_UNPOOLED` when that variable is set, and falls back to `DATABASE_URL` locally. `push` is off in every environment. Migrations in `apps/content/src/migrations` run from the content build. Content does not read `NEON_AUTH_BASE_URL` or `VITE_NEON_AUTH_URL`.

Preview deployments seed two obviously fake posts, one published and one draft. Production and local development do not. The env names are in `apps/content/.env.example`: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `PAYLOAD_SECRET`, `SNICOL_AUTH_SECRET`, `SNICOL_AUTH_COOKIE_DOMAIN`, `BLOB_READ_WRITE_TOKEN`, `REVALIDATE_SECRET`, and `HOME_ORIGIN`. Content reads the database URLs, `PAYLOAD_SECRET`, and `SNICOL_AUTH_SECRET`. Home still owns the password hash and the cookie domain. Leave `SNICOL_AUTH_COOKIE_DOMAIN` unset for a host-only cookie. Set it to `.snicol.com` on Home in production when the cookie should be sent to `snicol.com`.

A published post change, including publish, unpublish, and delete, POSTs to Home `/api/revalidate`. The header is `x-revalidate-secret`. Home and Content both read `REVALIDATE_SECRET`. A missing or wrong value returns 401. The compare is constant time. The hook does not wait for Home, and a network error does not fail the save. Home keeps the 10 minute fetch cache when the call does not land. `HOME_ORIGIN` is optional. When it is unset, Content uses `https://snicol.com`. The proxy sends `/api/revalidate` to Home. Set `HOME_ORIGIN` to the home origin for local development or a preview home.

The Vercel project `snicol-com-content` needs:

- Root Directory `apps/content`, with the workspace install still able to see `packages/ui`, `packages/auth`, and the lockfile.
- Node.js 24.x. The repo allows 22.23.5 or later.
- Build command `pnpm --filter content build`, which runs `payload migrate` and then `next build`. `DATABASE_URL_UNPOOLED` and `PAYLOAD_SECRET` have to be present at build time. Runtime uses `DATABASE_URL`.
- The same env names as `apps/content/.env.example`. Do not enable Drizzle push.

## Production gateway

The [Vercel standalone proxy pattern](https://vercel.com/kb/guide/how-can-i-serve-multiple-projects-under-a-single-domain) forwards the design and portfolio rules before the home catch-all. `/work` and `/work/automated-insights` reach home, which returns 404. Generate `apps/proxy/vercel.json` after any application origin changes:

```sh
HOME_ORIGIN=https://snicol-com-home.vercel.app \
PORTFOLIO_ORIGIN=https://snicol-com-portfolio.vercel.app \
DESIGN_ORIGIN=https://snicol-com-design.vercel.app \
CONTENT_ORIGIN=https://snicol-com-content.vercel.app \
pnpm config:vercel
```

`scripts/routes.mjs` defines route order, prefixes, local port, and required deployment origin names. The generator retains `/design` and `/portfolio` in forwarded paths, matching each app's base path. Content paths are forwarded whole. It fails if origins are missing. The `snicol-com-proxy` Vercel project deploys only `apps/proxy`. The local gateway proxies HTTP and WebSocket requests, but it does not emulate Vercel's edge runtime, deployment domain, or production image optimization.

Those rewrites are the production origins, and production keeps them. On a preview deployment the proxy forwards `/`, `/login`, and the other home paths to that pull request's home deployment, and `/blog`, `/notes`, `/journal`, `/cms`, and `/content-static` to that pull request's content deployment. The branch host is computed from `VERCEL_GIT_COMMIT_REF` and this deployment's project and team slug, so it does not wait for the other project's build. `relatedProjects` is only a fallback. A one-off deployment URL redirects to the git branch URL first, so the session cookie and the CMS stay on one host. Signed-out `/cms` on the content deployment sends the browser to `https://<proxy branch host>/login?next=/cms`. If that host cannot be computed, the redirect is `https://snicol.com/login` instead of a relative `/login`.
