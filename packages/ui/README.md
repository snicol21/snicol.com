# @snicol/ui

Shared color tokens, type, light and dark theme, and site chrome for snicol.com.

## Adopting the theme on a new site

The package has no React theme provider. A new site gets the palette by installing the package, importing the stylesheet, and running the bootstrap script. Wrap the layout in `SiteShell` when the page should use the shared navigation. That shell already renders `SiteDisplayControl`, which is the light, dark, and system switch.

Add the workspace dependency:

```json
"@snicol/ui": "workspace:*"
```

Import the theme stylesheet. It defines the color tokens, maps `--primary`, `--primary-foreground`, and `--ring` to brand, and paints the page background and text. The same import loads the self-hosted faces. Do not add a font import in the app.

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

`themeStorageKey` is `snicol-design-theme`. The script reads that key from `localStorage`. Stored `light` or `dark` sets `data-theme` to the same value. A missing key, the stored value `system`, or any other value leaves `data-theme` unset. With the attribute unset, a dark `prefers-color-scheme` selects the dark tokens. `data-theme="light"` keeps the light tokens when the operating system is dark. `SiteDisplayControl` writes the same key and updates the attribute. The preference is shared across apps on the same origin.
