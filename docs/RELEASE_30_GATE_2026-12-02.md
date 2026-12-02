# PKMSVV 3.0 — integrated release gate (2026-12-02)

Scope freeze. Do not add gameplay or update public changelog before exact release verification. Do not publish automatically. Current live Beta has not been changed by this checkpoint.

## Verified individual suites

Exact tested commit: `e9caaccc5a2463103d20941cd41bf95d6584cc16`.

| Suite | GitHub Actions run | Conclusion |
|---|---:|---|
| December #49 | 46912488893 | SUCCESS |
| National roster #48 | 46912488861 | SUCCESS |
| Original Web G-Max #41 | 46912488665 | SUCCESS |
| Big Update #148 | 46912488855 | SUCCESS |

Actual independent native Blastoise profiles: HP 169 vs 321; attack multipliers 1.41856 vs 2.2704; CD .9215 vs .704; defense .06 vs .20; crit .03 vs .23; distinct Adamant/Torrent vs Modest/Rain Dish; 1 vs 2 starting attacks. Saves identical after quit. No Solo Rank leakage. Existing regional no-upgrade policy retained. Five native Raid powers previously passed. This completes the bounded per-trainer upgrades slice.

## One compiled integration gate

`.github/workflows/release-30-integrated-qa.yml` combines all existing winter/engine/roster/regional/G-Max/Raid flags in one local Node-served build and executes real native browser regressions against the same compiled bytes. Frozen G-Max manifest is read-only: 208 exact sprite hashes, 32 forms/64 variants, no newly imported live JS. Record exact SHA and file hashes. Upload structured test evidence only, delete ephemeral source and compiled game, no deployment token or publish job. A green result is a local integration QA result, **not** a public 3.0 build or device certification.

## Explicit remaining release blockers

- Integrated workflow result and any actual failure fixes.
- Distribution and attribution of third-party G-Max assets, including the noncommercial basis of upstream code and sprite rights. The existing private QA and prior maintainer confirmation are not independent permission from the third-party rights holders. Do not automatically enable a publish job or monetize third-party resources.
- Platform packaging: public Beta uses existing WebRTC survival. New native Raid human multiplayer currently uses the opt-in same-origin local Node WebSocket adapter (`?pkmsvvRaidLanQA=1`); a static Cloudflare Pages site does not itself provide `/lan/ws`. Existing old full-Beta publish workflow does not enable the new Raid/December/engine flags and still uses live G-Max source pin. Do not pretend that workflow will ship all 3.0 features. Explicitly choose a supported public Web Raid transport/hosting plan or honestly scope the local Raid feature to compatible hosts; verify actual routes before release.
- Real Windows/Android/Steam Deck and physical controller checks (browser keyboard/touch/emulated controller already covered); no physical device claims from CI.
- Exact platform release-candidate package, stable save identity/upgrade, current live backup, and byte-verified rollback before any authorized Web deployment. Keep production version and public changelog unchanged until release approval.

## Next

Resolve integrated QA failures, then finalize the existing release gates. No new feature work, public deployment, or rights claims.

## Integrated #1 triage
Run 46915979879 failed before compile: 138/141 unit cases passed; the three failures were compiled-source checks in `global-upgrades.test.cjs` reading the untouched pinned upstream checkout (menu, water immunity and hover rules). Move the entire existing test file after the single native compile; do not skip any assertion or alter gameplay. Re-run required.

## Local Host packaging gate
Keep the existing Raid WebSocket authority and explicit `--raid-qa` launcher, no new transport or feature. A compatible compiled `/game/` contains a default-false external capability script. Node serves a no-cache protocol capability only on a private-network listener with Raid enabled; the normal plain `/game/` link enables Raid automatically only when `raidAuto` is explicitly set and the exact build marker exists. Static hosting and a disabled local server fail closed, even if a QA query is entered; existing WebRTC Wi-Fi route is not auto-activated. Browser and Electron host launchers can use their explicit QA argument with a compatible build. Preserve save origin, ports, and navigation. HTTP capability unit and real 4-trainer plain-URL lobby regression registered; pending CI. This does not implement Raid over static Cloudflare or Android's standalone host. Public build and permission gates remain closed.

## Integrated #2 / #3 evidence and touch correction
- Integrated #2 (46917451450, 865bbae4b77d8040eb23a3263aae0c911efdbfca): SUCCESS all steps, single build with all eleven feature flags. Real 32 G-Max forms/64 variants, 208 source actions/240 explicit fallback actions, 3584 canvas paints; native regional lobby 4 trainers, keyboard, touch, emulated controller and selection retention. Exact compiled app SHA-256 e2ffb6a80b039c057ea9432e67bcf2fe6f5b42330051c65ec9b5868519213fe8. Report only.
- Integrated #3 (46917881605, a76241fc247cc531a2b25cad2da247b1ca3d17a1): all steps passed except four-profile plain-URL touch lobby. The guest's code locator timed out after tapping the entry. All four separate suites (#50, #49, #42, #149) SUCCESS, including the normal explicit-query lobby. The hub currently renders interactive buttons before async sprite decode, then replaces the DOM; this is a plausible touch race, not a proven diagnosis from the log alone. Disable every hub action except Close while verification is pending, retaining native final render; delayed-real-decode touch regression explicitly checks the disabled state and then taps the ready button. No retries or forced click bypass. Re-run integrated gate and separate tests. No Web deployment or game artifact distribution.

- Native keyboard regression now waits for enabled lobby action (not just presence) during real asynchronous verification. Add two actual browser boots against the same compiled bytes: disabled host with forced query must have no Raid socket, no LAN lobby but still playable Solo; enabled host on explicit WebRTC Wi-Fi route must not auto-install the Raid sidecar. This tests the static capability fallback through Node's identical default marker, not a deployed Cloudflare site. Native CI pending.

## Gameplay freeze verified — integrated #5 SUCCESS (2026-12-03 ICT)
Exact tested source `b075c7de60dfb3ff080415c88d123212a9ab6f05`: Integrated #5 (46928597909), December #52 (46928598071), National Roster #51 (46928597886), all SUCCESS. All 23 browser regressions and unit checks passed. Core app SHA-256 `aa3934cdc697eeac030badd58b0558907e38979ba06b2a9291d2c817ee5b804c`. Native four-player lobby log confirms `loadingTouchGate:true,plainUrl:true,players:4`; disabled host explicit QA query has no socket/lobby, Solo available; explicit Wi-Fi route stays on WebRTC. Close touch correction. Gameplay freeze: do not add features.

## Report-only package build gate
New `release-30-package-qa.yml` compiles all eleven existing flags from the exact source pins, compares core app hash to integrated #5, validates static Pages file limits and route/capability, builds a Windows LAN portable EXE on Windows runner with full resource byte parity and boots unpacked native host with explicit Raid QA, and builds a disposable Android debug APK on Linux using the exact prebuilt LAN game (no second compile). Android root now resolves capability marker relative to `/index.html`, disabled by default; actual browser touch smoke and APK extracted byte checks required. Keep existing Android app ID and HTTPS origin; debug APK cannot update stable-signed installs. Only report JSON uploaded; no game or binaries distributed, no public deployment. This is package QA, not an approved release or physical-device certification. Stable Android signing, live rollback verification and approved third-party distribution remain blocking.

## Package trigger recovery (2026-12-03)
Commit d0752ea7d9ab64f83311cc88bdf58822ade9ba69 contains the new report-only package workflow, but GitHub's list-runs by exact head SHA and event=push returned zero runs. No compile outcome exists. Use the previously verified integrated workflow file as the automatic entrypoint: an explicit `[package-30-qa]` commit marker activates the same Windows/Linux package matrix instead of repeating the native browser gate, while ordinary source pushes keep the native suite. The standalone package workflow is manual/reusable only. Exact gameplay baseline b075c7d and hash guard unchanged; reports only, no distribution. Verify that the recognized workflow actually starts, then inspect each platform job. No claims about the underlying reason for missing standalone trigger.

## Package QA #6 — Web size gate SUCCESS, two environment failures (2026-12-03)
Run 46948705791 triggered the intended two matrix jobs. Linux compiled exact integrated app SHA and static Web report passed: 15,537 files, 119,630,315 bytes, largest 2,543,232 bytes, both routes and default-disabled Raid capability. Not a deployed Web test. Windows stopped before compile on frozen asset `/assets/pokemon/150094/s/Walk.png` HTTP 503. Linux stopped after Web report at `sdkmanager: command not found`. Add strictly bounded retries (3 attempts, 429/502/503/504 only, original hash and byte checks unchanged, permanent errors/redirects still fatal) and a regression unit; discover SDK manager from the installed SDK cmdline-tools path and explicitly pass SDK root. No gameplay changes. Repeat package-only CI; signed release and actual-device checks remain pending.

## Package QA #7 — PASS; RC1 frozen (2026-12-03 ICT)
Exact a88114797be35d8bb43afabc1f6838918ddb6a48: Integrated #7 46953479813 SUCCESS (Windows and Linux), G-Max #43 46953479984 SUCCESS. Reproduced identical integrated #5 app SHA on both platforms; 15,537 Web/Windows resource files checked, native packaged Windows host smoke PASS; Android debug APK byte parity and root touch browser smoke PASS. Exact sizes, checksums, report artifacts, real-device acceptance and outstanding release decisions are in [RELEASE_30_RC1_CHECKLIST.md](RELEASE_30_RC1_CHECKLIST.md). No gameplay changes, version stamp, signed APK or public deploy. New read-only rollback audit verifies known successful old Beta archive digest and nine current bytes against both Beta alias and recorded deployment, with no Cloudflare write permission; recheck before any authorized release.

## Rollback audit #8 — archive verified; live comparison inconclusive
Run 46956245869: exact successful backup identity, archive SHA-256 and unzip integrity PASS. The first live request produced an empty file; curl did not use --location, unlike the previously successful deployment verifier. No HTTP status or redirect count was captured, so a redirect is a hypothesis, not a confirmed cause. Retry read-only with bounded HTTPS redirect following, require HTTP 200/nonempty exact bytes, report status, byte length and redirect count for every reference on both origins, and fail on any mismatch. No deployment or release authorization. RC1 package evidence remains unchanged.

## Rollback audit #9 — SUCCESS, final frozen handoff
Run 46965155641 verified exact archive ZIP and digest, and 9 selected bytes/files on each of the live Beta alias and recorded immutable deployment (18 comparisons). Old backup 16,006 files, 127,429,831 bytes uncompressed; old app SHA-256 a04baa7f9328ea02a3ae3fdadfff38edf62afdee12e8e5f04e8e827d557159dc. Report artifact 15650841296. Audit read-only; no rollback deployed. Backup expires 2026-12-14 17:32:50 UTC. RC1 implementation and automated QA complete within scope; stop automatic feature expansion. Remaining decisions: authorized asset distribution, physical device tests, permanent Android signing and release version, explicit public Web Raid scope, reverify rollback and full asset preservation before authorized publication. Different old/candidate total file counts require inventory comparison, not an assumption of loss. See RC1 checklist. No changes to production or public changelog.
