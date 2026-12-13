# Syntax pilot

This is a separate experiment from the live model leaderboard. We use the repository’s [syntax mutator](../../../bench/evolve/evolve.mjs), [parser](../../../bench/evolve/tree.mjs) and [pair grader](../../../bench/evolve/pair.mjs). These views belong to a small benchmark language. They do not compile to Anchor.

## Protocol fixed before collecting answers

1. Start with the current code view. Run eight generations of 16 seeded mutations. Reject variants that fail a round trip on any of the six original programs. Keep the cheapest remaining variant only if its prompt and **reference** translations use fewer tokens. This is an algorithmic compression objective.
2. Freeze the winner before evaluation. Give three fresh Codex sessions the same twelve additional tasks. Each session gets exactly one grammar and one batch, with no example answers, prior conversation, reference programs or compiler feedback. A gets the original code, B the selected code and C structured English. Save the first reply from each. No retries for mistakes.
3. Parse each answer and compare the complete tree with the expected tree, in order. Wrong batch size fails the whole batch. Report misses as well as successes. Count the visible task prompt and answer files with o200k_base from gpt-tokenizer. These are reproducible text counts, excluding system prompts, tool wrappers and hidden reasoning. They are not billed model usage.
4. A pilot win requires lossless translation of the new set, at least as many exact answers as the baseline and a strictly higher number of exact answers per 1,000 visible tokens. Also compare each code view with the English session on identical parsed results. No automatic production grammar changes.

## Replay

From `site`, run `npm ci`, then `node experiments/syntax/experiment.mjs` to repeat selection and grading offline. `prepare` writes the plan and prompt files. `write` writes the report from the saved answers. Rerunning a model can produce different text.

This is an exploratory within-model comparison with a single batch per view, templated tasks and a narrow grammar. It cannot establish broad model reliability, runtime speed, general programming ability or superiority over another language. The source prompts and replies are the evidence for this run.

## Follow-up after the first run

The three initial sessions missed the same six tasks. All three wrote digits in place of identifiers. This suggested a targeted test. The diagnostic in `feedback.mjs` examines only first-run B for parse failures. If spelling a single digit out restores a parse, it adds the corresponding word to the next syntax instructions. It never edits a graded answer.

Before collecting the next answers we fixed 12 new tasks, six exercising this issue and six without it. D uses the selected grammar without feedback. E uses the same grammar with feedback. F uses the original grammar with the same feedback. Each gets one fresh session and the same strict scoring rules. D versus E isolates the instruction change. E versus F compares syntax under identical guidance. This is a targeted follow-up, not a random sample or independent replication.

Run `node experiments/syntax/feedback.mjs` to check the second record. All six sessions are Codex collaborators. Their model snapshot and billing totals are unavailable. All prompt and answer files are preserved.
