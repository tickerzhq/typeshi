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
node bench/evolve/teach.mjs plan # the teaching loop: a model changes the language and a cold model is examined on it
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
| owners, units, conservation | measured: 6 sound bench programs pass `typeshi check`, 7 broken ones are refused with the expected code |
| one-try fix rate | harness ready: 14 tasks, with the grader checked against reference fixes. Needs a key |
| agent success, AlgoVeri | harness ready: the 77 tasks for each of Dafny, Verus and Lean are fetched from the [published dataset](https://huggingface.co/datasets/zzzzzhy/algoveri) into `bench/data/` (gitignored). Needs a key and the verifiers |
| VerifyThisBench, test plus judge | harness ready (`attempt()` with `judge: true`). No public dataset URL was found; set `BENCH_VERIFYTHIS` to a JSONL file. Best published result: 21 of 1,078 tool-task pairs |
| Rust, TypeScript, Solidity, Lean, Dafny, Verus | `tools` reports which are installed. Only rustc and tsc were found here |
| MoonBit, Zero | CLI names confirmed from their own docs (`moon version`, `zero --version`). Neither was installed here |
| MAGE, Djinnlang, Zi | MAGE: weak match (`mage-parse`, nervosys/MachineGenetics). Djinnlang: a paper (arXiv 2609.23954) with no tool published. Zi: no language by that name found. Shown on the page as such |

## The syntax evolution loop

`evolve/tree.mjs` holds one canonical money tree and three views of it: code (real typeshi), English and machine (JSON). The tree holds what typeshi checks and nothing else:

- **units**: tickers with their decimals, and prices with their quote and base (`ticker USDC = 6;`, `ticker SOL_USDC = 8 USDC / SOL;`);
- **owners**: for each function, its signer and the accounts it reads or writes, each tied to the signer (`has_one`), `public`, or neither;
- **conservation**: money in and out (`send_it!`), balance steps (add, subtract, set), a priced cover check, `#[printer_go_brrr]` for a function that mints on purpose, and `#[iou]` for money owed.

The code view writes `gm!(...)`, `stealth_launch`, `frame`, one `cap_table` per function and `lock_in fn f(ctx, ...) -> W { ... were_so_back!() }`, and parses that typeshi back to the tree. `node bench/run.mjs roundtrip` checks, with no model:

1. every view reads back to the same tree, on every program;
2. English to tree to code to tree to JSON to tree gives the same tree;
3. the code view and the compiler agree: each sound program (`CORPUS`) passes `typeshi check`, and each broken one (`NEGATIVES`) is refused with the code for what it breaks: owners `SHI001`, units `SHI002` and `SHI007`, conservation `SHI006`.

Each generation (`evolve/evolve.mjs`):

1. mutates the current view of each kind into candidates. Code views change only keywords the compiler accepts and layout (`CODE_CHOICES`: `frame` or `term_sheet`, `W` or `ebitda`, `number_go_up!` or `aura_farm!`, indent, inline fields, blank lines, signer first, `cuz` messages),
2. drops any candidate that does not round-trip losslessly, and any code candidate the checker disagrees with,
3. has the model write every corpus task, given as prose intent, in the candidate's syntax, shown one reference program that is not in the corpus,
4. scores correct answers per thousand tokens (prompt, syntax spec and reply). An answer counts only if it parses to the exact tree, and a code answer only if `typeshi check` also passes it,
5. ships a candidate only if its score is strictly higher than the current view's.

The gate is `lossless(view, check)` in `evolve.mjs`. `check` is any checker from `evolve/check.mjs`: the native binary by default, or the wasm build the site ships (`site/experiments/compiler.mjs`), which a test holds to the same verdicts. The published syntax pilot (`site/experiments/syntax`) runs this gate before any agent sees a grammar, and the homepage only offers grammars that pass it.

Every generation is logged to `bench/generations/gen-NNN.json`, dry or live, with its mode, seed, commit and spend.

## The teaching loop

`evolve/teach.mjs` puts a model in both seats: one changes typeshi, and one that has never seen it learns the result. **It has not been run with a model.** No key was set on 2026-12-24, so there is no score to report. Its tests use a scripted model and show only that the machinery works.

Each generation:

1. **Propose.** A model sees the current words, what they mean and why earlier proposals failed, and changes up to 8 of them. It may invent words.
2. **Keep the meaning.** The compiler must emit byte-identical Rust for every corpus program it accepts and the same codes for every one it refuses. A failed proposal goes back with its reason, three tries at most.
3. **Write the primer.** A model writes it from the word table and one example program that is not a task.
4. **Examine a cold model.** Each of the 6 held-out tasks is its own call that holds the primer and the task, nothing else. An answer passes if it compiles to the task's exact Rust, ignoring comments and the text of error messages.
5. **Decide.** The change ships if it passes at least as many tasks as its parent and scores more correct answers per 1,000 tokens.
6. **Record.** Shipped or not, the generation is saved with its parent's hash, every proposal, the primer, every reply and the scores.

```
node bench/evolve/teach.mjs plan
node bench/evolve/teach.mjs run --live --budget 1
node bench/evolve/teach.mjs verify bench/generations/teach-<date>.json   # replays gates, grades and decisions, no key
```

Three generations make at most 37 calls. `plan` prints the most they can cost: $11.09 at the bench's deliberately high default prices, so set `BENCH_PRICE_IN` and `BENCH_PRICE_OUT` to the model's real ones or a $1 run stops early. A stop keeps the finished generations. Without a key nothing runs and no file is written.

What it does not do yet:

- It changes words and Rust forms, not grammar. A new construct needs a Lean statement of its meaning first.
- It has no plain Rust or TypeScript baseline. The grader compares against typeshi's own Rust output, which would be unfair to hand-written Rust. The comparison is each generation against its parent and against typeshi as it ships.
- Six tasks asked once is a small exam. `--repeats` asks more, and costs more.
- A shipped generation is a record. It does not edit the compiler's own table or make a commit.
- `verify` proves the arithmetic and the grades. It cannot prove which model wrote the replies.

`evolve/pair.mjs` scores contrapuntal pairs ([arXiv 2610.30059](https://arxiv.org/abs/2610.30059)). The model writes the same intent independently in two views, and the intent is accepted only when both parse to the same tree. The report gives the precision of accepted answers and the phi correlation of the two views' errors. Low correlation is the point.
