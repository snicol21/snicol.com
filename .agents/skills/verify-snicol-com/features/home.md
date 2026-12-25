# Home

The home page introduces Spencer and links into Portfolio, Design, Now, and About. It shares the instrument bar for Home, Portfolio, Blog, and Design.

## Sub-features

- Shared navigation with the `snicol.com` wordmark, inline Home, Portfolio, Blog, and Design routes at wide widths, and a grouped site menu: Writing (Blog, Today I Learned), Work (Portfolio, Design, CLI, Kindoo, Family Story, Leisel Rose), About me (About, Now, Uses, Resume), and Account (Sign in).
- The introduction `I build design systems and front-end platforms at Mayo Clinic Platform.`
- The personal line about softball, ballet, the soccer sideline, and indoor soccer.
- The handwritten aside `From Salt Lake City.` in the package hand face.
- Latest writing sits directly under the introduction. A three-tile directory of the public pages follows: Writing (Blog, Today I Learned), Work & Apps (Portfolio, Design, CLI, Kindoo, Family Story, Leisel Rose), and About (About, Now, Uses, Resume). Home stays on the wordmark. Sign in stays in the menu. Notes, Journal, Admin, Security, and CMS appear in the header Account menu only when signed in.
- The shared footer lists the public pages only: Blog, Today I Learned, Portfolio, Design, CLI, Kindoo, Family Story, Leisel Rose, About, Now, Uses, and Resume, plus the published contact links and `© 2026 Spencer Nicol`. Sign in, Notes, Journal, Admin, CMS, and Sign out stay in the menu.
- The shared theme button. System is the default until the visitor switches to light or dark.

## How to get to it (user POV)

Open the proxy root at `/`. Use the shared bar to navigate to Work or Design. From either destination, use `Home` to return.

## Driving it with Playwright

Open `/` through the proxy. Verify the preserved copy and metadata, one shared primary navigation, exactly one active Home route, the menu-backed directory, and the three literal public destinations in the bar. Verify the Work and Design links without JavaScript, then traverse the shared controls in reading order. Select dark mode by pointer and keyboard, compare selected and stored state with the computed page colors, and reload to verify persistence. Select light mode and capture both themes. Check reduced motion and a 390-pixel viewport. At 1440, confirm a directory link still lifts on hover. Open `/resume` and `/about` at 1440 and 375. Both pages use the shared frame. At 1440 the sidebar sits to the left of the main column and sticks. At 375 the columns stack and the page does not overflow. On About, at 1280 and at 375, the h1 comes before every h2 and the contact links are list items. The name sits above Contact on a phone. Cards that are not links keep the same shadow and position on hover. Return Home. Navigate to Work and Design, verify the light preference persists across both app boundaries, and return Home. On Work, a project card still lifts. On Design, a catalog row still tints, and the static card demo does not.

The observable end state is the home URL after a complete cross-app round trip. `helpers/drive.mjs` implements this proof and records console, hydration, page, and request failures.

## Gotchas

The shared route links cross between independent Next.js apps and use ordinary anchors. Test them through the proxy, not by changing the page URL in code. Theme persistence must be exercised through the shared shell control. The only persisted side effect is the `snicol-design-theme` preference in `localStorage`.
