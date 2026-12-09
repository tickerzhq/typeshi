# bench

The scoreboard and the syntax evolution loop. Every number on [typeshi.tickerz.com/scoreboard](https://typeshi.tickerz.com/scoreboard) comes from a script here, with the date it ran and the commit it ran on. Losses are shown, and so are comparisons that have not been run.

Node 22, no dependencies. Build the compiler first: `cargo build --release`.

```
node bench/run.mjs exploits     # the docs/exploits cases: refused, and by the right check
node bench/run.mjs roundtrip    # every shipped view reads back to the same tree
node bench/run.mjs speed        # typeshi check time; typeshi source size against the Rust it emits
node bench/run.mjs targets      # how many outputs one source produces
node bench/run.mjs tools        # which comparison toolchains exist on this machine
node bench/run.mjs fixrate  [--live] [--budget 1]   # one-try fixes from the error message alone
node bench/run.mjs verify   [--live] [--budget 1]   # AlgoVeri and VerifyThisBench
node bench/run.mjs evolve   [--live] [--budget 1]   # the syntax evolution loop
node bench/publish.mjs          # newest publishable run of each suite to site/src/app/scoreboard/runs.json
node --test bench/test/*.test.mjs   # the harness's own tests
```

Each run is written to `bench/results/<suite>-<date>.json` with the commit and whether the tree was dirty. `publish.mjs` takes only measured runs (`mode: "real"`) and live model runs (`mode: "live"`) from a clean tree. To put a new number on the site: commit the code, run the suite, commit the result, run `publish.mjs`, commit `runs.json`.

## Model calls

Model suites need `--live` and a key: `AI_GATEWAY_API_KEY` (Vercel AI Gateway, checked first) or `ANTHROPIC_API_KEY`. Without both they run dry. A dry run makes no network call, spends nothing, scores nothing, ships nothing, and never reaches the site.

The budget is a hard cap in code (`--budget`, default $1). Before each call the client works out the worst case (input estimate plus `max_tokens` at the price) and refuses the call if it could pass the cap. The default price is a deliberately high $15 in and $75 out per million tokens, so the cap errs early. Set `BENCH_PRICE_IN` and `BENCH_PRICE_OUT` to the real price of `BENCH_MODEL`. Keys are read from the environment and never printed or logged.

On 2026-12-09 no key was provisioned in this environment, so every model suite has run dry only.

## What is measured, and what is not yet

| metric | status |
| --- | --- |
| real exploits refused | measured: the 8 `docs/exploits` cases. No other language has a port of them yet, so nothing to compare |
| check time | measured: `typeshi check`, median of 15 runs |
| runtime against hand-written Rust | not measured: typeshi emits plain Rust, and no hand-written twin exists to time |
| source size | measured: typeshi source against the Rust it emits (a stand-in for hand-written Rust), in lexical tokens |
| targets from one source | measured: `typeshi rule --emit` on every `rules/*.shi` |
| one-try fix rate | harness ready: 14 tasks, with the grader checked against reference fixes. Needs a key |
| agent success, AlgoVeri | harness ready: the 77 tasks for each of Dafny, Verus and Lean are fetched from the [published dataset](https://huggingface.co/datasets/zzzzzhy/algoveri) into `bench/data/` (gitignored). Needs a key and the verifiers |
| VerifyThisBench, test plus judge | harness ready (`attempt()` with `judge: true`). No public dataset URL was found; set `BENCH_VERIFYTHIS` to a JSONL file. Best published result: 21 of 1,078 tool-task pairs |
| Rust, TypeScript, Solidity, Lean, Dafny, Verus | `tools` reports which are installed. Only rustc and tsc were found here |
| MoonBit, Zero | CLI names confirmed from their own docs (`moon version`, `zero --version`). Neither was installed here |
| MAGE, Djinnlang, Zi | MAGE: weak match (`mage-parse`, nervosys/MachineGenetics). Djinnlang: a paper (arXiv 2609.23954) with no tool published. Zi: no language by that name found. Shown on the page as such |

## The syntax evolution loop

`evolve/tree.mjs` holds one canonical typed program tree and three views of it: English, code and machine (JSON). A view is a set of line templates. `parse(render(tree))` must give back the same tree for every program in the corpus, and no line may match two templates. The test suite proves that an ambiguous view and a lossy view are both rejected.

Each generation (`evolve/evolve.mjs`):

1. mutates the current view of each kind into candidates,
2. drops any candidate that does not round-trip losslessly,
3. has the model write every corpus task, given as prose intent, in the candidate's syntax,
4. scores correct answers per thousand tokens (prompt, syntax spec and reply). An answer counts only if it parses to the exact tree,
5. ships a candidate only if its score is strictly higher than the current view's.

Every generation is logged to `bench/generations/gen-NNN.json`, dry or live, with its mode, seed, commit and spend.

`evolve/pair.mjs` scores contrapuntal pairs ([arXiv 2610.30059](https://arxiv.org/abs/2610.30059)). The model writes the same intent independently in two views, and the intent is accepted only when both parse to the same tree. The report gives the precision of accepted answers and the phi correlation of the two views' errors. Low correlation is the point.
