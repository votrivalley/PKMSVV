# PKMSVV 3.0 RC1 — frozen release checkpoint

Date: 2026-12-03 ICT. This is a private QA source checkpoint, not a public distribution or official 3.0 version stamp. No new gameplay or public changelog until release decisions.

## Verified build evidence

- Native integration source: b075c7de60dfb3ff080415c88d123212a9ab6f05, [Integrated #5](https://github.com/votrivalley/PKMSVV/actions/runs/46928597909) SUCCESS, December #52 and roster #51 SUCCESS. Actual 4-client native LAN lobby via plain URL, delayed touch verification, keyboard and simulated controller, regional Shiny selection, reconnect, rescue and independent rewards; all five powers tested. Existing WebRTC survival and Rift regression passed.
- Exact package source: a88114797be35d8bb43afabc1f6838918ddb6a48, [Integrated #7](https://github.com/votrivalley/PKMSVV/actions/runs/46953479813) SUCCESS on Windows and Ubuntu; [G-Max #43](https://github.com/votrivalley/PKMSVV/actions/runs/46953479984) SUCCESS.
- Both runners reproduced the same compiled app SHA-256 `aa3934cdc697eeac030badd58b0558907e38979ba06b2a9291d2c817ee5b804c`, matching integrated #5. Nine selected file hashes match between package jobs including both HTML routes, local capability, Raid modules, normal G-Max and regional assets.
- Web: 15,537 files, 119,630,315 bytes; largest 2,543,232 bytes. Static build validation, not live 3.0 deployment.
- Windows: portable EXE `PKMSVV-LAN-1.5.93-Windows-x64.exe`, 169,122,171 bytes, SHA-256 `184c035694a32e7ef6103cab9baaf1ebabb1d9647e2311c8c701e900f8a41e92`; all 15,537 resource files verified against compiled site. Native unpacked Electron host smoke passed: explicit Raid auto-capability, stalled IP retry and disabled-host switch. No physical-device test.
- Android: disposable debug APK 120,568,097 bytes, SHA-256 `a783aadb8d272140c48609dff3c6abd66b8e79a8ea41ccfd6792197f45e7561a`; original app ID `com.votrivalley.pkmsvv.fulllan`, HTTPS origin, versionCode 1005093, versionName 1.5.93. 231 JS, 12 CSS, 15,167 asset and 112 image files checked byte-for-byte. Debug signature verifies; not compatible with permanent signed APK updates. Browser touch at 844x390: capability script HTTP 200, Solo available, standalone human LAN absent. Extracted APK core JS and HTML verified. No Android device installation claimed.
- Report-only artifacts: Windows 15644682625 and Ubuntu 15646645272; expires 2026-12-16 UTC. Binaries deleted by QA cleanup. No downloadable RC binary was distributed.

## Release decisions and gates

| Gate | Status |
|---|---|
| Frozen gameplay and integrated browser QA | PASS |
| Windows, Android debug and static site package QA | PASS |
| Public Web human Raid | Not implemented on static Cloudflare; Solo/AI and existing WebRTC survival supported. Native local Node host supports Raid only with explicit opt-in. Do not describe public Web Raid as available. |
| Third-party art and code distribution permissions | Maintainer approval alone is not independent rights-holder clearance. 32 G-Max forms with 208 verified native source actions and 240 explicit fallback actions; not all animations sourced. No distribution until rights and attribution resolved. |
| Stable Android update | Permanent signing and install-over-old-save test required; preserve original ID and HTTPS origin. Never replace permanent key or advise uninstalling to accept debug APK. |
| Live rollback | Prior Beta dff61bbb4c0024b80667ef34f74e8f0249975d63, run 46472177750, artifact 15405265763. Expires 2026-12-14 17:32:50 UTC; digest sha256:4ce1615b454f8829f8821752707e4d57a7155da247bff3adc6edc54d57f5737d. Read-only live-byte audit requested; not yet verified in current checkpoint. |
| Physical Windows/Steam Deck/Android tests | Pending real device tests. |
| Version 3.0.0 and public changelog | Pending approved release; package version remains 1.5.93 in QA. |
| Public deploy | Not authorized, no public upload. |

## Real-device acceptance checklist (after distribution approval)

1. Export a separate Save Guardian JSON backup from existing install. Record chosen partner, owned Shiny/regional forms, Chapter 10 completion, Berry, power items and Raid pity. Never test on the only copy.
2. Windows: boot compatible candidate normally; verify menu, save import/export, all modes and keyboard/controller. Launch private Host with explicit Raid opt-in; use a second device/profile on same Wi-Fi; test lobby, all-ready, start, recovery and per-player rewards. Normal disabled Host must not show Raid LAN.
3. Android: only use permanent-signed in-place update; check install without uninstall, save retained, landscape, touch menus, back/resume, Solo Raid and offline AI. Do not expect Android standalone to host the Node transport.
4. Steam Deck: exercise gamepad via actual browser/desktop setup, L/R selection and F/X mapped skills/powers, menus, resume and a 30-minute Explore run. No claims of native Steam Deck binary.
5. Existing Beta: before any authorized promotion, verify live alias and exact backup, retention, and rollback procedure. If live SHA differs, stop and identify a fresh exact backup. Do not use outdated full-Beta publish workflow as a substitute for 3.0.

## Rollback audit #8 follow-up
Backup archive digest and ZIP integrity verified in run 46956245869. Live comparison failed because the first downloaded response was empty; cause not yet confirmed. The read-only verifier is being corrected to follow bounded HTTPS redirects and log every status and byte comparison. Live identity/rollback gate remains OPEN. All RC1 build evidence unchanged.
