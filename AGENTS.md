## Owner release policy — Windows Fast Start only (2026-12-09)

Owner requests that future PC releases distribute Fast Start only, not a separate ordinary portable executable. Keep the fresh -Fast-Start.zip with GUI launcher and the signed -Fast-Start-Update.zip for existing Fast Start installations. Keep Web and permanently signed Android APK, auto-update, local save identity and all existing release gates.

Build 3000025 (CI #86) was already triggered before this policy; do not cancel it or change its published immutable assets merely to remove a PC download. Recommend only Fast Start for new PC users.

**Compatibility blocker, not permission to bypass security:** desktop/update-core.cjs and src/native-android/PKMSVVUpdater.java in 3000025 require platforms.windows with valid EXE URL, byte count and SHA256 in the shared schema-1 signed feed, even when the client actually downloads windowsFast or android. scripts/publish-app-update.cjs and Windows/public Web gates also require the portable artifact. Simply deleting the EXE or omitting/faking its manifest entry breaks existing Fast and Android clients. Do not publish a mismatched old EXE as a new version.

Before the first Fast-only release, implement and test a compatible feed transition. Preferred conservative route: a final compatibility bridge on the existing signed feed, with updated Fast/Android verification accepting a separately signed Fast-only feed and compatible save-preserving upgrade path for legacy portable users (or explicitly documented manual Fast Start migration). Preserve the bridge feed for older clients so they can still install the bridge rather than skip straight to a format they cannot parse. New Fast/Android clients may follow the new signed feed after authentic bridge installation. Keep same permanent signing key, Android ID/certificate, save origin/userData, build monotonicity and strict URL/hash verification. Do not claim automatic conversion of old portable installs until verified. No dummy manifest assets, no disabling signature/installation checks, no stale release links.

After transition QA, use electron-builder Windows directory output directly, package Fast Start install and update ZIPs from the exact tested win-unpacked tree, and remove the separate portable packaging/upload requirement only for the Fast-only channel. Adapt package report, publisher, verification and live Web gate together. Require real Windows Fast install and signed update, legacy save migration/bridge tests, Android signed install-over from old release through bridge to Fast-only release, and exact public Web checks. Keep the last successful rollback pin. Document actual completion status in release notes. No 3DS/main/online changes.

This policy is a draft checkpoint, not an implemented updater migration or a live release.
 
## 3000018 candidate — Giftcode and all-mode Co-op currency (2026-12-08)
- Owner approved all missing Co-op currency rewards and 10 free gifts. QUADONATE remains 10 purple x10 tickets, 50,000 PokéCoins, 1,000 Arena points, 500 Co-op Coins. Nine additional codes are bundled by digest only; plaintext shared with owner, not stored in repository. Total all ten: 135,000 / 24 / 2,550 / 2,420. No expiry assigned for bundled free codes, no payment links, no commercial eligibility, no forced progression unlocks. Signed remote catalogue protocol remains available; remote feed not yet activated.
- Native verified terminal: Survival 10/min max 200; Royale 150/100/50; Egg Rush 120/90/60/40; mixed-human Berry retains 50–70 or 80–120; Fossil retains first-clear 200–240 and repeats 120–160. Preserve existing solo mission gates, actual host proof, per-room high-water, no double payment. Raid 200/300 on confirmed rewarded victory only, same transactional grant/receipt, no practice payment. New Raid coin receipts protected by Guardian/merge/restore. Unit QA run 47956514726 SUCCESS (source 961548f208c1f344aadedfcd51d95d2933739f1e); integration browser and packaging not yet verified.
- Candidate revision 3000018. Permanent app ID and signing key unchanged. Previous Android build and verified Beta rollback pin updated to 3000017 (run 47855803892, artifact 16076664177). Full native/browser, package, Beta, signed install-over and production gates must pass before release. No main, online-beta or 3DS changes. Do not claim live until feed and actual public routes verified.

## RELEASE COMPLETE — 3.0.0 corrective build 3000017 (2026-12-08 00:21 ICT)

Released source: c46d53f21566e23c1d24f5c37170d7daa0b0c023. CI #60 [47855803892 attempt 3](https://github.com/votrivalley/PKMSVV/actions/runs/47855803892/attempts/3) completed SUCCESS at 00:21:47 ICT. Native 71, Windows 14, Ubuntu/Android 19, live Beta 26, signed stage 10, Android install-over 12, feed activation 9, public Web 16 successful steps (historical green jobs retained by rerun). Actual packaged Windows Raid Host, controller and Wi-Fi smoke passed. Android emulator job 146829651500 logged ANDROID_NATIVE_UPDATE_INSTALL_PASS at 00:18:32 ICT: 3000015 -> 3000017, actual system install, same-origin save retained, forged feed and tampered APK rejected, permission request and fullscreen policy passed; physicalDevice=false. Job 146831935031 activated signed update at 00:19:44; updates/beta.json independently read after completion contains signature and build 3000017 with exact source and all four platform URLs, byte counts and SHA256 digests. Android applicationId com.votrivalley.pkmsvv.fulllan, versionCode 3000017, signer unchanged. GitHub public prerelease [3000017](https://github.com/votrivalley/PKMSVV/releases/tag/pkmsvv-beta-3000017-c46d53f21566) has all four uploaded assets (Android APK, Windows portable EXE, Fast Start install ZIP, Fast Start Update ZIP). Job 146832673302 deployed exact candidate https://52f3bff7.pkmsvv-web.pages.dev at 00:20:56, verified actual https://pkmsvv-web.pages.dev/game/ at 00:21:42, with old/candidate/live save roundtrip, Research V3 six layers/five stations and real desktop upgrade, random Raid with actual Normal/Shiny battle on both Web routes, Chapter 10 gate, Forget mouse/keyboard/gamepad pause, bilingual responsive UI and two-real-page WebRTC Host/Join. Beta https://beta.pkmsvv-web.pages.dev/game/ also passed. Static Web human Raid still needs compatible PC LAN Host; AI works locally. No additional source edits, rebuild, republish, main merge, 3DS change, or gate bypass. QA is automated/emulated, not exhaustive physical-device or all-save coverage. Build 3000016 never public; 3000015 superseded by 3000017. This docs-only checkpoint does not change the released source identity.

## 3000017 release QA — unrelated randomized Rift assertion (2026-12-07 22:33 ICT)

CI #59 [47847711646](https://github.com/votrivalley/PKMSVV/actions/runs/47847711646) failed only the native Rift real-kill Recruitment assertion, before packaging; subsequent native Raid LAN, random encounters and expanded Normal/Shiny rewards passed. The #58 Rayquaza assertion no longer failed. #57 and #58 passed the identical Rift test with final dex 97 and 110; #57 also proved that eligible random Kanto Rare targets include Jynx (124), which has an egg-evolution Recruitment gate. #59 did not log the failing dex, so the precise draw is not known. Source confirms Rift allows egg-evolution targets (not egg-only babies), while eggGachaPolicy intentionally refuses recruitment of these until legitimate evolution/ownership. The test incorrectly assumes every randomly selected Rare boss must be recruitable after defeat. Correct only the test fixture: retain the 18 real random nine-Gen identity/loss checks, select an undiscovered normal-policy Rare Kanto species via the real weighted selector, assert its exact actual native actor, lethal hit, Pokédex unlock, Recruitment, unchanged Legendary ledger and real victory. Add failure diagnostics. Existing dex-defeats QA still requires gated egg evolutions to remain unavailable from wild kills. No runtime, policy, save, reward, signer, build number or release-gate change. No public promotion from failed #59. Latest uploaded prerelease and signed feed envelope still 3000015; 3000017 remains unpublished. Full same-run native, exact packages, real packaged Windows Raid, signed install-over, Beta/public live checks mandatory.

## 3000017 QA synchronization — verified Raid sprite queue (2026-12-07 21:54 ICT)

CI #58 [47842588146](https://github.com/votrivalley/PKMSVV/actions/runs/47842588146) failed a browser assertion at tests/legendary-raid-qa-browser.cjs:161, after successful real normal Rayquaza reward, Mewtwo receipts/reload and initial verification of all 12 species (both variants = 168 decoded sheets). Native 67 steps passed; packages/publication skipped. The assertion sampled the Shiny tab immediately on result render; open('qa') deliberately disables tabs while asynchronously re-verifying assets. With the bounded queue, that window is more observable. Synchronize this assertion on the existing real data-raid-verifying=0 signal and retain the enabled assertion, additionally require both verified Rayquaza variants, hunt eligibility and selected species. No gameplay or runtime changes, no gate relaxation, no force-enabling. Same unpublished build 3000017; 3000015 remains latest uploaded release and signed feed. Re-run full release pipeline, especially actual packaged Windows Host and Android install-over, before any completion claim. Queue's effectiveness on Windows remains unverified. No standalone Web promotion from #58 because the complete native browser suite did not pass; do not use an unverified artifact.

## 3000017 corrective candidate — bounded real Raid sprite verification (2026-12-07)

CI #57 47829025639: native 71 PASS; Android packaging PASS; Windows full-tree 16,133 resource files and same-run artifact SHA PASS; normal PC auto capability and actual menu/Chapter 10 PASS. Packaged Electron visible window nevertheless rejected decoded assets for dex 150 normal and 484/487 both variants; lobby status "Raid assets or postgame gate rejected", before socket connection. There is no evidence the files were omitted: full-tree verified exact, same native artifact opens random Raid. Root failure is image verification in packaged renderer; concurrent decode pressure is a plausible mechanism, not yet proven. Previous check launched up to 168 boss sheet decodes plus 21 ally sheets in parallel, and rechecked all at Host creation. Replace with shared bounded 4-wide decode queue, deduplicate in-flight paths, retry failed paths at most twice with distinct request query, preserve independent metadata, actual decoded nonzero dimensions, all 12 normal + Shiny gates. Permanently missing/invalid sheets still block start. Log exact failed URLs, network errors and final reason. Add concurrency/retry/fail-closed unit test and explicit 168 file fingerprints to package reports. No gameplay/reward/save/schema/signing or pool changes. Same unpublished build 3000017; baseline public 3000015. Full release CI and Windows packaged real Host test still mandatory. Do not claim fixed until passed.

## 3000017 QA retry — packaged PC Raid timeout (2026-12-07)

CI #56 run 47824336330 completed with native 71 steps PASS (including Forget paging, Raid gameplay, Research, save gates), Linux/Android signed APK package PASS, Windows packaged smoke failed waiting 45 seconds for Raid room share control. 31 Windows unit tests and packaged auto capability assertion passed. No new public release, Beta promotion, or native feed activation occurred; 3000015 stays live. Exact cause of packaged lobby timeout is not established: old smoke opened a hidden Electron window and did not log lobby failure/status. Retry the same unpublished 3000017 with a visible packaged smoke window, same real UI path, no --raid-qa, no bypass of asset verification or room creation; capture actual renderer/lobby/catalog/socket diagnostics on failure. Require valid non-loopback invite matching real local IP and room code when available. Test-only correction; no runtime/save/schema/signing changes; no version number reuse of a published build. Keep full release gates, prior 3000015 rollback and install-over baseline. If retry fails, use captured evidence rather than guessing or relaxing checks.

## Candidate 3000017 — visible Forget move paging (2026-12-07)

Owner screenshot: eight-skill Forget picker has page counter 1/3 but no visible controls. Source had only nextPage invoked by keyboard 4/PageDown or gamepad A. Add explicit Previous/Next buttons, same wraparound 3/3/2, PageUp, live counter, focus moves off hidden card, compact responsive row. No change to once-per-actor offer/forget rules, actual moves, progression, balance or save. Use existing localized Previous/next dictionary keys. Unit tests exercise visible buttons and exactly one deletion; actual desktop/touch VI/EN locale QA visits all pages and deletes eighth move; separate native/Beta/public battle gate exercises mouse, 4/PageDown/PageUp, Gamepad A/Y, solo freeze/resume. Retain Raid fixes from 3000016. #55 was still in native QA (no publication) when superseded; original release build 3000015 remains live and is still Android previousVersionCode and Beta rollback pin. 3000017 is a combined corrective candidate, not yet deployed. No 3DS/main changes.

## Candidate 3000016 — Legendary Raid public PC/Web parity (2026-12-07)

Owner reports Legendary Raid on PC and public Web differs/has bugs compared with tested Web Beta. Exact 3000015 CI #54 (attempt 2) completed SUCCESS; public/Beta game bytes are the same, so no evidence of a different combat engine. Concrete defects: normal PC launcher enabled Raid transport only with --raid-qa while packaged smoke supplied that flag; desktop hostURL silently discarded invitation mode and code; Raid invitation used localhost as Host address and normal PC Join had no path to another Host. Fix launcher to enable only exact compatible packaged marker (static Web remains null; no QA query needed), preserve validated invite mode/code, resolve real local IP from existing /lan/info, add another-Host entry in the same Raid lobby. Keep random twelve bosses, shared actual variant, same AI party, Chapter 10, rewards/receipts, all combat code and save schema unchanged. Web static still requires compatible PC Node Host for real-human Raid; AI works locally. User did not specify exact Web failure symptom; do not claim reproduced without direct evidence. Reuse actual Beta gateway test for both /game/ and /ai/game/ on approved production, select Eevee AI and prove it enters combat, enforce real packaged PC Host smoke without --raid-qa. Preserve all release/rollback gates; update exact Beta rollback pin to #54 artifact and native build to 3000016; no main merge or 3DS changes. Candidate NOT live.

## RELEASE COMPLETE — 3.0.0 build 3000015 (2026-12-07, 17:06 ICT)

Exact released source: 076551e00ffcd3825b051709837ea6aecaf503b1. Integrated run [47785961779](https://github.com/votrivalley/PKMSVV/actions/runs/47785961779), attempt 2, completed SUCCESS. Android emulator install-over job 146548653836 passed at 17:03:45 ICT: 3000014 -> 3000015, actual system install, same-origin save retained, forged feed and tampered APK rejected, permission request and fullscreen policy verified. Physical device=false. Signed update activated at 17:04:28 ICT in job 146550834410; live beta.json has signed payload for build 3000015 and this exact commit, Windows portable, Fast Start update/install and Android FULL LAN package. Job 146551183281 independently verified signed native release and exact candidate, published Web at 17:05:38 ICT (https://57f77ffe.pkmsvv-web.pages.dev), and verified public live save, Research V3 (six layers, five stations, real desktop upgrade), bilingual mobile/desktop presentation and two-real-page WebRTC Host/Join. The earlier priority Web run 47794135083 and checkpoint 5e4b54834cdee6e68043960bf8d9244d054953bf remain historical successful evidence. Current public Web https://pkmsvv-web.pages.dev/game/; native release https://github.com/votrivalley/PKMSVV/releases/tag/pkmsvv-beta-3000015-076551e00ffc ; feed https://raw.githubusercontent.com/votrivalley/PKMSVV/updates/beta.json . GitHub release remains marked prerelease and uses beta update channel. All automated release gates succeeded; real device acceptance and player save backups remain recommended. No need to rebuild or republish, no main merge, no signer change, no gameplay change or 3DS change. This documentation-only checkpoint supersedes older pending statuses below.

## Candidate 3000015 — fix public Research Lab V3 host gate (2026-12-07)

Owner screenshot after public 3000014: old one-layer Construction art and "Chưa có sprite". Exact released source src/pkmsvv-wiki.js approvedLabV3Preview excluded pkmsvv-web.pages.dev although modular art, six layers, Basic/Specialized skins, ResearchMachine economy and flags were packaged. Local/Beta QA masked this bug. Enable exact public origin only with packaged V3 runtime flag; no production query overrides or unknown hosts. No new assets, prices, gameplay, rewards or save schema changes. Inspect 14 related runtime modules: no similar hostname gate found. Candidate NOT yet live.
Add source policy unit and real public-origin browser regression; preserve signed artifact/save/rollback gates, update Beta rollback pin to actual CI #50 build 3000014. Previous Android code 3000014, new build 3000015, same signer and ID. Remove obsolete creator-support wording in VI/EN news and derive five other locale aliases from committed translations without new glyphs. Shared engine/news change requires coordinated PC/Android/Web build. No main merge or 3DS changes.

## RELEASED — Pokémon Chuyển Sinh 3.0.0, build 3000014 (2026-12-07)

- CI #53 (47780534924) SUCCESS. Public Web https://pkmsvv-web.pages.dev/game/ verified at 08:29:08 UTC (15:29:08 ICT). Cloudflare deployment https://1ea481c9.pkmsvv-web.pages.dev. Exact signed game commit 8195b6d29a8945da23a2af4617fd1405cdf1d99d, engine SHA256 a892c1e8a5d3657726e95808a8950abca78d657482bf3b99cde0df905aaf1a41. CI #53 is a QA-only promotion; native/Beta artifact remains CI #50.
- All old seed/candidate/live save migration checks passed; real old achievement +100 coins and Chapter 0 +1 purple ticket settled exactly once. Production bytes, bilingual live UI, event tile, mobile layout, and real two-browser WebRTC Co-op Host/Join passed without uncaught errors. No rollback required.
- Windows FAST ZIP and EXE, signed Android APK, emulator install-over and live signed Auto Update feed build 3000014 already passed #50. Native packages not rebuilt. Release tag pkmsvv-beta-3000014-8195b6d29a89.
- Donation UI and payment links removed across 7 locales; actual modules absent. Known residual: stale historical changelog wording about adding creator support; a subsequent coordinated rebuild would be needed to remove it, not a mutation of this verified release. Real device/controller confirmation and native linguistic review still outstanding. Third-party distribution permissions not independently verified. No main merge or 3DS change. Freeze features; retain this release as baseline.

## Build 3000014 — retry checkout history fix (2026-12-07)

CI #52 (47779056472) failed before download/upload: shallow checkout depth 2 made HEAD^^ unavailable. Production was untouched; #51 previously verified old, candidate and live save migration then successfully rolled back for the Beta-only UI test guard. Increase checkout depth to 8, pin all three QA-only descendants in first-parent order, check source ancestry and exact commit count, and retain the existing changed-file allowlist, signed feed verification, artifact inventory, Beta bytes, origin preflight, old/candidate/live save gates, live UI/Wi-Fi tests and rollback. No game source or native build changes. Build 3000014 remains the activated native/Beta release; Web production remains previous until a successful promotion. Historical creator-support changelog wording is still stale and will require a coordinated content rebuild; no payment buttons/links are restored.

## Build 3000014 — Web migration passed live; retry presentation origin guard (2026-12-07)

CI #51 (47774964620): exact signed native release and verified Beta artifact, real old achievement +100 coins and Chapter 0 +1 purple ticket, old seed, local candidate and deployed public save migration all PASS; exact production byte check also passed. Public deploy then failed only because tests/release-30-presentation-browser.cjs rejected the exact production origin (it was originally Beta-only). Wi-Fi browser suite has no corresponding origin rejection; it did not get to run in #51. Verified rollback to previous public deployment completed. Fix the test guard to permit only exact Beta or exact production origin with explicit PKMSVV_PUBLIC_WEB_APPROVED=1; seven-case policy preflight before upload. Reuse original CI #50 signed artifact and same game bytes, preserve full live UI/Wi-Fi/save checks and rollback. No native repack or code/save changes.
Known residual: 3.0 in-client historical changelog still says “added creator support” / “thêm mục Ủng hộ”; the actual donation modules, buttons, payment links and solicitation were removed in 3000014. The text is stale; correcting the compiled changelog would require another coordinated build. Do not silently mutate the verified artifact during this Web-only promotion.

## Build 3000014 — native live; Web-only promotion retry (2026-12-07)

CI #50 (47756909620): all native QA, Windows FAST/EXE packages, signed Android APK and emulator install-over, Web Beta, and signed feed activation passed. Live feed build 3000014 commit 8195b6d29a8945da23a2af4617fd1405cdf1d99d; no repack or version bump required. Public Web failed before upload on the OLD synthetic profile: settled coins and achievement retained but t10 2 became 3. Source Chapter 0 reward reconciles +1 purple ticket when starter and prologue complete; source function verified +1 then 0, no change to other balances. Real old production must demonstrate this exact delta and persistent receipt before the baseline is set, with strict two-reload old, candidate and live comparisons retained (also assert starter/prologue/Chapter 0 receipt).
Only QA/workflow/docs changed. One-time Web-only retry reuses pinned original verified Beta artifact 16032578407 (run 47756909620, digest sha256:c27c36e3b90eb0f359c4f3ea02f31a682da61301fafb1817c684a849fd34184a); verify original successful jobs, signed live feed, full artifact inventory, current Beta bytes, exact candidate/public wrapper invariants, old/candidate save gate, production bytes, live save/UI/Wi-Fi and rollback. Source identity stays 8195b6d29a8945da23a2af4617fd1405cdf1d99d. No native package rebuild, game/save implementation change, signer changes, main merge or 3DS changes. Public Web remains old until retry passes.

## Candidate 3000014 — remove obsolete Windows donation exception test (2026-12-07)

- CI #49 (47754312099) successfully compiled the integrated donation-free build; the five square/desktop/touch result checks and three-viewport NO_DONATION_CLIENT_PASS proved the UI is absent, old donation route is ordinary Settings, save and ps.ask unchanged. The only failed workflow step stopped at tests/lan-startup.test.cjs: an obsolete assertion required the removed PayPal external-window exception. The subsequent full controller/7-language browser suite did not run in that step.
- Replace the obsolete assertion with strict no-payment-link/no-external-opener checks and evaluate the actual Electron deny handler for five URL types, keeping native fullscreen/startup/navigation tests intact. Add launcher tests to the early precompile gate; retain later tests. Build 3000014 is unpublished until existing native/package/install-over/activation/Web gates pass. Do not reintroduce any donation functionality, modify gameplay/save or rotate signer. No main merge or 3DS change.

## Candidate 3000013 — donation-free Battle Royale compile repair (2026-12-07)

- CI #48 (47753412952) failed during shared native compilation: patch-web-multiplayer.cjs still used the removed over-ask donation element as its insertion anchor. All publish/package/update jobs skipped. Move the existing Royale result insertion to the stable btn-again callback anchor, preserving original result content, retry callback and gameplay. Do not restore the donation UI.
- Add a regression that executes the actual downstream Royale patch after donation removal and checks both normal and Royale result rendering. Run this test before native compilation as well as the existing full locale/controller suite. Build 3000013 is an unpublished candidate; retain all gates, previous published feed and permanent signer. No main merge or 3DS changes.

## Candidate 3000012 — remove client donations (owner 2026-12-07)

- Remove all creator donation UI from the shared Web/PC/Android client in all seven locales, including bank details, PayPal QR/link, original Ko-fi menu/result request and legal solicitation. Retain free/noncommercial wording, credits, save behavior, offline/LAN and gameplay support systems. Legacy Settings donation route goes to About, no account tab. Never expose payment links from Electron.
- CI #47 failed native offline language regression: French Shop displayed Vietnamese Reforge Prism title, description and insufficient-funds notice. Repair display-only legacy Prism language selection and verify the five extra locale glyph sets; retain prices, rules and QA. All release jobs skipped. Build 3000012 is a new candidate, not live until existing gates pass.

## Public Web final promotion — owner request 2026-12-07

- Promote only the same fully tested signed PC/Android/Web candidate, after
  existing native/package/Beta/install-over/activation gates. No main merge.
- Old public fixture must settle the native own1 achievement through its
  actual engine before fixing the wallet sentinel. Verify exact existing
  +100 PokéCoins award if unearned, zero if earned, persisted receipt and
  idempotence, two unchanged old reloads, and exact migration/live reload
  equality including the receipt. Never relax wallet comparison or grant
  artificial rewards in real saves. If old source differs, fail closed.
- Keep actual production deployment pin/rollback and byte comparison;
  physical-device QA and old PWA offline behavior remain separate.

## Collection and fossil QoL — owner scope 2026-12-07

- Owner approved only PokéBox view/sorting and fossil restoration UI. Do not
  add an individual lock/protection feature, clone mechanism, extra copies,
  currencies or rebalance Rank. Existing protections and rules stay intact.
- PokéBox remembers search/filter/sort/page/focused species/scroll per existing
  local profile in separate UI preferences, not save data. Reset available.
  New sorts use existing favorite flags and real owned/shiny acquisition dates;
  no invented dates for legacy/regional records. Sorting must never reorder
  the actual six-member team or change active fighter, inventory or ownership.
- Fossil UI: region and materials-ready/missing/owned filters, ready recipes
  first, current/required counts, actual map hints and existing 25-species
  progress. Preserve undiscovered names/art mystery and mission machine lock.
  No changes to rock chance, formulas, Co-op difficulty, rewards or atomic
  restore logic. Test actual compiled UI on desktop, portrait and square.

## Controller repeat actions and square Recruitment (owner decision 2026-12-06)

- Preserve the same logical action, selected Pokémon/machine and scroll
  when a purchase/rank-up rerenders controls or a Gacha result is dismissed.
  Do not restore by list index, price or translated text; do not jump to
  the first button if another purchase can still be performed.
- Only a new controller press may spend resources; if the exact action is
  disabled, exhausted, maxed or no longer exists, focus a non-spending
  control. No auto-repeat, economy change or new save fields.
- Recruitment on near-square handhelds must fit the horizontal viewport,
  including all banner tabs, regular/power purchase buttons and result cards.
  Vertical scrolling is permitted. Keep full-size desktop behavior.
- Regression gate: actual compiled game repeated Gacha/Rank/individual
  purchases with Gamepad API edges plus square layout sweep; physical QA separate.

# PKMSVV repository rules

## Game development agent skills — repository-local

Read [docs/GAMEDEV_AGENT_SKILLS.md](docs/GAMEDEV_AGENT_SKILLS.md) and select
the relevant one to three skills from `.agents/skills/` before implementing,
reviewing or testing a game-development task. Agents without automatic
discovery should read the selected local SKILL.md and necessary references.
PKMSVV uses its own JavaScript/Canvas engine; adapt principles to existing
code and tests instead of migrating engines or copying engine-specific APIs.
All project rules, current user decisions and existing QA/release gates take
precedence over generic examples. Review bundled helpers before running in
isolated QA workspaces. No automatic remote script execution, dependency
installs, skill updates, signing, main merges or production deployment.
Source pin, Apache-2.0 LICENSE, NOTICE and file integrity manifest are under
`docs/third-party/gamedev-agent-skills/`.


## Permanent Android release identity

- The user authorized one permanent FULL LAN Android signing identity on 2026-10-28.
  Its public certificate is pinned in `config/android-signing-identity.json`.
- Never generate, replace or rotate that key, change the pinned fingerprint/alias,
  or change `com.votrivalley.pkmsvv.fulllan` without a new explicit user instruction.
- Use the existing four `PKMSVV_ANDROID_*` Actions Secrets. They describe ONE key,
  not four signing identities. Missing/inconsistent secrets must fail the release.
- Run `scripts/verify-android-signing.cjs` before signing and on the final APK.
  Never weaken/bypass the verifier or tests to accept a different certificate.
- Deliver only `PKMSVV-Android-FULL-LAN-SIGNED-UPDATE` to players. Never publish
  fresh runner debug APKs as updates or create a replacement key to make CI pass.
- Increase the Android versionCode for each subsequent player update, preserving
  save keys and personal ticket/Shiny rules. Keep the same certificate forever.
- The first migration from historical ephemeral debug certificates requires a
  verified JSON save backup before replacing an old app. Never uninstall, clear
  data or claim the new certificate can update those old APKs in place.
- Private backup material is outside this Git repository in a protected sibling
  directory on the owner's machine. Never commit it, log it, expose passwords in
  chat, or upload any keystore/password as a build artifact. See
  `docs/ANDROID_UPDATE_SIGNING.md` for enrollment and recovery boundaries.

## Gameplay and QA

Keep the current maximum of 10 trainers. Read `docs/CLOUD_HANDOFF.md` before
continuing. Preserve offline Wi-Fi hosting and the full existing test suite.


## BẮT BUỘC — Keyboard + controller navigation for EVERY interactive screen

- Treat **keyboard, controller and pointer/touch** as equal first-class inputs on
  Windows, Android and Web. NO new or modified dialog, modal, chooser, Region
  selector, inventory, PokéBox/Pokédex, gacha, pause, rank, Berry, Arena or
  story option may be mouse/touch-only. This is a release-blocking QA gate.
- Every visible actionable option must be reachable with **Tab / Shift+Tab** and
  **arrow keys or WASD**, and the active option must have a **high-contrast,
  visible focus border**. Focus must never go behind the highest open overlay.
  Focus must move/scroll the selected control into view when needed, including
  offscreen panels. Do not steal keyboard input while typing into a text field.
- Default controller scheme: **D-pad or left stick = move focus; A / Cross =
  confirm; B / Circle = back/close**. Respect current user bindings when
  available. Back must dismiss ONLY the highest modal and must not destroy
  saves, exit a match accidentally or award duplicate rewards. Avoid repeated
  selection while A is held; allow repeated direction navigation after delay.
- Numeric hints are contracts: **[1] and [2] choose item options; [3] skips
  the newly dropped item (keeps the old one)**, including Numpad 3.
  Implement real key handlers — never draw labels for non-working keys.
  The cancel/skip choice must invoke the SAME existing callback as clicking
  its button, exactly once, without changing the player's reward/save logic.
- For **any new modal**: install native keyboard focus, arrow navigation,
  controller focus, confirm, back, restore focus on close and a visible focus
  style. Avoid rebinding the same handler on every render; never poll inputs
  during gameplay unless a dialog is actually active.
- Before merging or shipping, perform real Chromium and native QA: open each
  option picker **without mouse/touch**, move across every row and column with
  D-pad/arrow keys, confirm and cancel, test keyboard Digit3 and Numpad3,
  long lists that scroll, gamepad button hold/release, no input leaking into
  underlying gameplay and reopening a modal. Do this on **Web, Windows and
  Android gamepad**; a unit-only pass does not replace device validation.
- QA input implementation: `src/pkmsvv-modal-navigation-qa.js` +
  `src/pkmsvv-modal-navigation-qa.css`, with a Web Chromium smoke test.
  Apply fixes to reusable shared UI/navigation code; do not add fragile
  one-off bindings per platform. Preserve offline LAN, existing save keys
  and Android signing identity.



## BẮT BUỘC — PokéBox Rank / same-species copies

- MAX Rank 5. APPROVED cost escalation is **0→1:1; 1→2:2;
  2→3:3; 3→4:4; 4→5:5 MORE same-species copies or matching Rank shards**.
  Never change this to flat one copy per upgrade. User explicitly corrected it.
- Every additional saved same-species Pokémon can count once for Rank,
  including shiny/legacy/team/favorite. Protected Pokémon stay intact; save
  the unique IDs of claimed protected duplicates in an atomic transaction to
  prevent double credit. Ordinary unprotected fodder is consumed only on the player's explicit **Nâng Rank click**; do not add a second browser confirmation popup. Repeated Gacha never silently ranks up.
- Normal and Shiny share the same species Rank. Keep owned/shiny, tickets,
  Berry, Mega, personal upgrades and team when ranking. Roll back all writes
  if commit fails. Never manufacture historical Gacha pulls absent in JSON.
- The PokéBox ×N badge shows TOTAL stored individuals (Normal and Shiny):
  **singleton: no badge; two stored: ×2; three stored: ×3**. Rank materials
  already credited are shown separately.
- Keep the three primary actions Chọn ra trận / Yêu thích / Vào đội hình
  ABOVE the Pokémon portrait; support controller, keyboard and touch.
- Preserve one-time safe backup/migration of legacy saves, but do not force
  a backup for each Rank upgrade. Rank needs no extra modal or material checkbox: the main panel's **Nâng Rank** click atomically uses stored eligible duplicates and immediately refreshes the full PokéBox.
- Gate releases on tests: costs 1+2+3+4+5, Team/Favorite/Shiny safe
  credits counted once, rollback, no singleton badge, focused #191/#070 Rank
  interactions and Controller-B/Escape modal closing.

## Region and prebattle acceptance — November 2026

- Normal Chơi ngay Kanto/Johto/etc. must use the SAME Gacha generation
  catalogue (`G.DEX[].gen` + sprite eligibility), not arbitrary hardcoded
  pools. Native waves, custom spawns, mini-boss and ordinary bosses obey Gen.
  Even scripted hostile bosses must respect the selected freeplay Region. No leak into Arena or Co-op.
- Arena Pokémon selection: 10 seconds, Solo AI/Champion may start early
  on own confirmation. Real-human Arena only starts early after ALL human
  participants confirm, with Host-authoritative timer/ready packets. Otherwise
  auto-advance at time expiry. No NPC blocks human ready.
- Berry selection: 10 seconds, Solo Confirm/No Berry skips instantly;
  multiplayer early-skip only when ALL human participants confirm, otherwise
  advance on timeout. No duplicate callback, no early death, no stock loss
  if startRun fails.
- QA builds must contain the actual modified Berry/Arena scripts; DO NOT
  claim the changes are tested in PC/APK/Web when using an older compiled
  v1.5.93 baseline missing these modules. Unit-only pass is not device QA.


## PokéBox v5 UX — approved direct implementation (2026-11-07)

- **NO manual \"Đổi bản sao thành Mảnh Rank\" step.** Every genuinely
  persisted duplicate Gacha instance already contributes to its species
  Rank-material balance. The player selects a Pokémon and presses **Nâng Rank**
  once: the game deterministically selects exactly enough saved copies and
  applies the upgrade immediately on that click, **without native confirm()**; no checkbox/item-shard conversion UI.
  Keep legacy shard balances usable as last-resort fallbacks, but do not
  expose `toFragments` as an ordinary upgrade step.
- **Rank cost stays escalating:** 1, then 2, then 3, then 4, then 5 EXTRA
  same-species copies for successive Ranks. Preserve the one-time credit
  ledger for protected Pokémon (Shiny/team/favorite/imported). Do not erase
  protected originals, and do not allow reuse of already-credited IDs if
  their protection status changes. Roll back all changes on failed commit.
- Present clearly framed **BOX 1 / BOX 2 / ...** with left/right navigation
  **above** the six-column Pokémon grid (30 slots per box). Keep Ready Team
  Six white/gold and the three primary actions on top of the right panel.
  Hide `×1` on singleton species; `×2`/ `×3` show stored totals, while
  available unspent materials have their own explicit count.
- The right Pokémon detail panel adapts its accent palette to the actual
  primary Pokémon type (Fire orange-red, Water blue, Electric yellow, Grass
  green, and all other types). Render four horizontal localized stat bars:
  **Máu, Sát thương, Tốc độ, Hồi chiêu** in Vietnamese; HP/Damage/Speed/
  Cooldown in English. Derive values from actual species stats and Rank
  bonuses; never invent a base stat or claim real cooldown effects not in
  the combat engine. Preserve Nature, Ability, TM and Normal/Shiny controls.
- Use only existing game sprites (no image-concept replacement). Feature
  remains isolated QA until browser + Windows + Android and controller
  smoke tests pass. Verify actual compiled artifacts, never just source.


## Region spawn integrity — Kanto regression 2026-11-07

- In normal `Khám phá` with a selected Region, species from **every**
  wild, scripted event, rift, miniboss and non-story boss must pass the
  **same Gacha roster** restricted by canonical National Dex ranges and
  `G.SPRITE_META` (raw `G.DEX[].gen` may be wrong). No mixing in
  Kanto or other single-Gen areas. Mixed Gen is intentional only for Sky.
- A Region must be applied **BEFORE** delegating the selected `startRun`:
  native game logic can cache spawn bags, and Berry's 10-second pre-run
  chooser may defer the real native start. Do not clear a selected Region
  on incidental `G.MenuUI.open()` while that pre-run selection is pending.
  Clear it on explicit run exit and before a new, unselected mode.
- `G.Enemies.bagAt` alone is insufficient. Some scripted/legacy actors
  bypass bag generation or use an earlier Enemy constructor. Keep the
  `G.EnemyMgr.add` enforcement plus a throttled `G.EnemyMgr.update` scan of
  existing actors to correct their displayed species/animator. Never touch
  player/support team, save, boss HP/damage/rewards, or Arena/Co-op rosters.
- Regressions required: delayed Berry start + incidental UI open retains
  Kanto, cached initial waves restricted, manager-bypass actor corrected,
  original boss stats unchanged, explicit exit restores unrestricted roster,
  and the **real compiled Chromium QA bundle** uses the Gacha Gen catalog.
- A green QA artifact is not a public deployment: the official Cloudflare
  website and permanent signed Android app remain unchanged until explicitly
  promoted after real-device/save verification.


## National Pokédex authoritative Gen mapping (2026-11-07)

- External reference for introduction generation and dex numbering:
  https://pokemondb.net/pokedex/national . Generation boundaries MUST remain:
  **Kanto 1–151; Johto 152–251; Hoenn 252–386; Sinnoh 387–493;
  Unova 494–649; Kalos 650–721; Alola 722–809; Galar 810–905;
  Paldea 906–1025**. Sky Pillar is the only intentionally mixed-Gen area.
- NEVER use `G.DEX[].gen` as the sole authority for an enemy's introduction
  generation: that field could be incorrectly tagged. Use the canonical
  **National Dex number + presence in Gacha eligible catalogue + sprite**.
  Do not make Gen membership depend on local biome, type, evolution lineage
  or a Pokémon's latest regional appearance.
- A selected Kanto expedition is **strictly Gen 1 for the entire encounter**,
  including all wilds, random events, rifts, mini-bosses and bosses; no
  story-boss exemption in normal free-play Region runs. Preserve HP, damage,
  rewards, actor type, save, player allies and controller input. Arena and
  Co-op modes remain unaffected.
- No Gacha-eligible species in the requested Gen means an empty wave and a
  visible console diagnostic; do not silently fall back to mixed-Gen monsters.
  Scripts must still work when Gacha metadata is unavailable in a test
  harness, but production eligibility requires sprite-backed catalogue data.
- Do NOT display a Kanto/Gen/National Dex gameplay badge. The user explicitly
  requested a clean HUD (2026-11-07). Debug details belong in console/tests,
  never as a permanent floating overlay on top of gameplay.
- Validate all **1,025** National Dex IDs in tests, plus intentionally
  mis-tagged Gen metadata, foreign bosses, post-Berry delayed startup,
  arrays/Sets/Maps of live enemies, Chromium compiled catalogue, and no
  out-of-Gen sprites after 30+ seconds of play.

## QA UI and Region delivery (2026-11-07 final direction)

- **Nâng Rank** is itself consent: no extra JavaScript `confirm()` popup.
  Render the freshly committed Rank and material balance immediately across
  both left Pokémon cards and right detail without reopening menus. If the
  next Rank lacks enough *unused* eligible duplicates, gray-out the primary
  Rank button, its Rank tab marker and the Rank panel; keep the detail tab
  inspectable. Preserve confirmation only for **separate** purchases such as
  Reforge Prism / irreversible branch changes.
- The **Play launcher** `[data-go="play"]` is **Khám phá** (Explore in
  English); its click still opens the Region selector. The separate collection
  launcher `[data-go="dex"]` MUST remain named **Pokémon** and open
  PokéBox/Pokédex/Nâng cấp. Never add a second "Khám phá" label under Pokémon.
  Preserve native click handlers, accessibility labels and old text-node UI.
- PC: remove the obsolete **Sương Ký Ức / seasonal event** last
  knowledge row. Hide **Skill Awakening / Thức tỉnh kỹ năng** only after
  `G.PKMSVVSkillTrack.progress(save).count >= 8`; keep it for incomplete
  players. Reapply after the native PC repaints, not just on initial mount.
- Keep all shared overlay palettes (PC, PokéBox, Pokédex, Nâng cấp) consistent
  with the main menu's dark teal, pale mint controls, gold headings/borders,
  while preserving Pokémon-specific type colors in the detail hero.
- CRITICAL KANTO START RACE: Berry may wrap `Game.startRun` *after*
  QuickRegion has wrapped it, so choosing a Region may return before the real
  game start callback. Always pin the Region **at card click** and keep it
  active through the 10-second Berry selection, regardless of wrapper order.
  Do not clear `armed` just because `native.click()` returned before
  the delayed start. The wrapper must recognize an already-pinned Region
  without resetting its selection; explicit quit clears it. Regression-test
  both wrapper orders, Game/menu exit and every spawned hostile Gen.


## Exploration wildlife progression — 2026-11-07

- Across **all nine single-Gen Region maps plus mixed-Gen Sky Pillar**,
  wild Pokémon MUST begin as weak/basic forms and grow in variety/strength
  with **minutes elapsed within the active run**. A new run always starts
  at zero (including Berry's pending 10-second choice).
- Base species and low total base stats for minute 0–2; gradually add
  stronger basics (2–4), mid evolutions (4–8), fully evolved/high stats
  (8–12), then unrestricted local species after minute 12. A miniboss may
  favor the stronger part of the **currently permitted** tier; it cannot
  spawn Gyarados, Kangaskhan, Charizard, legendary forms, etc. as opening
  wild encounters or opening mini-bosses.
- Use actual base stats (HP, PA, DF, SA, SD, SPD), rarity and the existing
  `G.PKMSVV_EVOLUTION_DATA.rules` ancestry to calculate tiers; do not
  interpret National Dex order as strength. Keep Gen eligibility separate
  from difficulty eligibility. Never let an in-Gen Pokémon bypass the
  difficulty rule just because its Dex is inside the right numeric range.
- Apply to normal wild bag, direct Enemy constructors, EnemyMgr.add and
  throttled manager integrity scans. Preserve enemy HP/attack/rewards,
  other modes, save data, region lock, actual evolution/loot rates, player
  support, LAN, keyboard and gamepad controls.
- QA must verify: all ten maps start with weak Pokémon; Kanto after ~73s
  contains no #115 Kangaskhan / #130 Gyarados / #150 Mewtwo / fully
  evolved starters; the eligible pool expands after minutes pass; Chromium
  compiled Gacha+sprite data match policy; no visible Gen badge.


## Evolved Fusion gameplay contract — 2026-11-07

- Fusion is a **named evolution of a pair of MAX moves**, not the legacy
  arbitrary two-learned-moves Bond. The only valid ten recipes and WebP names
  are in `G.PKMSVVFusionPilot.RECIPES` and `assets/fusion-icons/`.
  Require **both** source instances `lvl >= def.maxLvl`. No level-one Fusion,
  no arbitrary pair, and do not claim ready from merely owning both moves.
- The player's explicit choice can consume exactly **one Fusion per run**:
  remove exactly two source move instances from `player.moves` AND
  `player.slots`, insert one new evolved skill with its own effect,
  cooldown and max rank, and free one learning slot. Keep unrelated moves,
  active selection, `bind` and per-run state safe. Do not consume account
  currency, delete owned Pokémon or mutate persistent JSON saves.
- Keep **Rift-earned Bonds independent**. Original group-binding mechanics
  still exist for those earned rewards and do NOT award an extra Fusion.
  Never silently make all Bond pairs into special Fusion moves.
- All ten evolved moves require **different real gameplay effects**, not
  just names, icon recolors or FX: persistent fire trail, wave knockback,
  vine pull, electric chain, psychic shock, fire tornado, ice stacking,
  stone/leaf trap, delayed shadow detonation and metal-claw armor break.
  Boss CC must be capped; keep bounded zone counts and cooldown floors.
- Render the exact uploaded WebP icons in **both** DOM recipe cards and
  Canvas skill HUD. Keep controller/keyboard focus in the Fusion selection;
  use the pause action, not a fixed button obscuring combat.
- Treat Fusion scripts, CSS and **all ten** assets as mandatory in the
  separate Web/Windows/Android QA packages. Replace the stale *embedded*
  `G.PKMSVVFusionPilot` module in QA `app.min.js`, rather than loading
  the legacy implementation twice. Fail closed on any missing icon.
- Run `tests/bond-fusion-svv.test.cjs` and real compiled Chromium Fusion
  tests (both MAX conversion and ten actual damaged enemy simulations) as
  **required release gates**. Real device, LAN host/client state sync,
  controls and long-match balance still need manual QA before promoting.
- Never merge this QA feature or publish to production Cloudflare/signed
  Android unless explicitly approved; preserve players' existing save.


## Rank/Dex/Wiki legacy fix — 2026-11-07

- **Legacy saves are not duplicate ledgers.** Old `owned[dex]` is a
  species-ownership flag, and older Gacha results did not retain individual
  IDs. NEVER invent `×2`/materials or auto-convert a save just because the
  user played many Gacha pulls. If `pkmsvvBoxSchema` is absent, explain
  WHY the Rank-ready filter is empty, show a clear one-time **Sao lưu và
  kích hoạt PokéBox** button inside the PokéBox, and keep Rank disabled gray.
- The one-time conversion action is distinct from a Rank click:
  require explicit consent; use `G.PKMSVVSaveUI.backup()` and preserve it at
  `pkmsvv.prepokebox.<offline profile>` before `Box.persistMigration()`.
  Validate commit / rollback, leave owned, Shiny, Team Six, Berry, Mega,
  tickets, Coins, TMs untouched. After conversion, turn off the empty
  Rank-ready filter and render the updated collection immediately. ONLY
  future Gacha summons with saved individual IDs can be counted reliably.
  No silent migration, no automatic deletion.
- A Rank action itself is immediate once enough unused matching saved
  copies exist; button ALWAYS reads **Nâng Rank**, with gold enabled and
  gray disabled states. NEVER show the nonsense disabled label
  "Bật PokéBox để nâng Rank".
- **Ability descriptions must use the real game mechanics**, not the
  third (French) language entry in `G.ABIL[id]`. For both Pokédex and
  PokéBox, use `G.PKMSVVAbilityText.summary(id, mon,
  G.AbilityFX.of(id,mon), english)` and strict foreground contrast:
  dark ink on mint Ability rows and light text on dark Ability info.
  Blaze low-HP +35% Fire; Compound Eyes +6% crit; Solar Power sunshine
  +40% special damage with HP loss. Do not substitute mainline effects
  for this survivor game's actual effect implementation.
- The updated **Fusion Wiki module is a standalone script**, NOT a
  `G.PKMSVVWiki` assignment in QA's compiled `app.min.js`.
  Never append it to `scripts/patch-qa-compiled-modules.cjs` (fails
  Android/Web/Windows builds); instead package updated `src/pkmsvv-wiki.js`
  as `js/ui/pkmsvv-wiki-qa.js` in all three QA builds. It replaces the
  old PC button's `onclick` cleanly and displays all **10 new WebP icons**
  with source pair, MAX+MAX rules and actual Vietnamese/English skill
  effects from `PKMSVVFusionPilot.RECIPES[].viEffect/enEffect`.
- Required regressions: old 966-species saves explain missing Rank records,
  in-Box backup-gated migration works on isolated browser fixture without
  inventing past copies, migrated Gacha duplicates appear in
  **Có thể nâng Rank** and disappear as soon as materials are consumed,
  gray button wording, all 10 real Wiki skill descriptions, high-contrast
  localized abilities, plus existing Web/PC/Android source and smoke tests.
  Keep isolated QA branch: no Cloudflare production deploy or permanent
  `com.votrivalley.pkmsvv.fulllan` APK update until real save QA approval.

## Exploration mascots & instant HOME fighter — 2026-11-07
- The Exploration region cards use **actual sprite canvases on existing
  illustrated WebP covers**. National Dex IDs by generation, in order:
  **Gen 1 Mewtwo #150; Gen 2 Lugia #249; Gen 3 Jirachi #385;
  Gen 4 Cresselia #488; Gen 5 Kyurem #646; Gen 6 Zygarde #718;
  Gen 7 Necrozma #800; Gen 8 Eternatus #890; Gen 9 Terapagos #1024**.
  The tenth **Tháp Thiên Không / Sky Pillar** retains Rayquaza #384.
  Locked cards keep their silhouettes, unlock seals and difficulty values;
  **DO NOT** alter wild spawns, generations, boss pools, or rewards when
  changing these display-only mascots.
- In PokéBox, choosing **✓ Chọn ra trận** must update the **HOME menu**
  portrait canvas `#menu-partner`, visible `#menu-partner-name` and
  Normal/Shiny variant **immediately after a successful save commit**, while
  the PokéBox overlay is still open. For migrated saves, keep
  `PKMSVVBox.selectInstance` atomic and call
  `PKMSVVMenuCleanQA.restorePartner()` **after** successful persistence.
  For old saves, invoke the same redraw after `legacySelect` commits.
  Redraw is UI-only; failures must not rollback saved partner or count as a
  combat run. Do not launch a battle or wait for game-over to refresh HOME.
  Cancelled, unowned and commit-failed choices must not update the portrait.
- QA gates: assert all 10 National Dex cover IDs (Sky unchanged) and render
  sprite canvases, keep existing locked region visuals, then use the real
  compiled Chromium game to click `#pkmbx-use` on an **ephemeral** saved
  original & migrated Pokémon fixture, assert the HOME canvas key and name
  update while the overlay remains open and `G.Game.state` is unchanged.
  Preserve production Web, signed Android package and all player saves until
  QA approved.

## Ordinary-only Rank copies / first new Gacha migration — 2026-11-08
- **Shiny is NOT a duplicate** for the ×N badge, usable Rank materials,
  protected Rank credit, or readiness filter. One Normal + one Shiny is
  **one normal**, **zero spare copies**, and Rank 0/5 (not 1/5).
  Never display ×1. ×2 means **two separately recorded Normal individuals
  of the same National Dex species**. A Shiny-only collection cannot
  use its first ordinary Gacha pull as material: keep that ordinary as the
  permanent base, and only a *second* ordinary Normal counts as fodder.
  A new Shiny, even if repeated, never increments that ordinary count.
  Preserve Shiny, original b1 species and first ordinary as protected.
- **One-click Rank stays one-click**, NO native confirm/checkbox/shard
  conversion. Rank N→N+1 needs exactly N+1 genuine extra ordinary
  same-species materials. For a valid migrated Box, expendable ordinary
  Gacha clones are used first. Additional protected, real Normal copies
  (e.g. favorited or in Team Six) may contribute ONCE without deletion;
  Shiny and the ordinary base never do. Preserve prior saved rank levels
  and historic claimed-credit receipts in existing saves; just prevent
  any NEW Shiny credit. The yellow/gray Rank button and `Có thể nâng Rank`
  must derive from `rankMaterials` after every Gacha and Rank commit.
- **Old-save next-Gacha repair:** the old `Gacha.pull` wrapper returned to
  species-only legacy mode without recording new duplicate individuals.
  On the next *successful* active offline profile Gacha transaction ONLY,
  initialize a stage1 PokéBox in the mutable DRAFT, append all fresh
  individual Gacha rolls, and commit together with tickets/pity. BEFORE
  the single state-changing commit, verify an original pre-Gacha full
  `PKMSVVSaveUI.backup()` stored at `pkmsvv.prepokebox.<session>`.
  Any unavailable session, backup, storage quota, unknown schema or
  invalid purchase **aborts without consuming a ticket or overwriting the
  original save**. Explicit manual migration button remains available;
  the special auto-migration is limited to successful Gacha, never mere
  UI viewing or import. Already-migrated Gacha retains the existing
  atomic clone path. Prior unrecorded historical duplicates cannot be
  invented or reconstructed and must not be multiplied by Shiny.
- Tests must include: one Normal+Shiny shows no ×2 and no Rank,
  two Normal+Shiny shows ×2 and one-click Rank, post-Rank ×2 disappears,
  Shiny never consumed, Shiny-only + first new Normal still insufficient,
  protected extra Normal credits are one-time only, old save first Gacha
  creates persistent backup BEFORE atomic individual record/ticket commit,
  insufficient-tickets and storage/commit failures preserve old save.
  Verify these on compiled Chromium and the Windows/Android QA packages;
  keep production Cloudflare and the permanently signed main APK
  untouched until approved by the user.

## Khám phá: 15m Badge + 30m final Boss — 2026-11-08

- **9 UNIQUE Gen maps:** Kanto uses starter biome 0; Johto Ground, Hoenn Water, Sinnoh Ice, Unova Steel, Kalos Rock, Alola Bug/forest, Galar Fighting/stadium, Paldea Fire, and tenth Sky has its own Dragon map. Real `G.World.biome` must differ, not only cover artwork. Keep Gen-filtered, sprite-backed native species.
- **At minute 15** spawn exactly one real hostile Boss: **30% Legendary, 70% Epic** (tier 4), independent of how many species exist in each category. Defeating it grants **Huy hiệu Vùng** and unlocks the next Region; **DO NOT END THE RUN**. Players can keep fighting and levelling.
- **At minute 30** spawn one additional real, tougher **100% Legendary** mascot for that region. Only defeating this second boss **completes the run in Gen 1–9**, using the existing native match exit/result path. Never count the timer alone as a victory. The special Sky map keeps its own progression.
- **Native Rift target contract — owner regression report 2026-12-07:** the main
  Rift boss itself (not merely ordinary enemy additions) is chosen BEFORE arena
  broadcast/construction: 75% Rare, 25% Epic, never Legendary. Normal selected
  Explore Gen 1–9 uses the same canonical National/Sprite-backed Gacha roster;
  no fallback to another Gen, no egg-only/fossil or synthetic visual IDs. Sky
  is mixed; Survival/Co-op without a selected Region uses its mixed catalogue.
  All nine real Gen catalogues must contain both Rare and Epic, regardless of
  how many Pokémon are unlocked. No depletion of a pool on discovery. A missing
  tier is only an invalid/incomplete asset-data safety condition: fall back to
  the other eligible local tier, never another Gen; if both are empty no arena.
  Owner balancing decision: modest undiscovered preference, 1.5x per-species
  weight versus 1x discovered, within the already selected rarity. No pity,
  forced new species, unlock-count-dependent rarity, or removal of repeats.
  Fully discovered pools remain uniformly random. Preserve the original Rift actor role `e.legend`, HP, timing,
  Shiny chance, native tickets, Bond and egg rules, Host authority and reward
  proof. The role must not record Rare/Epic as Legendary in save. Actual
  Explore defeat unlocks the species through the existing Pokédex ledger;
  no free ownership or manufactured unlock. Tests must exercise real compiled
  Rift selection and constructor/manager, not only a generic rarity helper.
  Mixed old/new Co-op clients may require matching updated builds because the
  legacy guest validator expected Legendary; do not loosen peer authority.
- **Normal non-boss encounters, all PvE modes:** 96% ordinary species, 4% Rare tier 3, never random Epic or Legendary in the open field. **Rifts:** Rare tier 3 (75%) and Epic tier 4 (25%) only, no random Legendary. Named timed-boss actors and enemy support guardians are exempt from generic rarity rewrites. If a rarity pool is absent, preserve visual gameplay safety rather than injecting a cross-Gen Pokémon. Keep Champion and Co-op clients authoritative.
- Existing **`save.pkmsvvExploreSeals`** plus historic Champion `seals` remain valid. **Huy hiệu Vùng** is the new player-facing name; `Seal` is a legacy field name only. Persist a new badge atomically exactly once after the first actual boss kill, with rollback on commit failure. Badge rewards must not repeat on replay. No in-run death, pre-match Berry selection, menu overlay or stale clock should grant badges.
- The 15-minute selection should include a real Epic for every Gen; Chromium QA verifies `G.DEX` Gen-specific tier-4 pool availability. 30-minute mascot ID is the same cover representative for that Gen and always Legendary, with significantly more HP.

## Fusion, Orb & rarity economy QA — 2026-11-08

- All TEN MAX+MAX Fusion recipes remain. Rename outdated movement names: **Lướt Lửa → Hỏa Vệt**, **Lướt Điện → Lôi Liên Kích** (update VI/EN). Fusion evolution must occur as a real next-level choice, with one random roll per LEVEL exactly **80%,70%,60%,50%,40%,30%, then indefinitely 30%**. Rerolling the same level does not reset odds; one Fusion per run. Preserve controller navigation.
- **Lốc Lửa / Flame Gale** uses immediate hit + strong AoE burns with actual player attack scaling, not clamped to x4 endgame stat. Keep visual ring work bounded, cap active zones at 14 and share enemy snapshots for due ticks to avoid stutters.
- **Orb DROP RATE fixed at 2%** for both eligible boss and wild drops; existing guaranteed starting Orb, per-run 10 cap and min 150s spacing remain. Use minifier-safe exact patch for both compiled `game` and `ai/game`, plus native source patch. Never leave 22.5% / 3% old odds.
- Normal modes: 15m 30% Legendary / 70% Epic high-HP milestone trial, 30m Judgment (one guaranteed Legendary, no 5-second legend spam). Explore owns its own 15m and 30m bosses and must suppress duplicate global Judgment/Milestone spawns.

## Support + Pokédex discovery + visual QA — 2026-11-08

- Canonical support: **Pichu #172 stun**, **Riolu #447 physical attack +**, **Cleffa #173 nearby AoE slow**, **Wynaut #360 special attack +**, **Happiny #440 own-team heal**, **Bonsly #438 shield**, **Togepi #175 magnet**, **Igglybuff #174 nearby sleep**, with Ditto/Mew unchanged. These roles must be consistent across Solo, Co-op and boss-guardian lists.
- Friendship increases effect up to x1.6 and decreases cast cooldown up to 45%; Shiny companion **doubles skill EFFECT** and retains 2/3 cast cooldown. Support combat buffs must enter real player `atkFor(move)` by Physical/Special category, last eight seconds, never stack by re-installing the hook, and never modify unrelated persistent stats. Own squad buffs must not accidentally buff other humans/opponents.
- **Pokédex unlock by sight:** a Pokémon appearing **visibly in the player camera** on a map is recorded once in `save.pkmsvvSeenDex` and can then be obtained by Recruitment. Do not reveal species from invisible/off-screen spawns. Preserve old `pkmsvvDefeatedDex` and historic owned legacy progress; avoid charging tickets if selected rarity has no species discovered. Use **Chiêu mộ** (EN Recruitment) in player-visible menus and explanatory strings; retain underlying G.Gacha API and save keys for compatibility.
- Three new pixel-art menu icons **PC, Co-op, Arena** are integrated as `src/pkmsvv-menu-icons.webp`, copied to QA `images/` for Web/Windows/Android. CSS 34px native `.mi-ico` sprite strip positions 0/−34/−68; keep standard Pokémon / Ký Ức icons unchanged. Maintain click and controller focus, no newly introduced modal.
- Mandatory tests: `tests/quick-region.test.cjs`, `tests/v15-eggs.test.cjs`, `tests/bond-fusion-svv.test.cjs`, Chromium compiled source smoke and all 3 isolated QA artifact workflows. **DO NOT** deploy official Cloudflare Web / overwrite permanently signed production Android or PC save during QA.

## Native fullscreen and physical Co-op regression — owner decision 2026-12-06

- Owner's actual RG Cube report: when Android system bars disappear the square
  menu jumps from usable side-by-side columns to clipped/dislocated panels.
  PC and FULL LAN APK must start fullscreen by default and no longer offer
  in-game windowed/fullscreen switches. Web remains unchanged. Native Android
  reasserts immersive system bars on resume/focus; use modern insets API OR
  legacy flags, not both. Do not block OS exit/IME or require repeated toggles.
- Keep the same two-column near-square layout before/after system-bar resize,
  reserve real toolbar/footer bounds, keep scrollable content, Settings and
  Backup accessible, preserve controller focus, all gameplay/HUD rules and saves.
  Allow compact toolbar wrapping where physically necessary, never clip controls.
- Actual Windows Host/Join buttons must stay on the trusted /game/ document,
  not navigate to the hosted-only /ai/game/ route blocked by Electron. Android
  uses /index.html, hosted Web uses /ai/game/. Keep both Pippi guidance and
  mode IDs. Do not weaken Electron navigation allowlist.
- Owner confirmed Android↔Android pairing but reported Android↔Web failing.
  Root cause remains unconfirmed on separate devices. Keep direct local
  WebRTC and existing invitation format/authority; optional plain-text
  compatibility and user-provided private peer IP for mDNS host candidates
  must not replace normal pairing, expose IP automatically or introduce
  STUN/TURN/cloud hosting. Never claim cross-device success from same-runner QA.
- Release gate: real packaged Electron Host/Join click, Android-root/Web mixed
  route browser handshake both directions, near-square resize bounds/controls,
  and retained Windows FAST/Portable and native Android update QA.
  Record physical-device reports separately from source and browser checks.

## PC Fast Start default delivery — owner decision 2026-12-06

- The owner reaffirms **Windows Fast Start ZIP (complete win-unpacked directory)**
  as the primary PC download, not the self-extracting single-file Portable EXE.
  Extract once and run the included game EXE directly; retain all runtime and game
  resources. Avoid requiring repeated decompression on launch.
- **Owner correction 2026-12-07:** fresh FAST ZIP root must contain ONLY
  `Pokemon Chuyen Sinh.exe` (actual Windows GUI executable with the game icon)
  and `GameData/`. Never require CMD/BAT/PS1 or a terminal as the player entry.
  The lightweight launcher opens the current unpacked EXE directly, respecting
  the update lock; it must not extract game data or display a console.
  Existing build 3000008 FAST clients reject new archive root names. Keep a
  separate signed `-Fast-Start-Update.zip` using the legacy root contract,
  with the same app bytes plus the small launcher within the app directory;
  on boot, the updated app creates the root launcher in legacy installations
  without deleting scripts, overwriting user files, moving saves or folders.
  New downloads use `-Fast-Start.zip`; fresh signed metadata is optional and
  must not be selected by the directory updater. Test actual GUI launcher,
  version pointer, old installation migration and exact same app inventory.
- The published build 3000003 still provides ONLY the Portable EXE. Its updater
  requires PORTABLE_EXECUTABLE_FILE and replaces a single EXE, so the existing
  updater is not yet an updater for an unpacked Fast Start directory.
- Before making Fast Start the published default, implement and verify a signed
  Fast Start update path from the same green commit as Android/Web. Preserve
  installed Portable clients through their existing EXE-compatible signed feed;
  do NOT repoint their Windows payload to a ZIP or change pinned keys/identities.
  Any extended metadata or compatible separate format must pass old-client tests.
- Keep userData, saves, LAN origin/port behavior, controls and app identity.
  Fast Start updates must verify the signed archive/hash/size, safely extract to
  staging (reject traversal, links, invalid or missing files), replace only the
  intended app directory after exit, support recovery/rollback and preserve save
  data; no arbitrary-path writes or execution. QA actual extracted Windows app,
  update install-over, normal quit/explicit restart, failure recovery and Host/Join.
- Publish the verified Fast Start ZIP as the primary durable download. Retain
  Portable as a compatibility option, and do not drop existing Windows or Android
  release gates. This is a pending implementation requirement, not evidence that
  Fast Start auto-update or a new release already exists. Do not release an old
  Fast Start build as the current 3.0.0 build or label unverified QA as public.

## In-app update release policy — owner request 2026-12-05

- **Standing owner instruction (PC/Android, including Cloud continuations):** after
  completing an authorized game fix or feature, run the required tests, build both
  native platforms from the same release commit, and publish through the signed
  in-app update channel. This release work is part of the task; a source push or
  temporary Actions artifact alone does not complete a game-change request. Do
  not ask the owner to repeat this instruction in each chat. Follow any later
  explicit instruction to keep a change draft/test-only or defer publication.
- This default applies to completed player-facing game changes, not documentation,
  research, unfinished work or diagnostic-only commits. Do not bump/rebuild/release
  the game solely to record this policy. It authorizes the existing Beta native
  update channel, not a main merge, production-hosting promotion or a new channel.
- Before each release, read docs/CLOUD_HANDOFF.md and docs/APP_UPDATES.md, inspect
  the current signed feed/highest published build and refresh the verified Web
  rollback pin. After all mandatory gates pass, activate the signed feed and
  independently verify its signature, release commit and PC/APK asset hashes.
  Report immutable download links, CI evidence and remaining physical-device
  limits, then update the handoff. If a mandatory check fails, fix it and retry;
  leave the previous feed active and report any unresolved blocker accurately.
- Current supported native family: LAN portable PC and permanent FULL LAN APK.
  Existing old binaries require ONE install-over bootstrap; never claim an old
  binary can acquire an updater without that first update. Android's system
  installer confirmation is required; do not bypass it, request root or uninstall.
- Keep the APK signing identity above forever. The independent update-feed P-256
  PUBLIC verification key in config/update-channel.json is also permanent. Private
  update key stays outside Git and in PKMSVV_UPDATE_SIGNING_KEY Actions Secret.
  It is not an Android replacement key. Never log/commit/export either private key.
- Every PLAYER release increments config/android-release-build.json AND the build
  in config/update-channel.json, above all previous releases. Keep app ID, userData,
  origin/save keys and native installer signer. Do not lower published build IDs;
  rollback content must be repackaged as a higher build.
- Use [deploy-beta-en] [package-controller] [app-update] in the release commit.
  Preserve full native/browser/package/live gates, then stage immutable GitHub
  prerelease assets. The live signed feed on branch updates/beta.json activates
  ONLY after android_update_install_qa passes actual native system installation.
  Never turn off/skip the emulator test to force publication.
- updates is a feed/data branch, not a development branch. Future agents edit
  game source on the active Web branch. Main and production hosting stay separate.
- PC downloads verified bytes and atomically replaces its portable EXE on normal
  quit, retaining .pkmsvv-backup. Native APK downloads use private cache and verify
  feed signature, APK hash/size/package/version AND pinned APK certificate before
  invoking the OS installer. No arbitrary URL/filepath/execute IPC.
- QA OLD-CLIENT APK is a disposable emulator fixture, NEVER a player download.
  Deliver only PKMSVV-Android-FULL-LAN-SIGNED-UPDATE or the verified immutable
  release APK. Keep updater preference/storage separate from gameplay saves.

- Keep update wire schema 1, product PKMSVV-FULL-LAN, beta channel, feed URL and
  public verification key backward compatible with installed clients. Publishing
  an incompatible format or silently replacing the key strands existing installs.

## Community Windows compatibility gate — owner request 2026-12-11
The public community PC baseline is exactly Build 3000017, commit c46d53f21566e23c1d24f5c37170d7daa0b0c023. Pin the original published Fast Start ZIP identity in config/windows-community-update-baseline.json. Do NOT replace this baseline with a synthetic lower marker or only the immediately preceding build. Every release must pass windows_community_update_qa before activate_app_update: extract the actual historical package, use its original ASAR updater and pinned key to verify the staged production-signed manifest and download the actual immutable ZIP, then boot the original Electron client with the verified staged update, close normally, verify the pointer/retained previous version, boot the new binary and verify real save persistence and main-process updater availability. Keep the Android install-over and every existing signature/hash/identity gate. No Web failure may block otherwise verified native release. Independently test the old client's unmodified live auto path; distinguish staging compatibility from live discovery. Never report old community auto-update fixed solely because CI built an APK or ZIP. If an already installed broken updater cannot discover the fix, provide one safe manual bootstrap (export save, extract full ZIP separately, keep AppData); no uninstall or trust bypass.

## Confirmed legacy Windows ASAR bug — 2026-12-11
Build 17 live diagnostic run 48609787641 reproduced the original unsupported-install error. Real Electron fs.lstatSync(app.asar) returns directory=true while original-fs returns file=true; historical detector rejects an otherwise correct install. Build 36 gate run 48606699978 correctly blocked activation: old client could not restore staged Fast Start update through its native IPC. Do not claim retroactive auto-update is possible from the unchanged affected binary. The one-time supported bridge is the verified fresh Fast Start ZIP extracted into a separate folder with the same AppData, leaving old installation intact. The mandatory gate must retain exact historical download, reproduce the old defect, validate the original permanent signature and actual signed update asset using old ASAR core, then verify the real signed fresh bootstrap, old profile preserved, and actual packaged new Electron physical installation detection plus main-process scheduler. Never fake historical automatic installation. Keep all existing Windows signed directory install/launcher and Android install gates. Once first fixed public release is verified, pin that actual fixed release as an additional future automatic-upgrade baseline; retain Build 17 recovery coverage.

## Chapter 9 — owner expansion 2026-12-11
Visible chapter name is Sức Mạnh Đặc Biệt / Special Power Awakening. After Chapter 7 Arena story and first Champion unlock, one genuine successful activation of any of Mega, Dynamax, Gigantamax, Z-Power or Terastal by the local owned compatible Pokémon completes the chapter; obtaining/equipping an item alone does not. Keep internal pkmsvvChapter9MegaDone/Seen/Pending and purple ticket slot 6, grandfather previously completed saves and do not replay/reaward. Hook actual successful activation only, exclude invalid/guest/AI/remote actor and preview-only Mega. Maintain all native item, art, type, energy and battle restrictions. Update Chapter 8/9 story and Memories hint; existing story art is reused. Chapter 10 unchanged.

## Local AI match speed — owner 2026-12-11
Override old competitive-mode speed exclusions ONLY for local AI matches. Offer optional 1x/1.5x toggle (same G/RB/HUD controls) in Explore, local Arena 1v1/Champion/Sky, local Legendary Raid, Survival, both Berry rescues, Fossil, Battle Royale and Egg Rush when all other members are verified bots and the local player owns the room. Human PvP, LAN/remote Raid, any second human, ambiguous membership or non-host always 1x. Preserve speed across same-match choices and Explore Rift transitions; reset on match/scope change. Native authorized battleSpeed shares the simulation dt, does not use debugSpeed/tamper bypass; clean() allows only measured authorized extra simulated time. Rewards, odds, XP, cooldown and objective time units stay unchanged. Test actual compiled modes and keep release gates.

## Save import and independent Giftcode — 2026-12-11
Keep Giftcode as its own menu modal, never mount a Giftcode panel inside Backup & Restore. Update-gift notice must open and prefill the new modal, including keyboard/controller focus. A valid legacy JSON with no Giftcode metadata must remain importable even when the local destination already generated a personal gift ID but has no claims. For confirmed explicit same-lineage restores, retain actual existing non-conflicting gift receipts and ID without crediting any gift amounts again. Reject conflicting IDs, malformed receipts, or missing claimed receipts from another lineage. Strict normal merge/transaction/claim/raid checks stay intact. Preserve original save and pre-import backups. QA uses synthetic profiles; never publish community members' uploaded saves or personal receipt data. Build 40 retains Build 39 changes.

## Explicit independent save replacement (2026-12-11)
Support deliberate import of a different offline profile, not only fresh/private storage. Distinct original creation timestamps with no shared gift ID indicate separate lineages. Require explicit confirmation, exact persisted-current recheck, validate incoming receipts, replace entire save without cross-lineage merging. Preserve outgoing save and prior import archive for download; reset automatic recovery baseline to imported profile. Refuse stale own-lineage receipts against retained archive. Same-profile and normal transaction/recovery safety remain. No real player data in QA.

## Egg hatch reveal and batch hatch (2026-12-11)
Permanent recruitment eggs only. Persist real existing rewards once before reveal; batch reuses single hatch validation, isolates blocked eggs, preserves unready progress, and commits successful results atomically. No rerolls, no presentation-side grants. Local egg and Pokemon Idle art, gentle rock/glow/crack/reveal, actual names/rarity/Shiny and all results. Skip shows results, Done closes. Enter/Space/Esc/Backspace, mapped controller confirm/back and touch through modal navigation; held keys cannot repeat-close, reduced motion gets summary directly. Test portrait/landscape, partial success, rollback, sprite and reload. No rate or eligibility changes.

## Raid award collection and discovery (2026-12-11)
A successful Raid Normal/Shiny award is a direct grant to PokéBox, not a requirement to pull Gacha. A validated owned Raid award receipt unlocks Pokédex and ordinary Recruitment; never fabricate Explore defeats, count practice, coin-only clears or unsuccessful Shiny hunts as awards. If the individual Box is migrated, materialize the missing protected awarded form in the same transactional grant. Existing migrated profiles with valid award receipts and missing protected Normal/Shiny forms must be repaired idempotently at safe menu/PC entry using existing stable legacy individual identity and saved traits; do not re-award currencies or duplicate existing copies. Preserve original receipts, Rank, selections and other progress. Add an explicit direct-award location explanation to result UI. Test all expanded Raid normal/Shiny grants, old missing-copy repair, actual Dex/Gacha pool, persistence and no invented defeats. Build46 is the verified prior release and Android version baseline.


## Build 48 — Raid reward policy supersedes Build 47 (2026-12-11)
Normal Raid first victory unlocks Pokédex and Recruitment only; no Normal individual. A genuine defeated Shiny encounter grants a Shiny directly, including an unowned species, without a second roll. Keep existing 15-clear hunt guarantee, coins and incubation KO. Preserve actual historical grants. New normal receipts carry immutable unlockOnly:true, protected by strict Guardian/merge. Never repair an unlock-only receipt into a Normal individual. First-Shiny species ownership metadata is not a second individual; migrate legacy Box before grant using a verified backup. Do not downgrade a save with the new ledger marker. Egg Rush credits actual defeat counts to active eggs after validated terminal settlement; measured authorized extra time for locked local AI-only rooms, not human sessions. Show credited progress in results. Forget picker supports arrows/D-pad, mapped confirm/back, paging, and existing shortcuts; retain live WASD/left-stick movement. Build 47 Android fixture failed before installation; verify actual persisted fixture save, retry only via normal reload. All release gates remain mandatory. Build 46 is prior public native baseline; Build 47 verified Beta rollback.

## Build 49 — Gen 5–9 Raid roster and Pause navigation
Keep the twelve existing bosses and add thirteen verified pinned-upstream species: 643,644,646,716,717,718,791,792,800,888,889,890,1024. Both Normal/Shiny metadata and all seven native animation sheets per variant exist at pinned commit 11fe868c640b62ac37beacc222e056bc4d9ec892. Koraidon (1007) lacks Shiny metadata; Miraidon (1008) lacks species and sprite metadata, so neither enters the enabled pool. All 25 use the same authoritative random pool, reward/Guardian/merge allowlists, existing three phase combat and telegraphed zone/beam engine; 26 new signature combinations, no unverified sprite substitutes. Preserve 5% Shiny rate, per-species guarantee, unlock-only Normal and direct Shiny reward, previous receipts and all native release gates. Pause screen is a shared navigation root: arrows/WASD, Tab and mapped D-pad/stick select, Enter/A activate, Escape/B invokes native resume; Settings or other overlays take priority. Build48 compile was blocked by transient Mega atlas download, retry validated source with bounded timeout, never bypass image verification. Build49 retains released Android baseline 46 and verified Web Beta rollback 47. Do not claim actual live QA until complete.


## Build 50 — complete the original 27 Raid bosses
Build 49's expanded roster native browser test passed all 25 species. Its combined Forget/Pause browser test failed only at opening the Pause fixture, after Forget assertions passed. Keep actual native pause and input checks; open the fixture via the real togglePause method after reaching playing state. Koraidon #1007 uses a custom deterministic black/gray/red/gold palette swap from pinned normal art; preserve identical alpha, all frames/directions, duration, anchors and original Normal assets. Miraidon #1008 already exists via Roster59; preserve national ID and stats; replace its 5-action sheets with authentic PMDCollab Low Power Normal/Shiny seven-action sheets pinned by exact commit and blob hashes. Retain contributor credit and CC BY-NC 4.0; disclose palette adaptation, and do not claim Ultimate Mode. Build-time validate exact dimensions, eight nonempty directions, source hashes and independent variants; never use unverified substitutes. Keep all existing roster tests for other 58 imports and exact original species data. Add both to shared Raid resolver, reward ledgers, Guardian/merge, LAN and combat profiles. Normal unlock-only, Shiny direct, 5% and guarantee unchanged. 27 bosses / 54 variants. Build 46 previous public native; Build 47 verified Beta rollback. All integrated/native release and save-safety gates remain mandatory.


## Build 51 — recover immutable reviewed winter art
Build 50 passed Gen9 sprite creation/import (21 sheets), but the external winter Snorlax PNG no longer matches the frozen manifest. Recover all 69 usable winter images from exact native-green Build47 verified Beta archive 16527667689; authenticate artifact/run/commit/digest, verify each original frozen SHA-256, length and geometry, copy only PNGs into ephemeral cache. Never accept new upstream bytes or weaken validation. Original source permission and release rules unchanged. Fix Web build-info Raid roster count to 27. Android prior baseline remains 46. No new gameplay changes; all integrated tests and real updater gates still required.


## Build 52 — Pause Escape isolation
Build51 recovered 69 exact frozen winter PNGs, compiled and passed all expanded Raid browser tests (27 catalog, 50 expanded Normal/Shiny cases plus existing Mewtwo/Rayquaza). Combined Forget/Pause failed only after third Pause open, Escape changed state to ui. Route Pause-owned Escape at the native input module's first capture listener, explicitly invoke Resume once, consume paired keyup/repeats and remove stale Escape taps; never route Pause Back to generic quit. Preserve real foreground dialog ownership and actual gameplay input. Regression focuses Quit and holds/repeats Escape, asserts exactly one Resume and zero Quit clicks while state stays playing. Keep all other features and release gates unchanged. Candidate Build52; no release until verified.


## Build 53 — package inventory sync after green Build52 gameplay
Build52 passed the actual Forget/Pause regression (FORGET_PUBLIC_MOUSE_KEY_PAD_PAUSE_PASS), expanded Raid and every gameplay gate. Its package validation failed on stale fixed count 168 vs actual 378. Use a shared authoritative Raid inventory module for release package and Web metadata: require valid unique national IDs, exactly seven distinct actions, both variants and unique paths, continue checking every file and SHA-256 plus same-run native digest, full-tree limits and native package parity. Add early regression for 27 bosses, 54 variants, 378 paths including both Gen9 additions. Sync old result UI count. Keep all release gates and prior public Build46 baseline. No gameplay expansion.


## Build 53 — signed native release active, exact Web-only promotion
Build53 run 48839511586 passed native 90/90, both packages, Android install-over and real old Windows client, and activated signed feed 3000053. Beta stopped before upload on intentional Miraidon art replacement. Retry only Web from exact immutable native-green artifact 16553908881 (archive SHA256 205228ec5e75fc3b1b0e2bfa9e94eaec15dff1c0fc4496592fad26692d435a60; app SHA256 cbb92b8fdbff4b28f96b77a7862767ac9ee054c75150b5b7551510e63dfbebf9). Compare ten old pinned Miraidon sprite blobs against prior manifest and all fourteen new exact Low Power blobs against SpriteCollab manifest. All other retained art must remain unchanged except the previously approved story image. Reuse complete original Beta/public smoke, save migration, rollback and feed signature gates. Do not rebuild or republish native, bump version, or alter gameplay. Source commit remains 3ff922793e90e49349166215630ce3a7b52b954b. Web promotion is not complete until both jobs PASS.


Web-only Build53 retry: run 48849548394 verified both immutable archives and the signed active feed but stopped before upload because a block-local `rel` shadowed the recursive traversal parameter. Rename the inner variable. Verified the corrected exact art-policy branch using synthetic file/hash fixtures for the old-to-new Miraidon upgrade, unrelated art mutation rejection, and already-upgraded baseline; actual artifact hash checks remain in CI. Keep Build53 unchanged. Require the exact two-commit ancestry and unchanged four-file promotion scope.


## Build 54 — owner-approved Raid HP x2
Baseline Build53: native source run 48839511586, exact artifact 16553908881, verified Beta and public Web promotion run 48853403151. Double only base HP for all 27 Normal/Shiny Legendary Raid bosses, preserve damage, speed, 8-minute timer, 65/30% phase floors, party scaling, rewards, sprite data and saves. Native and LAN tests assert doubled HP; standalone baseline comparison verifies all 54 variants and party scaling. Use exact published Build53 archive as the rollback baseline, verify its original native/package/activation job success AND separate Web-only promotion success, compare live bytes before overwriting; never fall back to an unrecognized live version. Android version code 3000054, prior 3000053; keep signed update workflow and independent native activation. Do not add Christmas features or host migration without separate approval.


## December skill + costume expansion — owner requested finish before public
Keep the Raid HP multiplier exactly 2 relative to Build53 (not 4). Owner requested only the new skins and skills, no new event, boxes, banners or Prestige. Hold public rollout until the skill catalog is fully verified and implemented; current public/native signed baseline remains Build53. A push with [hold-skill-release] supersedes the pending Build54 release workflow via its existing branch concurrency and skips native publish jobs. The new read-only catalog workflow uses 176 exact unique IDs extracted from the pinned 103-move source plus nine existing stage files (no execution), compares a uniquely identified static public catalog against the announced 442 count, reports ambiguous/incomplete tables and explicit costume asset references only, checks upstream version stability, and never installs assets, executes remote code, changes gameplay, or deploys. Do not claim all 266 missing skills are available or verified until actual catalog evidence; preserve previous moves, auto-skill, owner restrictions and mode authority. Require native five-level ladders, VFX, English skill names, Vietnamese UI, save/backward compatibility and real combat/controller/network QA before publishing. Separate build number and signed update only after all gates pass.


December source audit run 48858151786 passed its synthetic parser QA and verified public version 84b097fab5 at 2026-12-11T19:09:31.152Z with stable bundle SHA256 c7c4c6188c78a38bc3cffe7fba2d6a0d6d4a3715fc394aa73cf4137b5b9d5d05. No strict literal catalog or skin path was found: this is a data-access blocker, not an integration PASS. Extend only the read-only audit with bounded static structure diagnostics, explicit literal row/ID leads and same-origin public catalog page references. Preserve strict complete-catalog rule and hold public rollout. No deobfuscation, generated code execution, credential use, asset import or guessed move stats. Source provenance and redistribution permission must be reviewed before implementing new assets.


December audit run 48859316429 succeeded: official English Moves page title declares 442 attacks; public version 84b097fab5 stable; all 176 old IDs occur as literals, a 442-entry candidate array contains 397 readable IDs (160 baseline overlaps), and the split literal diagnostics identify 330 nonconflicting move rows (127 existing, 203 additional leads). None of these counts alone is an import-ready registry. Add DOM-based catalog identity cross-check using the official linked /en/moves/ page and retain numerical facts/ownership uncertainty for the actual review. Do not execute/deobfuscate remote client code, import unknown effects or distribute assets without review. Hold remains active.


## December Wave 1 — actual add-only skill implementation, QA not public
Audit 48861628615: official 442 visible rows (173 baseline display slugs; some aliases), 442-slot declaration with 397 readable IDs, 203 new literal rows, 180 declaration-corroborated. Keep header out of HTML catalog. Wave1 adds 15 reviewed existing-family profiles from job 150253783297 with exact factual numbers, owner lists, provisional physical/special classification cross-checked by next audit, original bilingual descriptions and existing-style five-rank ladders. No new engine families or fabricated effects. Real native registry is 176+15=191 only when explicit PKMSVV_DECEMBER_MOVES_QA=1 is used; retain baseline preflight, preserve prior IDs and existing pool, hide new IDs from competitive/co-op/Raid learning. No TM/save changes or release flag. Separate workflow checks isolated unit registrar and exact verified Build53 compiled runtime via local injection of our own generated definitions. This does NOT prove combat, complete build, all 442 skills or public readiness. Require public page category/ownership verification, actual battle and compile QA, and full release gates before integration into live builds. HP x2 unchanged. No new event.


## December waves 1–2 — 60 add-only profiles
Owner requests close upstream behavior rather than invented balance. Source audit 48865694785 verified all 15 wave1 profiles and categories, official 442 rows and 203 corroborated literal leads. Native unit registration passed; browser test was blocked solely by CSP inline script. Use a disposable same-origin external QA script on the SHA256-verified Build53 local archive, never disable CSP. Add wave2 45 exact base numeric profiles and owner lists from audit job 150268246777 and official display names. Combined QA registry expects 236 moves, 60 new; wave2 physical/special classification requires official-page confirmation and any mismatch fails the audit. Upgrade ladders retain existing SVV family conventions (not a claim of exact new upstream progression); compatible real native engine families only. Fixed-step actual Explore player/enemy combat test requires cast and HP damage on all 60, positive cooldown; no fabricated damage, no public deployment or signed feed changes. Still QA-only, no TM or skin import. Public remains Build53, Raid x2 in pending Build54 source. New effects and network tests remain required.
