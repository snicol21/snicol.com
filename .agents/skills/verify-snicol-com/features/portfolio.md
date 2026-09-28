# Portfolio

The portfolio presents selected work as a field log. Each project opens in a native disclosure before the visitor follows its case-study link.

## Sub-features

- The `Snicol / Work` wordmark and `Home` navigation.
- The decorative seed mark served from `/portfolio/seed-mark.svg`.
- The `Useful things, made with care.` introduction.
- The `Projects` heading and `Selected piece` note.
- The `Field Notes` row, summary, and `Product` and `Interface` tags.
- A native Field Notes disclosure whose accessible content includes the title, summary, and tags.
- The detail sentence and `Open the case study` link inside the expanded row.
- The `Return home` footer link.
- The shared site display preference applied before hydration.

## How to get to it (user POV)

Open `/portfolio`. From the home page, use `View portfolio` or `Explore the work`.

## Driving it with Playwright

Open `/portfolio` through the proxy. Check the preserved copy, metadata, seed mark, tags, and footer. Open the Field Notes disclosure by pointer and keyboard, then compare the visible status, detail sentence, and `Open the case study` destination. Verify desktop, 390-pixel mobile, dark mode, reduced motion, and no request, console, or hydration errors. Set an explicit site display preference from home or design, then confirm portfolio applies it. Open the case study, check its content and `/portfolio/projects/example` URL, then follow `All projects` and confirm the `/portfolio` prefix remains.

The observable states are the collapsed project row, its expanded details, and the case-study page with a working path back to the portfolio.

## Gotchas

The portfolio app has `basePath: "/portfolio"`. Drive the prefixed path through the proxy. Do not open the portfolio app at `/`. Next.js links, assets, and the case-study route must retain the prefix.
