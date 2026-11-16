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

Pass `activeSection` as `"home"`, `"work"`, or `"design"`. Pass `menuItems` to add links after Resume and before Sign in. Leave it unset on signed-out pages so Admin and other private links stay out of the menu. For a page that needs the switch without the navigation, render `SiteDisplayControl` from `@snicol/ui/components/site-display-control` instead of `SiteShell`. Import `site-shell.css` either way, because the control uses those classes.

Print uses the light tokens. Both dark token blocks are inside `@media screen`, so a page set to dark still prints with the light palette.

Unknown routes render `NotFound` from `@snicol/ui/components/not-found`. Each app re-exports that component from `app/not-found.tsx`. The page uses the background token, a display-face heading, one line of copy, and the primary button linking to `/`. No navigation item is current on that page.

The wordmark is the Home link. The visible text is `snicol.com`. The `s` uses `--snicol-wordmark-accent`, which is `--snicol-brand-copper` (`#b4461f` in light, `#ff9a6b` in dark). It does not use `--brand-pop`. `.com` uses `--muted-foreground`. The accessible name is `snicol.com, home`. It is set in the display face at semibold weight and tight tracking, from `--font-display`, `--snicol-font-weight-semibold`, and `--snicol-letter-spacing-tight`. The same mark is in the site menu, on the not-found page, and on the sign-in page. The current route keeps `aria-current="page"` and fills its lamp with `--brand-pop`. The lamp sits on the active pill, which uses `--muted`. `--brand-pop` on `--muted` meets the 3:1 contrast minimum for a non-text indicator, in light and in dark. The tile is the favicon, and the bar does not render it.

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

`scripts/generate-icons.mjs` reads `favicon.svg` and writes `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, and `apple-touch-icon.png`. Run `pnpm icons:generate` to regenerate them.

Home, portfolio, and design import the same link list from `@snicol/ui/site-icons`. The document order is the SVG icon, the ICO fallback, the Apple touch icon, then the manifest. The Apple touch icon link sets `sizes="180x180"`. Every href is root-absolute, so a page under `/portfolio` or `/design` still requests the mark from the site root.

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

`--snicol-ease-out-pop` is for hover entry only. The spring peaks at 4% and settles inside the 450ms duration. Use the spring for the theme icon and the Wasatch scene. The route lamp uses the color enter and exit durations instead.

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

At rest, transform transitions over `--snicol-duration-exit` with `--snicol-ease-out`. `background-color` and `color` transition over `--snicol-duration-color-exit`. Hover uses `--snicol-duration-enter`. Transform hover entry uses `--snicol-ease-out-pop`. Color hover uses `--snicol-duration-color-enter`. Press uses `--snicol-duration-press`. Hover rules sit in `@media (hover: hover) and (pointer: fine)`. Transform rules sit in `@media (prefers-reduced-motion: no-preference)`.

`snicol-lift` moves up `2px` on hover. Press sets `translateY(0)`. The release uses `--snicol-ease-out`, so it does not overshoot.

`snicol-press` scales to `0.96` while `:active`, then releases over `--snicol-duration-enter` with `--snicol-ease-out`. `CardLink` carries both classes, so the card follows the same press and lift.

`snicol-bar` is the app bar control. Hover fills `--muted` on the control's own box. Press scales theme, account, and menu buttons to `0.94`. Route links do not scale, so the lamp stays put. The wordmark rests with `nicol` in `--foreground` and presses to `scale(0.96)` without a color change. Hover moves `.com` from `--muted-foreground` to `--foreground`. The `s` stays `--snicol-wordmark-accent`. Menu rows use the same timing and fill the width inside the menu padding.

The route lamp does not move. The active lamp is `--brand-pop` at full opacity, with no transition of its own. An inactive lamp uses `--muted-foreground` at opacity 0. Under `@media (hover: hover) and (pointer: fine)`, hovering an inactive route fades that lamp to opacity 1 in place. The fade uses `--snicol-duration-color-exit` and `--snicol-ease-out` on the way out, and `--snicol-duration-color-enter` on the way in. `prefers-reduced-motion: reduce` sets the lamp `transition` to `none`. `SiteNav` does not call `useBoop`.

`snicol-card` does not move on its own. `Card` is static. It carries `snicol-card` and does not carry `snicol-lift` or `snicol-press`, so it has no hover tint, lift, shadow change, or transition. Hover and `:focus-within` set a brand-tinted shadow only on `a.snicol-card` and `button.snicol-card`. `CardLink` is that anchor. It carries `snicol-lift`, `snicol-press`, and `snicol-card`. The shadow uses the same offset and blur as `--snicol-shadow-raised`, colored with `color-mix` and `--brand`, because the shadow tokens are neutral. `box-shadow` is not in the transition, so the change does not move layout. Portfolio project entries are links and carry `snicol-lift` and `snicol-press`. Design catalog rows are links and use `snicol-row`: a fine pointer hover fills the row with `--muted`, in over `--snicol-duration-color-enter` and out over `--snicol-duration-color-exit`, both with `--snicol-ease-out`. The row does not lift, shadow, or round on hover, so the dividers stay visible. Keyboard focus keeps the focus ring.

`snicol-link` transitions `color` and `text-decoration-color` with the color enter and exit durations. Hover and `:focus-visible` draw an underline. An anchor also changes color to `--foreground`. The class does not set a transform.

`SiteDisplayControl` is one button. Its accessible name is the action: `Switch to dark theme` or `Switch to light theme`. A sun icon and a moon icon sit inside the button. The visible icon follows `data-theme` and `prefers-color-scheme`, the same signals the bootstrap script applies before paint. Light shows the sun. Dark shows the moon. System follows the color scheme until the visitor clicks. The icons cross-fade with rotate and scale, using the spring duration and the spring ease. Page colors do not transition. `html`, `body`, and `.site-shell-bar` swap background, text, and border color as soon as `data-theme` changes. `prefers-reduced-motion: reduce` sets the icon `transition` to `none`, so the sun and moon swap instantly.

The bar is sticky. At `50rem` and wider, Home, Portfolio, and Design stay inline beside the theme button and the menu button. Below `50rem`, the inline links hide. The menu button opens a navigation labelled `Site menu` with Home, Portfolio, Design, About, Now, Resume, and Sign in. Sign in points at `/login`. The menu does not include `/admin` unless the app passes that link in `menuItems`.

`SiteShell` also renders the shared footer and the shared frame. `.site-frame` is `70rem` wide, centered, with the same inline padding on the bar, the page, and the footer. The footer navigation lists Home, Portfolio, Design, About, Now, and Resume. Portfolio points at `/portfolio`. Contact links are the published email, LinkedIn, and GitHub entries from the resume. The copyright line is `© 2026 Spencer Nicol`.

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

Transform rules live in `@media (prefers-reduced-motion: no-preference)`. Under `prefers-reduced-motion: reduce`, those transforms do not apply. Color changes still run at the color enter and exit durations. `src/styles/motion.css` contains one `@media (prefers-reduced-motion: reduce)` block. Inside that block, the route lamp, the sun, the moon, and the Wasatch scene set `transform` to `none` and `transition` to `none`, so the lamp does not fade and the icon swap is instant. The skier stays hidden. See Hero illustration.

## Hero illustration

`MediaFrame` is the framed slot for the home hero. Import it from `@snicol/ui/components/media-frame`.

The frame is `width: 100%` with aspect ratio `8 / 5`, so the slot has a height before the drawing paints. The radius is `--snicol-radius-lg` (1rem). The border is `--border`. Light theme adds a shadow of `0 8px 20px` mixed from `--brand` at 14%. `html[data-theme="dark"]` removes that shadow, and so does a dark `prefers-color-scheme` when `data-theme` is not `light`.

Omit `media` to draw the Wasatch skyline. Pass a photo to show that image in the same frame. The frame size does not change.

```tsx
import { MediaFrame } from "@snicol/ui/components/media-frame";

export function Hero() {
	return (
		<>
			<MediaFrame />
			<MediaFrame
				media={{
					kind: "photo",
					src: "/photos/wasatch.jpg",
					alt: "Wasatch mountains from the Salt Lake valley",
				}}
			/>
		</>
	);
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `kind` | yes | `"illustration"` draws the skyline. `"photo"` renders an image. |
| `src` | photo only | Image URL. The image covers the frame with `object-fit: cover`. |
| `alt` | photo only | Accessible name of the photo. |
| `className` | no | Extra class on the frame. Home passes `hero-media`. |

The drawing is inline SVG. The sky, the ridges, the ground, and the sun read named tokens from `src/styles/tokens.css`. The SVG does not contain a hex color, and no script reads the theme.

| Token | Light | Dark |
| --- | --- | --- |
| `--snicol-illo-sky` | `color-mix(in srgb, var(--brand) 7%, var(--background))` | `color-mix(in srgb, var(--brand-deep) 14%, var(--background))` |
| `--snicol-illo-far` | `color-mix(in srgb, var(--brand) 28%, var(--background))` | `color-mix(in srgb, var(--brand) 36%, var(--background))` |
| `--snicol-illo-near` | `color-mix(in srgb, var(--brand-deep) 75%, var(--background))` | `color-mix(in srgb, var(--foreground) 84%, var(--brand-deep))` |
| `--snicol-illo-ground` | `color-mix(in srgb, var(--brand) 4%, var(--background))` | `color-mix(in srgb, var(--foreground) 10%, var(--background))` |
| `--snicol-illo-sun` | `#ffc23d` | `var(--brand-sun)` |

The moon uses `--foreground`. The stars use `--brand-sun`. The skier uses `--brand-pop`.

Light shows the sun. Dark shows the moon and four stars. `html[data-theme="dark"]` selects the moon. A dark `prefers-color-scheme` selects the moon when `data-theme` is not `light`. `data-theme="light"` keeps the sun. The visible body fades and rises over `--snicol-duration-spring` (450ms) with `--snicol-ease-spring`.

The frame is an image named `Wasatch mountains`. Hover, `:focus-visible`, or `:focus-within` shows a small skier on the ridge. The skier has no text. The heading, the introduction, and the work link stay ahead of the frame in the document.

Home renders `MediaFrame` with the drawing. The catalog page at `/design/wasatch` renders the same component.

### Reduced motion

The Wasatch sun and moon set `transform` to `none`, `transition` to `none`, and `animation` to `none` inside the single reduced-motion block in `src/styles/motion.css`. The swap is instant. The skier stays at `opacity: 0` on hover and on focus.
