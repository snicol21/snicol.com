# @snicol/ui

Shared color tokens, type, light and dark theme, site chrome, and motion for snicol.com.

## Adopting the theme on a new site

The package has no React theme provider. A new site gets the palette by installing the package, importing the stylesheet, and running the bootstrap script. Wrap the layout in `SiteShell` when the page should use the shared navigation. That shell renders `SiteDisplayControl`, an icon button that switches between light and dark. System stays the stored default until the visitor uses the button.

Add the workspace dependency:

```json
"@snicol/ui": "workspace:*"
```

Import the theme stylesheet. It defines the color tokens, maps `--primary`, `--primary-foreground`, and `--ring` to brand, and paints the page background and text. The same import loads the self-hosted faces and the motion helpers below. Do not add a font import in the app.

Body text uses IBM Plex Sans Variable (`--font-sans`). The wordmark, `h1`, `h2`, and `h3` use Bricolage Grotesque Variable (`--font-display`). Caveat (`--font-hand`, class `font-hand`) is the aside face. A section label uses the `section-label` class: uppercase, `0.875rem`, `0.14em` tracking, and `var(--brand-pop)`.

```tsx
import "@snicol/ui/styles.css";
import "@snicol/ui/site-shell.css";
```

Read the same values from TypeScript when a component needs the hex, not a CSS variable.

```tsx
import { snicolTheme } from "@snicol/ui";
```

Run `themeBootstrapScript` in `head` so the saved preference is applied before paint. `suppressHydrationWarning` on `html` covers the `data-theme` attribute the script sets.

```tsx
import type { ReactNode } from "react";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { themeBootstrapScript } from "@snicol/ui/theme";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <SiteShell activeSection="home">{children}</SiteShell>
      </body>
    </html>
  );
}
```

Pass `activeSection` as `"home"`, `"work"`, `"blog"`, or `"design"`. The menu is part of `SiteShell` and does not take extra links. For a page that needs the switch without the navigation, render `SiteDisplayControl` from `@snicol/ui/components/site-display-control` instead of `SiteShell`. Import `site-shell.css` either way, because the control uses those classes.

Print uses the light tokens. Both dark token blocks are inside `@media screen`, so a page set to dark still prints with the light palette.

Unknown routes render `NotFound` from `@snicol/ui/components/not-found`. Each app re-exports that component from `app/not-found.tsx`. The root layout wraps that page in `SiteShell`. The heading is Page not found. The line under it links to Home, Portfolio, Blog, and Design. No navigation item is current on that page.

The wordmark is the Home link. The visible text is `snicol.com`. The `s` uses `--snicol-wordmark-accent`, which is `--snicol-brand-copper` (`#b4461f` in light, `#ff9a6b` in dark). It does not use `--brand-pop`. `.com` uses `--muted-foreground`. The accessible name is `snicol.com, home`. It is set in the display face at semibold weight and tight tracking, from `--font-display`, `--snicol-font-weight-semibold`, and `--snicol-letter-spacing-tight`. When the reader allows motion, the bar mark plays once per browser session. A tiny script in the document head checks `sessionStorage` before first paint and sets `data-wordmark-play` only on the first visit, so later loads of Home, Portfolio, and Design show static `snicol.com` with no flash of the full name. Lowercase `spencer nicol` holds for 600ms. Then `p`, `e`, `n`, `c`, `e`, and `r` each fade out over 80ms, one every 80ms. The gap closes over 270ms with the spring curve only after that letter is gone, and no glyph moves vertically. `.com` then fades in over 150ms, and only its opacity changes. A plain click on the same page reverses from the current frame back to `spencer nicol`, then plays forward again. The letters that leave are `aria-hidden` and are not text nodes, so the link text stays `snicol.com`. `prefers-reduced-motion: reduce` and a page without JavaScript show the finished mark. A client navigation in the same document does not play it again. The same finished mark is in the site menu, on the not-found page, and on the sign-in page. The current route keeps `aria-current="page"` and fills its lamp with `--brand-pop`. The lamp sits on the active pill, which uses `--muted`. `--brand-pop` on `--muted` meets the 3:1 contrast minimum for a non-text indicator, in light and in dark. The tile is the favicon, and the bar does not render it.

## Brand files

Home serves the mark from `apps/home/public`. The proxy sends these paths to home, because they sit outside `/portfolio` and `/design`:

- `/favicon.svg`
- `/favicon.ico`
- `/favicon-32.png`
- `/apple-touch-icon.png`
- `/icon-192.png`
- `/icon-512.png`
- `/icon-maskable-192.png`
- `/icon-maskable-512.png`
- `/site.webmanifest`

`favicon.svg` is the adaptive mark. In a light scheme the tile is `#3b3bf0`, the S is `#ffffff`, and the lamp is `#ffcf5c`. When `prefers-color-scheme` is dark, the tile is `#8fa3ff`, the S is `#12151c`, and the lamp is `#d1005c`. `favicon.ico` is the light mark at 16, 32, and 48 pixels. `favicon-32.png` is the 32 pixel light mark.

`icon-192.png` and `icon-512.png` are that light mark, for manifest purpose `any`. `icon-maskable-192.png` and `icon-maskable-512.png` are purpose `maskable`. Each maskable file fills the square with `#3b3bf0`. The S and the lamp stay inside a centered circle of radius 40% of the icon, with space between the mark and that circle. `apple-touch-icon.png` is 180 by 180 pixels. Its background is opaque `#3b3bf0`. The S and the lamp sit in the inner 64% of the square, with about 18% clear on every side, because iOS masks the corners and adds no padding.

`site.webmanifest` lists the two `any` icons and the two `maskable` icons. `apple-touch-icon.png` is linked with `<link rel="apple-touch-icon">`. A manifest icon with no purpose counts as `any`, so the iOS file stays on that link. `theme_color` is `#3b3bf0`. `background_color` is `#fbfaf7`.

`scripts/generate-icons.mjs` reads `favicon.svg` and writes `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, and `apple-touch-icon.png`. It also reads `packages/ui/src/page-mark-data.ts` and writes one favicon set per first-level route other than Home. Run `pnpm icons:generate` to regenerate them.

Home and the manifest keep the S mark. Each other first-level route uses `pageIcons` from `@snicol/ui/site-icons`:

- `/icons/blog.svg`, and the same name for `notes`, `journal`, `portfolio`, `design`, `cli`, `about`, `now`, `resume`, `login`, `admin`, and `cms`
- `/icons/blog-32.png`
- `/icons/blog-apple-touch.png`

The SVG tile is `#3b3bf0` and the glyph is `#ffffff`. When `prefers-color-scheme` is dark, the tile is `#8fa3ff` and the glyph is `#12151c`. The PNG files use the light tile. The mark stays in the inner 64% of the square. Depth-2 pages use the parent route's set. The content app sets `blog`, `notes`, `journal`, and `cms` on those pages. Payload's `admin.meta.icons` sets the CMS tab icon. `CmsIcon` still loads `/favicon.svg`.

The home app serves the files from `apps/home/public/icons`. `scripts/routes.mjs` gives `/icons` to home, and the proxy rewrite follows that prefix. Every href is root-absolute, so a page under `/portfolio` or `/design` still requests the icon from the site root.

Home imports `siteIcons`. The document order is the SVG icon, the ICO fallback, the Apple touch icon, then the manifest. The Apple touch icon link sets `sizes="180x180"`. A page icon set uses the same order, with the page SVG, the 32px PNG, the page Apple touch icon, and the same manifest.

```tsx
import type { Metadata } from "next";
import { siteIcons } from "@snicol/ui/site-icons";

export const metadata: Metadata = {
  icons: siteIcons,
};
```

`themeStorageKey` is `snicol-design-theme`. The script reads that key from `localStorage`. Stored `light` or `dark` sets `data-theme` to the same value. A missing key, the stored value `system`, or any other value leaves `data-theme` unset. With the attribute unset, a dark `prefers-color-scheme` selects the dark tokens. `data-theme="light"` keeps the light tokens when the operating system is dark. `SiteDisplayControl` writes `light` or `dark` to the same key and updates the attribute. It does not write `system`. The preference is shared across apps on the same origin.

## Motion

Animate `transform` and `opacity`. Inline links are the exception: they transition color and underline, and they do not transform. Nothing loops or plays on its own.

### Tokens

| Custom property | Value | Tailwind theme key |
| --- | --- | --- |
| `--snicol-ease-out` | `cubic-bezier(0.3, 0.7, 0.4, 1)` | `--ease-out` |
| `--snicol-ease-out-pop` | `cubic-bezier(0.3, 0.7, 0.4, 1.5)` | `--ease-outPop` |
| `--snicol-duration-press` | `34ms` | `--duration-press` |
| `--snicol-duration-enter` | `250ms` | `--duration-enter` |
| `--snicol-duration-exit` | `600ms` | `--duration-exit` |
| `--snicol-duration-color-enter` | `150ms` | `--duration-colorEnter` |
| `--snicol-duration-color-exit` | `300ms` | `--duration-colorExit` |
| `--snicol-duration-spring` | `450ms` | `--duration-spring` |
| `--snicol-ease-spring` | `linear(0, 0.42 16%, 0.86 38%, 1.04 58%, 0.997 80%, 1)` | `--ease-spring` |

`--snicol-ease-out-pop` is unused by hover. The spring peaks at 4% and settles inside the 450ms duration. Use the spring for the theme icon. The route lamp uses the color enter and exit durations instead. Lift uses `--snicol-ease-out`.

These previous names still resolve:

| Previous name | Resolves to |
| --- | --- |
| `--snicol-motion-easing-standard` | `var(--snicol-ease-out)` |
| `--snicol-motion-duration-instant` | `0ms` |
| `--snicol-motion-duration-fast` | `120ms` |
| `--snicol-motion-duration-normal` | `180ms` |
| `--snicol-motion-duration-slow` | `320ms` |
| `--snicol-duration-spring` | `450ms` |
| `--snicol-ease-spring` | the 450ms spring above |

`duration-spring` and `ease-spring` are available because `src/styles/theme.css` maps those keys in `@theme`.

### Classes

At rest, transform transitions over `--snicol-duration-exit` with `--snicol-ease-out`. `background-color` and `color` transition over `--snicol-duration-color-exit`. Hover uses `--snicol-duration-enter` and `--snicol-ease-out`. Color hover uses `--snicol-duration-color-enter`. Press uses `--snicol-duration-press`. Hover rules sit in `@media (hover: hover) and (pointer: fine)`. Transform rules sit in `@media (prefers-reduced-motion: no-preference)`.

`snicol-lift` moves up `1px` on hover. It does not add a shadow. Press sets `translateY(0)`. The release uses `--snicol-ease-out`.

`snicol-press` scales to `0.96` while `:active`, then releases over `--snicol-duration-enter` with `--snicol-ease-out`. `CardLink` carries both classes, so the card follows the same press and lift.

`snicol-bar` is the app bar control. Hover fills `--muted` on the control's own box. Press scales the theme button and the menu button to `0.94`. Route links do not scale, so the lamp stays put. The wordmark rests with `nicol` in `--foreground` and presses to `scale(0.96)` without a color change. Hover moves `.com` from `--muted-foreground` to `--foreground`. The `s` stays `--snicol-wordmark-accent`. Menu rows use the same timing and fill the width inside the menu padding.

The route lamp does not move. The active lamp is `--brand-pop` at full opacity, with no transition of its own. An inactive lamp uses `--muted-foreground` at opacity 0. Under `@media (hover: hover) and (pointer: fine)`, hovering an inactive route fades that lamp to opacity 1 in place. The fade uses `--snicol-duration-color-exit` and `--snicol-ease-out` on the way out, and `--snicol-duration-color-enter` on the way in. `prefers-reduced-motion: reduce` sets the lamp `transition` to `none`. `SiteNav` does not call `useBoop`.

`snicol-card` does not move on its own. `Card` is static. It carries `snicol-card` and does not carry `snicol-lift` or `snicol-press`, so it has no hover tint, lift, shadow change, or transition. Hover on `a.snicol-card` and `button.snicol-card` shifts the background toward `--muted` and the border toward `--foreground`. It does not add a shadow. `:focus-visible` uses that same shift, and the focus ring stays. `CardLink` is that anchor. It carries `snicol-lift`, `snicol-press`, and `snicol-card`. Portfolio project entries are links and carry `snicol-lift` and `snicol-press`, so they lift `1px` and take the same background shift. Design catalog rows are links and use `snicol-row`: a fine pointer hover fills the row with `--muted`, in over `--snicol-duration-color-enter` and out over `--snicol-duration-color-exit`, both with `--snicol-ease-out`. The row does not lift, shadow, or round on hover, so the dividers stay visible. Keyboard focus keeps the focus ring.

`snicol-link` transitions `color` and `text-decoration-color` with the color enter and exit durations. Hover and `:focus-visible` draw an underline. An anchor also changes color to `--foreground`. The class does not set a transform.

`SiteDisplayControl` is one button. Its accessible name is the action: `Switch to dark theme` or `Switch to light theme`. A sun icon and a moon icon sit inside the button. The visible icon follows `data-theme` and `prefers-color-scheme`, the same signals the bootstrap script applies before paint. Light shows the sun. Dark shows the moon. System follows the color scheme until the visitor clicks. The icons cross-fade with rotate and scale, using the spring duration and the spring ease. Page colors do not transition. `html`, `body`, and `.site-shell-bar` swap background, text, and border color as soon as `data-theme` changes. `prefers-reduced-motion: reduce` sets the icon `transition` to `none`, so the sun and moon swap instantly.

The bar is sticky. At `50rem` and wider, Home, Portfolio, Blog, and Design stay inline beside the theme button and the menu button. The menu button stays visible at that width. Below `50rem`, the inline links hide. The menu button opens a navigation labelled `Site menu`. The groups are Writing (Blog, plus Notes and Journal when signed in), Work (Portfolio, Design), About me (About, Now, Resume), and Account. Signed out, Account is Sign in at `/login`. Signed in, Account is Admin and Sign out, then CMS lists CMS. Sign out posts to `/logout`. Notes, Journal, CMS, Admin, and Sign out are absent when signed out. Home is the wordmark, not a menu row. The bar has no Account icon.

`SiteShell` also renders the shared footer and the shared frame. `.site-frame` is `70rem` wide, centered, with the same inline padding on the bar, the page, and the footer. The footer uses the same groups as the menu, without Sign out. Signed out, that is Writing, Work, About me, and Account. Portfolio points at `/portfolio`. Contact links are the published email, LinkedIn, and GitHub entries from the resume. The copyright line is `© 2026 Spencer Nicol`.

### useBoop

Import `useBoop` from `@snicol/ui/use-boop`.

The hook renders the same markup on the server and on the first client render. The element stays at rest until hover or focus. It then holds the boop for `timing` milliseconds and springs back.

`useBoop` reads `prefers-reduced-motion: reduce` in the browser. While that query matches, `trigger` leaves the element at rest. The hook also clears a running boop when the preference changes.

| Option | Default | Meaning |
| --- | --- | --- |
| `x` | `2` | Horizontal shift, in pixels |
| `y` | `-4` | Vertical shift, in pixels |
| `rotation` | `-8` | Rotation, in degrees |
| `scale` | `1.05` | Scale multiplier |
| `timing` | `150` | Hold time before the return, in milliseconds |

Pass one object. Omitted fields use the defaults in `boopDefaults`.

| Field | What to do with it |
| --- | --- |
| `className` | Always `snicol-boop`. Put it on the element. |
| `style` | Sets `--snicol-boop-x`, `--snicol-boop-y`, `--snicol-boop-rotation`, and `--snicol-boop-scale`. |
| `dataBooped` | `"true"` while the boop is held, otherwise `"false"`. Pass it to `data-booped`. |
| `isBooped` | The same state as a boolean. |
| `trigger` | Starts a boop. |
| `onMouseEnter` | The same function as `trigger`. |
| `onFocus` | The same function as `trigger`. |

```tsx
import { useBoop } from "@snicol/ui/use-boop";

export function BoopButton() {
	const boop = useBoop();
	return (
		<button
			type="button"
			className={boop.className}
			style={boop.style}
			data-booped={boop.dataBooped}
			onMouseEnter={boop.onMouseEnter}
			onFocus={boop.onFocus}
		>
			Boop
		</button>
	);
}
```

The `snicol-boop` rule applies the translate, rotate, and scale from those custom properties while `data-booped="true"`.

### Reduced motion

Transform rules live in `@media (prefers-reduced-motion: no-preference)`. Under `prefers-reduced-motion: reduce`, those transforms do not apply. Color changes still run at the color enter and exit durations. `src/styles/motion.css` contains one `@media (prefers-reduced-motion: reduce)` block. Inside that block, the route lamp and the theme icons set `transform` to `none` and `transition` to `none`, so the lamp does not fade and the icon swap is instant. The wordmark play layer is hidden, and the resting mark stays at full opacity.

## Page backdrop

`SiteShell` paints `SiteBackdrop` behind every page. The scene is decorative: `aria-hidden="true"` and `pointer-events: none`. It does not hover. Layered ridges and a copper sun sit behind the header. Two birds of different sizes sit in the right third of that sky. The same ridges continue below the footer, after `--snicol-space-6` of clear background, and run to the page edge. Light is a sunset. The middle ridge uses `--brand-sun` mixed with copper. Dark uses the same drawing with the dark token values, including `--brand-deep` for that middle ridge, so the sky reads as dusk. The drawing is CSS gradients and inline SVG. It uses `--snicol-brand-copper`, `--brand-sun`, `--brand`, `--brand-deep`, `--background`, and `--foreground`. It does not use a photo, a new font, or a new dependency.

## Media frame

`MediaFrame` is the framed slot for a project motif or a photo. Import it from `@snicol/ui/components/media-frame`. `media` is required.

The frame is `width: 100%` with aspect ratio `8 / 5`. The radius is `--snicol-radius-lg` (1rem). The border is `--border`. Light theme adds a shadow of `0 8px 20px` mixed from `--brand` at 14%. `html[data-theme="dark"]` removes that shadow, and so does a dark `prefers-color-scheme` when `data-theme` is not `light`.

```tsx
import { MediaFrame } from "@snicol/ui/components/media-frame";

export function Frames() {
	return (
		<>
			<MediaFrame media={{ kind: "motif", motif: "clabsi", label: "Catching bloodstream infections sooner" }} />
			<MediaFrame
				media={{
					kind: "photo",
					src: "/photos/valley.jpg",
					alt: "Valley at dusk",
				}}
			/>
		</>
	);
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `kind` | yes | `"motif"` draws a project motif. `"photo"` renders an image. |
| `motif` | motif only | Motif id. |
| `label` | motif only | Accessible name, unless `decorative` is set. |
| `src` | photo only | Image URL. The image covers the frame with `object-fit: cover`. |
| `alt` | photo only | Accessible name of the photo. |
| `className` | no | Extra class on the frame. |

Motif colors read `--snicol-illo-sky`, `--snicol-illo-far`, `--snicol-illo-near`, `--snicol-illo-ground`, and `--snicol-illo-sun` from `src/styles/tokens.css`.
