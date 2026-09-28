# Home

The home page introduces Snicol, lists three focus areas, and sends visitors to the portfolio.

## Sub-features

- Primary navigation with `Snicol` and `View portfolio`.
- The `Ideas made clear, useful, and quietly memorable.` introduction.
- The `Explore the work` call to action.
- The `A few things I care about` list and footer.

## How to get to it (user POV)

Open the proxy root at `/`. From the portfolio, use `Home` or `Return home`.

## Driving it with Playwright

Open `/` through the proxy. Verify the preserved copy and metadata, then traverse the controls in reading order. Select the dark home display by pointer and keyboard and compare the visible, selected, stored, and computed states. Reload to verify persistence. Select light mode and capture both themes. Check reduced motion and a 390-pixel viewport. Click `Explore the work`, verify the portfolio, then use `Home` to return.

The observable end state is the home URL after a complete cross-app round trip. `helpers/drive.mjs` implements this proof and records console, hydration, page, and request failures.

## Gotchas

The link crosses between independent Next.js apps and uses an ordinary anchor. Test it through the proxy, not by changing the page URL in code. The page is read-only and has no persisted side effects.
