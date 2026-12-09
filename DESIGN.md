# Design

## Pending link

The shared shell marks a link that is still waiting after 250 ms. It sets `data-pending` and `aria-busy="true"`, and a polite status of `Loading` plus a name.

The pill is only for the top bar routes, the wordmark, and the hamburger. Cards use a copper border and a copper title. Text links and breadcrumbs use a 2px copper underline.

The name is a known route, then the labelled name, then `aria-label`, then the first heading in the link (`h2`, `h3`, or the catalog title), then the link text when it is under 40 characters, otherwise `page`. A menu link also marks the hamburger. The status text stays `Loading` plus that name.

Once the cue is visible, a pathname commit keeps it for 400 ms and then clears it. If a view transition is running, that clear waits until the transition finishes or rejects. The cue also clears when the page returns from the back-forward cache, when another link is clicked, and 8 seconds after the click. A modified click, a new tab, a download, and a same-page link do not start it. Reduced motion shows the final cue with no transition. Copper on the muted pill is 4.93:1 in light and 6.70:1 in dark.

The rest of the design reference is in `docs/design-rules.md`.
