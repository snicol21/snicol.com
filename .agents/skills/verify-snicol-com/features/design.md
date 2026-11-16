# Design catalog

The `/design` app (`apps/design`) publishes `@snicol/ui`: token palette, type
scale, component states, a typed catalog of the seven currently adopted shadcn
components, real home and portfolio previews, and accessibility notes.

## Route ownership

The design app owns `/design` and every descendant through `scripts/routes.mjs`.
Its base path remains present when the local or Vercel proxy forwards a request.
It can also be verified at its standalone origin:

```
http://127.0.0.1:<design-port>/design
```

`helpers/lifecycle.mjs` starts it as an independent process on
`SNICOL_DESIGN_PORT` (default `43103`) and health-checks its standalone route.

## Sub-features

- Token palette: every semantic color, light value over dark value, read
  live from `packages/ui/src/tokens.ts`.
- Type scale: display, body, and hand faces, the section label, and every
  named size token rendered at its real size.
- Component states: server-rendered Button/Badge/Card variants, plus a
  client-only Tabs/ToggleGroup/Tooltip/Separator showcase.
- Shared instrument bar: the root Design layout wraps every route with the
  shared `SiteShell`, marks Design current, and uses the same `Site display`
  control as Home and Work.
- Catalog: links to a typed route per component (`/design/catalog/<slug>`)
  showing that entry's server example, client example, and accessibility
  notes, sourced from the `CatalogEntry` registry in
  `apps/design/src/content/catalog.ts`.
- Real page previews: condensed, real copy from `apps/home` and
  `apps/portfolio` (not placeholder content).
- Registry proof: the packaged Button and the shadcn CLI copy render together
  at `/design/registry-proof`.

## How to get to it (user POV)

Open `/design` through the proxy, or use the shared Design route from Home,
Work, or a Work detail route. The standalone design origin still serves the
same base path at `http://127.0.0.1:<design-port>/design`.

## Driving it with Playwright

Set `SNICOL_VERIFY_FEATURE=design` and drive the proxy. The helper uses the
launched run's proxy port by default. You can point it at a specific proxy
origin with `SNICOL_VERIFY_ORIGIN`:

```sh
SNICOL_VERIFY_FEATURE=design \
SNICOL_VERIFY_ORIGIN="http://127.0.0.1:${SNICOL_PROXY_PORT:-43102}" \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

The driver navigates Home, Work, `/portfolio/projects/example`, Design,
`/design/catalog/tooltip`, and `/design/registry-proof` through the proxy. It
asserts the same wordmark, route labels, route order, shell geometry, one
current Design route on Design pages, and one shared display control. It
selects Light before crossing app boundaries, selects Dark on Design, checks
mobile overflow at 390 pixels, checks reduced motion has no animations, writes
the desktop, mobile, light, dark, catalog detail, and registry proof
screenshots, and fails on browser request, console, hydration, or page errors.

Set `SNICOL_VERIFY_FEATURE=registry-proof` to activate both Button versions,
check disabled behavior and computed-style parity, compare their focus rings,
then navigate away and back.

## Gotchas

- `apps/design` is Tailwind's own build entry; `@snicol/ui`'s component
  source lives outside it (behind a workspace symlink), so its
  `globals.css` explicitly imports `@snicol/ui/styles.css` (for the
  `@theme inline` token-to-utility mapping) and declares
  `@source "../../../../packages/ui/src/components"` (so Tailwind actually
  scans those files for classes like `bg-primary`/`data-[state=on]:bg-accent`).
  Without both, components render with no fill color or variant styling.
- The home and portfolio previews are hand-copied excerpts, not imports --
  `apps/home` and `apps/portfolio` are independent deployments with no
  shared component export surface beyond `@snicol/ui` itself.
- The display preference is stored in `localStorage` under
  `snicol-design-theme`. Home, Work, and Design apply explicit light or dark
  choices before hydration. Verify it through cross-app navigation, not as
  isolated app state.
