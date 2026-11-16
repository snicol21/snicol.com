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

The wordmark is the Home link. Its accessible name is `Snicol`. It is set in the display face at semibold weight and tight tracking, from `--font-display`, `--snicol-font-weight-semibold`, and `--snicol-letter-spacing-tight`. The current route keeps `aria-current="page"` and fills its lamp with `--brand-pop`. The lamp sits on the active pill, which uses `--muted`. `--brand-pop` on `--muted` meets the 3:1 contrast minimum for a non-text indicator, in light and in dark. The wordmark is the word only. The tile is the favicon, and the bar does not render it.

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
| `--snicol-duration-spring` | `600ms` | `--duration-spring` |
| `--snicol-ease-spring` | `linear(0, 0.1407 4.43%, 0.9383 16.72%, 1.0774 20.43%, 1.1493 24.31%, 1.1629 26.95%, 1.1536 29.93%, 1.0168 43.09%, 0.9766 51%, 1.0033 76.88%, 1)` | `--ease-spring` |
| `--snicol-motion-duration-fast` | `120ms` | `--duration-fast` |

`--snicol-motion-duration-fast` stays `120ms`. The spring duration and the spring ease drive lift, press, and boop.

`duration-spring` and `ease-spring` are available because `src/styles/theme.css` maps those keys in `@theme`.

### Classes

`snicol-lift` moves the element up `2px` on hover, on `:focus-visible`, and on `:focus-within`.

`snicol-press` scales the element to `0.97` on `:active`.

Both classes transition `transform` with `--snicol-duration-spring` and `--snicol-ease-spring`. A button can carry both classes. While the pointer is down, `:active` replaces the lift with the press. `Button` in this package adds both classes. The `link` variant is an inline text link, so it gets `snicol-link` instead.

`snicol-card` does not move on its own. On hover and on `:focus-within` it sets a brand-tinted shadow. The shadow uses the same offset and blur as `--snicol-shadow-raised`, colored with `color-mix` and `--brand`, because the shadow tokens are neutral. `box-shadow` is not in the transition, so the change does not move layout. `Card` and `CardLink` carry `snicol-lift` and `snicol-card`. `CardLink` is the anchor, and it also carries `snicol-press`. Portfolio project entries and design catalog rows carry `snicol-lift` and `snicol-card`.

`snicol-link` transitions `color` and `text-decoration-color` for `--snicol-motion-duration-fast`. Hover and `:focus-visible` draw an underline. An anchor also changes color to `--foreground`. The class does not set a transform.

`SiteNav` puts `useBoop` on each primary route pill. The pill moves by `x` 1, `y` -1, rotation 0, and scale 1.02, then springs back after 160ms. The pill does not rotate. The wordmark does not boop.

The route lamp is a second boop on that same hover and focus. The lamp moves by `x` 0, `y` -2, rotation 8, and scale 1.1, and it holds for the same 160ms. An inactive lamp has no fill. The active lamp keeps `--brand-pop`.

`SiteDisplayControl` is one button. Its accessible name is the action: `Switch to dark theme` or `Switch to light theme`. A sun icon and a moon icon sit inside the button. The visible icon follows `data-theme` and `prefers-color-scheme`, the same signals the bootstrap script applies before paint. Light shows the sun. Dark shows the moon. System follows the color scheme until the visitor clicks. The icons cross-fade with rotate and scale, using the spring duration and the spring ease. Page colors do not transition. `html`, `body`, and `.site-shell-bar` swap background, text, and border color as soon as `data-theme` changes. `prefers-reduced-motion: reduce` sets the icon `transition` to `none`, so the sun and moon swap instantly.

The bar is sticky. At `50rem` and wider, Home, Work, and Design stay inline beside the theme button and the menu button. Below `50rem`, the inline links hide. The menu button opens a navigation labelled `Site menu` with Home, Work, Design, About, Now, Resume, and Sign in. Sign in points at `/login`. The menu does not include `/admin` unless the app passes that link in `menuItems`.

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

`src/styles/motion.css` contains one `@media (prefers-reduced-motion: reduce)` block. Inside that block, `snicol-lift`, `snicol-press`, `snicol-boop`, and `snicol-link` set `transform` to `none`. Opacity is the property that may still transition, for `120ms`, using `--snicol-motion-duration-fast`. The sun and moon set `transform` to `none`, `transition` to `none`, and `animation` to `none`, so the icon swap is instant. The route lamp uses `snicol-boop`, so the same block sets its transform to `none`. `useBoop` also leaves the pill and the lamp at rest while that query matches. The Wasatch sun, moon, and skier use that same block. See Hero illustration.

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

Light shows the sun. Dark shows the moon and four stars. `html[data-theme="dark"]` selects the moon. A dark `prefers-color-scheme` selects the moon when `data-theme` is not `light`. `data-theme="light"` keeps the sun. The visible body fades and rises over `--snicol-duration-spring` with `--snicol-ease-spring`.

The frame is an image named `Wasatch mountains`. Hover, `:focus-visible`, or `:focus-within` shows a small skier on the ridge. The skier has no text. The heading, the introduction, and the work link stay ahead of the frame in the document.

Home renders `MediaFrame` with the drawing. The catalog page at `/design/wasatch` renders the same component.

### Reduced motion

The Wasatch sun and moon set `transform` to `none`, `transition` to `none`, and `animation` to `none` inside the single reduced-motion block in `src/styles/motion.css`. The swap is instant. The skier stays at `opacity: 0` on hover and on focus.
