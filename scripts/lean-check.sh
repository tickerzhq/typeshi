#!/usr/bin/env bash
# Check every committed .lean file with the Lean in lean-toolchain, fail on any warning, and write
# replays/checks.json: the Lean version and the sha256 of each file it checked. tests/rule.rs fails
# when a file changes after its check. CI runs this and fails if the record differs.
# lean/proven is left out: it needs its own Lean (4.33.1) and a model of the processor. lean/proven/check.sh
# checks it, and lean/proven/checks.json holds its hashes.
# LEAN overrides the binary (CI passes the pinned download).
set -euo pipefail
cd "$(dirname "$0")/.."
lean="${LEAN:-lean}"
version=$("$lean" --version | sed -E 's/^Lean \(version ([0-9.]+).*/\1/')
want=$(sed -E 's/.*:v//' lean-toolchain)
if [[ "$version" != "$want" ]]; then
  echo "lean $version, but lean-toolchain pins $want" >&2
  exit 1
fi
entries=()
while IFS= read -r f; do
  out=$("$lean" "$f" 2>&1) || { echo "$out"; echo "FAILED $f" >&2; exit 1; }
  # Output is fine (`#print axioms` writes some); a warning or an error is not.
  if grep -qE '^[^ ]+:[0-9]+:[0-9]+: (warning|error)' <<<"$out"; then
    echo "$out"
    echo "WARNINGS $f" >&2
    exit 1
  fi
  echo "ok $f"
  entries+=("    {\"path\": \"$f\", \"sha256\": \"$(sha256sum "$f" | cut -d' ' -f1)\"}")
done < <(git ls-files '*.lean' ':!lean/proven' | LC_ALL=C sort)
{
  echo "{"
  echo "  \"lean\": \"$version\","
  echo "  \"note\": \"Written by scripts/lean-check.sh: each file below exits 0 with no warnings under this Lean.\","
  echo "  \"checked\": ["
  (IFS=$'\n'; echo "${entries[*]}" | sed '$!s/$/,/')
  echo "  ]"
  echo "}"
} > replays/checks.json
