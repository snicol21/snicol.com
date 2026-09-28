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

Open `/` through the proxy. Locate the level-one heading by its full accessible name. Capture the page before the action. Click the link named `Explore the work`. Wait for `/portfolio`, then assert the `Useful things, made with care.` heading and the `Field Notes` project are visible.

The observable end state is a portfolio URL and document loaded through the proxy. `helpers/drive.mjs` implements this proof.

## Gotchas

The link crosses between independent Next.js apps and uses an ordinary anchor. Test it through the proxy, not by changing the page URL in code. The page is read-only and has no persisted side effects.
