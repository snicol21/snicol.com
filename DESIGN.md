# Design

## Pending link

The shared shell marks a link that is still waiting after 250 ms. It sets `data-pending` and `aria-busy="true"`, and a polite status of `Loading` plus a name.

A click that navigates this tab sets `data-ack="true"` on that link during the click. The shell waits for the next frame, or 24 ms, whichever comes first, then replays that click once. The wait is what lets the acknowledgement paint before the old page leaves. Rows and cards hold their press. Their border and title turn copper at the acknowledgement, with no colour transition. A top-bar route turns copper and lights its lamp. Other links turn copper, and a menu link does the same to the hamburger. The wordmark holds its press and waits until 250 ms to colour `.com`. The top bar gets no new frost, colour, or opacity. There is no pointerdown script.

At 250 ms the shell also sets `html[data-navigating="true"]`. `.site-shell-main` then eases to `--snicol-nav-dim` (`0.85`) after another 150 ms, and returns when the next page commits. The footer stays bright. `html.snicol-cms-portal` is left out. Reduced motion and forced colours skip that soften.

The pill is only for the top bar routes, the wordmark, and the hamburger. Cards use a copper border and a copper title from the acknowledgement on. Text links and breadcrumbs use a 2px copper underline, and that underline waits for the 250 ms cue.

The name is a known route, then the labelled name, then `aria-label`, then the first heading in the link (`h2`, `h3`, or the catalog title), then the link text when it is under 40 characters, otherwise `page`. A menu link also marks the hamburger. The status text stays `Loading` plus that name.

Once the cue is visible, a pathname commit keeps it for 400 ms and then clears it. The acknowledgement clears on that same wait. The soften clears as soon as the pathname commits. If a view transition is running, the cue clear waits until the transition finishes or rejects. The acknowledgement, the cue, and the soften also clear when the page returns from the back-forward cache, when another link is clicked, when the shell unmounts, when a tab becomes visible again and a hop is pending, and 8 seconds after the click. A hidden tab leaves them alone. A modified click, a new tab, a download, a hash, and a same-page link do not start them, and they are not held. A second click during the hold is swallowed. A prevented click that is not a navigation drops the acknowledgement on the next turn after the replay. Reduced motion still holds for one frame, shows the copper with no transition, and skips the scale and the soften. Forced colours draw the card and row border as Highlight. Copper on the muted pill is 4.93:1 in light and 6.70:1 in dark.

The rest of the design reference is in `docs/design-rules.md`.
