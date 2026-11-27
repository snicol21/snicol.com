---
name: verify-snicol-com
description: Verify snicol.com on its Vercel preview in managed Playwright Chromium. Use after changing routes, navigation, page content, assets, or browser-visible behavior.
---

# Verify snicol.com

Run every command from the repository root.

## Preview

`SNICOL_VERIFY_ORIGIN` is the Vercel preview URL for the proxy deployment. Set it before a browser check.

```sh
export SNICOL_VERIFY_RUN_ID="verify-$(date +%Y%m%d-%H%M%S)"
export SNICOL_VERIFY_ORIGIN="https://<preview-host>"
```

Use the preview host from the pull request.

Local dev is the fallback, and only when no preview exists. Leave `SNICOL_VERIFY_ORIGIN` unset and start the apps:

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs launch
```

The helper reads `.verify-snicol/runtime/<run-id>/state.json` and uses that run's proxy port. Content runs `payload migrate` first, so `apps/content/.env.local` needs `DATABASE_URL`, `PAYLOAD_SECRET`, and `SNICOL_AUTH_SECRET`. Override ports with `SNICOL_HOME_PORT`, `SNICOL_PORTFOLIO_PORT`, `SNICOL_PROXY_PORT`, `SNICOL_DESIGN_PORT`, and `SNICOL_CONTENT_PORT`.

Skip `pnpm build` for this check.

## What to run

Map the changed files to the feature notes below, and run only those. Check each mapped page at 1280 and at 375, in light and in dark.

| Changed files | Feature |
| --- | --- |
| Home page or directory in `apps/home` | [features/home.md](features/home.md) |
| Resume in `apps/home` | [features/resume.md](features/resume.md) |
| Portfolio index in `apps/portfolio` | [features/portfolio.md](features/portfolio.md) |
| Portfolio case study in `apps/portfolio` | [features/field-notes.md](features/field-notes.md) |
| `apps/design` | [features/design.md](features/design.md) |
| Shell, header, footer, menu, or routes in `packages/ui` | Each feature page that renders that shell |

`helpers/drive.mjs` runs one mapped proof against `SNICOL_VERIFY_ORIGIN`.

```sh
SNICOL_VERIFY_FEATURE=home \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

`SNICOL_VERIFY_FEATURE` is `home`, `portfolio`, `design`, or `registry-proof`. The helper opens at 1440 and also checks a 390-wide viewport. For the review checklist, use the preview at 1280 and 375. Take at most 8 screenshots.

Read the mapped feature file before you drive it. Keep selectors tied to the accessible names in that file.

## Helpers

`helpers/lifecycle.mjs` implements `launch`, `doctor`, and `cleanup`. It records PIDs for this run and stops only those processes.

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs doctor
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs cleanup
```

Cleanup removes `.verify-snicol/runtime/<run-id>` and leaves `.verify-snicol/evidence/<run-id>` in place.

`helpers/drive.mjs` writes that evidence. Inspect a trace with:

```sh
pnpm exec playwright show-trace ".verify-snicol/evidence/$SNICOL_VERIFY_RUN_ID/action-trace.zip"
```

Install the managed browser once after dependency installation:

```sh
pnpm exec playwright install chromium
```

`pnpm check:routes` and `pnpm check:design-routes` are live checks. Point `ROUTING_ORIGIN` and `DESIGN_ORIGIN` at the preview when you run them there. They do not replace the mapped feature checks.
