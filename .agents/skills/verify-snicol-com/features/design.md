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
- Type scale: every named size token rendered at its real weight and line
  height.
- Component states: server-rendered Button/Badge/Card variants, plus a
  client-only Tabs/ToggleGroup/Tooltip/Separator showcase.
- Theme toggle: a `ToggleGroup` (`light` / `system` / `dark`) that owns the
  finite choice, persists to `localStorage`, and applies before hydration via
  an inline bootstrap script (no flash, no hydration mismatch).
- Catalog: links to a typed route per component (`/design/catalog/<slug>`)
  showing that entry's server example, client example, and accessibility
  notes, sourced from the `CatalogEntry` registry in
  `apps/design/src/content/catalog.ts`.
- Real page previews: condensed, real copy from `apps/home` and
  `apps/portfolio` (not placeholder content).
- Registry proof: the packaged Button and the shadcn CLI copy render together
  at `/design/registry-proof`.

## How to get to it (user POV)

Open `http://127.0.0.1:<design-port>/design` directly. There is no in-app
link from home or portfolio to the design catalog; it is an internal tool.

## Driving it with Playwright

Set `SNICOL_VERIFY_FEATURE=design` and either let `helpers/drive.mjs` read
the launched run's `design` port from runtime state, or point it at any
origin directly with `SNICOL_VERIFY_ORIGIN` (the driver appends `/design`
itself):

```sh
SNICOL_VERIFY_FEATURE=design \
SNICOL_VERIFY_ORIGIN="http://127.0.0.1:${SNICOL_DESIGN_PORT:-43103}" \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

The driver loads `/design`, asserts the catalog heading, switches the theme
`ToggleGroup` to dark and asserts `data-theme="dark"` on `<html>`, switches
the interactive showcase's `Tabs` to its second panel, then opens the typed
`/design/catalog/tooltip` route and asserts its heading. It writes
`design-result.json` and `design-action-trace.zip` alongside the existing
home/portfolio evidence files in the same evidence directory, and fails on
any failed browser request.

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
- The theme preference is stored in `localStorage`. Home, portfolio, and design
  read the same key and apply explicit light or dark choices before hydration.
  Verify it through cross-app navigation, not as isolated app state.
