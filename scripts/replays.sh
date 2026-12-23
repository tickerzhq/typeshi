#!/usr/bin/env bash
# Regenerate replays/*.lean: the sealed Lean replay of every production counter on its committed
# source file, and of the two vintage examples. Unsigned here: tickerz.com signs the same bytes with the company key, and
# `TICKERZ_MLDSA_SEED=... typeshi count ... --emit lean` gives the identical signed file.
# tests/rule.rs fails when one is stale. Check them with scripts/lean-check.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
cargo build --quiet --locked
bin=target/debug/typeshi
fixtures=tests/fixtures/rules
emit() { env -u TICKERZ_MLDSA_SEED "$bin" count "$@" --emit lean; }
for ticker in jobs unemp cpi corecpi; do
  emit "rules/$ticker.shi" "$fixtures/bls-2026-12-13.json" --today 2026-12-13 > "replays/$ticker.lean"
done
emit rules/layoffs.shi "$fixtures/ar539-from-2026-08-01.csv" --today 2026-12-13 > replays/layoffs.lean
emit site/fixtures/lean/perm.shi site/fixtures/lean/perm.csv --since 2026-12-05 --today 2026-12-08 > replays/perm.lean
for rule in jobs_first jobs_as_of; do
  emit "examples/vintage/$rule.shi" examples/vintage/releases --since 2026-07-01 --today 2026-12-23 > "replays/$rule.lean"
done
