# Proof-carrying numbers: the SP1 prototype plan

Status 2026-12-08: planned, not run. Nothing here has been installed or proven yet. This page is for the session that
runs it.

## What it would prove

For one closed `$LAYOFFS` week: the published number is the output of typeshi's own counter (`typeshi::rule::count`,
the code behind `code_hash`) run over the Labor Department file whose sha256 is a public input. The proof's public
values are `(rule_hash, code_hash, sha256(ar539.csv), week, value)`. Anyone holding the verifying key checks it
without rerunning the count or trusting Tickerz.

What it does not prove: that the file really came from oui.doleta.gov (that needs a TLS proof, such as TLSNotary,
and is a separate step), or that the published print used this proof (the Oracle would have to carry the proof or
its public values).

## Limits

- Its own branch and PR (`claude/sp1-layoffs-proof`), separate from #44.
- No published number changes, no index or oracle rule changes, no production calls, no spend, no keys. A Succinct
  prover network key costs money and is not used: proofs are made on the local CPU.
- If it touches an index or oracle rule after all, it goes through the `verifier` subagent before merge.
- Report plainly: proving time, memory peak, proof size, verify time, and what did not run.

## Steps

1. Install the toolchain (needs the session owner's approval; it was blocked here on 2026-12-08):

   ```sh
   curl -L https://sp1up.succinct.xyz | bash && ~/.sp1/bin/sp1up
   ```

   Read SP1's current docs first (Context7 `/websites/succinct_xyz`), and pin the SP1 version in the new crate's
   lockfile.
2. `cargo prove new --bare layoffs-proof` under `proofs/`, outside the main workspace so typeshi's MSRV (1.85) and
   `--locked` CI are untouched.
3. Guest program: read the rule source and the CSV from stdin, call `typeshi::rule::from_source` and
   `typeshi::rule::count`, and commit the five public values above. SP1 guests run std Rust; if a typeshi
   dependency does not build for the guest target, put the counting functions in a small crate both use.
4. Script: run once in execute mode to count cycles, then prove `compressed` on the CPU and verify. Input:
   `tests/fixtures/rules/ar539-from-2026-08-01.csv`, week `2026-11-28`, expected value `181457`.
5. Measure on the run machine (this container: 4 CPUs, 15 GB of memory): cycles, prove wall time, peak memory,
   proof size, verify time. Scale to a daily cost from those numbers only; quote any prover network price with its
   page and date.
6. On chain: a Groth16 or PLONK wrap for Solana or Base needs far more memory than 15 GB (and Docker); say so if it
   does not run, and do not substitute numbers from someone else's machine.

## Next, if it works

- A browser verifier for the compressed proof (SP1's wasm verifier, if current docs support it).
- `typeshi rule --emit sp1` writing the guest from the rule, like `--emit anchor` writes the settlement program.
- A TLS proof of the source file, so the chain is source, count, post-quantum signature, Bitcoin timestamp.
