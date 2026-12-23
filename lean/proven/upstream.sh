#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# Put the pinned x86-64 and Linux model in ./upstream, and check that it is the pinned one.
# RATTLE=/path/to/rattle takes it from a checkout that is already on this machine.
set -eu
cd "$(dirname "$0")"
commit=3237c1496bb7566637d2bacf51c67d8c984d4e56
# The sha256 of the sorted list of every file's own sha256 (a link counts by where it points).
pinned=18cb6ba6f77e0717b4a4817ba8e1fb54cb1f416e7efb8d228bb975b60f2ea0ee

if [ ! -d upstream/x86-model ]; then
  from=${RATTLE:-upstream/git}
  if [ -z "${RATTLE:-}" ] && [ ! -d upstream/git ]; then
    git init --quiet --bare upstream/git
    git -C upstream/git fetch --quiet --depth 1 https://github.com/anthropics/rattle "$commit"
  fi
  rm -rf upstream/new
  mkdir -p upstream/new
  git -C "$from" archive "$commit" x86-model | tar -x -C upstream/new
  mv upstream/new/x86-model upstream/x86-model
  rmdir upstream/new
fi

# Hash the files that are here, not what was asked for.
found=$(cd upstream/x86-model &&
  { find . -name .lake -prune -o -type f -exec sha256sum {} +
    find . -name .lake -prune -o -type l -printf 'link %l  %p\n'; } | LC_ALL=C sort | sha256sum | cut -d' ' -f1)
if [ "$found" != "$pinned" ]; then
  echo "upstream/x86-model has the hash $found, but $pinned is pinned. Remove lean/proven/upstream and run this again." >&2
  exit 1
fi
echo "upstream x86-model at commit $commit, sha256 $pinned"
