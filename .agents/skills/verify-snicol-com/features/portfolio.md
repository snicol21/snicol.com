# Portfolio

The portfolio lists selected work and links each project to its case study.

## Sub-features

- The `Snicol / Work` wordmark and `Home` navigation.
- The decorative seed mark served from `/portfolio/seed-mark.svg`.
- The `Useful things, made with care.` introduction.
- The `Field Notes` project card, tags, and `Read about Field Notes` link.
- The `Return home` footer link.

## How to get to it (user POV)

Open `/portfolio`. From the home page, use `View portfolio` or `Explore the work`.

## Driving it with Playwright

Open `/portfolio` through the proxy. Assert the level-one heading is visible. Assert the image request succeeds. Locate `Read about Field Notes` by role and accessible name, click it, and wait for `/portfolio/projects/example`.

The observable end state is the `Field Notes` case-study heading at the nested portfolio URL.

## Gotchas

The portfolio app has `basePath: "/portfolio"`. Drive the prefixed path through the proxy. Do not open the portfolio app at `/`. Its Next.js assets and seed mark must retain the prefix.
