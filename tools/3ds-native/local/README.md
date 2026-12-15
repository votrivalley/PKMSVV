# Local 3DS workflow (Linux / WSL)

Scripts to rebuild, test and iterate on the native 3DS port on your own machine, without a GitHub push for every change.
Everything lives outside the repo in `$WORK` (default `~/pkmsvv-work`). Run them from a Linux-native clone (in WSL use `~/`,
not `/mnt/c/...`: a Windows checkout can have CRLF line endings, which breaks `git apply`).

Needs: git, python3 (`pyyaml`, `pillow`), cmake, g++, docker, curl, sudo; for the emulator scenarios also xvfb, xdotool, imagemagick.

| Script | What it does | Time | Verified |
|---|---|---|---|
| `setup_study.sh` | Builds the **study tree** (`$WORK/study`): the pinned engine + reviewed Alpha 9.9 delta (committed as the baseline `alpha099 state`) + the Alpha 10 patch and native modules on top, uncommitted | ~4 min | yes: its `src` is byte-identical to the tree the current build came from, and `regen_patch.sh` reproduces the committed patch |
| `host_tests.sh` | Copies `native100/` modules and `test_native100.cpp` into the study tree, builds with ASan/UBSan and runs the native tests | ~3 min | yes: 39/39 pass |
| `build_arm.sh` | Copies the study `src` + Makefile into a build tree and runs `make` in the devkitARM container | ~3 min | yes (against an existing build tree) |
| `ci_replay.sh [ref]` | Replays the workflow's `run:` steps in order (about 45 min). Leaves the build tree at `$WORK/ci/repo/native-3ds` and logs in `$WORK/ci/stepNN.log` | ~45 min | yes, many times, but through the older scripts that these replace |
| `regen_patch.sh` | Rewrites `tools/3ds-native/alpha100.patch` from `git diff` of the study tree | seconds | yes |
| `emu_scenario.sh <name> [secs] [shots]` | Runs one autotest scenario in Azahar and prints the `PKMSVV_*` markers (needs the tree from `ci_replay.sh`) | ~1 min | **not run as a script** (it is the same logic as the earlier hand-run scenarios) |

`build_arm.sh` needs a build tree. Run `ci_replay.sh` once, or point `NATIVE=/path/to/native-3ds` at an existing one.

## The loop for one feature
1. `setup_study.sh` (once). Edit **engine/app files in `$WORK/study/src/...`**. New files under `src/platform/3ds/` are fine.
2. New **core modules** go in `tools/3ds-native/native100/` (not in the patch): add them to the copy list in `port_slice100_alola.py`; tests go in `native100/test_native100.cpp`.
3. `host_tests.sh`, then `build_arm.sh`, then `emu_scenario.sh <scenario>`. Add a scenario by registering markers in `tools/3ds-native/qa_emulator100.py` and the hook in the study `main.cpp`.
4. `regen_patch.sh`, commit only the files you changed, then `ci_replay.sh` before packaging.

## Things that bit us
- Never `git add -A` from WSL on a Windows checkout (rewrites line endings in dozens of files). Stage specific files.
- A clone used for `ci_replay.sh` must be fresh: the workflow refuses to clone `native-3ds` over an existing directory. The script makes its own.
- Azahar shows a first-run dialog; `emu_scenario.sh` clicks it away. The game's first launch plays the Chapter 1 intro unless the scenario skips it.
- The patch covers everything in the study tree except `tools/cia/` (the port script edits the banner script itself).
