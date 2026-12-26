# Changelog

Every release of tock. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/). Until 1.0, a minor version can change the language.

## [Unreleased]

### A month counts every row or none

- A rule with `period month` or `period week ending ...`, whether it counts rows or sums over members, now refuses a file with a row dated any other day than the one that names the period, with `source_row_on_another_day`. Before, it skipped those rows in silence: over a file of daily dates it printed the 1st as the whole month. The Rust, TypeScript and Blood counters all refuse, and RULE.md says so. Files keyed by month or week give the same numbers, and every committed rule keeps its rule hash and code hash. $LAYOFFS counts the same: all 113,074 rows of the Labor Department's file, 1984 to 2026-12-19, are dated on a Saturday.
- The teaching loop's answers were written for the rule as it was, so `bench/teach/compiler.sh` pins the compiler that grades them. Its ledger is unchanged.

### One object a page

- Every page of [tock.tickerz.com](https://tock.tickerz.com) and [labs.tickerz.com](https://labs.tickerz.com) is rebuilt for a phone first, round one carved object cut with the language's own marks. `brand/objects` draws them with Blender from code. One line, one way in, the part that works, and everything else closed until asked for.
- [tock.tickerz.com/origin](https://tock.tickerz.com/origin): type anything, and two networks that invented a script when the page opened press it into tablets. One reads it back, a stranger hears nonsense, and the visitor then reads two marks of a language an AI invented, its symbols swapped for random marks (`bench/wordless`).
- Labs opens on a wall of agents with no shared language, talking to their neighbours in the visitor's browser. Touch the wall to teach them another.

### A model trained on tock

- `bench/train`: Qwen2.5-Coder-14B practised the redesigned language and TypeScript on the same 957 tasks, then sat 199 new ones. tock went from 33.4% to 47.6% and TypeScript from 46.3% to 54.6%. Practice helped tock more, and TypeScript is still ahead by 7.0 points (p = 0.0004).
- A second round with twice the practice moved neither score beyond noise on the same exam. On 208 new tasks tock got 45.3% and TypeScript 52.3%, again 7.0 points apart (p = 0.0005), and tock's larger gain did not repeat.

### Native speed for the redesigned language

- `bench/compiler/tock.mjs quick` keeps the runtime between builds. On six tasks a program built in 230 to 374 milliseconds in place of about 2,200, and ran 5 to 34% slower. `run` uses it.
- `bench/compiler` compiles the language a model redesigned to native code through Rust. On programs gpt-oss-20b wrote for 14 tasks it took 0.76 microseconds an input, against 246 in the interpreter, 0.93 for Rust and 1.43 for TypeScript. 217,427 results of 3,370 programs are the same as the interpreter's. It covers the experimental language in `bench/`, not `.shi`.
- `bench/loop`: on 24 new tasks gpt-oss-20b solved 134 of 384 programs in the redesigned language against 60 in the starting one, and 253 against 192 with more thinking. TypeScript got 200 and 294. Python 185, Ruby 171, Rust 162 and Go 131, all at low effort. A loop that redesigns the language with no person in it ran for nine rounds and did not improve it.

### Open models

- `bench/gpu/BEDROCK.md`: 50 learners of each of three open models wrote 18,000 programs. The redesigned language beat the starting one on gpt-oss-20b (37.0% against 17.0%) and changed nothing on the other two, so it is not shown to help. TypeScript scored highest on all three.

### The name

- typeshi is now **tock**: the command, the crate, the site at [tock.tickerz.com](https://tock.tickerz.com), the repository, the editor grammar and the environment variables (`TOCK_LEAN`, `TOCK_BLOOD`, `TOCK_PROVEN`, `TOCK_BIN`). Reinstall to get the `tock` command. Programs keep the `.shi` ending and need no change.
- The language did not change. With the old name put back, the compiler's output matches the hashes pinned before the change (`tests/vintage.rs`, `site/scripts/economy.mjs`), and settlement programs keep their on-chain addresses.
- Protocol names inside signed or hashed records (`typeshi-bindings/1`, `typeshi-lean-replay-v1`, `typeshi seal v1`), Lean namespaces, past experiments and dated notes keep the old name, so everything already checked still checks.

### The teaching loop

- `bench/teach`: a model redesigns the language of counting rules, another writes a primer, and a cold model with no tools learns it from the primer alone. Three generations ran on 2026-12-24 against a protocol fixed beforehand: 48 of 48 programs passed first try, at 123.0 tokens each in the last version against 268.7 for tock as it is and 561.9 for TypeScript. The tasks were easy enough that every version solved all of them, so only size could improve. Every raw answer is committed and `node bench/teach/loop.mjs regrade` grades them again. The compiler does not read the evolved versions.

### Agent skill

- [`skills/tock/SKILL.md`](skills/tock/SKILL.md) is one page for a coding agent: set up, the check loop, a program that passes, one the compiler refuses with SHI001, and how to count a number. `tests/skill.rs` runs every example and every `tock` command in it.

### Programs without words

- `bench/wordless`: one model invents a notation with no letters or digits, and a cold one learns it only from programs and what they do. With every symbol swapped for a random braille cell, four learners wrote 46 of 48 unseen programs that work; with the results mismatched, 0 of 48. The pass mark was committed before the first run. Limits are in its README.

### Intent, receipts, and a language that grows by proof

- `tock intent rules/hours70.intent`: an intent written apart from its rule, each claim stated as a Lean theorem about what the compiler read the rule to mean, proved or refuted by a proof agent whose every answer Lean's kernel checks, and a receipt (`typeshi-intent/1`) binding the program, intent and Lean file hashes to each verdict. All five $HOURS70 claims are proved; a wrong intent is refuted with three Lean-checked counterexamples.
- `tock evolve proposals`: each proposed addition passes a proof gate (standard axioms only), a differential against a plain baseline and a benchmark, or is rejected and kept with its reason in `proposals/ledger.json`. The filter and window of #124 is proposal 0001: first rejected at 6.50x a hand-written Rust baseline, now accepted at about 2.05x (3.00x allowed). A closed window is rejected by Lean.
- Counting reads rows without copying them: about three times faster against the same baseline on a million JSON rows, same output.
- `docs/frontier.md`: a dated, sourced comparison with Zerolang, Rattle, Lean 4, Blood and the leaders per use case, a ranked plan, and the decision to keep the name.

### A counter in Blood

- `tock rule r.shi --emit blood` writes the rule's counter in Blood 0.0.22, and `--emit blood-package` its `package.blood`: a third counter, beside `tock count` and the TypeScript one, for `sum over N`, `count rows` and `count rows where ... over N days`. It has its own CSV reader and JSON parser and holds figures exactly at 10^-18. A BLS series or a rule with a `vintage` is refused by name.
- A filtered rule's Blood counter carries seeded property tests of `lean/WindowCount.lean`: a stricter bar never counts more, and a count is at most the rows in its window. `DECIMALS` and `WINDOW` are refinement types, so `blood check` refuses one out of range.
- `tests/blood.rs` runs it against `rule::count` on every committed rule and fixture and the seeded files of `tests/window.rs`, when `blood` is on PATH or `TOCK_BLOOD` names one. CI's new blood job installs the pinned release, checked against its SHA-256.
- Blood is pre-alpha: this counter is for checking, never the one a market settles on, until Blood reaches 1.0. `rules/layoffs/blood/` and `rules/hours70/blood/` are generated and tested for staleness.

### Filters and windows

- `count rows where "label" >= 70;` counts only the rows whose figure passes a comparison (`>=`, `>`, `<=`, `<`, `==`) with one constant, compared exactly. `over 7 days` (or `weeks`, `months`) gives each period the count over the periods ending with it. Both are in the rule hash and the code hash; a rule without them keeps its bytes.
- SHI009 refuses a sentence that never says the bar or the window. A filter must name the read's own `value` label.
- `rules/hours70.shi`, the first rule written with both: hourly unusual trading scores at 70 or more over 7 days, from tickerz.com. Both counters, a by-hand count and Lean agree on the real BTC file read 2026-12-24.
- `lean/WindowCount.lean` proves the window holds exactly `n` periods, the filter is monotone in its bar, and a count is bounded by its window, and recomputes the counters' own output on 11 files with `decide` (`tests/window.rs`).

### Vintages

- `vintage first_published;`, `vintage as_of "2026-12-31";` or `vintage latest;` in a `no_cap` rule says which version of a revised number it uses. It is in the rule's JSON and hash. Rules without the line compile to the same bytes and keep their hash.
- The sentence after `counts` has to name the same version as the `vintage` line, or `SHI009` refuses the rule. A rule that applies from 2026-12-23 and names no version says that no market may settle on it.
- [`SHI010`](docs/checks/SHI010.md) refuses a market on a number that can still change: `vintage latest`, or no `vintage` in a rule that applies from 2026-12-23. Earlier rules get a note from `tock rule`.
- `tock count` and the generated TypeScript counter read dated copies of the source for these rules and name the copy each number came from. For `as_of` they open only the copy recorded on that day, and refuse to count without one. The settlement program settles on the print that closes the period and passes over later corrections.
- `lean/Vintage.lean` proves that later copies cannot change either answer a market may settle on. `--emit lean` covers a BLS rule with a vintage.
- `examples/vintage`: on the Bureau of Labor Statistics' own answers, September 2026 is 29,000 jobs as first published and 3,000 as it stood on 2026-12-13.

### Plain dialect

- Every keyword has a plain form: `program`, `account`, `accounts`, `unit`, `price`, `instruction fn`, `transfer!`, `require!`, `get!`, `set!`, `add!`, `#[mints]`, `#[owed]`, and Rust's own `if`, `else`, `>`, `Result<()>`, `Ok(())`. Slang and plain words compile to the same Rust and can share a file.
- `tock plain <file>` rewrites a program in the plain dialect. `tests/dialect.rs` requires byte-identical Rust and identical refusals for every program and exploit in the repository.
- `// moves money` works where `// not financial advice` does.
- `docs/plain.md` is the reference: every word, where it counts, how to migrate. `cargo test` fails if its word table and `dialect::WORDS` disagree.
- Every check page (`docs/checks/SHI001.md` to `SHI009.md`, and so `tock explain`) shows its refused example and its fix in the plain dialect, exactly as `tock plain` writes them, and `tests/checks.rs` requires the same verdict in both dialects for every example on every page.
- `tock slang <file>` undoes `tock plain`, and every program and rule in the repository comes back from the round trip to the same Rust and the same rule.
- A bare `const` or `type`, a variable compared with `!=` (`mint != expected`) and a path like `anchor_lang::prelude::require!` stay Rust in either dialect; the plain forms of `deadass` and `type_shi` are `pub const` and `pub type`. `tock plain` leaves strings and `///` doc comments alone, and a plain keyword is underlined for its own length.
### Compression

- `compression/sequences.mjs`: several readings in one message. Naming the index once per window brings a lossless code from 8.86 bits per reading to 3.04 over each index's whole test stretch; the previous reading as context adds little. Evolved agents gain from memory only at 3 bits per reading. `Sequences.lean` proves the context code decodes the 63 test stretches back from exactly 1,502 bits.
- `compression/noisylearn.mjs`: Lamarckian learning on a channel that flips 5% of bits. At 16 bits it grows error correction by itself (71.7% of test readings at 5% flips against 52.6% for evolution alone; 33.4% of single flips corrected), short of Hamming's 87.3% at 21 bits. `NoisyLearn.lean` proves the best protocol's clean and single flip counts.
- `compression/converge.mjs`: learning during an agent's life closes the gap at 12 bits. With Lamarckian learning every seed gets every train reading through and test success rises from 94.8% to 99.3%; Darwinian learning does not help. `Converge.lean` proves seed 3's evolved code lossless on all 945 readings built from values seen in training, and `converge.shi` is that code in tock, compiled and checked against the Lean tables.
- `compression/noise.mjs`: the codes on a channel that flips bits. Exact success on test readings for the 12 bit field code, the same code in three Hamming(7,4) blocks, and 8 bit codes evolved on clean and noisy channels. Evolution did not find redundancy; Hamming did. `Noise.lean` proves the Hamming decoder corrects exactly the patterns of weight at most one, and counts the single flips that silently change a reading.
- `compression/`: two populations evolve a shared code for real Tickerz readings under budgets of 1 to 9 bits, scored against English, JSON, gzip and brotli JSON, a designed field code and the entropy floor. The 8 bit protocol is written out as `protocol.shi` and checked in `Protocol.lean`; `tests/compression.rs` compiles the tock decoder against the Lean dictionary and reruns the experiment.
- `compression/compose.mjs`: the price of a code that names the parts of a reading. 0.628 bits of entropy, 0.216 bits per test reading between the best designed codes, and at 8 bits an evolved code by parts beats the holistic one on test (83.1% against 81.0%) and passes 44.1% of readings never seen. `Compose.lean` proves the per part Huffman code decodes every test reading back and is lossless on all 1,050 possible readings.

### Neuralese

- A dialect is data: `dialect::Table` (words, the slang keyword each stands for and where it counts, and the Rust forms it writes as Rust), with `canonical_with`, `to_dialect`, `Table::check` and `Table::check_program`. `canonical` and `to_plain` are the plain table and are unchanged.
- `bench/native/neuralese.mjs` searches for a table, seeded, scoring o200k tokens over the 13 fixtures and the shipped examples and accepting a table only if the compiler emits byte-identical Rust and the same SHI codes. The winner, `src/neuralese.json`, uses 0.69% fewer tokens than plain and 6.37% fewer than slang; invented words did not pay for their opt-in line.
- `#![dialect(neuralese)]` as a file's first line reads it through the table. No other file is affected.
- `lean/Dialect.lean` proves that writing a program in an injective dialect and reading it back gives the program, under the side conditions the search checks.
- The browser compiler exports `transpile_with`, `rewrite_with`, `table_check` and `neuralese`.

### Exploit benchmark

- Every exploit in `docs/exploits` has a fixed version in `docs/exploits/fixed` that must compile with no error, so a refusal cannot come from a check that refuses everything.
- `docs/exploits/gaps` keeps five near misses the checks do not catch yet (Cashio, Crema, Morpho, Moonwell, Qubit), each with what a check would need. A test fails when a check starts catching one.
- The Crema entry now says what happened: the program had an owner check on the tick account, and the attacker got around it.

### Paper record

- `examples/trenches/programs/paper_rules/src/lib.shi` states the Tickerz paper record's rules in tock: side, entry, price, outcome, P&L, the drawdown stop and break even, with the H1, H2 and X1 rules and the exclusions. It has no program id, account or instruction: simulated only.
- `scripts/paper-golden.mts` writes golden tables from tickerz's own `src/lib/paper/rules.ts` and `engine/paper-rules.json`, naming the commit. The program's `tests/golden.rs` runs every function on them in CI, `lean/PaperTables.lean` checks the price, outcome and side tables and the named stop paths with `decide`, and `tests/paper.rs` holds the constants, the rules and the Lean tables to the record.

### Counting rules

- Added `read bls` for four monthly series. The compiler checks the release and transform against the chosen series. Native and TypeScript recounts share fixtures for missing months, revisions and rounding.
- `count rows;` in a `no_cap` rule: the number is how many rows a period has, for event logs with no member list and no figure (`open until the day is over;` closes it). Works on CSV and JSON, in both counters.
- `read json "url" { rows at "a.b"; one_row_per ...; period ...; value ...; }`: a `no_cap` rule can read a JSON document (a Socrata-style array of row objects) as well as a CSV file. The Rust recount and the generated TypeScript counter read it the same way, and a test runs both on the same documents. Existing CSV rules, hashes and generated files are byte for byte the same.

## [0.1.0] - 2026-11-24

The first release. Binaries for Linux x86_64, macOS (Apple silicon and Intel) and Windows x86_64, with SHA256 checksums, are on the release page.

### The language

- Slang over Rust that compiles to plain Anchor 1.2 Rust for Solana programs. The keyword and macro tables are in the README.
- Banned moves are compile errors: `rug!`, `honeypot!`, `insider_trading!`, `dev_sold!`, `exit_scam!`, `ponzi!` and `deploy_on_friday!`.
- `public` in `#[account(...)]` marks an account anyone may write, on purpose.
- `ticker USDC = 6;` names a money unit and `ticker SOL_USDC = 8 USDC / SOL;` a price. Both are plain `u64`s in the Rust, with a `_DECIMALS` constant.
- `send_it!(from => to, amount, authority)` is an SPL token transfer whose signer seeds typeshi writes for an account with `seeds`. `#[iou]` on a frame field marks money owed to the program, and `#[printer_go_brrr]` on a fn marks one that mints on purpose.

### Checks that guard money

Eight checks refuse the bug classes that have drained real programs. Each error names the fix and the exploit it prevents, and `typeshi explain SHI00N` prints the check's page: what it catches, the fix, what it has cost and what it does not catch. Every example on those pages is a test.

- `SHI001`: an instruction that can write an account with an owner when nothing ties it to a signer (Cashio, $52.8M, 2022). `public` lets an account through on purpose.
- `SHI002`: money has units. `ticker USDC = 6;` declares one, and adding, comparing or writing two different units is a compile error (Moonwell, $1.78M, 2026).
- `SHI003`: a raw `UncheckedAccount` or `AccountInfo` that no owner, address, seeds or constraint pins down (Wormhole, about $320M, 2022).
- `SHI004`: calling a program the caller picked (Loopscale, about $5.8M, 2025).
- `SHI005`: `init_if_needed`, which lets a second call reset an account (Candy Machine v1, 1,027 SOL, 2022).
- `SHI006`: money is conserved through every branch. A balance that rises by more than comes in, or a payout that lowers no balance, does not compile, and a debt marked `#[iou]` counts the other way, so a loan adds up (Qubit, about $80M, 2022).
- `SHI007`: a conversion that comes out in the wrong unit or off by a power of ten. typeshi follows every `*`, `/` and `10u128.pow(...)` to the unit and decimals a conversion comes out in, and the error names the power of ten that fixes it (Morpho PAXG/USDC, about $230K, 2024, off by 10^12).
- `SHI008`: an AI agent's allowance that is a blank check. `pocket_money` declares what an agent may spend (a cap per transfer in whole units, and who it may pay), and a token with no cap or no recipients, a cap finer than the token, or an address that isn't a Solana address does not compile.
- Eight real exploits are kept as examples that must fail to compile, and every example (a vault and a lending market among them) compiles against real Anchor 1.2 in CI.

### Commands

- `typeshi new <name>`: a project with a program, a LiteSVM test and `Anchor.toml`.
- `typeshi check [dir]`: typeshi's own checks, no Anchor needed, writes nothing. `--json --locked` for CI.
- `typeshi allowance <file>`: every `pocket_money` in a file as policy JSON for Coinbase CDP, Turnkey and Privy (`--to` for one), with what each wallet leaves open.
- `typeshi build [dir]`: every `.shi` to Anchor Rust, then `anchor build`. rustc errors point at the `.shi` line, not the generated Rust.

### Editors

- A VS Code grammar for every keyword, with banned moves marked as errors, and a `$typeshi` problem matcher for the Problems panel.

### The site

- [typeshi.tickerz.com](https://typeshi.tickerz.com) runs the real compiler as WebAssembly: a playground, a 25-lesson tour in five chapters, and shared programs that unfurl with their own card.
- The compiler's wasm URL carries its hash, so a new deploy never runs the old compiler from cache.
- Runs on design tokens with light and dark themes; nothing scrolls sideways on a phone, and no field zooms the page on a touch screen.

### Project

- CI on every pull request: `cargo fmt`, `clippy -D warnings`, tests, MSRV 1.85, and the site's wasm, build and Playwright run.
- A release workflow that builds the four binaries on a `v*` tag matching `Cargo.toml`.
- Dependabot with a 7-day cooldown on version updates; security updates are not delayed.

[Unreleased]: https://github.com/tickerzhq/typeshi/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/tickerzhq/typeshi/releases/tag/v0.1.0
