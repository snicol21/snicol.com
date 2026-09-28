# Field Notes case study

The case-study page explains the selected `Field Notes` concept.

## Sub-features

- The `Case study` label.
- The `Field Notes` heading and project summary.
- The shared site shell with Work current.
- The contextual `All projects` link inside the article, pointing to `/portfolio`.
- The detail sentence from the shared readonly project collection.

## How to get to it (user POV)

Open `/portfolio`, expand the Field Notes disclosure, then activate `Open the case study`.

## Driving it with Playwright

Open `/portfolio` through the proxy. Confirm Work is current in the shared navigation. Activate the Field Notes summary and check its expanded status, preserved detail sentence, and `Open the case study` link. Follow that link and wait for `/portfolio/projects/example`. Assert the shared shell still marks Work current, then check the level-one `Field Notes` heading, summary, and detail sentence. Confirm `All projects` is inside the article, points to `/portfolio`, and returns to the portfolio index.

The observable end state is the case-study document at its nested route, followed by a working return path to the portfolio index.

## Gotchas

This route belongs to the portfolio app and requires the `/portfolio` base path. The project content comes from the portfolio collection. The page is read-only and has no persisted side effects.
