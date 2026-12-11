## Build 3000010 candidate — launcher QA repair

CI #45 built the actual GUI launcher and both ZIPs, but blocked publication
on two Windows test issues (short/long path alias and shadowed hash helper).
Compare canonical native realpaths and use existing shared helpers; preserve
all launch, migration, file identity and smoke assertions. The live signed
feed remains 3000008 until the new complete gates pass.

## Fast Start GUI launcher — build 3000009 candidate (2026-12-07)

Owner rejected the CMD launcher in published 3000008. New player ZIP root has
only `Pokemon Chuyen Sinh.exe` (Windows GUI subsystem, same game icon, small
.NET Framework launcher) and `GameData/`. No CMD/BAT/PS1 player entry, no
console or repeated decompression. Internal directory pointers, lock, app
metadata, AppData and previous version are preserved. The old FAST extractor
requires the original archive root allowlist; preserve that format in the
separate signed `-Fast-Start-Update.zip` (not a fresh download). Both archives
contain identical unpacked app bytes. The updated app creates the GUI launcher
at the legacy installation root on first boot after update, without overwriting
an existing file or removing legacy scripts/shortcuts. A new installation has
no legacy scripts. Signed metadata windowsFast selects the update-only archive;
optional windowsFastInstall identifies the fresh download. Portable and APK
metadata remain unchanged. The launcher reads the pointer under the existing
exclusive lock and validates managed paths. Native Windows QA must prove actual
GUI PE subsystem/icon, exact fresh ZIP root, identical app bytes, real launcher
execution with a disposable GUI probe in both layouts, pointer switching and
migration after signed directory install, plus existing Electron smoke.
Current release 3000008 remains live until this candidate passes.

# In-app native updates

Owner requested automatic updates for installed PC and Android on 2026-12-05.
One install-over bootstrap is required. After that, signed beta updates are checked
once on opening the main menu; network errors never block offline gameplay.
PC applies a verified portable EXE on quit or Apply, with atomic same-directory
replacement and an old EXE backup. Normal quit stays closed; explicit Apply restarts.
AppData/PKMSVV-LAN-Beta remains unchanged.
Android checks/downloads on Wi-Fi automatically (manual download on metered data),
then presents an Apply dialog at the menu and the Android system installer.
The user may need to allow installation from this app once; no root or uninstall.
The FULL LAN package ID and existing APK certificate remain fixed.

The native Settings button opens Update; keyboard/controller/touch share controls.
Automatic downloads can be disabled per device outside the gameplay save. Explicit
Apply saves through the existing DB commit first; a failed commit prevents Apply.
An active run cannot be interrupted by the Apply button. Future launches still
work fully offline; update metadata is fetched in native code, not by gameplay.
Full packages are downloaded (not binary delta patches).

## Windows Fast Start policy — 2026-12-06 (pending)

The owner requests Fast Start ZIP as the primary Windows package. The existing
single-file Portable EXE update path remains supported for already installed
clients. Build 3000003 is still the Portable-only release. An unpacked
win-unpacked app currently cannot use the single-EXE install path because it
lacks PORTABLE_EXECUTABLE_FILE. Never replace the existing signed Windows EXE
URL with a ZIP for legacy clients. Implement and test the compatible signed
directory-update path and recovery before promoting Fast Start; see AGENTS.md.
This documentation decision does not activate a new feed or increment a build.

## Fast Start directory-update implementation candidate — build 3000004

The ZIP uses a stable START-PKMSVV.cmd launcher, a fixed format marker and
current.txt naming the active app-<build> directory. Subsequent updates install
into a new version directory and atomically switch the pointer. The previous
folder and pointer are retained for recovery; users may clean old directories
after verifying the new version. Full ZIP packages are downloaded, not deltas.
The signed schema-1 envelope adds optional platforms.windowsFast, with
format fast-start-v1, exact ZIP URL/size/hash. Existing windows EXE and android
APK metadata and pinned keys remain backward compatible. Fast Start uses a
separate updater cache, never substitutes a Portable EXE for a ZIP. The
Windows package job must pass real directory installation, malicious ZIP
rejection, installed Electron smoke and all existing gates. This is a
candidate until Windows, Android, Web and signed activation have completed.

## Publication

Standing owner instruction, reaffirmed 2026-12-05: completing an authorized game
fix/feature includes testing and publishing through the existing signed PC/Android
Beta update channel. Cloud/local agents must carry this through without asking the
owner to repeat the release request. A source-only push is not a released update.
Honor a later explicit draft/test-only or deferred-publication instruction. Pure
documentation, research and diagnostic-only changes do not require a player release.
This does not authorize main merges or production-hosting promotion.

Read the latest handoff and live signed feed first; choose a build above all
published builds and refresh the verified Web rollback pin. Complete the sequence
below, independently verify the live signature/commit and both artifact hashes,
then record CI, immutable player download links and unverified device limits in
the handoff. On a failed mandatory gate, fix/retry without skipping it; preserve
the prior live update pointer until every release gate passes.

Increment config/android-release-build.json versionCode and previousVersionCode,
and config/update-channel.json build. Keep the public key and APK signer fixed.
Use commit tags [deploy-beta-en] [package-controller] [app-update]. Full retained
CI tests run, both packages reuse the same engine, and Beta Web passes live checks.
Then stage_app_update signs candidate metadata with the protected update signer,
uploads immutable PC/APK GitHub prerelease assets and leaves the live feed unchanged.
android_update_install_qa installs the OLD-CLIENT fixture in a disposable emulator,
rejects a forged feed and corrupted staged APK, downloads the actual candidate,
checks native Android installation permission, confirms the OS Update button and
verifies versionCode plus same-origin save sentinel after installation.
Only activate_app_update advances the signed pointer on updates/beta.json.
Release assets remain durable; Actions test artifacts are temporary.

The separate P-256 update key authenticates the exact UTF-8 JSON payload bytes in
an envelope {payload: base64, signature: base64 SHA256withECDSA DER}. It does not
replace the permanent Android APK signing key. config/update-channel.json contains
only the PUBLIC key. PKMSVV_UPDATE_SIGNING_KEY holds the protected private key;
local protected backup is outside the repository. Cloud agents publish through
Actions Secrets and never need to extract private signing material.

Schema includes product/channel/build/commit, exact sizes/hashes/immutable GitHub
URLs for both artifacts, and Android package/certificate/versionCode. HTTPS redirects
are constrained to known GitHub delivery hosts. Clients reject forged, stale,
corrupt, oversized or incompatible packages. Publication is monotonic and immutable.
A rollback is a new higher build containing the previous good content.

## QA boundaries

Tests separate protocol/PowerShell file replacement, browser UI/adapters, actual
packaged Electron, Android compilation and real emulator package installation.
A browser mock is not proof of native installation. Real physical Android/gamepad
checks remain separate. No Play Store distribution or silent installer bypass.
Do not distribute OLD-CLIENT-QA-ONLY.apk. Do not mix legacy PKMSVV-Offline userData
with the current LAN family; older PC editions need the agreed JSON save transfer.


## Verified bootstrap release — 2026-12-05

Build 3000002 / game 3.0.0 is published from code e9ef023ae02fb71168d5a72e209c67b972d7f773.
Run 47518211380 attempt 2 passed all gates, including actual Android API35 system
installation from the signed lower-code QA fixture, forged/corrupt rejection,
source permission and retained same-origin storage sentinel. Feed signature and
release asset digests were independently checked after activation. Permanent links
and hashes: docs/CLOUD_HANDOFF.md. Physical phone/controller checks remain separate.

The updater's FileProvider must use the distinct PKMSVVUpdateFileProvider subclass.
Using androidx.core.content.FileProvider twice collides with Capacitor's provider
at runtime and causes an authority mismatch / Android package parsing failure.
A generated-project regression checks distinct components and repeated configuration.
The Android test uses Playwright Android WebView transport, not desktop CDP contexts.
It retains XML, screenshot and logcat on failure and handles only Android's exact
first-run immersive tutorial before the genuine system install confirmation.

Downloads are complete packages: about 182 MB PC / 136 MB Android, not delta patches.
No new low-end performance measurement was made. Offline/network failures leave the
installed game usable and can be retried in Settings; downloads have bounded time
and size. This release needed one unchanged retry after native download returned
not-ready; the successful attempt did not skip any checks. Windows replacement is
verified with native PowerShell and packaged IPC; physical phone install-over remains
unverified. Never distribute the lower-code, debug-visible emulator fixture.

Independent local public-delivery check also used the production Windows update
manager with a lower build: signed live feed -> complete 181530852-byte release
download -> exact SHA verification -> ready. No installer was executed and no
player save was touched. Proof: docs/reports/app-updater-bootstrap-20261205.json.


## Current published update — 2026-12-06

Build 3000003, code e4733b11a246753442991078eef89f902824743a, run 47550050239:
all release gates SUCCESS and public signed feed verified. Android emulator system
install-over 3000002->3000003 retains the saved sentinel and rejects forged metadata
and a corrupted APK. PC/APK/Web reuse the same checked engine. Native identities
and permanent keys remain unchanged. Current links, hashes, owner UI corrections
and the next rollback artifact are at the TOP of docs/CLOUD_HANDOFF.md.
Next release must exceed 3000003; do not reuse a published build or asset URL.

## Build 35 — Windows automatic update reliability
User reported installed PC stayed on its older build and screenshot showed Not checked yet with auto enabled. Live Build 34 feed and GitHub asset sizes/digests match; the exact device failure is not established without local logs. Old renderer only checks once per process and silently swallows failures. Move PC automatic check/download to the main process, retry after 60 seconds on errors and refresh every 10 minutes, respect opt-out, never force a restart mid-game. Increase streaming download overall limit to one hour, abort if no progress for 90 seconds, retain signed size/hash/HTTPS/signature checks. Coalesce initialization and recover failed preference-write queues. UI displays current build, target build and actual error/previous apply failure; unsupported stale/unmanaged EXE tells player to open the outer launcher. Explicit Apply requires main-menu state ui and successful save commit; normal quit applies verified ready package. No gameplay/save schema modifications. Existing physical Windows extraction/launcher and Android install-over release gates remain mandatory. Build 3000035; previous 3000034; exact verified beta rollback artifact 16403236997. New code does not magically repair old installed updater before it receives the build: older clients may require one manual install into a separate fully extracted folder while preserving AppData and exported save.

## Community Build 17 (2026-12-11)
Owner identified exact public Build 3000017 / c46d53f21566e23c1d24f5c37170d7daa0b0c023. Original release and SHA256 pinned in config/windows-community-update-baseline.json. Its product, pinned public key, feed URL and Fast Start update ZIP format match current releases, but old renderer one-shot checks and download timeout remain limitations until it receives the new updater. Build 35 candidate also omitted desktop/update-auto.cjs from lan-win.json's explicit package list; Build 36 includes it. New mandatory gate after staging and before activation uses the old app ASAR code with exact production-signed candidate envelope (test feed source only, no signature bypass), real release asset, original Electron normal-quit install, updated executable, retained previous folder, and persisted synthetic save. Separately inspect unmodified Build 17 live automatic discovery, not merely a lower marker. Supersede unpublished Build 35 with 3000036; previous public revision 3000034. No release claims until gates pass.

## Root cause and safe recovery (Build 37)
Actual Build 17 Windows log: valid PKMSVV.exe, root marker and current pointer, isPackaged=true, physical ASAR file, virtual ASAR directory, detector=false. The old renderer reports idle and IPC rejects checks. All clients with this detector are potentially affected; a source fix cannot reach a binary that refuses to fetch it. Use Electron original-fs only for physical installation checks. Do not disable ASAR globally or weaken path/signature guards. Build 36 passed native and package QA but correctly failed community gate, so feed remains Build 34. Build 37 replaces the impossible old auto-install assertion with an explicitly tested one-time fresh signed ZIP bootstrap from Build 17 and checks actual candidate packaged Electron recognition. This is a disclosed manual recovery requirement, not a successful old automatic update. Preserve AppData, original installation and export save. Subsequent updates require actual fixed-client baseline QA in addition to legacy recovery, existing signed install checks and Android gate.

## Build 39 candidate — 2026-12-11
Build 38 passed all 87 native steps and both package jobs, but native activation correctly remained blocked by Windows QA extraction (Windows PowerShell loaded incompatible PS7 archive module), Android first fullscreen tutorial overlay blocked initial plugin call, and Web rollback verifier saw Build 36 test Beta rather than Build 34 public feed. Use pwsh.exe with terminating errors, acknowledge OS tutorial on disposable emulator before first launch, and pin successful Build 36 Web-test archive run 48606699978 / artifact 16434238797 / digest sha256:ff28eaa94e1ec116924a53503cfe6ddde329fda1579912a2202e8915ca49574c; still verify exact tree and live bytes. Keep all signature, save and actual install gates. Build 39 additionally adds owner-approved AI-only battle speed using separate authorized native clock. Previous public build remains 3000034; no release claim until verified.

## Build 44 release retry (2026-12-11)
Build 43 run 48736449659 passed all 88 native steps, both platform package jobs, immutable candidate staging and test Web deployment (actual live beta bytes verified). Windows community QA reached the real repaired executable and saw the expected partner but wallet was +100 coins over its initial fixture. Pinned native achievement own1 grants 100 coins; settle that genuine achievement in the original Build 17 executable before seeding the wallet, verify persisted proof and reboot the original executable, then require exact stable wallet, collection and achievement receipt on the repaired client. Do not allow a tolerance or drop save assertions. Android native updater passed signed feed, download, tampered APK refusal and permission check; failure XML proves the genuine system Update confirmation was visible, but first UIAutomator dump reported idle-state failure and missing XML. Retry only fresh UI hierarchy acquisition, bounded; still require actual system confirmation tap, target package version and retained sentinel. Keep all gates and signer identity. Refresh beta rollback pin to exact verified Build 43 test artifact 16497154599, digest sha256:8a0b8d8bb424f2f406291168e4c402e2852c02f814f23375ed99358bb69f3330. Public release remains blocked until activation succeeds. No gameplay changes in Build 44; no physical Android device claim.
