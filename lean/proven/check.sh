#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# Everything a stranger needs to check a count. For each name in counts.tsv (perm and quakes unless you
# name others): build the program from its sentence, let Lean's kernel check the certificate, compare the
# hashes with the record, then run the program on the frozen public file and compare what it prints. Last,
# make its reads fail and see that it prints nothing.
#   sh check.sh                 perm and quakes
#   sh check.sh 2026-10-06      one day of October 2026
#   sh check.sh all             every line of counts.tsv
set -eu
cd "$(dirname "$0")"
sh build.sh
if grep -nwE 'sorry|native_decide|axiom|unsafe|implemented_by|extern' Proven/*.lean; then
  echo "the proof uses a shortcut" >&2
  exit 1
fi
mkdir -p out
names=${*:-perm quakes}
[ "$names" = all ] && names=$(cut -f1 counts.tsv)
for name in $names; do
  line=$(awk -F'\t' -v name="$name" '$1 == name' counts.tsv)
  [ -n "$line" ] || { echo "counts.tsv has no $name" >&2; exit 1; }
  file=$(printf '%s' "$line" | cut -f2)
  sentence=$(printf '%s' "$line" | cut -f3)
  .lake/build/bin/proven build "$sentence" out/count out/Certificate.lean
  said=$(lake env lean out/Certificate.lean) || { echo "$said" >&2; exit 1; }
  if [ "$said" != "'program_answers' depends on axioms: [propext, Classical.choice, Quot.sound]" ]; then
    echo "$said" >&2
    exit 1
  fi
  # The program on disk is the one that the certificate is about.
  grep -oE '^  0x[0-9a-f]+' out/Certificate.lean | cut -c5- > out/rows.txt
  od -An -v -tx1 -w48 out/count | tr -d ' ' | cmp - out/rows.txt
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$file" "$sentence" \
    "$(sha256sum < "$file" | cut -d' ' -f1)" "$(sha256sum < out/count | cut -d' ' -f1)" \
    "$(sha256sum < out/Certificate.lean | cut -d' ' -f1)" "$(out/count < "$file")" > out/line.tsv
  # A read that fails gives no count. Linux refuses to read a folder, which makes every read fail.
  status=0
  printed=$(timeout 10 out/count < .) || status=$?
  if [ "$status" != 1 ] || [ -n "$printed" ]; then
    echo "$name: after a failed read the program ended with $status and printed '$printed'" >&2
    exit 1
  fi
  if [ -n "${RECORD:-}" ]; then
    cat out/line.tsv >> "$RECORD"
  else
    printf '%s\n' "$line" | diff - out/line.tsv
  fi
  echo "ok $name: Lean's kernel accepts the certificate, and the program prints $(cut -f7 out/line.tsv)"
done
# RECORD=out/record.tsv keeps the lines instead of comparing them. checks.json then says what was checked.
if [ -n "${RECORD:-}" ]; then
  {
    printf '{\n  "note": "Written by check.sh: Lean %s built these files and accepted every certificate in counts.tsv.",\n  "files": {\n' "$(sed 's/.*:v//' lean-toolchain)"
    sha256sum Proven/*.lean Main.lean lakefile.toml lake-manifest.json lean-toolchain upstream.sh |
      LC_ALL=C sort -k2 | sed -E 's/^([0-9a-f]+)  (.*)$/    "\2": "\1"/;$!s/$/,/'
    printf '  }\n}\n'
  } > checks.json
fi
