# Team flow

Producer approves a board row and assigns it.
Engineer builds one pull request for that row, off `main`.
Director reviews the Vercel preview.
Producer gives the merge go.
Engineer merges with `--match-head-commit`.
Chief of Staff does the live check.

## Review rules

Follow these rules.

- Review the Vercel preview, not a local production build.
- Use a diff-scoped checklist at 1280 and 375, in light and in dark, with at most 8 screenshots.
- Trust CI for `check:headers` and the tests, and Engineer's `measured.json` for every other measurement.
- Use at most two fix rounds. A leftover nit becomes a new board row.
- Scope freezes once a pull request is in review. Assets are finished before Engineer builds.
- Engineer hands off as soon as CI is green.
- After two failed tries on the same check, stop and report.

`measured.json` is a JSON file Engineer attaches to the pull request with the measurements the diff touches (widths, themes, values).

Design constants are in `docs/design-rules.md`. Browser checks are in `.agents/skills/verify-snicol-com`.
