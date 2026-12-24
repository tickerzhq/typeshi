#!/usr/bin/env bash
# Run $HOURS70's Blood program on the real BTC file and compare with `typeshi count`. Needs `blood` (blood-lang.org,
# v0.0.22: `sh tools/install/install.sh --version 0.0.22` from its repo) and a release build of typeshi.
# Not yet run: the installer was not available in the session that wrote this (docs/intent.md, --emit blood).
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
data=tests/fixtures/rules/asset-btc-2026-12-24.json
./target/release/typeshi count rules/hours70.shi "$data" --emit rows > "$work/rows.txt"
(cd "$work" && blood new hours70 >/dev/null)
cp rules/hours70/hours70.blood "$work/hours70/hours70.blood"
today=$(( $(date -u -d 2026-12-24 +%s) / 86400 ))
(cd "$work/hours70" && blood test && blood run hours70.main "$work/rows.txt" "$today") > "$work/blood.txt"
./target/release/typeshi count rules/hours70.shi "$data" --today 2026-12-24 |
  while read -r day n; do echo "$(( $(date -u -d "$day" +%s) / 86400 )) $n"; done > "$work/rust.txt"
diff "$work/rust.txt" "$work/blood.txt" && echo "Blood and Rust agree on $(wc -l < "$work/rust.txt") days"
