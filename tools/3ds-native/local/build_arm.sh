#!/usr/bin/env bash
# Fast ARM build of the study tree into the build tree a full CI replay left behind (run ci_replay.sh once first).
set -euo pipefail
source "$(dirname "$0")/common.sh"
need docker
[ -d "$NATIVE/src" ] || { echo "No build tree at $NATIVE. Run ci_replay.sh once first." >&2; exit 1; }
cp -r "$STUDY/src/." "$NATIVE/src/"
cp "$STUDY/Makefile" "$NATIVE/Makefile"
cp "$REPO/assets/3ds-native/branding/icon-48.png" "$NATIVE/assets-src/icon-48.png"
docker run --rm --env PS_BUILD_N=1 --volume "$NATIVE:/work" --workdir /work "$TOOLCHAIN" /bin/bash -lc \
  'source tools/env.sh >/dev/null 2>&1; make -j4 2>&1 | grep -E "error|Error|built|\.3dsx" | head -20'
ls -la "$NATIVE"/*.3dsx
