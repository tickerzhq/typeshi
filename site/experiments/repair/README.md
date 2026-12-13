# Synthetic rule repair

Can keeping a partial fix help when a rule’s words and code disagree? This
experiment uses the [browser compiler](../../public/typeshi.wasm) and the
site’s copy of [the $LAYOFFS rule](../../../rules/layoffs.shi). All cases are
synthetic. No claims data is read and no reports are published.

From `site/`, run `node experiments/repair/experiment.mjs` with Node 22 or newer.
It reruns the experiment offline and compares the output byte for byte with
[repair.json](../../src/app/scoreboard/repair.json). Append `write` to regenerate it.

## Method

Seven possible week endings and two seasonal adjustment settings give 14
reference rules. For each one, keep its English fixed and try all 13 wrong
code settings. This makes 98 cases with one wrong field and 84 with two.

Both searches diagnose the starting rule, then try up to seven edits in the
same order. Toggle seasonal adjustment first, then try each other weekday in
Monday-to-Sunday order. Each attempted edit costs one compiler call. Both
searches stop at the first accepted edit.

- **Control** applies every edit to the original input.
- **Feedback** keeps an edit if it reduces the number of `SHI009` errors.

The search sees no reference answer. The grader checks the accepted source
and both compiler hashes against the reference. The attempt totals exclude
the initial diagnosis and reference compilation.

## Limits

The control can only fix one field. Keeping a useful toggle gives the second
search a chance to fix both. These two independent fields each produce one
diagnostic when wrong, so the difference follows from the design. This test
measures a fixed search strategy on one rule template. It says nothing about
general code repair, model performance or the accuracy of the underlying data.
