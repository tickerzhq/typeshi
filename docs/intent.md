# Intent, proof, receipt, and a language that grows by proof

## typeshi intent

An agent writes a program and, apart from it, what the program is meant to do. `typeshi intent` proves one meets the
other in Lean and writes a receipt.

```text
intent HOURS70 for "rules/hours70.shi" {
    counts rows where "unusual trading score" >= 70 over 7 days;
    at most 168 with at most 24 rows a day;
    a higher bar never counts more;
    a longer window never counts less;
    replays "tests/fixtures/rules/asset-btc-2026-12-24.json" on "2026-12-24";
}
```

```sh
typeshi intent rules/hours70.intent            # print the receipt; exit 1 unless every claim is proved
typeshi intent rules/hours70.intent --write    # keep rules/hours70/Intent.lean and rules/hours70/receipt.json
typeshi intent rules/hours70.intent --locked   # fail if the committed files differ from this run (CI)
```

How it works:

1. The compiler reads what the rule means: its filter (`>=`), its bar (`70`) and its window (`7`). Those become
   `programOp`, `programBar` and `programWindow` in Lean, next to the definitions and lemmas of
   `lean/WindowCount.lean`.
2. Each claim becomes a theorem about `program`. `counts rows where ...` says the program equals the count the
   intent describes, for every list of rows and every day; `at most K with at most R rows a day` bounds it;
   the bar and window claims are monotonicity; `replays` says Lean's model, run on the real file, prints exactly
   what the Rust counter printed.
3. The proof agent is a fixed search, not a model: it tries a short list of proofs per claim and keeps the first Lean
   accepts. When none does, it looks at rows near both bars and both window edges for a case where the program and
   the intent disagree, and asks Lean to check that case with `decide`. A claim is **proved** or **refuted** only by
   Lean; otherwise it is **not proved**.
4. One exception: labels are not in the Lean model, so a claim about a label the program never reads is refuted by
   the compiler, with both labels named.
5. The receipt (`typeshi-intent/1`) holds the sha256 of the program, the intent and the Lean file, the rule hash and
   code hash, the Lean version, the replay's data hash, and each claim with its theorem, status and proof or
   counterexample. `lean rules/hours70/Intent.lean` rechecks every theorem; `scripts/lean-check.sh` does it in CI.

`tests/fixtures/intent/hours70-wrong.intent` states three claims $HOURS70 does not meet. On the row (day 0,
figure 70) the program counts 1 and an intent of `> 70` counts 0; 24 passing rows a day for 7 days count 168, more
than 100; a 6-day window misses day -6. Each is a theorem Lean checks.

What is trusted: that the compiler's reading of the rule (`programOp`, `programBar`, `programWindow`) is what its
counters do. The `replays` claim tests that on one real file; it does not prove it for every file.

Scope today: daily `count rows where ...` rules with no vintage. Claims over any `typeshi expand` program are next.

## typeshi evolve

A proposal adds a keyword, a rule or a library function. It is added only when three gates pass, in order:

1. **proof**: Lean checks the named file with no warning, and `#print axioms` shows each named theorem rests only on
   `propext`, `Classical.choice` and `Quot.sound`.
2. **differential**: the program, counted by typeshi, prints exactly what a plain baseline prints on the real data.
3. **benchmark**: on generated data, both print the same, and typeshi takes at most `within` times the baseline.

```text
proposal 0001 where_window {
    adds keyword "count rows where LABEL OP C over N days";
    by "an agent session on 2026-12-24 (typeshi PR #124), replayed through typeshi evolve";
    proof "lean/WindowCount.lean" proves TypeshiWindow.window_length ...;
    program "rules/hours70.shi" on "tests/fixtures/rules/asset-btc-2026-12-24.json" through "2026-12-24";
    baseline "proposals/0001-where-window/baseline.rs";
    bench 1_000_000 rows within 3.0;
}
```

`typeshi evolve proposals --write` writes `proposals/ledger.json`: every verdict, accepted or rejected, with each
gate's detail. A rejected proposal stays. `--locked` reruns
the gates in CI's lean job and fails when an input, a proof or an output changed. A verdict that differs only on time
is printed as a note, because time depends on the machine; the ledger marks that rejection `too-slow`.

The ledger on 2026-12-24:

- **0001 where_window: accepted.** Proof: 10 theorems, standard axioms only. Differential: the same 24 days as the
  hand-written baseline on the real BTC file. Benchmark: 1,000,000 generated rows at about 2.05x the baseline's time,
  same output, against an allowed 3.00x. The first run failed at 6.50x and rejected it. The allowed 3.00x was set
  before that run and has not moved; the counter was made faster until it passed (rows and the JSON tree borrow from
  the file, and a row is matched to the day of the row before it). The gate now alternates nine runs of each side
  instead of three, because verdicts near the bar were flipping. The feature was already written in #124, so this
  replays an addition; the ledger does not yet control what the compiler accepts.
- **0002 closed_window: rejected on the proof.** A window `[d - n, d]` claimed to hold `n` days; Lean refuses the
  proof (it holds `n + 1`). Kept as the record of why `over N days` is half-open.

What is not automatic yet: proposals are written by agent sessions, not generated by typeshi itself. The gates, the
verdicts and the ledger are typeshi's.

## --emit blood

```sh
typeshi rule rules/hours70.shi --emit blood > rules/hours70/hours70.blood
typeshi count rules/hours70.shi asset.json --emit rows > rows.txt
```

The Blood program (Blood 0.0.22) counts the rows typeshi reads: a `Window` refinement type (1 to 3660 days), a
postcondition on every count, property tests for the monotonicity theorems, and a test on two weeks of rows whose
answer the Rust counter gave. `tests/intent.rs` runs the program's algorithm in Rust on the real file and matches
`typeshi count` on all 24 days. It was written to Blood's documented syntax and **has not been compiled**: the Blood
installer was blocked in this session. `scripts/blood-differential.sh` runs it where `blood` is installed.
