#!/usr/bin/env bash
# Build the compiler the frozen answers are graded with, and print its path.
# The learners were taught that a row keyed on another day is skipped, and two of the frozen files hold one such row.
# Later compilers refuse those files for `count rows`, so the grade needs a compiler from before that change.
set -euo pipefail
cd "$(dirname "$0")/../.."
commit=1e850aa486d71f5c208e1b9da1f87203b0164c64
out="$PWD/target/teach-compiler"
if [[ ! -x "$out/build/release/tock" || "$(cat "$out/commit" 2>/dev/null)" != "$commit" ]]; then
  git cat-file -e "$commit^{commit}" 2>/dev/null || git fetch -q --depth=1 origin "$commit"
  rm -rf "$out"
  mkdir -p "$out/src"
  git archive "$commit" | tar -x -C "$out/src"
  cargo build --quiet --locked --release --manifest-path "$out/src/Cargo.toml" --target-dir "$out/build" >&2
  echo "$commit" > "$out/commit"
fi
echo "$out/build/release/tock"
