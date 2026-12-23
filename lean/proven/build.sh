#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# Fetch the pinned model and build the compiler and its proof. Needs elan (it brings the pinned Lean).
set -eu
cd "$(dirname "$0")"
sh upstream.sh
lake build
