# Controller and offline locale audit — 2026-12-05

Owner requested controller coverage BEFORE Web / Android / PC export. The current bootstrap release passed its compiled browser, packaged Windows and native Android emulator gates; see the verified release below. Physical controller / phone testing is not established by Gamepad API injection.

## Controller checks

- Shared custom overlays retain D-pad / left stick focus, A confirm, B back, visible focus, modal precedence and reveal-on-navigation scrolling.
- Native Settings and lobby now enter that same path. Species and binding selects use A to edit, directions to choose, A to commit once, B to restore without firing change.
- Sound sliders retain bounded left/right increments. Right stick scrolls descriptions. Holding A from an opening native menu must not activate its first action. Disabled controller setting is respected.
- Key remap capture allows the physical keyboard to capture WASD/arrows; controller B cancels capture before closing Settings.
- Existing in-combat R+X/Y/B and A paging rules, speed/TOP mappings, saved bindings and release gates are retained.
- Existing controller-story sweep covers Box L1/R1, text entry, Lab stations, Co-op, Pippi, safe restore cancel and the actual story ending. New modal-edge and Settings/lobby tests cover missing native cases. Device tests remain pending.
- OS file pickers, system browser and a physical keyboard binding require their native device interfaces. Do not claim those OS surfaces are controller accessible from Chromium injection.

## Offline Settings and languages

Account tab removed; legacy `open('acc')` redirects to About. Account/profile data and saves are preserved. Vietnamese support retains its bank account; six other choices use only the supplied PayPal URL, with an embedded QR and explicit user-opened external link. No payment SDK or background request.

Five committed project locale packs extend pinned upstream French, Italian, Brazilian Portuguese, Simplified and Traditional Chinese. Public UI text was machine-drafted, with curated core terminology and primary-source regional names; full native linguistic review remains pending. They are lazy-loaded per selected language and work offline. Runtime translation never contacts Google. VI/EN wording remains paired and unchanged. Keep save IDs, ticket/Shiny rules, Pokémon stats, gameplay and the ten-trainer limit.

CJK subsets are renamed OFL Noto Sans CJK fonts. Provenance, license and fingerprints are shipped with each package. No remote font dependency.

Authoring: `audit-project-locales.cjs` inventories strings; `draft-project-locales.cjs` uses ignored public-text caches; `assemble-project-locales.cjs` writes committed packs. Normal builds only install committed packs via `install-project-locales.cjs` and verify manifest hashes. Do not invoke draft translation in CI.

## Evidence to record before publishing

Run compiled `project-locales-browser`, `controller-settings-lobby-browser`, `controller-modal-browser`, existing English144, Co-op24, support, controller-story and all retained release gates. Package the exact same green app bytes into all three platforms. Verify permanent Android signer, app ID and monotonically increasing versionCode. Never publish runner debug APKs. Update handoff with actual commit, run, download links and unresolved device / linguistic limits.

## Normal/Shiny and readability regression

The owner identified Vietnamese Nature names under a foreign language and Spanish statistics after a Vietnamese Normal/Shiny click. Native `open()` inside the original click bypasses public MenuUI wrappers. Keep the existing commit/callback and reapply display formatting through a delegated menu click. Never toggle language or alter inventory. Protect already-translated Nature and menu labels from a second dictionary pass.

`menu-shiny-locales-browser.cjs` covers 700 toggles: 25 Natures, all seven choices, desktop/touch. It checks exact Nature names, stable language, no Spanish source labels, preserved statistics/inventory/Nature/rewards, one type chip and proper Explore label. It checks panel/root opacity at opening and after settling; only transform animates. The seven-language feature matrix now covers 224 screens with no missing project keys. Existing English144 and Co-op24 remain required.

Fonts are bound to exact pack hashes and contain every Han glyph in the audited dictionaries and committed Chinese packs. Reproduce only with the local pinned source fonts via `scripts/subset-project-locale-fonts.py`; no font download in normal builds. Full native linguistic review and physical hardware tests remain pending.

## Native PC startup / early language reload

The actual local Electron controller test exposed a loadURL race: the UI can already be interactive before the first load finishes. A language reload cancels that first load with ERR_ABORTED (-3); treating it as a fatal startup failure opened an error dialog. `loadGameWindow` now accepts cancellation only after the new page passes the existing trusted-navigation policy and has a ready game DOM plus save, with a ten-second bound. Other errors, untrusted navigation and a blank page still fail. QA mode logs real failures without a blocking native error box.

Eleven startup units and real local Electron controller / stalled-IP timeout / same-window retry passed. Packaged Windows must repeat this check in CI. No change to IP validation, room authority, rewards, save IDs, permanent signer or ordinary in-game controls.

## Partner selection refresh

The owner's Lickitung screenshot also exposed a stale details pane: legacy and migrated PokéBox updated the portrait immediately but left the previous Pokémon's Nature/Ability/TMs. Reproduced Charmeleon → Lickitung retaining Blaze while actual `Mons.abilityOf(108)` was Own Tempo. `restorePartner()` now invokes the same existing details renderer, which avoids redundant HTML writes. No ability assignment or save data changes. An additional 84 real partner changes (three Pokémon × both schemas × seven languages × two viewports) verify the selected actor's actual Ability name. All 700 Shiny toggles remain enabled.

## Windows Join readiness correction — 2026-12-05

Run 47489476966 passed all native game gates and permanent-signer Android packaging,
but failed the packaged Windows Join check while waiting for the document load event.
No Beta promotion occurred. A usable game can have an unfinished image request.
Readiness now uses the committed trusted main frame (Electron webContents evaluation
itself waits for full load), game DOM and save, under one bounded deadline that starts
before navigation. The old Host cannot satisfy readiness for the new origin. Blank,
untrusted and failed destinations still fail. Native IPC must log successful Join.
Eleven startup units and the actual local Electron controller/timeout/retry test pass;
the latter deliberately leaves an image pending and verifies native Join completion.
The fresh release must repeat the retained suite and real packaged EXE check; no test
is skipped and Web stays on the previous Beta until all three packages pass.

## VERIFIED Beta and three-platform packages — 2026-12-05

This section supersedes the older candidate/baseline notes below. Continue on
`fix/raid-ai-lobby-20261204`; do not return to an older LAN/native branch.
Code commit: `153001cee6f118ad8580c2502df5a94dd4d18ae3`.
All jobs succeeded in [run 47497652548](https://github.com/votrivalley/PKMSVV/actions/runs/47497652548):
full retained native QA, Windows package and real EXE smoke, permanently signed
Android package, then Beta deployment and live browser regression checks.
No tests were skipped to force a green result; platform-inapplicable matrix steps
remain conditional as before. No main merge or production deployment.

- [Play verified Web Beta](https://beta.pkmsvv-web.pages.dev/game/)
- [Windows x64 EXE archive](https://github.com/votrivalley/PKMSVV/actions/runs/47497652548/artifacts/15923189866)
- [Permanently signed Android update archive](https://github.com/votrivalley/PKMSVV/actions/runs/47497652548/artifacts/15923876899)
- [Web hosting archive](https://github.com/votrivalley/PKMSVV/actions/runs/47497652548/artifacts/15923203733)

Actions artifacts expire 2026-12-19 and may require GitHub sign-in. All three use
the same engine SHA-256 `83e1cdc4504eaf5a191b5d2ce3110fa39b65bf9ff6b2aa7f6bb46090b24c9c6b`.
Live build-info and downloaded app bytes independently match this commit/hash.
Windows verified 16,115 resource files; EXE SHA-256
`5bdfb0f58d2fb8e323f4b2a7f2560e1680b390661d6fc9734225837fd1ea6e3e`.
Android app ID stays `com.votrivalley.pkmsvv.fulllan`, versionCode 3000000,
certificate SHA-256 `bdb2c03f6eaa4906a1f4604886b6b2a2ae0562d9b1cc2953ab56147a2c8e2d26`.
Never rotate this identity or publish a debug APK as an update.

Verified locally and in CI, with the language regressions repeated on live Beta:
700 Normal/Shiny toggles, 25 Natures, seven languages, desktop and touch;
84 actual partner selections across legacy/migrated saves; 224 locale feature
screens; English144 reload/switch tests; Co-op24 all-six-mode AI lobbies.
Native EXE controller navigation and stalled-IP timeout/retry passed, including
a deliberately pending image and actual successful Join IPC. Eleven startup
units plus four connection units passed. Android-root browser shared controller
and Raid entry checks passed. Save/profile/rewards, ten-trainer limit and
permanent signer were retained. Account tab is removed without deleting data;
Vietnamese bank support is retained and all other locales use the supplied PayPal.

Physical controllers, physical Android install-over and cross-device Wi-Fi are
not validated by browser input injection. Five foreign prose packs are machine
drafts with curated terminology; full native linguistic proofreading is pending.
No new low-end PC FPS/memory benchmark was run; packaged EXE is 181,516,152 bytes
and no general performance gain is claimed. Static Web has configurable AI Raid;
human Legendary Raid still needs the compatible local Host, as documented in
build-info. Existing regional Arena/costume restrictions remain unchanged.

The failed prior run 47489476966 did not deploy. For the NEXT Beta promotion,
update the workflow rollback pin and expected old app hash to this successful
run/artifact/digest rather than the historical addf baseline:
artifact 15923203733, digest
`sha256:c489f28a1c55af062f620314249292c31fb20326f4a22b3133c43bdf0f7a9e27`.
Use exact saved old bytes and keep rollback/live checks enabled.
Reload Web with Ctrl+F5 or close/reopen; do not clear app/site data to fix cache.

## VERIFIED current release — original item sprites, Back and Rayquaza — 2026-12-05

This section supersedes pending and older release sections below. Code commit
`3a356e75891e44a47f90545b67d032d5127b7d33`, branch `fix/raid-ai-lobby-20261204`.
[Run 47502484368](https://github.com/votrivalley/PKMSVV/actions/runs/47502484368)
completed SUCCESS: full retained native suite, Windows package + actual EXE
controller/LAN smoke, signed Android package, Beta promotion and all live checks.
No main merge, production promotion or test bypass.

- [Play Web Beta](https://beta.pkmsvv-web.pages.dev/game/)
- [Windows archive](https://github.com/votrivalley/PKMSVV/actions/runs/47502484368/artifacts/15926216064)
- [Signed Android update](https://github.com/votrivalley/PKMSVV/actions/runs/47502484368/artifacts/15925332882)
- [Web hosting archive](https://github.com/votrivalley/PKMSVV/actions/runs/47502484368/artifacts/15925318998)

Artifacts expire 2026-12-19 and may require GitHub sign-in. All three use engine
SHA-256 `b8716571aee99f3fdd68bc78dada08e4882fea978b7aa4e63f5692e168be7e4a`.
Live build-info and independently fetched bytes match. Windows verifies 16,132
resources; EXE SHA-256 `a4768b4bd5b69e26584042368b943500788baa19f5d8d9f123afb75f895866dc`.
Android versionName 3.0.0, versionCode 3000001, same FULL LAN app ID and permanent
certificate `bdb2c03f6eaa4906a1f4604886b6b2a2ae0562d9b1cc2953ab56147a2c8e2d26`.
NEXT Android update must update config/android-release-build.json and increase
beyond 3000001, even when the shared game version changes. Never rotate its key.

Final owner decisions and verified behavior:
- All 15 fossil materials and 10 Berry ITEM icons are unchanged pinned original
  game item PNGs from PokeAPI/sprites, replacing drawn SVG/palette replicas.
  Do not reinstate generated replacements. Source/hash/alpha proof for all 25:
  docs/reports/original-item-art-20261205.json. The separately owner-uploaded
  3x6 tree atlas is unchanged; original-game provenance for that atlas is NOT claimed.
- Galar recipes show two separate material cards, each with name and stock, joined
  by +; one action restores one Pokemon. Inventory, recipes and costs unchanged.
  Owner explicitly chose to KEEP xN stock labels after clarification: x100 in
  screenshots was disposable test inventory, NOT a cost or production save seed.
  Each material ID occurs once, so one piece of each is consumed per restoration.
- Individual Upgrade Back returns to the Pokemon Upgrades tab or legacy chooser;
  controller B invokes the same action and focus is restored. Upgrade economy unchanged.
- Chapter10 beat2 holds genuine Mega Rayquaza sprite 10384 under the existing dark
  tint; beat3 plays its upward escape animation. Ending/Pippi/replay/rewards unchanged.

New compiled browser checks pass locally, fresh CI and live Beta: 1280x800, touch
844x390 and touch 390x844; 19 displayed fossil sprites, eight ingredient cards,
25 actual fetched item hashes, square/nonoverlapping bounds, actual Pad.poll B
and pointer Back, unchanged prepared save, sprite pixels and flight animation.
Existing live English144, Co-op24, 224 locale screens, 700 Shiny toggles and 84
partner changes also pass. Targeted local 81 units plus seven signing units pass.
An extra ux-story-knowledge source-string test retains its PRE-EXISTING missing
Fusion anchor (also absent at 5c49923d); no unrelated test was removed to force green.
Prior run 47501472443 correctly caught missing Web image staging and was blocked;
assets/fossil-items fixes the actual package path, not just the test expectation.

Physical phone install-over, real gamepads and cross-device Wi-Fi remain unverified.
No new low-end performance benchmark; EXE is 181,524,558 bytes. Foreign long prose
still needs native review. Reload Web using Ctrl+F5; do not clear site/app data.

NEXT Beta promotion must pin this successful rollback artifact: run 47502484368,
artifact 15925318998, digest
`sha256:571585ac78b736df6be67a7c393e5dd4aa2c8b4f552eb33489ee3653198c8015`,
commit 3a356e75891e44a47f90545b67d032d5127b7d33, app SHA above. Current workflow still
pins 153001ce for THIS completed promotion. Update it before the next promotion;
retain old/new save roundtrip, live-byte checks and rollback.


## Verified native updater release — 2026-12-05

Code e9ef023ae02fb71168d5a72e209c67b972d7f773, run 47518211380 attempt 2 SUCCESS.
All existing native, seven-language, Shiny/partner, Co-op/controller and live Web
gates retained. New Update modal passed four desktop/touch native-adapter profiles,
D-pad/held-A/B/Escape, save-before-Apply and preference isolation checks. Packaged
Windows EXE verifies updater IPC plus existing controller/LAN behavior; native
PowerShell atomic replacement retains backup and normal quit stays closed.

Actual Android API35 emulator downloaded the signed release, rejected forged
metadata and a modified APK, required source permission, pressed the real system
Update button and retained the same-origin storage sentinel across 3000001->3000002.
This lower-code client is an updater QA fixture, not an old historical player binary.
The signed feed was activated only after the native job passed. Physical controller,
phone and cross-device Wi-Fi tests remain pending. See docs/CLOUD_HANDOFF.md for
immutable player downloads, hashes, permanent-key rules and the next rollback pin.


## Square HUD and contextual Co-op — verified 2026-12-06

Build 3000003 / e4733b11a246753442991078eef89f902824743a, run 47550050239 SUCCESS.
New compiled five-profile HUD/Co-op gate confirms eight bottom skill icons,
separate item/Orb/manual utility row, speed in the original bottom-left corner
when margin permits and a non-overlapping compact fallback. The original room
buttons move under the selected mode without changing callbacks/capabilities;
Berry difficulty and immediate Pippi guide remain intact. Existing keyboard,
controller, all-locale and packaged EXE checks pass. Result Ko-fi is removed,
Settings Donate remains, and the test save is unchanged. Native Android system
update 3000002->3000003 passes; physical controllers/phones remain unverified.
See docs/reports/square-hud-coop-release-20261206.json and current handoff.
