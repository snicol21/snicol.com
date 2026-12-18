# Rows 24 and 25: accessibility and performance

Audit of Home, Work, Design, and the registry proof page. The dark destructive button and badge on Design were below 4.5:1. White text and the pink hue stayed. The dark background is a 57 percent wash, and that wash follows the theme the page shows. Home card names were not changed.

## Scope

| Page | URL |
| --- | --- |
| Home | https://snicol.com/ |
| Work | https://snicol.com/portfolio |
| Design | https://snicol.com/design |
| Registry proof | https://snicol.com/design/registry-proof |

`/work` is a 404 on purpose and was not audited.

Before numbers are the live site. After numbers are a production build of this commit, started with `next start` and served through `scripts/proxy.mjs` at `http://127.0.0.1:3002`. Lighthouse still applied its own simulated throttling in both places. Localhost is not the public network, so the after times are not a fix.

Tools: Lighthouse 13.9.0, axe-core 4.14.1, Chrome 157. Each Lighthouse cell is three runs. The reported score is the median. The three runs are listed under it.

Lab navigation mode does not report INP. Total blocking time is the lab stand-in. The Chrome UX Report block in the Lighthouse JSON was empty, so there is no field INP.

Performance must-fix bar used here: a median in the poor range. That is LCP over 4 s, CLS over 0.25, or TBT over 600 ms. Needs improvement is recorded and not treated as must-fix.

Accessibility must-fix bar used here: a WCAG A or AA failure that axe marks critical or serious, or a keyboard, name, focus, landmark, heading, or contrast failure in the manual pass. The contrast fix is the smallest opacity change that passes on the rendered page.

## Must-fix

### Dark destructive contrast on Design, fixed

axe `color-contrast` was serious on Design in the dark theme, at 1280 and at 375. Two nodes failed: the destructive `Button` and the destructive `Badge` in the component showcase.

Before, at rest, white `#ffffff` on the painted background `#a06881` was 4.382:1. WCAG 1.4.3 AA for this text size is 4.5:1. The controls sit on the page background `#12151c`, not on a card. The destructive token is `#ffa0c4`. `dark:bg-destructive/60` is `color-mix(in oklab, var(--destructive) 60%, transparent)`, which computed as alpha 0.6 and painted `#a06881`.

A straight 58 percent sRGB blend would have been about 4.58:1. The rendered oklab mix is different. `color-mix` at 58 percent computed as alpha 0.593 and painted a color at 4.444:1, still under 4.5. At 57 percent the mix computes as alpha 0.57. That is the opacity these controls use on a dark page.

Hover, before the fix: `hover:bg-destructive/90` on the button, and `[a&]:hover:bg-destructive/90` on the badge, sit inside `@media (hover: hover)`. On a fine pointer those rules override the wash. The 90 percent mix computes as alpha 0.9, paints `#e792b3` over `#12151c`, and is 2.293:1 with white. The badge in the showcase is a `span`, so the anchor hover rule does not apply to it. The button hover rule does apply on a fine pointer.

The first contrast change used Tailwind `dark:` classes. Those classes sit inside `@media (prefers-color-scheme: dark)`, so they follow the device color setting. The page theme follows `data-theme` on the root, or the device setting when the stored choice is System. When the device setting and the chosen theme disagreed, the wash did not match the page:

- Device light and chosen dark: the page was dark, the controls stayed solid `#ffa0c4`, and white text was 1.896:1. Button hover was `#e792b3` at 2.293:1.
- Device dark and chosen light: the page was light, the dark wash still applied, and white text was 2.588:1 at rest and on hover.

The dark background rules now live in `packages/ui/src/styles/destructive-contrast.css`, imported by `packages/ui/src/styles/theme.css`. They apply when `html[data-theme="dark"]` is set, and when the root has no `data-theme="light"` and the device prefers dark. They set the 57 percent mix at rest, and on hover for the button and for an anchor badge. The global Tailwind `dark:` variant was not changed. The destructive variants in `packages/ui/src/components/ui/button.tsx`, `packages/ui/src/components/ui/badge.tsx`, and `apps/design/src/registry-proof/button.tsx` no longer carry the `dark:` background classes. Light hover stays `hover:bg-destructive/90` on the button.

Measured on a production build of Design, from screenshot pixels of the control background, white text `#ffffff`. The same pixels and ratios were recorded at 1280 and at 375.

| Device | Chosen theme | Page | Button rest | Button hover | Badge rest | Badge hover |
| --- | --- | --- | --- | --- | --- | --- |
| light | light | light | `#a83f69`, 5.866:1 | `#b15278`, 4.83:1 | `#a83f69`, 5.866:1 | `#a83f69`, 5.866:1 |
| dark | dark | dark | `#98647b`, 4.726:1 | `#98647b`, 4.726:1 | `#98647b`, 4.726:1 | `#98647b`, 4.726:1 |
| light | dark | dark | `#98647b`, 4.726:1 | `#98647b`, 4.726:1 | `#98647b`, 4.726:1 | `#98647b`, 4.726:1 |
| dark | light | light | `#a83f69`, 5.866:1 | `#b15278`, 4.83:1 | `#a83f69`, 5.866:1 | `#a83f69`, 5.866:1 |

System matched the device setting. Device light with System stored painted the light row. Device dark with System stored painted the dark row. Computed style, composited onto the page background, was `#a83f69` at 5.866:1 on a light page, `#b15278` at 4.83:1 for the light button hover, and `#99647c` at 4.7:1 on a dark page. Both the screenshot pixels and the computed composite are at least 4.5:1.

Light theme appearance is unchanged when the page shows light. A light page still paints both controls as solid `#a83f69` with white text at 5.866:1.

`packages/ui/registry.json` points at `src/components/ui/button.tsx` and does not repeat the class string.

After the rebuild, axe-core 4.14.1 on `/design` reported no WCAG A or AA violations for each device and stored-theme pair above, including System, at 1280 and at 375.

Home, Portfolio, and registry proof did not fail this check. The registry proof buttons on the page are the default variant, not destructive. The copied source still uses the same destructive classes as the package button.

## Not must-fix

### Home cards and the latest post fail label-in-name

axe `label-content-name-mismatch` is serious on Home in light and dark, at 1280 and at 375. Nine nodes: the eight signed-out directory cards, and the latest-writing post row for Big O Notation.

The directory card's accessible name is its visible title, such as "Blog". The description is linked with `aria-describedby`. The kicker is a category label. The latest post row follows 06 Design Direction. Its accessible name is "`<title>` Read post". `aria-describedby` points to the excerpt. The title is in the accessible name.

Lighthouse 13.9 keeps this audit at weight 0 in the hidden group, and the accessibility category is 100. The home directory cards and the latest post were left unchanged.

### Home hydration error #418

A headless load of live Home logs minified React error #418 (server HTML did not match the client) and this warning: a speculation rule set was ignored because it was inserted with `innerHTML`. Portfolio, Design, and registry proof did not log it.

The same load against the local production server for this commit did not log the error or the warning. Live script URLs use `/_next/static/immutable/chunks/`. The local server uses `/_next/static/chunks/`. The live asset pipeline is not the same process as `next start`.

Lighthouse best-practices on live Home is 96 because of the console error. Accessibility is 100. Home mobile TBT median is 67 ms. The error does not push a Core Web Vital into the poor range. Not changed.

Home still renders one `<script type="speculationrules">` from `dangerouslySetInnerHTML` in `apps/home/src/app/page.tsx`. Chrome does not keep speculation rules that script insertion puts in with `innerHTML`. That is noted with the live warning. Not changed.

### Home mobile LCP is in needs improvement on the live site

Live Home mobile LCP median is 2.6 s (runs 2.76 s, 2.59 s, 2.59 s). Good is 2.5 s or under. Poor is over 4 s. The LCP element is `h1#home-title`. CLS is 0. TBT median is 67 ms. Performance median is 96.

The local production run of the same page is LCP 0.9 s and performance 100. That gap is the machine and the network, not a code change. Not changed.

### Other Lighthouse opportunities

Lighthouse lists unused JavaScript (about 50 KiB on live Home), unused CSS, and a small render-blocking estimate. None of those put a vital into the poor range. Not changed.

axe also returned `color-contrast` incomplete on every page. Incomplete means axe could not decide. Those nodes are not violations.

## Checks that passed

axe violations on Portfolio and registry proof: none, in light and dark, at 1280 and at 375.

Keyboard, after the page had settled, on all four URLs at 375: Tab reaches Skip to content, the wordmark, the theme button, and Open menu. The menu button outline is a solid 2 px ring. Enter opens the menu and moves focus inside it. Escape closes it and returns focus to the button. No focus stop in the tab sample had an empty outline, an empty shadow, and no underline together.

Home heading order in the light 1280 pass: one `h1`, then `h2` Latest writing, then `h3` on the post. Each page has one `main`. Navigation landmarks that were checked expose Primary, Site menu, Breadcrumb, or Footer.

## Lighthouse medians

Scores are 0 to 100. LCP and TBT are milliseconds. CLS is the lab score.

### Live production, https://snicol.com

| Page | Form | Perf | A11y | Best practices | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home | mobile | 96 | 100 | 96 | 2594 | 0 | 67 |
| Home | desktop | 100 | 100 | 96 | 595 | 0 | 0 |
| Portfolio | mobile | 100 | 100 | 100 | 1689 | 0 | 55 |
| Portfolio | desktop | 100 | 100 | 100 | 409 | 0 | 0 |
| Design | mobile | 100 | 100 | 100 | 1089 | 0 | 74 |
| Design | desktop | 100 | 100 | 100 | 326 | 0 | 0 |
| Registry proof | mobile | 100 | 100 | 100 | 944 | 0 | 81 |
| Registry proof | desktop | 100 | 100 | 100 | 279 | 0.002 | 0 |

Runs, in the order they were taken:

- Home mobile performance 96, 97, 95. LCP 2760, 2594, 2594. TBT 67, 56, 175.
- Home desktop performance 100, 100, 100. LCP 595, 595, 596. TBT 0, 0, 0.
- Portfolio mobile performance 100, 100, 99. LCP 1705, 1617, 1689. TBT 55, 46, 96.
- Portfolio desktop performance 100, 100, 100. LCP 410, 409, 401. TBT 0, 0, 0.
- Design mobile performance 100, 100, 100. LCP 1102, 1085, 1089. TBT 74, 75, 72.
- Design desktop performance 100, 100, 100. LCP 319, 327, 326. TBT 0, 0, 0.
- Registry proof mobile performance 100, 100, 100. LCP 940, 944, 952. TBT 88, 81, 54.
- Registry proof desktop performance 100, 100, 100. LCP 287, 277, 279. CLS 0.002 each run. TBT 0, 0, 0.

### Local production build, http://127.0.0.1:3002

| Page | Form | Perf | A11y | Best practices | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home | mobile | 100 | 100 | 100 | 918 | 0 | 40 |
| Home | desktop | 100 | 100 | 100 | 255 | 0 | 0 |
| Portfolio | mobile | 99 | 100 | 100 | 1946 | 0 | 33 |
| Portfolio | desktop | 100 | 100 | 100 | 480 | 0 | 0 |
| Design | mobile | 100 | 100 | 100 | 910 | 0 | 51 |
| Design | desktop | 100 | 100 | 100 | 251 | 0 | 0 |
| Registry proof | mobile | 100 | 100 | 100 | 910 | 0 | 43 |
| Registry proof | desktop | 100 | 100 | 100 | 255 | 0.002 | 0 |

Runs:

- Home mobile performance 100, 100, 100. LCP 920, 914, 918. TBT 40, 38, 41.
- Home desktop LCP 255, 255, 253.
- Portfolio mobile performance 99, 99, 100. LCP 2120, 1946, 1873. TBT 31, 34, 33.
- Portfolio desktop LCP 483, 480, 477.
- Design mobile LCP 910, 910, 912. TBT 51, 50, 52.
- Design desktop LCP 251, 255, 249.
- Registry proof mobile LCP 910, 908, 910. TBT 38, 45, 43.
- Registry proof desktop LCP 251, 255, 255. CLS 0.002 each run.

## Client JavaScript gzip

Method for both environments: download every first-party `script src` and modulepreload with identity encoding, then gzip with Node `zlib` at the default level, and sum the bytes. Shared chunks count once in the app row.

| App | Page | Live gzip bytes | Local production gzip bytes |
| --- | --- | --- | --- |
| home | `/` | 199779 | 199536 |
| portfolio | `/portfolio` | 212920 | 212683 |
| design | `/design` | 236855 | 236619 |
| design | `/design/registry-proof` | 227248 | 227012 |

App totals, unique first-party files across the pages of that app:

| App | Live files | Live gzip | Local files | Local gzip |
| --- | --- | --- | --- | --- |
| home | 9 | 199779 | 9 | 199536 |
| portfolio | 10 | 212920 | 10 | 212683 |
| design | 13 | 240744 | 13 | 240508 |

The local build is a few hundred bytes smaller. The live files are the deployed chunks (`/immutable/chunks/`). The local files are this machine's `next start` chunks. This pull request changes the destructive button and badge class strings and adds the theme-following contrast stylesheet. Those edits do not add client JavaScript.

## Raw reports

Lighthouse JSON and HTML for all 48 runs (24 live, 24 local) are under `/opt/cursor/artifacts/rows-024-025/`. They are about 32 MB, so they are not in the git tree. `a11y-live.json`, `console-live.json`, `js-gzip-before.json`, `js-gzip-after.json`, and `medians.json` are in that same directory.
