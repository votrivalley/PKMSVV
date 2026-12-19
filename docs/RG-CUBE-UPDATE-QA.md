# QA: Android auto-update on Anbernic RG Cube (real device) / QA cập nhật Android trên RG Cube thật

Status: **not yet run on a device.** Code compiles (javac vs Android 13 API) and source tests pass; no emulator was available.

Prep: export the save (Settings > Save). Install the previous 4.0/4.1 APK (same signer, `com.votrivalley.pkmsvv.fulllan`). Never uninstall.
Collect: `adb logcat -s PKMSVVUpdater` (or screenshots of the dialog: it now shows the code and `Android API`, device, installed versionCode).

| # | Case | Expected result / code |
|---|------|------------------------|
| 1 | "Install unknown apps" off, press Apply | Settings screen opens; dialog shows UPD-A01 text. If the ROM has no such screen: UPD-A01 "no screen to grant it" |
| 2 | Permission on, press Apply, confirm | System installer, app restarts on new build; dialog "Update installation verified" |
| 3 | Press Apply, then Cancel in installer, return | UPD-A07 (build unchanged); Apply works again |
| 4 | ROM without package installer app | UPD-A02 |
| 5 | Installed app signed with another key (debug/other) | UPD-A04 before the installer opens; save untouched |
| 6 | Tampered / truncated APK in cache | UPD-A05, staged file discarded, re-download |
| 7 | APK not newer than installed | UPD-A06 |
| 8 | Airplane mode check/download | UPD-A10; low storage: UPD-A11 |
| 9 | After success: save, coins, team intact; `getPackageInfo` versionCode == feed build | pass |
Record device, Android release/API, result and logcat per row. Do not claim fixed until rows 1-3 pass on the RG Cube.
