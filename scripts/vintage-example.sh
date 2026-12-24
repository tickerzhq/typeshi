#!/usr/bin/env bash
# Regenerate everything written from examples/vintage/*.shi: the words, the JSON and the counter beside
# each rule, and its settlement program. tests/vintage.rs fails when one is stale.
set -euo pipefail
cd "$(dirname "$0")/.."
cargo build --quiet --locked
bin="${CARGO_TARGET_DIR:-target}/debug/typeshi"
for rule in examples/vintage/*.shi; do
  dir="${rule%.shi}"
  mkdir -p "$dir"
  "$bin" rule "$rule" --emit text > "$dir/RULE.md"
  "$bin" rule "$rule" --emit json > "$dir/rule.json"
  "$bin" rule "$rule" --emit ts > "$dir/count.ts"
  name=$("$bin" rule "$rule" --emit manifest | sed -n 's/^name = "\(.*\)"$/\1/p' | head -1)
  program="examples/trenches/programs/$name"
  mkdir -p "$program/src"
  "$bin" rule "$rule" --emit manifest > "$program/Cargo.toml"
  "$bin" rule "$rule" --emit anchor > "$program/src/lib.rs"
done
