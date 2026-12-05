# Controller and offline locale audit — 2026-12-05

Owner requested controller coverage BEFORE Web / Android / PC export. Release remains blocked until the new compiled browser gates pass. Physical controller / phone testing is not established by Gamepad API injection.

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
