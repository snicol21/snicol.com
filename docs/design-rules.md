# Design rules

The Drive doc '06 Design Direction' stays the decision log. This file is the quick reference. If they conflict, 06 wins, and this file gets fixed.

## Page header

Home (`/`) keeps the label `Spencer Nicol` from `pageHeaderLabel("/")` and has no breadcrumb. Every other page passes `breadcrumb` to `SitePageHeader`. `crumbTrail` in `packages/ui/src/site-routes.ts` starts that trail with Home. The component sets `data-first-line="breadcrumb"`. Index and section pages also keep `pageHeaderLabel` as the pink `.section-label`, under the trail and above the title. CMS pages use that same label, which is `Editor`, while the crumb stays `CMS`. The leading mark sits in that label row. The label row starts `var(--snicol-space-6)` below the trail. A page with no pink label keeps the mark in the line after the last word, inside a nowrap span, sized in em so the title line height stays put.

`scripts/check-page-headers.mjs` expects the trail at y 236. The crumb list and the pink label use `font-size: var(--snicol-text-sm)`, which is `0.875rem`. `font-weight` is `var(--snicol-font-weight-regular)`, which is `400`. `line-height` is `var(--snicol-line-height-normal)`, which is `1.5`. At a 16px root that is 14px type on a 21px line.

The title is `header.snicol-page-header h1`. `font-size` is `var(--snicol-text-5xl)`, which is `3.5rem` and 56px at a 16px root. Inside `@media (max-width: 640px)`, `font-size` is `var(--snicol-text-4xl)`, which is `2.5rem` and 40px. `font-weight` is `var(--snicol-font-weight-medium)`, which is `500`. `line-height` is `var(--snicol-line-height-tight)`, which is `0.98`.

Home still has its title at y 289. A page with a pink label sits 45px lower than Home, the same at 375 and 1280. The stylesheet does not set `top`. The bar height is `var(--snicol-bar-height)`, which is `4rem`. Header padding-top is `calc(var(--snicol-scene-height) - var(--snicol-bar-height) + var(--snicol-space-4))`. The title row adds `margin-top: var(--snicol-space-8)`. A header with no pink label adds one more line height to that margin and does not add the label gap. A post hero has no header title; its trail keeps a bottom margin of one line.

At `40rem` and below, a trail with middle crumbs keeps Home, replaces those crumbs with `...`, and ellipsizes the current crumb. Wider viewports show the full trail and ellipsize only the current crumb when it does not fit.

## Footer

These selectors in `packages/ui/src/styles/site-shell.css` set the gaps:

- `.site-footer .site-frame` uses `gap: var(--snicol-space-6)`, `padding-top: var(--snicol-space-6)`, and `padding-bottom: var(--snicol-space-6)`. `--snicol-space-6` is `1.5rem`, which is 24px at a 16px root.
- `.site-footer-links` uses `gap: var(--snicol-space-4)`. `--snicol-space-4` is `1rem`, which is 16px at a 16px root.
- At `@media (max-width: 50rem)`, `.site-footer-links` uses `column-gap: var(--snicol-space-4)` and `row-gap: 0`.
- `.site-footer-contact` uses `gap: var(--snicol-space-2) var(--snicol-space-4)`. `--snicol-space-2` is `0.5rem`.

`SiteFooter` in `packages/ui/src/components/site-footer.tsx` renders `visibleFooterGroups`. Each link is the page name alone, the same string as the h1. The first link of each group after the first includes `<span aria-hidden="true" className="site-footer-sep" />`. `.site-footer-sep` is `width: 1px` and `background: var(--border)`.

The groups follow `siteMenuGroups` in `packages/ui/src/site-routes.ts`. `visibleFooterGroups` drops Sign out.

## Routes

First-level routes are the `PageHeaderPath` values in `packages/ui/src/site-routes.ts`:

`/`, `/blog`, `/notes`, `/journal`, `/portfolio`, `/design`, `/about`, `/now`, `/resume`, `/login`, `/admin`, `/cms`.

`scripts/routes.mjs` exports that same set as `firstLevelRoutes`. `scripts/routes.test.mjs` locks the list. `pnpm check:routes` is `scripts/check-routing.mjs`. It requests the public pages, and the signed-out redirects for `/admin`, `/cms`, `/notes`, and `/journal`, on a running proxy.

## Menu and directory

`siteMenuGroups` in `packages/ui/src/site-routes.ts` is the menu. `visibleSiteMenuGroups` keeps an item only when `itemVisible` allows it for the session. Private items are absent from the signed-out HTML. They are not hidden with CSS.

Signed out, Writing lists Blog. Work lists Portfolio and Design. About me lists About, Now, and Resume. Account lists Sign in.

Signed in, Writing also lists Notes and Journal. Account lists Admin. Editor lists CMS. Sign out is the last item, under CMS, and it has no heading.

`visibleFooterGroups` drops Sign out. `visibleDirectoryGroups` drops Home and Sign out. The home directory in `apps/home/src/app/home-directory.tsx` calls `visibleSiteMenuGroups`, then drops Sign out. A card title is the page h1. Its kicker is the pink eyebrow. `pageListing` may include `description`. The card prints that sentence under the kicker when the field is set, and leaves no gap when it is absent. CMS is Editor, then CMS. A footer link is the page name alone, so CMS stays CMS.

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

Cards use a copper border and a copper title. `.work-card`, `.catalog-row`, and `.directory-card` set `border-color` to `var(--snicol-brand-copper)`. The titles are `.work-card h2`, `.catalog-row-title`, and `.directory-card-title`. That copper holds while hovered on a directory card and on a catalog row. `.directory-card[data-pending]:hover .directory-card-frame` keeps the copper border, and it beats `.directory-card:hover .directory-card-frame`. A catalog row keeps the copper border and title on hover, because `.snicol-row:hover` only changes the background. A work card title stays copper on hover. While the pointer is over a work card, `a.snicol-lift:not([data-slot="button"]):hover` sets the border color, because that selector is more specific than `.work-card[data-pending]`.

Text links and breadcrumbs use the 2px copper underline. `a[data-pending]` and `a.snicol-link[data-pending]` in `packages/ui/src/styles/motion.css`, and `.snicol-page-header__crumbs a[data-pending]` in `packages/ui/src/styles/site-page-header.css`, set the color and the underline color to `var(--snicol-brand-copper)` with `text-decoration-thickness: 2px`. The route, the wordmark, a post row, a work card, a catalog row, and a directory card set `text-decoration-line: none` on the anchor, so that underline stays off those surfaces. A post row in `packages/ui/src/styles/post-row.css` turns `.post-title` and `.post-row-cue` copper, underlines the title, and shifts `.post-row-arrow` by `var(--snicol-space-1)`.

A pathname commit keeps a visible cue for a 400 ms minimum. `pendingMinVisibleMs` is `400`. After that wait, the shell reads `document.activeViewTransition.finished`. When that value is a promise, the cue clears when the view transition finishes or rejects. With no view transition, the cue clears as soon as the 400 ms is up. A pathname commit before the cue is visible clears the session at once, so a fast navigation shows nothing.

A `pageshow` from the back-forward cache (`persisted` true), another click that would start a cue, and the 8 second safety timer also clear it. Those three clear on their own, without the 400 ms wait. `pendingSafetyMs` is `8000`, and that timer starts with the click.

`pendingTarget` leaves a click quiet when the button is not the primary button, when meta, ctrl, shift, or alt is held, when `target` is set to something other than `_self`, when the link has `download` or `data-no-pending`, when the protocol is not `http` or `https`, and when the link is the same document (same origin, pathname, and search). After the other handlers run, `pendingActivation` also leaves a prevented click quiet unless it is a same-origin path change. A click that is not prevented counts as a load, including an external link.

Reduced motion shows the final cue with no transition. `@media (prefers-reduced-motion: reduce)` sets `transition: none` on the route pill and bar, the wordmark pill and bar, the hamburger pill, the route lamp, and the post-row arrow.

Copper on the muted pill is 4.93:1 in light and 6.70:1 in dark. Light is `#b4461f` on `#f4f3f0`. Dark is `#ff9a6b` on `#2a2c33`. Those values are `--snicol-brand-copper` and `--muted`.

## Theme

Theme tokens live only in `@snicol/ui`. The values are in `packages/ui/src/styles/tokens.css`. Apps import them through `@snicol/ui/styles.css`. No app redeclares a token.
