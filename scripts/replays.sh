#!/usr/bin/env bash
# Regenerate replays/*.lean: the sealed Lean replay of every production counter on its committed
# source file. Unsigned here: tickerz.com signs the same bytes with the company key, and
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
