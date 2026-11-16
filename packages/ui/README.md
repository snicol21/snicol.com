# @snicol/ui

Shared color tokens, type, light and dark theme, site chrome, and motion for snicol.com.

## Adopting the theme on a new site

The package has no React theme provider. A new site gets the palette by installing the package, importing the stylesheet, and running the bootstrap script. Wrap the layout in `SiteShell` when the page should use the shared navigation. That shell already renders `SiteDisplayControl`, which is the light, dark, and system switch.

Add the workspace dependency:

```json
"@snicol/ui": "workspace:*"
```

Import the theme stylesheet. It defines the color tokens, maps `--primary`, `--primary-foreground`, and `--ring` to brand, and paints the page background and text. The same import loads the self-hosted faces and the motion helpers below. Do not add a font import in the app.

Body text uses IBM Plex Sans Variable (`--font-sans`). The wordmark, `h1`, and `h2` use Bricolage Grotesque Variable (`--font-display`). Caveat (`--font-hand`, class `font-hand`) is the aside face. A section label uses the `section-label` class: uppercase, `0.875rem`, `0.14em` tracking, and `var(--brand-pop)`.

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

Pass `activeSection` as `"home"`, `"work"`, or `"design"`. For a page that needs the switch without the navigation, render `SiteDisplayControl` from `@snicol/ui/components/site-display-control` instead of `SiteShell`. Import `site-shell.css` either way, because the control uses those classes.

The wordmark is the Home link. Its accessible name is `Snicol`. It is set in the display face at semibold weight and tight tracking, from `--font-display`, `--snicol-font-weight-semibold`, and `--snicol-letter-spacing-tight`. The current route keeps `aria-current="page"` and fills its lamp with `--brand-pop`. The lamp sits on the active pill, which uses `--muted`. `--brand-pop` on `--muted` meets the 3:1 contrast minimum for a non-text indicator, in light and in dark.

`themeStorageKey` is `snicol-design-theme`. The script reads that key from `localStorage`. Stored `light` or `dark` sets `data-theme` to the same value. A missing key, the stored value `system`, or any other value leaves `data-theme` unset. With the attribute unset, a dark `prefers-color-scheme` selects the dark tokens. `data-theme="light"` keeps the light tokens when the operating system is dark. `SiteDisplayControl` writes the same key and updates the attribute. The preference is shared across apps on the same origin.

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

`snicol-card` does not move on its own. On hover and on `:focus-within` it sets a brand-tinted shadow. The shadow uses the same offset and blur as `--snicol-shadow-raised`, colored with `color-mix` and `--brand`, because the shadow tokens are neutral. `box-shadow` is not in the transition, so the change does not move layout. `Card`, portfolio project entries, and design catalog rows carry `snicol-lift` and `snicol-card`.

`snicol-link` transitions `color` and `text-decoration-color` for `--snicol-motion-duration-fast`. Hover and `:focus-visible` draw an underline. An anchor also changes color to `--foreground`. The class does not set a transform.

`SiteNav` puts `useBoop` on each primary route pill. The pill moves by `x` 1, `y` -1, rotation 0, and scale 1.02, then springs back after 160ms. The pill does not rotate. The wordmark does not boop.

The route lamp is a second boop on that same hover and focus. The lamp moves by `x` 0, `y` -2, rotation 8, and scale 1.1, and it holds for the same 160ms. An inactive lamp has no fill. The active lamp keeps `--brand-pop`.

`SiteDisplayControl` keeps the system, light, and dark radios and their labels. A sun icon and a moon icon sit beside that group. The visible icon follows `data-theme` and `prefers-color-scheme`, the same signals the bootstrap script applies before paint. Light shows the sun. Dark shows the moon. System follows the color scheme. The icons cross-fade with rotate and scale, using the spring duration and the spring ease.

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

`src/styles/motion.css` contains one `@media (prefers-reduced-motion: reduce)` block. Inside that block, `snicol-lift`, `snicol-press`, `snicol-boop`, and `snicol-link` set `transform` to `none`. Opacity is the property that may still transition, for `120ms`, using `--snicol-motion-duration-fast`. The sun and moon set `transform` to `none`, `transition` to `none`, and `animation` to `none`, so the icon swap is instant. The route lamp uses `snicol-boop`, so the same block sets its transform to `none`. `useBoop` also leaves the pill and the lamp at rest while that query matches.
