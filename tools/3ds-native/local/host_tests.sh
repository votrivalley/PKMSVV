#!/usr/bin/env bash
# Host unit tests with ASan/UBSan (fast: a few minutes). Syncs the native modules and the tests from the repo first.
set -euo pipefail
source "$(dirname "$0")/common.sh"
for t in cmake g++; do need "$t"; done
cp "$N100"/pkmsvv_*.h "$N100"/pkmsvv_*.cpp "$STUDY/src/core/"
cp "$N100/test_native100.cpp" "$STUDY/tests/"
cd "$WORK"
cmake -S "$STUDY" -B study-host -DPS_SANITIZE=ON -DCMAKE_BUILD_TYPE=Debug > host-cmake.log 2>&1 || { tail -20 host-cmake.log; exit 1; }
cmake --build study-host --target ps_tests -j"$(nproc)" > host-build.log 2>&1 || { grep -m10 -i -B2 -A4 error host-build.log; exit 1; }
ASAN_OPTIONS=detect_leaks=1 study-host/ps_tests --source-file='*test_native100.cpp' 2>&1 | tail -6
