#!/usr/bin/env bash
# Builds the "study" tree: the pinned open source engine + the reviewed Alpha 9.9 delta (committed as the baseline,
# "alpha099 state") + the Alpha 10 patch and native modules on top (left uncommitted, so `git diff` is the patch).
set -euo pipefail
source "$(dirname "$0")/common.sh"
for t in git python3 curl; do need "$t"; done
[ -e "$STUDY" ] && { echo "$STUDY exists. Remove it or set WORK=<other dir>." >&2; exit 1; }
python3 -c "import yaml" || { echo "pip install pyyaml" >&2; exit 2; }
mkdir -p "$WORK/setup"
# Steps 0-4 of the workflow: pinned engine, official CIA assets, Title ID isolation and the Alpha 5-9.8 slices.
rm -rf "$WORK/setup/repo"
git clone -q "$REPO" "$WORK/setup/repo"
git -C "$WORK/setup/repo" checkout -q --detach "$(git -C "$REPO" rev-parse HEAD)"
SRC="$WORK/setup/repo"   # scripts and patches come from this clean clone (a Windows checkout may have CRLF, which breaks git apply)
python3 "$REPO/tools/3ds-native/local/run_ci_local.py" "$WORK/setup/repo" "$WORK/setup" 0 4
mv "$WORK/setup/repo/native-3ds" "$STUDY"
# Step 6 minus the docker build: the Alpha 9.9 delta is the committed baseline, Alpha 10 stays as the working diff.
mkdir -p "$WORK/web-reference/src"
curl --fail --location --retry 3 -o "$WORK/web-reference/src/pkmsvv-quick-region.js" \
  "https://raw.githubusercontent.com/votrivalley/PKMSVV/$WEB_PIN/src/pkmsvv-quick-region.js"
(cd "$SRC" && python3 tools/3ds-native/export_web_pack.py --web-root "$WORK/web-reference" --out data/3ds-native --check)
python3 "$SRC/tools/3ds-native/port_slice099_pipeline.py" "$STUDY"
git -C "$STUDY" apply "$SRC/tools/3ds-native/upstream-quick-1.0.2.patch"
git -C "$STUDY" add -u                      # every tracked file the earlier steps changed (Makefile, tools/cia, ...)
git -C "$STUDY" add -A src tests            # and the files they created
git -C "$STUDY" -c user.name=pkmsvv -c user.email=pkmsvv@localhost commit -q -m "alpha099 state"
python3 "$SRC/tools/3ds-native/port_slice100_alola.py" "$STUDY"
git -C "$STUDY" add -N src/platform 2>/dev/null || true   # new platform files must show up in `git diff`
echo "study ready: $STUDY ($(git -C "$STUDY" status --short | wc -l) changed paths)"
