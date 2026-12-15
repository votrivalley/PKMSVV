#!/usr/bin/env bash
# After editing engine/app files in the study tree: rewrite tools/3ds-native/alpha100.patch from `git diff`.
# tools/cia is left out: port_slice100_alola.py itself edits the banner script there, outside the patch.
# Native core modules and tests are NOT in the patch: edit them in tools/3ds-native/native100/ (and add new ones to the
# copy list in port_slice100_alola.py). New files under src/platform ARE in the patch (added with `git add -N`).
set -euo pipefail
source "$(dirname "$0")/common.sh"
git -C "$STUDY" add -N src/platform 2>/dev/null || true
git -C "$STUDY" diff --no-color -- . ':!tools/cia' > "$REPO/tools/3ds-native/alpha100.patch"
wc -l "$REPO/tools/3ds-native/alpha100.patch"
