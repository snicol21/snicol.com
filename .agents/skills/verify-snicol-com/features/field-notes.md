# Field Notes case study

The case-study page explains the selected `Field Notes` concept.

## Sub-features

- The `Case study / 01` label.
- The `Field Notes` heading and project summary.
- `Snicol / Work` and `All projects` navigation back to the portfolio index.

## How to get to it (user POV)

Open `/portfolio`, then activate the link named `Read about Field Notes`.

## Driving it with Playwright

Open `/portfolio` through the proxy. Click `Read about Field Notes`. Wait for `/portfolio/projects/example`. Assert the level-one `Field Notes` heading and the summary beginning `A calmer way to collect observations` are visible. Click `All projects` and assert the portfolio heading returns.

The observable end state is the case-study document at its nested route, followed by a working return path to the portfolio index.

## Gotchas

This route belongs to the portfolio app and requires the `/portfolio` base path. The page is read-only and has no persisted side effects.
