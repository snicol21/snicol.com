# Home

The home page introduces Snicol, lists three focus areas, and shares the instrument bar for Home, Work, and Design routes.

## Sub-features

- Shared navigation with the `Snicol` wordmark, inline Home, Work, and Design routes at wide widths, and a site menu for About, Now, Resume, and Sign in.
- The `Software engineer with an eye for design and a passion for automation.` introduction.
- The `See my work` call to action.
- The handwritten aside `From Salt Lake City.` in the package hand face.
- The `What I care about` list and footer.
- The shared theme button. System is the default until the visitor switches to light or dark.

## How to get to it (user POV)

Open the proxy root at `/`. Use the shared bar to navigate to Work or Design. From either destination, use `Home` to return.

## Driving it with Playwright

Open `/` through the proxy. Verify the preserved copy and metadata, one shared primary navigation, exactly one active Home route, and the three literal public destinations. Verify the Work and Design links without JavaScript, then traverse the shared controls in reading order. Select dark mode by pointer and keyboard, compare selected and stored state with the computed page colors, and reload to verify persistence. Select light mode and capture both themes. Check reduced motion and a 390-pixel viewport. Navigate to Work and Design, verify the light preference persists across both app boundaries, and return Home.

The observable end state is the home URL after a complete cross-app round trip. `helpers/drive.mjs` implements this proof and records console, hydration, page, and request failures.

## Gotchas

The shared route links cross between independent Next.js apps and use ordinary anchors. Test them through the proxy, not by changing the page URL in code. Theme persistence must be exercised through the shared shell control. The only persisted side effect is the `snicol-design-theme` preference in `localStorage`.
