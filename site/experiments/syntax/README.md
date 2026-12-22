# Syntax pilot

This is a separate experiment from the live model leaderboard. It uses the repository's [syntax mutator](../../../bench/evolve/evolve.mjs), [money tree and parsers](../../../bench/evolve/tree.mjs), [compiler gate](../../../bench/evolve/check.mjs) and [pair grader](../../../bench/evolve/pair.mjs). Every code view is real typeshi, and the compiler decides whether a grammar may ship.

The compiler is the wasm build the site ships, `site/public/typeshi.wasm`, loaded by [`../compiler.mjs`](../compiler.mjs). It gives the same verdicts as the native `typeshi check` on every benchmark program.

## Protocol fixed before collecting answers

1. Start with the current code view, `code/v0`. Run eight generations of 16 seeded mutations, drawn only from keywords and layout the compiler accepts (`CODE_CHOICES`). A mutation passes the gate only if all six training programs (`CORPUS`) read back to the same tree, `typeshi check` passes each of them, and it refuses each of the seven broken programs (`NEGATIVES`) with the expected code: owners `SHI001`, units `SHI002` and `SHI007`, conservation `SHI006`. Keep the cheapest passing variant only if its prompt and **reference** translations use fewer tokens. Selected grammars are named `code/pilotN`.
2. Freeze the winner before evaluation. Twelve new money programs (`evaluation` in `experiment.mjs`) each pass `typeshi check` in every graded code view; the script refuses to run otherwise. Give three fresh sessions the same twelve tasks. Each gets exactly one grammar and one batch, with one reference program that is in neither batch, no prior conversation and no compiler access. A gets the original typeshi, B the selected typeshi and C structured English. Save the first reply from each. No retries.
3. Parse each answer strictly and compare the complete tree with the expected tree, in order. A typeshi answer also has to pass `typeshi check`. Wrong batch size fails the whole batch. Report misses as well as successes. Count the visible task prompt and answer files with o200k_base from gpt-tokenizer. These are reproducible text counts, excluding system prompts, tool wrappers and hidden reasoning. They are not billed model usage.
4. A pilot win requires that B passed the gate, at least as many exact answers as A, and strictly more exact answers per 1,000 visible tokens. Also compare each code view with the English session on identical parsed results. No automatic production grammar changes.

## Replay

From `site`, run `npm ci`, then `node experiments/syntax/experiment.mjs` to repeat selection, the gate and grading offline. `prepare` writes the plan and prompt files. `write` writes the report from the saved answers. Rerunning a model can produce different text.

This is an exploratory within-model comparison with a single batch per view, templated tasks and a narrow grammar. It cannot establish broad model reliability, runtime speed, general programming ability or superiority over another language. The source prompts and replies are the evidence for this run.

## Sessions

The three sessions ran on 2026-12-14 as fresh Claude agent sessions with no shared context. Each was told to read its one prompt file, use no other tool, and reply with only the programs; each used one tool call. Its final message is saved byte for byte, apart from surrounding whitespace, as `A.answer.txt`, `B.answer.txt` or `C.answer.txt`. The model snapshot and billing totals are not recorded.

An earlier pilot on 2026-12-13 used an invented line syntax the compiler never read. It was retired with that syntax; its files are in the git history.

## Follow-up

`feedback.mjs` holds the follow-up rule, fixed before any answer was read: every first-run B miss contributes the parser's message, or the compiler's first error, to one extra instruction for a second, disjoint batch. In this run all three sessions wrote all twelve programs exactly and every typeshi answer passed `typeshi check`, so there was nothing to feed back and no follow-up batch was run. `node experiments/syntax/feedback.mjs` checks that record.
