# Portfolio

The portfolio presents selected work as a field log. Each project opens in a native disclosure before the visitor follows its case-study link.

## Sub-features

- The shared site shell with Portfolio current, a `snicol.com` wordmark, and Home, Portfolio, Blog, and Design routes.
- The decorative seed mark served from `/portfolio/seed-mark.svg`.
- The `Portfolio` heading, and the `Useful things, made with care.` introduction.
- The `Projects` heading and `Selected piece` note.
- The `Field Notes` row, summary, and `Product` and `Interface` tags.
- A native Field Notes disclosure whose accessible content includes the title, summary, and tags.
- The detail sentence and `Open the case study` link inside the expanded row.
- The shared footer, including Home, Portfolio, and `© 2026 Spencer Nicol`.
- The shared display control and preference applied before hydration.

## How to get to it (user POV)

Open `/portfolio`. From the home page, select Work in the shared site shell or the Portfolio card.

## Driving it with Playwright

Open `/portfolio` through the proxy. Check the shared navigation, Work current state, wordmark destination, display control, preserved copy, metadata, seed mark, tags, and footer. Open the Field Notes disclosure by pointer and keyboard, then check its visible status, detail sentence, and case-study destination. Verify desktop and 390-pixel mobile layouts, reduced motion, and runtime errors. Select Light on Work, visit Home, and return to Work. Select Dark on Work, visit Design, then use browser back to return to Work. Check the active route on Work and Home, the Design URL, and the stored theme at every stop. Open the case study, check its content and `/portfolio/projects/example` URL, then follow the contextual `All projects` link and confirm it returns to `/portfolio`.

The observable states are the shared shell with Work current, the collapsed project row, its expanded details, and the case-study page with a working contextual link back to the portfolio index.

## Gotchas

The portfolio app has `basePath: "/portfolio"`. Drive the prefixed path through the proxy. Do not open the portfolio app at `/`. Next.js links, assets, and the case-study route must retain the prefix.
