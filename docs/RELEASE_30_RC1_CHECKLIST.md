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
| Live rollback | **PASS read-only preflight (#9, 46965155641)**: previous Beta archive dff61bbb4c0024b80667ef34f74e8f0249975d63, run 46472177750, artifact 15405265763, exact archive digest and ZIP integrity verified. Nine files match live alias and nine match recorded immutable deployment. Backup expires 2026-12-14 17:32:50 UTC (15 Dec 00:32:50 ICT). Recheck immediately before any approved promotion; no actual rollback deployment tested. |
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

## Final RC1 source handoff — 2026-12-03 ICT
Read-only rollback audit #9 (46965155641) SUCCESS at 2026-12-02 20:36:28 UTC / 2026-12-03 03:36:28 ICT. Report-only artifact 15650841296, expires 2026-12-16T20:36:29Z. Archive 16,006 files / 127,429,831 bytes uncompressed. Old app SHA-256 a04baa7f9328ea02a3ae3fdadfff38edf62afdee12e8e5f04e8e827d557159dc. All 18 selected comparisons HTTP 200, exact equality; index.html on both routes followed one HTTPS redirect, explaining #8 empty response. Both https://beta.pkmsvv-web.pages.dev and https://cdb2089f.pkmsvv-web.pages.dev match recorded archive. No upload, change or actual restoration performed. Source/package checkpoint unchanged.

**Stop condition:** implementation, integrated automated gameplay QA, report-only multi-platform builds and rollback preflight are complete within the frozen scope. Do not create more feature batches or repeatedly rebuild a green checkpoint without a concrete defect. The remaining steps require explicit release choices, rights clearance, or real-device access.

- Decide and accurately communicate Web multiplayer scope: existing WebRTC survival and Raid Solo/AI are supported; human Raid requires the existing opt-in Node Host. If full public Web human Raid is required, it is a separate transport/hosting task and must be approved explicitly; do not silently call it complete.
- Verify distribution permissions and attribution before packaging for actual distribution. The recorded candidate binaries were deleted; do not present QA reports as installable files. Once approved, reproduce the frozen source and verify bytes, set release version, sign Android with its existing permanent key and verify install over the previous release without uninstalling; perform the physical-device checklist above.
- The archived old site contains 16,006 files, versus 15,537 in the RC1 static candidate; file count alone is not proof of missing gameplay art. Before an authorized Web publish, run the existing old-vs-new preservation comparison (Pokemon, regions, Pippi and research artwork) and explicitly review any missing or replaced assets. This audit did not compare those complete inventories. Also confirm artifact retention and live alias again; no automatic deployment.

## User-requested Pippi story correction after RC1 freeze
User requested final narrative rewrite and learning Call Cousin only after the real cousin reunion. See docs/PIPPI_STORY_ARC_2026-12-03.md. This bounded change supersedes RC1 source for the next candidate; existing #5/#7/#9 are historical evidence only. Require fresh integrated results and package verification before release. No public release approved.

## Final gameplay scope review and combined candidate gate (2026-12-03)
See [FINAL_30_GAMEPLAY_REVIEW_2026-12-03.md](FINAL_30_GAMEPLAY_REVIEW_2026-12-03.md). Story revision #11 browser tests including real reunion and skill persistence PASS; overall #11 failed one stale case-sensitive text assertion. December #54 SUCCESS. Fix assertion; no runtime change. Final marker chains native green QA to both package jobs with exact same-run app hash plus frozen browser-tested digest, and verified Beta artwork inventory audit. Await results; previous package evidence is historical. No public upload or version stamp.

## Final #12 evidence and Mega pack preservation blocker
Native and Windows jobs SUCCESS; Web and debug Android build verification passed. Overall run 47028020846 failed because 496 existing Beta Pokemon files were missing. Root cause found: full cross-platform Mega flag PKMSVV_MEGA_SPRITE_PACK was absent; three normal/Shiny sets instead of the prior reviewed 36/32. Correct flag, validate existing 36/32 metadata and credits, require new full native QA and same-run package identity. Previous reduced-pack SHA is historical only. No asset replacement, feature change, release, or claimed 96 playable Mega forms. Audit must pass on all five original groups; rights, signing and physical testing remain open.

## Final #13 — complete Mega resource pack validated; stale Shiny test
Run 47033305403 at dcbb7ff4fd090b2e0f541d92b0f162f405b4079a: all 36 normal and 32 authentic Shiny sets pass metadata, seven eight-direction animation files and contributor credits. Native gameplay/story/roster/seasonal/Raid browser gates pass; the old static Phase3 Shiny assertion expects inline !!p.shiny, but the actual implementation snapshots the flag before asynchronous preload and revalidates player, flag, form and eligibility afterward. Legacy Lucario remains Solo-only; ordinary Phase3 supports approved LAN, private recovery art stays Solo-only. Replace stale regex with runtime module fixture covering normal/Shiny activation and restoration, save integrity, stale player/flag/form/state rejection, missing Shiny art and private recovery isolation; no engine changes. Add explicit test-path CI triggers. Run fresh final native and exact-same-run Windows/Android/Web package QA including unchanged Beta inventory audit. #13 package jobs skipped, so exact 496-file restoration in final packages is not yet verified. No deploy, binaries, version stamp or release approval. Physical devices, distribution permissions and permanent signing remain open.

## Final #14 — SUCCESS: exact full-pack candidate frozen (2026-12-03 ICT)

Run [47034946927](https://github.com/votrivalley/PKMSVV/actions/runs/47034946927) finished SUCCESS at 11:33:57 ICT on exact source `72e13bce1305147d14f244a241dba16a5fb7d401`. Native, Ubuntu and Windows package jobs succeeded; rollback job intentionally skipped. 14 Mega tests passed on each runner, including async Shiny activation and isolation. Pippi reunion/finale, winter, all five powers, 1025 species, regional identities, Raid, actual four-profile LAN, existing WebRTC survival/Rift browser gates passed. All three platform packages matched same-run app SHA-256 `4cd40634992f8bad5d848c5134cf5978a4fd4c993f9a7b5fa7fa98989f7ebb0a`.

Beta artwork inventory: Pokemon 15598/15598, regions 10/10, Pippi 21/21, research 27/27, story 24/24; all five groups missing 0, changed 0, added 0. All 496 previously missing files recovered byte-identically. Web 16033 files / 130648771 bytes (largest 2543232 bytes); Windows portable EXE 178027594 bytes, SHA-256 7d0c0249ef178833b3523d3d6a024d0d1b2261f216767e70d92d08ccb28f9f52, all 16033 resource files matched and native Host boot smoke passed; Android debug-only 131566919 bytes, SHA-256 898dd354c33a68d1dc9a8dd167ebda0f24ef6b901809429bb580d55115ea778c, app ID and HTTPS origin preserved, root touch browser PASS. Debug APK is NOT a player update. Report-only artifacts 15684513692 (native), 15686068864 (Ubuntu), 15685708100 (Windows), expire 2026-12-17 UTC; ephemeral binaries removed.

STOP automatic feature expansion/rebuilding. Implementation and automated QA complete at frozen source above; documentation-only commits do not replace that tested source. Before authorized distribution: actual third-party permissions/credits, actual device/controller/save tests, permanent signed Android in-place update, approved release version and supported public Web scope, fresh rollback check. The prior Beta backup artifact 15405265763 remains unexpired until Dec 15 00:32:50 ICT. Static Web supports Solo/AI Raid, not direct human Raid; do not change that scope silently. No public build, version change or release announcement.

## December 1–2 upstream review
See [POST_30_UPSTREAM_REVIEW_2026-12-03.md](POST_30_UPSTREAM_REVIEW_2026-12-03.md). User requested review of the Dec 2 bulletin. New suggestions are optional post-freeze work, not regressions or reasons to restart #14. No runtime changes or asset imports.
