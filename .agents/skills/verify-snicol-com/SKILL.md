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

Two runs can coexist when they use different IDs and ports. Override the defaults with `SNICOL_HOME_PORT`, `SNICOL_PORTFOLIO_PORT`, `SNICOL_PROXY_PORT`, and `SNICOL_DESIGN_PORT`.

## Launch

Start the home app, portfolio app, design app, and local proxy. The helper returns only after all four HTTP checks pass.

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs launch
```

The default URLs are `http://127.0.0.1:43100/`, `http://127.0.0.1:43101/portfolio`, `http://127.0.0.1:43102/`, and `http://127.0.0.1:43103/design`. Use the proxy URL for browser checks against home/portfolio.

**The design app is not routed through the proxy.** DS-4, not DS-2, owns its public routing; the local proxy (`scripts/proxy.mjs`) and `apps/proxy/vercel.json` are untouched by it. Always verify `/design` at its own standalone base-path URL, `http://127.0.0.1:<design-port>/design`, never through the proxy origin. See [features/design.md](features/design.md).

Teardown uses the same run ID:

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs cleanup
```

## Doctor

Run this before driving the browser when a page or request looks wrong:

```sh
./.agents/skills/verify-snicol-com/helpers/lifecycle.mjs doctor
```

It reads this run's PID and port metadata, checks that each recorded process is alive, requests both apps and the proxy, and matches source-grounded headings. A healthy result prints the run ID and all three ports.

## Drive

The managed Chromium driver verifies the home page call to action through the local proxy:

```sh
./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

It opens `/`, locates the `Explore the work` link by accessible role and name, clicks it, waits for `/portfolio`, and verifies the portfolio heading and `Field Notes` project. Read `features/README.md` before choosing another path. Keep selectors tied to the accessible names in the mapped feature file.

To verify a deployed proxy without starting local processes, set its origin:

```sh
SNICOL_VERIFY_ORIGIN="https://snicol-com-proxy.vercel.app" \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

Set `SNICOL_VERIFY_FEATURE=design` to drive the design catalog instead. It defaults to this run's `design` port from runtime state, or use `SNICOL_VERIFY_ORIGIN` to target any standalone design-app origin directly (the driver appends `/design` itself):

```sh
SNICOL_VERIFY_FEATURE=design \
SNICOL_VERIFY_ORIGIN="http://127.0.0.1:${SNICOL_DESIGN_PORT:-43103}" \
  ./.agents/skills/verify-snicol-com/helpers/drive.mjs
```

## Evidence

The driver writes these files to `.verify-snicol/evidence/$SNICOL_VERIFY_RUN_ID/`:

- `01-home-before-action.png` shows the actionable home state.
- `02-portfolio-after-action.png` shows the resulting portfolio state.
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

Run the equivalent live check for the standalone design app -- base path, a nested catalog route, a static asset, and an expected 404 -- against its own origin, never the proxy:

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
