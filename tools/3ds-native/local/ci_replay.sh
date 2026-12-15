#!/usr/bin/env bash
# Replays the run steps of .github/workflows/build-3ds-pipeline100.yml locally, fail-fast (about 45 minutes).
# Uses a fresh clone of the repo at the given ref (default: HEAD of this checkout), so commit first. It leaves the
# build tree at $NATIVE and logs in $CI_DIR/stepNN.log. Needs docker and passwordless sudo (the workflow chowns).
set -euo pipefail
source "$(dirname "$0")/common.sh"
for t in git docker python3 sudo; do need "$t"; done
python3 -c "import yaml" || { echo "pip install pyyaml" >&2; exit 2; }
REF="${1:-$(git -C "$REPO" rev-parse HEAD)}"
rm -rf "$CI_DIR/repo" 2>/dev/null || sudo rm -rf "$CI_DIR/repo"   # (only our own previous replay tree)
mkdir -p "$CI_DIR"
git clone -q "$REPO" "$CI_DIR/repo"
git -C "$CI_DIR/repo" checkout -q --detach "$REF"
python3 "$REPO/tools/3ds-native/local/run_ci_local.py" "$CI_DIR/repo" "$CI_DIR"
