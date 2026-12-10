# TypeShi site release candidate

December 10, 2026. Restore the live cyan homepage, header, and shared section layout from the November 24
production source `bc59828`. Regenerate the icons and branding from the original cyan tokens. The
compiler and proof routes come from `b8da2f2`. The candidate keeps the current compiled WASM with SHA-256
`0b482936e7c5ae93aa2bcbe0a0d1ecb321e6905ee9ffe35332dc2435b4b7542e`.

The 390×844 homepage capture matched the saved live capture pixel for pixel. The 1440×900 comparison differed
only in the line that now counts 37 keywords instead of 36. The original hero, proof tabs, primary navigation,
and section order are preserved. The phone menu, footer, sitemap and machine copy link to the new proof routes.

`/scoreboard` reads the existing dated benchmark artifact and marks model comparisons unmeasured.
`/play/lean` exports an independently checkable proof of the tally over supplied dates. The browser sample
produces 9 and 23 for December 5 and 7. [Lean proof scope](../rules.md#lean-replay-for-daily-row-counts)

The production build, TypeScript, 18 design and brand checks, and the desktop and phone browser checks passed locally.
The existing Vercel project still uses `site` as its build root and has no linked Git repository. This release
candidate does not change the live deployment or domain assignment. Test a new candidate deployment before
assigning production traffic.
