---
name: verify-snicol-com
description: Verify the snicol.com home and portfolio web UI through its local proxy in managed Playwright Chromium. Use after changing routes, navigation, page content, assets, or browser-visible behavior.
---

# Verify snicol.com

Run every command from the repository root. The runtime state uses `.verify-snicol/runtime/<run-id>`. Evidence uses `.verify-snicol/evidence/<run-id>`. Git ignores both.

Set one run ID for the full session:

```sh
export SNICOL_VERIFY_RUN_ID="verify-$(date +%Y%m%d-%H%M%S)"
```

Two runs can coexist when they use different IDs and ports. Override the defaults with `SNICOL_HOME_PORT`, `SNICOL_PORTFOLIO_PORT`, `SNICOL_PROXY_PORT`, `SNICOL_DESIGN_PORT`, and `SNICOL_CONTENT_PORT`.

## Launch

Start the home app, portfolio app, design app, content app, and local proxy. Content runs `payload migrate` first, so `apps/content/.env.local` needs `DATABASE_URL`, `PAYLOAD_SECRET`, and `SNICOL_AUTH_SECRET`. The helper returns only after all five HTTP checks pass.

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs launch
```

The default URLs are `http://127.0.0.1:43100/`, `http://127.0.0.1:43101/portfolio`, `http://127.0.0.1:43102/`, `http://127.0.0.1:43103/design`, and `http://127.0.0.1:43104/blog`. Use the proxy URL for release-level browser checks against all public routes. Use the design origin for app-isolated checks.

For a portfolio browser run without development HMR, build first and start its production server:

```sh
pnpm build
SNICOL_VERIFY_RUN_ID="$SNICOL_VERIFY_RUN_ID" SNICOL_PORTFOLIO_MODE=production \
  ./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs launch
```

Teardown uses the same run ID:

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs cleanup
```

## Doctor

Run this before driving the browser when a page or request looks wrong:

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs doctor
```

It reads this run's PID and port metadata, checks that each recorded process is alive, requests each app and the proxy, and matches source-grounded headings. A healthy result prints the run ID and the home, portfolio, proxy, design, and content ports.

## Drive

The managed Chromium driver verifies the Home instrument bar through the local proxy:

```sh
./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

It checks preserved content and metadata, the shared Home shell and active route, Work and Design navigation with and without JavaScript, pointer and keyboard theme persistence through the shared display control, reduced motion, mobile layout, and runtime errors. Read `features/README.md` before choosing another path. Keep selectors tied to the accessible names in the mapped feature file.

For Home, the driver ignores failed requests to Next's development-only HMR client bundle. Other failed requests still fail the proof.

Set `SNICOL_VERIFY_FEATURE=portfolio` to drive the portfolio through the local proxy. It checks the shared Work route, native project disclosure, prefixed case-study route, contextual `All projects` link, responsive layout, cross-app theme persistence, and runtime errors:

```sh
SNICOL_VERIFY_FEATURE=portfolio \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

To verify a deployed proxy without starting local processes, set its origin:

```sh
SNICOL_VERIFY_ORIGIN="https://snicol-com-proxy.vercel.app" \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

Set `SNICOL_VERIFY_FEATURE=design` to drive the design catalog through the proxy. It defaults to this run's proxy port from runtime state. Set `SNICOL_VERIFY_ORIGIN` to an explicit proxy origin when needed:

```sh
SNICOL_VERIFY_FEATURE=design \
SNICOL_VERIFY_ORIGIN="http://127.0.0.1:${SNICOL_PROXY_PORT:-43102}" \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

## Evidence

The driver writes these files to `.verify-snicol/evidence/$SNICOL_VERIFY_RUN_ID/`:

- `01-home-before-action.png` shows the actionable home state.
- `02-portfolio-after-action.png` shows the resulting portfolio state.
- `home-desktop.png`, `home-mobile.png`, `home-light.png`, and `home-dark.png` show the responsive theme states.
- `home-keyboard.png`, `home-interaction-pointer.png`, and `home-interaction-keyboard.png` show focus and equivalent interaction states.
- `home-no-javascript.png` captures the shared Home navigation without JavaScript.
- `home-reduced-motion.png`, `home-design.png`, `home-cross-app.png`, and `home-clean-runtime.png` record the remaining browser checks.
- `portfolio-desktop.png`, `portfolio-mobile.png`, `portfolio-dark.png`, and `portfolio-reduced-motion.png` capture the portfolio states.
- `portfolio-light.png`, `portfolio-home-light.png`, `portfolio-work-light-persisted.png`, `portfolio-design-dark.png`, and `portfolio-dark-cross-app.png` capture theme persistence from Work through Home and Design.
- `portfolio-pointer-open.png`, `portfolio-keyboard-open.png`, `portfolio-detail.png`, and `portfolio-back.png` capture the project flow.
- `portfolio-result.json` records interaction states, route, viewport, runtime errors, and focus after browser history navigation.
- `design-desktop.png`, `design-mobile.png`, `design-light.png`, `design-dark.png`, `design-catalog-detail.png`, and `design-registry-proof.png` capture the Design instrument bar proof.
- `design-result.json` records the cross-app Design route flow, shell geometry, theme state, mobile width, reduced-motion state, and runtime errors.
- `action-trace.zip` records the browser action, DOM snapshots, and screenshots.
- `result.json` records the action, resulting URL, visible state, failed requests, and side-effect expectation.

A valid proof drives the user path through the proxy. It must capture the state before the action and the state after it. It must also verify browser request failures and any persisted side effects. The current pages are read-only, so the result records that no file, database, message, or remote side effect is expected.

Do not replace browser driving with internal setters or test-only endpoints. Production integrations may be mocked only at an existing production boundary. If a future path claims dry-run behavior, observe its files, network calls, and remote refs instead of trusting the label.

Inspect a trace with:

```sh
pnpm exec playwright show-trace ".verify-snicol/evidence/$SNICOL_VERIFY_RUN_ID/action-trace.zip"
```

Run the existing HTTP live check against the same proxy:

```sh
ROUTING_ORIGIN="http://127.0.0.1:${SNICOL_PROXY_PORT:-43102}" pnpm check:routes
```

Run the equivalent live check for the design app against either its standalone origin or the proxy:

```sh
DESIGN_ORIGIN="http://127.0.0.1:${SNICOL_DESIGN_PORT:-43103}" pnpm check:design-routes
```

## Cleanup

Stop only the process groups recorded for this run and remove its runtime metadata and logs:

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs cleanup
```

The helper never kills by process name. It leaves `.verify-snicol/evidence/$SNICOL_VERIFY_RUN_ID/` intact. Confirm that after cleanup:

```sh
test ! -d ".verify-snicol/runtime/$SNICOL_VERIFY_RUN_ID"
test -f ".verify-snicol/evidence/$SNICOL_VERIFY_RUN_ID/result.json"
```

## Helpers

`helpers/lifecycle.mjs` implements `launch`, `doctor`, and `cleanup`. It owns runtime metadata and exact PID-based teardown.

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs <launch|doctor|cleanup>
```

`helpers/drive.mjs` runs one mapped browser proof in Playwright's managed Chromium and writes persistent evidence.

```sh
./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

Install the managed browser once after dependency installation:

```sh
pnpm exec playwright install chromium
```
