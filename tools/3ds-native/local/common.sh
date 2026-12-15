#!/usr/bin/env bash
# Shared settings for the local 3DS scripts. Source it; do not run it.
# Linux or WSL (Debian/Ubuntu) with: git, python3 (+ pyyaml, pillow), cmake, g++, docker, curl, xvfb, xdotool, imagemagick.
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
WORK="${WORK:-$HOME/pkmsvv-work}"            # study tree, CI replay and build tree live here, outside the repo
STUDY="$WORK/study"                          # the pinned engine with the Alpha 9.9 delta + Alpha 10 patch applied (a git repo)
CI_DIR="$WORK/ci"                            # logs and the CI replay tree
NATIVE="${NATIVE:-$CI_DIR/repo/native-3ds}"             # the build tree a full CI replay leaves behind (fast loop builds here)
TOOLCHAIN="devkitpro/devkitarm@sha256:116afba8df8453961de2936ffab20dd441edf4d682856c1ec8b0e53d7ed0bbf5"
ENGINE_PIN="7468ec9ba88c374a9b51230c6c8ae481e3bb0ce2"
WEB_PIN="9a9b6d7ee9bb566ce2720026265baf744c005e05"
N100="$REPO/tools/3ds-native/native100"
need() { command -v "$1" >/dev/null 2>&1 || { echo "missing tool: $1" >&2; exit 2; }; }
