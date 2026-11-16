# @snicol/ui

Shared tokens, fonts, the site shell, and motion for snicol.com apps.

## Add it to a site

Install `@snicol/ui`. Import `@snicol/ui/styles.css` from the app stylesheet. Wrap the root layout in `SiteShell` from `@snicol/ui/components/site-shell`.

That stylesheet includes the motion tokens and the motion classes below.

## Motion

Animate only `transform` and `opacity`.

### Tokens

| Custom property | Value | Tailwind theme key |
| --- | --- | --- |
| `--snicol-duration-spring` | `600ms` | `--duration-spring` |
| `--snicol-ease-spring` | `linear(0, 0.1407 4.43%, 0.9383 16.72%, 1.0774 20.43%, 1.1493 24.31%, 1.1629 26.95%, 1.1536 29.93%, 1.0168 43.09%, 0.9766 51%, 1.0033 76.88%, 1)` | `--ease-spring` |
| `--snicol-motion-duration-fast` | `120ms` | `--duration-fast` |

`--snicol-motion-duration-fast` stays `120ms`. The spring duration and the spring ease drive lift, press, and boop.

`duration-spring` and `ease-spring` are available because `src/styles/theme.css` maps those keys in `@theme`.

### Classes

`snicol-lift` moves the element up `4px` on hover and on `:focus-visible`.

`snicol-press` scales the element to `0.97` on `:active`.

Both classes transition `transform` with `--snicol-duration-spring` and `--snicol-ease-spring`. Put one motion class on an element. Each class sets `transform`.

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

`src/styles/motion.css` contains one `@media (prefers-reduced-motion: reduce)` block. Inside that block, `snicol-lift`, `snicol-press`, and `snicol-boop` set `transform` to `none`. Opacity is the property that may still transition, for `120ms`, using `--snicol-motion-duration-fast`.
