#!/usr/bin/env bash
# Runs one autotest scenario (see qa_emulator100.py for the names, e.g. pippi100, eggs100, story100) in Azahar under Xvfb.
# Usage: emu_scenario.sh <scenario> [seconds] [screenshot_dir]   -> prints the PKMSVV_* marker lines.
set -euo pipefail
source "$(dirname "$0")/common.sh"
for t in Xvfb xdotool; do need "$t"; done
SC="${1:?scenario name}"; SECS="${2:-30}"; SHOTS="${3:-}"
AZ="$CI_DIR/repo/qa-fusion097/squashfs-root/AppRun"
[ -x "$AZ" ] || { echo "Azahar not found at $AZ (a full ci_replay.sh downloads it)" >&2; exit 1; }
H="$WORK/play-$SC"; rm -rf "$H"; mkdir -p "$H/home"
export HOME="$H/home" DISPLAY=:80 LIBGL_ALWAYS_SOFTWARE=1 QT_QPA_PLATFORM=xcb SDL_AUDIODRIVER=dummy
D="$HOME/.local/share/azahar-emu/sdmc/3ds/pkmsvv-kanto01"; mkdir -p "$D"
echo "$SC" > "$D/autotest.txt"
setsid nohup Xvfb :80 -screen 0 1280x800x24 > "$H/xvfb.log" 2>&1 &
XV=$!
sleep 2
setsid nohup "$AZ" "$NATIVE/pkmsvv-kanto01.3dsx" > "$H/azahar.log" 2>&1 &
AZP=$!
sleep 14
xdotool mousemove 734 371 mousedown 1; sleep 0.1; xdotool mouseup 1       # dismisses Azahar's first-run dialog
i=0; end=$((SECS / 3))
while [ "$i" -lt "$end" ]; do
  sleep 3; i=$((i + 1))
  [ -n "$SHOTS" ] && { mkdir -p "$SHOTS"; import -window root "$SHOTS/$SC-$i.png"; }
done
sleep 6
grep -E "PKMSVV_|FIN|FAIL" "$D/autotest.log" || true
kill "$AZP" "$XV" 2>/dev/null || true
