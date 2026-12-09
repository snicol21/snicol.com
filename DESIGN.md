# Design

A link that is still loading after 250 ms shows a copper cue on the muted pill, sets `aria-busy="true"`, and a polite status of `Loading` plus the link name. The shared shell clears that cue when the next page commits, when the page returns from the back-forward cache, and 8 seconds after the click.
