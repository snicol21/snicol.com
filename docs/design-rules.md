# Design rules

The Drive doc '06 Design Direction' stays the decision log. This file is the quick reference. If they conflict, 06 wins, and this file gets fixed.

## Page header

Home (`/`) keeps the label `Spencer Nicol` from `pageHeaderLabel("/")` and has no breadcrumb. Every other page passes `breadcrumb` to `SitePageHeader`. `crumbTrail` in `packages/ui/src/site-routes.ts` starts that trail with Home. The component sets `data-first-line="breadcrumb"`. Index and section pages also keep `pageHeaderLabel` as the pink `.section-label`, under the trail and above the title. CMS pages use that same label, which is `Editor`, while the crumb stays `CMS`. The leading mark sits in that label row. The label row starts `var(--snicol-space-6)` below the trail. A page with no pink label keeps the mark in the line after the last word, inside a nowrap span, sized in em so the title line height stays put.

`scripts/check-page-headers.mjs` expects the trail at y 236. The crumb list and the pink label use `font-size: var(--snicol-text-sm)`, which is `0.875rem`. `font-weight` is `var(--snicol-font-weight-regular)`, which is `400`. `line-height` is `var(--snicol-line-height-normal)`, which is `1.5`. At a 16px root that is 14px type on a 21px line.

The title is `header.snicol-page-header h1`. `font-size` is `var(--snicol-text-5xl)`, which is `3.5rem` and 56px at a 16px root. Inside `@media (max-width: 640px)`, `font-size` is `var(--snicol-text-4xl)`, which is `2.5rem` and 40px. `font-weight` is `var(--snicol-font-weight-medium)`, which is `500`. `line-height` is `var(--snicol-line-height-tight)`, which is `0.98`.

Home still has its title at y 289. A page with a pink label sits 45px lower than Home at 1280. Below 640px the parent link is 44px tall, so that page sits 68px lower than Home. The stylesheet does not set `top`. The bar height is `var(--snicol-bar-height)`, which is `4rem`. Header padding-top is `calc(var(--snicol-scene-height) - var(--snicol-bar-height) + var(--snicol-space-4))`. The title row adds `margin-top: var(--snicol-space-8)`. A header with no pink label adds one more line height to that margin and does not add the label gap. A post hero has no header title; its trail keeps a bottom margin of one line.

At widths below `640px`, the header hides the crumb list and shows one parent link, `‹` plus the parent crumb label, with a `2.75rem` tap height. At `640px` and wider, the full trail stays visible and ellipsizes only the current crumb when it does not fit.

The header back chevron appears only on detail pages, where the path has two or more segments. It is a link to `parentPath`, named `Back to` plus the parent crumb. Home and the top-level indexes do not show it.

## Footer

These selectors in `packages/ui/src/styles/site-shell.css` set the gaps:

- `.site-footer .site-frame` uses `gap: var(--snicol-space-6)`, `padding-top: var(--snicol-space-6)`, and `padding-bottom: var(--snicol-space-6)`. `--snicol-space-6` is `1.5rem`, which is 24px at a 16px root. In Home Screen app mode, when the corner rail is in the page, that bottom padding becomes `calc(var(--to-corner-block-end) + 56px)`: the 44px button plus 12px of air, so the copyright clears both circles. The 24px padding stays in a browser tab and in print.
- `.site-footer-links` uses `gap: var(--snicol-space-4)`. `--snicol-space-4` is `1rem`, which is 16px at a 16px root.
- At `@media (max-width: 50rem)`, `.site-footer-links` uses `column-gap: var(--snicol-space-4)` and `row-gap: 0`.
- `.site-footer-contact` uses `gap: var(--snicol-space-2) var(--snicol-space-4)`. `--snicol-space-2` is `0.5rem`.

`SiteFooter` in `packages/ui/src/components/site-footer.tsx` renders `visibleFooterGroups`. Each link is the page name alone, the same string as the h1. The first link of each group after the first includes `<span aria-hidden="true" className="site-footer-sep" />`. `.site-footer-sep` is `width: 1px` and `background: var(--border)`.

The groups follow the public rows in `siteMenuGroups` in `packages/ui/src/site-routes.ts`. `visibleFooterGroups` keeps Blog, Today I Learned, Portfolio, Design, CLI, Kindoo, Family Story, About, Now, Uses, and Resume. Private and account links stay in the menu.

## Routes

First-level routes are the `PageHeaderPath` values in `packages/ui/src/site-routes.ts`:

`/`, `/blog`, `/til`, `/notes`, `/journal`, `/portfolio`, `/design`, `/cli`, `/about`, `/now`, `/uses`, `/resume`, `/login`, `/admin`, `/cms`. `/account/security` uses the same header and stays off the public footer.

`scripts/routes.mjs` exports that same set as `firstLevelRoutes`. `scripts/routes.test.mjs` locks the list. `pnpm check:routes` is `scripts/check-routing.mjs`. It requests the public pages, and the signed-out redirects for `/admin`, `/cms`, `/notes`, and `/journal`, on a running proxy.

## Menu and directory

`siteMenuGroups` in `packages/ui/src/site-routes.ts` is the menu. `SiteMenu` puts Home (`/`) first, above Writing. `visibleSiteMenuGroups` keeps an item only when `itemVisible` allows it for the session. Private items are absent from the signed-out HTML. They are not hidden with CSS.

Signed out, Writing lists Blog and Today I Learned. Work lists Portfolio, Design, CLI, Kindoo, and Family Story. About me lists About, Now, Uses, and Resume. Account lists Sign in.

Signed in, Writing also lists Notes and Journal. Account lists Admin and Security. Editor lists CMS. Sign out is the last item, under CMS, and it has no heading.

`visibleFooterGroups` keeps the public page names only. `visibleDirectoryGroups` drops Home and Sign out. The home directory in `apps/home/src/app/home-directory.tsx` calls `visibleSiteMenuGroups`, then drops Sign out. A card title is the page h1. Its kicker is the pink eyebrow. `pageListing` may include `description`. The card prints that sentence under the kicker when the field is set, and leaves no gap when it is absent. CMS is Editor, then CMS. A footer link is the page name alone.

## Payload CSS

Every Payload selector in `packages/ui/src/styles/payload-admin.css` is scoped to `.snicol-cms-shell`, or to `.snicol-cms-portal` plus a named portal surface. Payload classes use `[class~="..."]`.

The named surfaces in the scope test are `payload__modal-container`, `popup__content`, `payload-toast-container`, and `toolbar-popup__dropdown-items`.

Payload is pinned at `3.94.1` in `apps/content/package.json`. The scope test is `packages/ui/src/styles/payload-admin.test.mjs`, "shell rules stay on the shell and every portal rule names its surface".

`apps/content/src/admin/collection-list.tsx` names `useWindowInfo().breakpoints.s` as `smallBreak`. In Payload `3.94.1` that breakpoint is `(max-width: 768px)`.

## Directory art

The home directory draws one illustration per linked page. The files live in `apps/home/public/icons/` as `<page>-160` and `<page>-320`, in WebP and PNG. `DirectoryArt` in `packages/ui/src/components/page-marks.tsx` picks the file from the route. CLI is in the menu and is a directory card. Home keeps the profile portrait in the header. The nav uses `home-16` and `home-32`.

`.directory-card-mark` is a 96px circle. The image uses `object-fit: contain`. The circle uses `background: var(--muted)` and `box-shadow: 0 0 0 2px var(--border)`. The title and kicker sit in the vertical center of the card. `.directory-card-description` uses `color: var(--muted-foreground)`, `font-size: var(--snicol-text-sm)`, and `line-clamp: 2`.

## Pending link

A link that is still loading shows its cue after 250 ms. `pendingDelayMs` in `packages/ui/src/navigation-pending.ts` is `250`. `useNavigationPending` in `packages/ui/src/components/site-shell.tsx` waits one turn, so other click handlers can cancel the navigation, then sets `data-pending="true"` and `aria-busy="true"` on the link. The polite status lives in `.site-shell-status` (`role="status"`, `aria-live="polite"`) and reads `Loading` plus a label.

`pendingLabel` picks that label in order: a known route from `siteRoutes` or `siteMenuGroups` (Sign out is skipped), the first `aria-labelledby` target, `aria-label`, the first `h2`, `h3`, or `.catalog-row-title` inside the link, then the link text when it is shorter than 40 characters. The fallback label is `page`.

The muted pill is only for the top bar routes, the wordmark, and the hamburger. `.site-shell-route` and `.site-shell-wordmark` fill `::before` with `var(--muted)` and draw a 2px copper bar in `::after`. The route text and its lamp turn copper. The wordmark `.com` turns copper. A menu link marks the hamburger as well, and the hamburger clears with that link. `.site-shell-menu-button` uses the same muted pill and turns copper. It has no underline. An open menu link uses the text-link underline.

Home directory cards and work cards do not turn the border or the title copper on the acknowledgement or the pending cue. They keep the press scale. A top progress line shows from the acknowledgement. It is `html::before`, 3 px tall, `position: fixed` on the top edge of the viewport, `z-index: 40`, and `pointer-events: none`. It starts at `scaleX(0.3)` in the same style pass as `data-ack`. When motion is allowed it runs `snicol-nav-line` to `scaleX(0.9)` over 6 s with `cubic-bezier(0.1, 0.6, 0.3, 1)` and `forwards`. It never reaches full width, and it has no finish sweep. Reduced motion holds it at `scaleX(0.6)` with no animation. The colour is `var(--snicol-brand-copper)`. Light scrolled is `#b4461f`, 5.24:1 on `#fbfaf7`. Light, not scrolled, sits on the sky (sampled tan `#ccb78f`) and uses `color-mix(in srgb, var(--snicol-brand-copper) 62%, black)`, about `#702b13`, 5.25:1 on that tan. Dark, scrolled and not scrolled, is `#ff9a6b`, 8.77:1 on `#12151c` and 5.5:1 on the dark sky (sampled `#3b374b`). Forced colours draw the line as `Highlight` with `forced-color-adjust: none`. The `Highlight` declaration is `!important` because, without it, the light darker copper mix wins and `forced-color-adjust: none` keeps that mix. The line goes when `data-ack` is removed. There is no exit animation. The breathe is unchanged.

Catalog rows and post rows still turn copper from the acknowledgement on. `.catalog-row` sets `border-color` to `var(--snicol-brand-copper)` for `[data-ack="true"]` and for `[data-pending]`. The titles are `.catalog-row-title` and `.post-row .post-title`. The acknowledgement sets those colours with `transition-duration: 0s`. The underline stays on `[data-pending]` only. A catalog row keeps the copper border and title on hover, because `.snicol-row:hover` only changes the background. `@media (forced-colors: active)` sets the catalog row and post row border to `Highlight`.

Text links and breadcrumbs use the 2px copper underline. `a[data-pending]` and `a.snicol-link[data-pending]` in `packages/ui/src/styles/motion.css`, and `.snicol-page-header__crumbs a[data-pending]` in `packages/ui/src/styles/site-page-header.css`, set the color and the underline color to `var(--snicol-brand-copper)` with `text-decoration-thickness: 2px`. The route, the wordmark, a post row, a work card, a catalog row, and a directory card set `text-decoration-line: none` on the anchor, so that underline stays off those surfaces. A post row in `packages/ui/src/styles/post-row.css` turns `.post-title` and `.post-row-cue` copper, underlines the title, and shifts `.post-row-arrow` by `var(--snicol-space-1)`.

A pathname commit keeps a visible cue for a 400 ms minimum. `pendingMinVisibleMs` is `400`. After that wait, the shell reads `document.activeViewTransition.finished`. When that value is a promise, the cue clears when the view transition finishes or rejects. With no view transition, the cue clears as soon as the 400 ms is up. A pathname commit before the cue is visible clears the session at once, so a fast navigation shows nothing.

A `pageshow` from the back-forward cache (`persisted` true), another click that would start a cue, a tab that becomes visible again only when a hop is pending, and the 8 second safety timer also clear it. Those four clear on their own, without the 400 ms wait. A hidden tab leaves it alone. `pendingSafetyMs` is `8000`, and that timer starts with the click.

`pendingTarget` leaves a click quiet when the button is not the primary button, when meta, ctrl, shift, or alt is held, when `target` is set to something other than `_self`, when the link has `download` or `data-no-pending`, when the protocol is not `http` or `https`, and when the link is the same document (same origin, pathname, and search). After the other handlers run, `pendingActivation` also leaves a prevented click quiet unless it is a same-origin path change. A click that is not prevented counts as a load, including an external link.

Reduced motion shows the final cue with no transition. `@media (prefers-reduced-motion: reduce)` sets `transition: none` on the route pill and bar, the wordmark pill and bar, the hamburger pill, the route lamp, and the post-row arrow.

Copper on the muted pill is 4.93:1 in light and 6.70:1 in dark. Light is `#b4461f` on `#f4f3f0`. Dark is `#ff9a6b` on `#2a2c33`. Those values are `--snicol-brand-copper` and `--muted`.

## Click acknowledgement

`data-ack="true"` is set in the capture-phase click listener as soon as `pendingTarget` returns an anchor. That is the same gate as the cue. A trusted click then calls `preventDefault` and `stopImmediatePropagation`, and the shell waits for the next animation frame or `pendingFrameCapMs` (24), whichever comes first. The release calls `click` on that same anchor once, if it is still connected. The replay is untrusted, so it skips the hold and runs the 250 ms cue unchanged. A second click during the hold is swallowed, and the acknowledgement stays on the first anchor. A modified click, a middle click, a new tab, a download, a hash, and the same URL are not held. There is no pointerdown or touchstart script. The first visible change is that painted frame, including the progress line at 30 percent. Layer 1 stays CSS `:active` (`--snicol-duration-press`, 34 ms). Layer 2 is the held acknowledgement transform (`--snicol-duration-press`, 34 ms, `--snicol-ease-out`). Border and title colour do not transition.

| Target | Press (`:active`) | Held (`data-ack`) |
| --- | --- | --- |
| `.post-row`, `.catalog-row`, `.directory-card` | `scale(0.985)` | same scale |
| `.work-card` | existing `translateY(0) scale(0.96)` | same transform |
| `.site-shell-wordmark` | existing `scale(0.96)` | same scale, no colour |
| `.site-shell-route` | none | label copper, lamp opacity 1, copper lamp |
| `.site-shell-menu-button` | existing | icon copper, no pill |
| `a.snicol-link`, breadcrumbs, footer, any other anchor | none | copper, no underline |

The `data-ack` rules in `packages/ui/src/styles/motion.css` sit above the `data-pending` cue, so the cue wins colour when both are set. The cue adds the pill and the underline. On a catalog row and a post row, the border and the title colour are already on from the acknowledgement. Home and work cards do not change those colours. The progress line is on `html` and leaves with the acknowledgement. Clearing uses the element's own transition (300 ms colour, 600 ms transform). No new exit is added.

The acknowledgement is removed in every path that removes the cue: the pathname commit (immediately if the cue never showed, otherwise with the 400 ms minimum and any view transition), `pageshow` when `persisted` is true, another click, a tab that becomes visible again only when a hop is pending, the 8 second safety timer, and unmount. A hidden tab leaves it alone. `pendingActivation` returning `ignore` removes it on the replay's `setTimeout(0)` turn. On a trusted click the acknowledgement can show for under about 30 ms before that clear. Modified clicks, a new tab, `download`, `mailto:`, `tel:`, a hash, and the same URL never set it.

Under `prefers-reduced-motion: reduce` there is no scale and no transform transition. Colour and the lamp switch with `transition: none`. The progress line stays at 60 percent with no animation.

## Main-content breathing

`--snicol-nav-dim` is `0.85` in `packages/ui/src/styles/tokens.css`, next to the other motion tokens. `html[data-navigating="true"]` is set in the same 250 ms callback that sets `data-pending`. The breath is CSS only:

```css
@media (prefers-reduced-motion: no-preference) and (not (forced-colors: active)) {
  .site-shell-main {
    transition: opacity var(--snicol-motion-duration-normal) var(--snicol-ease-out);
  }
  html:not(.snicol-cms-portal)[data-navigating="true"] .site-shell-main {
    opacity: var(--snicol-nav-dim);
    transition: opacity var(--snicol-motion-duration-slow) ease-in-out 150ms;
  }
}
```

The 150 ms delay is why the ramp starts 400 ms after the click. The ramp is 320 ms (`--snicol-motion-duration-slow`, CSS `ease-in-out`) and rests at 0.85. The release is 180 ms (`--snicol-motion-duration-normal`, `--snicol-ease-out`) with no delay. There is no loop and no `will-change`.

`.site-shell-main` is the stable `div#main-content` in `SiteShell`. The page `<main>` inside it is not dimmed on its own. The bar, the frost, the footer, the backdrops, the skip link, and the status region are siblings and stay at full opacity. `html.snicol-cms-portal` (the Payload admin shell) does not match.

A pathname commit removes `data-navigating` immediately, including when the cue is still inside its 400 ms minimum. The acknowledgement and the cue stay until that minimum, then until `document.activeViewTransition.finished` settles. A commit before 250 ms never arms the breath. Back-forward cache, another click, unmount, a tab that becomes visible again only when a hop is pending, and the 8 second timer clear the breath together with the acknowledgement and the cue. A hidden tab leaves them alone. The shell does not clear the dim in `pageswap`, and it adds no view-transition pseudo rule for the opacity.

`html[data-navigating="true"] .post-row:not([data-pending]) .post-title` sets `view-transition-name: none !important`, same precedent as `html[data-theme-switch] .post-title`. The clicked row keeps its name.

Loads that finish by 400 ms never leave opacity 1. At 450 ms the dip is about 0.7 point (opacity 0.993). At 500 ms it is about 3.1 points. From 720 ms the rest value is 0.85 and no lower. Muted text at 0.85 stays at least 4.5:1 in both themes. Copper link text at the bottom of the dip is 4.0:1 in light. That link is the one just chosen, and it also carries the 2 px copper underline.

Reduced motion and forced colours do not change opacity. The status text is unchanged. The dimmed main stays interactive: no `pointer-events: none`, no `inert`, and no `aria-busy` on main.

## Theme

Theme tokens live only in `@snicol/ui`. The values are in `packages/ui/src/styles/tokens.css`. Apps import them through `@snicol/ui/styles.css`. No app redeclares a token.

## Tap targets

A control has a hit area of at least 44 by 44 px. A control smaller than that keeps its visible size and gets the rest from a pseudo-element or from its own padding. Two small controls next to each other share the gap so their hit areas do not overlap. Footer links follow their own rule.
