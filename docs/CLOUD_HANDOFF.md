# Co-op 2.0 · Internal test branch only (2026-12-12)

Branch `feature/coop2-simple-20261212` starts at public Build 54, `9daaa4b514e74510dc9c776cd3e3b22971ae4c27`. Read [architecture and offline limits](COOP2_SIMPLE_MULTIPLAYER.md) and [QA and device checklist](COOP2_QA.md) first. Code entry is primary. A LAN directory is required for six digits. Do not publish packages, deploy, activate auto-update, change app identity or modify 3DS. Earlier milestones below are historical.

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

## Candidate 3000012 — remove client donations (2026-12-07)

Owner explicitly requests all client donations removed across all languages. Candidate removes bank/PayPal/QR and upstream Ko-fi UI/result solicitation, retains credits and gameplay. Legacy donate route redirects to About; controller and compiled tests now require absence. CI #47 (47743725850) failed native French Shop due to Reforge Prism strings incorrectly treating non-English languages as Vietnamese; corrected display-only translations. No weakened save/package/signature or deployment gates. Build 3000012 supersedes 3000011, not verified live. No main merge/3DS changes.

## Candidate 3000011 — finish public multi-platform release (2026-12-07)

Owner requests final build for PC/Android/Web and preparation for public.
Carry 3000010 QoL and GUI launcher repair unchanged, no 3DS/main changes.
CI #44 public Web failed before upload in OLD production fixture reload:
13679 rather than 13579. Inspected pinned upstream js/data/achievements.js
(own1 goal 1, reward coins 100), js/systems/progress.js (checkAch adds dated
ach receipt and grants reward) and js/ui/menu.js (calls checkAch on menu open).
This matches the observed +100; actual old runtime remains to be verified.
The corrected synthetic seed settles own1 via the real old runtime, requires
the definition/reward and exact first or already-earned delta, asserts repeated
checkAch is idempotent, commits fixed 13579 and 17/2 tickets, and checks
wallet/starter/ownership/sentinel AND own1 receipt on two old reloads.
Candidate and post-deploy same-origin reload retain exact same expected state.
No edited gameplay reward logic, fabricated receipt, permissive amount or
bypassed guard. Run still must pass old fixture, candidate, actual production
bytes/receipt and Wi-Fi QA, with rollback as before. Actual old-worker/PWA
offline caching and physical devices not certified.
Use [publish-production-web] for this owner-authorized final candidate.
3000010 native QA reported failure in Offline language packs, native Settings and controller selection regressions. Its QoL labels were absent in all five extra dictionaries: confirmed 13 new labels missing. Add curated translations and exact pack SHA/entry counts, verified every new CJK ideograph already occurs in the previous glyph-covered pack, retain existing licensed font bytes. Fossil item names remain canonical English outside VI; new map hint uses the existing {name} placeholder. Do not claim the old log's specific cause until available. Preserve all QA gates. Live native feed 3000008,
Beta rollback verified artifact 16007173688 from CI #44; no new live claims
until all gates actually pass.

## Candidate 3000010 — collection/fossil QoL and FAST test repair (2026-12-07)

Owner approved only PokéBox sorting/remembered filters and fossil restoration
UI, declined additional Pokémon protection/lock. Source changes confined to
Box view preferences/sorting and fossil read-only list/filter/count/hint/progress;
existing favorite protection, Rank, team, restoration/drop/reward logic intact.
Real acquisition dates from owned/shiny entries, undated regional/legacy records
sort last by Dex, no new gameplay save fields. Profile-local UI preferences only.
Compiled browser gate covers three viewports, favorite/date sorting, page/focus/
scroll restore, tab/reset, no save mutation, correct fossil region/status filters,
locked machine, unknown ingredient names, native actual two-fragment restoration.
CI #45 47699190496: GUI launcher actually compiled (293888 bytes), ZIP created;
native and Android passed, Windows failed in test assertions due to 8.3 short
path alias vs canonical path and shadowed hash const temporal dead zone. Fix
both tests using native realpath and shared hash/inventory helpers, not weaker
assertions or skipped tests. No build 3000009 feed activation or Beta promotion.
3000010 carries the real launcher, full QA and existing signed update gates.
Verified previous published feed 3000008; rollback remains #44 artifact 16007173688.
Public production Web old-save seed coin discrepancy remains unresolved; no
production deploy this QoL build, no 3DS branch edits. Physical QA pending.

## Build 3000009 candidate — owner correction: PC FAST must launch EXE (2026-12-07)

Build 3000008 was published successfully in CI #44 (47695203114). Native,
Windows/Android package jobs, Web Beta, signed update stage, actual emulator
install-over and feed activation all passed; feed 3000008, commit a0bb5c77.
Public Web failed before upload in old-profile seed QA: old production returned
13679 instead of 13579 coins. Production untouched, not solved by this launcher
change. Do not bypass public save verification or advertise Web production as
updated. Separate production investigation remains pending.

Owner rejected root START-PKMSVV.cmd. Implement small C# GUI launcher with
build/icon.ico using built-in Windows .NET Framework compiler. Fresh ZIP root
is Pokemon Chuyen Sinh.exe + GameData only; opens current version directly.
Maintain original FAST v1 updater archive root in separate update-only ZIP for
already installed 3000008 clients. Both archives contain identical app bytes,
including the small launcher in the signed app folder. Legacy game boot creates
root EXE after update, preserves scripts/shortcuts, does not overwrite existing
user files. Fresh archive and update-only archive separately signed in metadata;
old clients select only windowsFast. No Android/gameplay changes or save moves.
Native Windows gate adds fresh ZIP extraction/GUI subsystem/icon/exact app
comparison, actual launcher probe and pointer switching in both layouts, and
post-update creation of legacy root EXE. Windows compiler/physical QA pending.
Retain all existing release gates, bump 3000009 previousVersionCode=3000008,
rollback pin exact verified #44 Beta artifact 16007173688. Public production
promotion intentionally not triggered until old-profile QA issue is diagnosed.
No main or 3DS changes.

## Candidate build 3000008 — Rift balance clarification, 2026-12-07

Owner wants only a light undiscovered preference with real hunting difficulty,
and map Gen strictly respected. Reduce per-species undiscovered weight from
4 to 1.5, after rolling the unchanged 75% Rare / 25% Epic tier. Keep discovered
species in the pool; all discovered means uniform random. No new pity, guaranteed
new species, changing tier odds, or cross-Gen selection. Missing tier is a
technical roster/art failure safety fallback ONLY, not a normal scarcity mechanic.
Native CI #43 (47693585608, native job 146221381914) passed actual game QA:
all nine Gen rosters have both tiers, 18 native Rare/Epic bosses, actual defeat
unlocked Dex 148 for Recruitment, Legendary ledger unchanged and Rift victory
confirmed. Existing new regression tests assert the 1.5x weight, exact 1500/10500
undiscovered count with 1 of 10 species locked, fully discovered uniformity and
unchanged tier thresholds. Carry all build 3000007 fixes, native/package/update/
Beta and authorized public Web gates into 3000008. Previous signed feed 3000003;
prior CI #43 was still packaging at inspection and is superseded by this push.
Keep the actual verified #42 Beta rollback pin, no save/3DS changes.
Physical hardware and final publishing remain pending.

## Candidate build 3000007 — owner Rift regression, 2026-12-07

Owner reports Khe nứt reverted to mixed generations and old Legendary rules.
Confirmed source causes: the pinned native Rift.start independently chose
p.leg across G.DEX, the QuickRegion constructor/live manager exempted the
native Rift Legendary, and Co-op recovery required a Legendary species.
The generic encounter rarity test did not exercise this real native selector.
Fix: choose tier (75% Rare, 25% Epic) then local canonical Gen/sprite-backed
eligible species before cfg broadcast; retain identity through construction,
manager and recovery, keep legacy e.legend combat/reward role without
polluting the Legendary achievement ledger. No cross-Gen or Legendary fallback.
Sky and unscoped Survival/Co-op use mixed eligible catalogue. Existing Shiny,
timing, boss role, defeat unlock, Bond and egg rewards preserved.
Source logic exercised 9,000 deterministic fixture rolls and pinned source
patch syntax; new native compiled browser gate covers 18 actual boss spawns,
loss/return, native kill and Recruitment unlock. Physical QA pending.
Run 47650294777 (#42) succeeded native/packages/Beta/stage but Android
install-over was cancelled and feed activation/public Web skipped. The
3000006 immutable release assets already exist; do not reuse their build ID.
Feed remains 3000003 at inspection. Pin actual green Beta artifact from #42
(15988252526, sha256:5340f60af6580ffa2f52c221ac4da401eef7d3a2e47004f0b2042fd49e80a162).
Build 3000007 carries forward the owner's explicit pending public-release
authorization, all native/controller/FAST/Android/Beta gates and production
save/rollback checks; no merge to main or native 3DS changes. Update physical
clients to the same build before mixed Co-op verification.

## Build 3000006 — CI #40 follow-up / production authorization, 2026-12-06

Run 47648935894 failed the new compiled-game square Recruitment geometry
test (timeout). Inspection found the LAN shared site manifest copied the
Recruitment JS but omitted pkmsvv-recruitment-qa.css: the source fix did not
reach the compiled game. Restore stylesheet linkage in prepare-lan.cjs,
retain the original geometry assertion and add linkage assertion plus failure
geometry/screenshots. Increase specificity against old fixed-width Gacha
card styling. No changes to purchase logic or release gates. Build 3000006
is still unpublished; the signed live feed was 3000003 at inspection.

Owner now explicitly authorizes public Web promotion for this release after
native packages, signed update install-over/activation and verified Beta
succeed. This is a one-release exception, not a standing permission for
production deploys. Keep main and 3DS separate, preserve public Web origin,
existing saves, credits and license notices; third-party asset permissions
remain unverified independently. No silent physical-device success claim.

## Candidate — repeat controller actions and square Recruitment, build 3000006 (QA pending), 2026-12-06

Owner's physical-controller feedback: after each Recruitment roll or Rank /
individual upgrade, focus jumps back to the top, requiring repeated D-pad
navigation; RG Cube 1:1 Recruitment clips horizontally. Shared modal navigation
now remembers the exact action and Pokémon / machine identity through rerender
and result dismissal, restores scroll and focus only, and falls back to a
non-purchase tab/back control if depleted or maxed. No automatic purchase or
change to ticket/coin/duplicate costs, save format, rewards or input remapping.
Normal and regional Rank, legacy Rank panel, individual upgrade rows and
special-power purchase buttons have stable identities. Square Recruitment uses
full available width with vertical scrolling, wrapping tabs/actions, scaled
art and bounded results. No changes to 3DS or production Web.
New release gate exercises actual compiled game with synthetic Gamepad API
edges: repeated ×10 ticket purchases, ordinary/regional Rank and individual
upgrades, square sizes 720/480/360, near-square and special-power layout.
Physical device verification pending. Preserve all prior FAST, APK install-over,
Web Beta, gameplay and controller gates. Build 3000006 supersedes unpublished
3000005 (CI #39 was in progress), with previousVersionCode=3000003 from the
live feed. Keep the Beta-only release scope; no production Web promotion.

## CI #38 packaging follow-up — build 3000005, 2026-12-06

Run 47645794204 passed native engine QA. Android-root browser QA passed all
seven near-square layouts and real RTC mixed-origin pairing in both directions
(Web/Android-root browser contexts on one runner, not separate physical devices).
Windows actual packaged Electron Host/Join entry passed. FAST ZIP creation and
signed fixture installation, updated Electron/controller/LAN smoke and retained
prior version passed. The release remained blocked by two packaging failures:
Android MainActivity declared onResume protected although BridgeActivity declares
it public, and the first Windows FAST regression failed its temporary directory
cleanup hook (EBUSY after asynchronous disposable EXE launch).
This follow-up makes the generated override public and asserts its access level;
mandatory Windows fixture deletion now uses bounded retries for transient locks,
without skipping security, restart or cleanup assertions. Build number remains
3000005, never released; feed remains 3000003. Run full CI including native APK
install-over, signed activation, and Web Beta deployment. The owner requests
Web Beta testing before any production Web deployment; no production promotion
without explicit owner approval. RG Cube fullscreen and separate-device crossplay
remain pending hands-on confirmation.

## CI #37 follow-up — build 3000005, 2026-12-06

Run 47643966505 reached the native regression gates but failed one stale
source assertion in tests/lan-startup.test.cjs: the launcher now specifies
fullscreen:!smokeTest, and the old regex demanded two adjacent fields.
Keep the original native window and no-browser checks, explicitly assert
fullscreen for player launches and hidden windowed smoke tests. No production
code changes or waived gates in this follow-up. Build 3000005 has never been
published; signed feed still reports 3000003. Re-run the full authorized
Beta/PC FAST/Portable/APK workflow on the new commit. Actual package and
mixed-device verification still pending; no physical-device claim.

## Candidate — physical Co-op / native fullscreen corrections, build 3000005 (QA pending) — 2026-12-06

Owner's actual build 3000003 report: PC Host/Join cannot enter, Android↔Android
works, Android↔Web fails, RG Cube near-square menu breaks on immersive resize.
Source inspection confirmed that the shared standalone engine directed native
Electron to /ai/game/, which its trusted route allowlist rejects. New candidate
uses /game/ for PC, /index.html for APK, /ai/game/ for Web, retains guide and
existing room mode. Android/Web exact physical failure is not yet reproduced.
The compatibility option exports the existing J/plain PKMWIFI1 code; optional
user-provided private IPv4 adds a literal host candidate alongside mDNS for
the data channel only. It is a fallback, not a guaranteed physical network fix.

Native PC defaults to fullscreen, native APK uses one insets strategy and
reapplies on resume/focus. No native fullscreen toggle; Web retains recovery.
Near-square UI keeps two scrollable columns across orientation/size changes,
with measured toolbar/footer reservation and all original controls. User
requested no windowed toggle. Compact toolbar may wrap to preserve controls.
No change to game state, saves, rewards, network authority, keys or 3DS.
New required gates: real packaged Electron Host/Join button test, private-IP
fallback units, actual APK-root and Web browser mixed handshake both ways,
seven near-square resize profiles, and native emulator fullscreen policy.
These are not yet verified by this candidate's CI or on user's RG Cube.

Build 3000005 supersedes the in-progress Fast Start 3000004 candidate on this
branch, retaining all FAST updater work and mandatory release gates. The live
signed feed remains 3000003 at authoring, previousVersionCode=3000003. No
published build ID is reused. Rollback remains verified run 47550050239 and
artifact 15945138758. Promote only after all checks and signed activation.

## Candidate — signed Fast Start directory updater / build 3000004 — 2026-12-06 (QA pending)

Implementation candidate on the active Web/PC/Android branch. Existing live
build 3000003 remains authoritative until CI and signed feed activation succeed.
Windows primary package is now designed as Fast Start ZIP: extract once, start
via START-PKMSVV.cmd. The signed schema-1 feed keeps the existing windows EXE
and android APK fields and adds optional windowsFast (fast-start-v1 ZIP).
Fast Start selects that field only; legacy clients still receive EXE/APK.
The new version is extracted into a fresh managed version directory after
verifying size/hash/signature, bounded ZIP paths and app identity. The small
current.txt pointer is atomically replaced, previous.txt and the previous
directory are retained. Normal quit stays closed; explicit Apply relaunches.
Old directories remain until manually cleaned after verifying the new build.
UserData, LAN origin, keys, signer, gameplay, and 3DS branch remain unchanged.

Required Windows gate: old EXE tests, Fast Start layout/protocol tests, native
PowerShell traversal/link/tamper refusal and restart fixture, actual signed
release ZIP extraction from a disposable lower-marker/config fixture, exact
installed file comparison, and real updated Electron controller/Host/Join
smoke. The lower-marker fixture is NOT a historical player binary; the restart
unit uses a disposable Windows executable. Physical gamepad/cross-device
and actual end-user update tests remain separate. Never call this released
before the retained native/PC/Android/live Web gates and signed activation pass.
New release config 3000004, previousVersionCode 3000003; Web rollback refreshed
to verified 47550050239/15945138758. Same-commit durable ZIP/EXE/APK will be
published by the existing CI gates, not by overwriting the old release.

## Owner decision — default Windows Fast Start — 2026-12-06 (implementation pending)

The owner reports slow startup with the single-file Portable EXE and explicitly
requests Fast Start ZIP as the default Windows distribution. The historical
Fast Start preference is reaffirmed. See AGENTS.md: "PC Fast Start default
delivery". The current 3000003 release and signed feed remain unchanged; only
the Portable EXE and signed APK are published. The green Windows smoke used
win-unpacked, but the release workflow uploaded only the portable EXE. Native
updater currently depends on PORTABLE_EXECUTABLE_FILE, so merely zipping the
unpacked directory does not provide a working Auto Update migration.
Next implementation: publish same-commit verified Fast Start ZIP, add a safe
signed directory update path without stranding existing Portable clients, and
retain all PC/Android/Web release gates. Do not claim this is complete until
the real Windows Fast Start update and release are verified.

## VERIFIED current release — square HUD / contextual Co-op — 2026-12-06

This section supersedes older release states below. Build/versionCode 3000003,
shared game 3.0.0, code commit e4733b11a246753442991078eef89f902824743a on
fix/raid-ai-lobby-20261204. Run 47550050239 completed SUCCESS: retained full native
suite, same-commit Windows/APK, actual packaged EXE controller/LAN smoke, Beta
promotion/live checks, native Android system installation and signed feed activation.
No test was skipped/disabled; no main merge or production-hosting promotion.

- [Web Beta](https://beta.pkmsvv-web.pages.dev/game/)
- [PC EXE](https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-3000003-e4733b11a246/PKMSVV-LAN-3.0.0-Windows-x64.exe)
- [Signed APK](https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-3000003-e4733b11a246/PKMSVV-3.0.0-Android-FULL-LAN-UPDATE.apk)
- [Release](https://github.com/votrivalley/PKMSVV/releases/tag/pkmsvv-beta-3000003-e4733b11a246)
- [CI](https://github.com/votrivalley/PKMSVV/actions/runs/47550050239)
- [Native install proof](https://github.com/votrivalley/PKMSVV/actions/runs/47550050239/artifacts/15946396989)

Final owner choices:
- Remove the old author's Ko-fi prompt ONLY from match results. Keep Settings
  Donate, the owner's donation destinations and original contributor credits.
- On near-square screens, show all eight passive skill slots together at the
  bottom. Equipped item and Orb/manual action stay above the row, with matching
  native touch hitboxes. Do not change skill capacity, combat or save data.
- IMPORTANT correction: speed x1/x1.5 stays in its ORIGINAL bottom-left corner
  when the free left margin fits it (720x720). Only small square screens without
  enough margin raise speed above the skill row (480x480). Never overlap skills.
- Move the EXISTING Host/Join/Play with AI controls under the selected Co-op card
  (under its visual row on wide screens). Preserve their appearance, identity,
  callbacks and room capability rules. Berry difficulty moves with that block.
  No duplicate/recreated buttons. Keep the immediate Pippi mode-guide hook.

Fresh native compiled browser gate passed all five profiles: square 720x720 touch
and desktop, square 480x480 touch, desktop 1280x800 and touch landscape 844x390.
It verifies eight drawn icons, utility bounds, original speed corner/compact
fallback, original action node identity across modes and unchanged result save.
All existing language/controller/Co-op/gameplay gates retained. Earlier run
47548820250 was correctly blocked by the Pippi source-call guard; implementation
was adjusted to preserve the original hook, with the test unchanged.
Report: docs/reports/square-hud-coop-release-20261206.json.

Actual Android API35 emulator: signed lower-code QA fixture 3000002 -> actual
release 3000003 via system Update button; forged feed and tampered APK refused,
source permission checked, same-origin saved sentinel retained. It is a QA fixture,
not a historical player APK. Physical phone/gamepad/cross-device tests remain
unverified. No new low-end performance benchmark. Full packages remain about
182 MB PC / 136 MB APK; this is a UI update, not a size/performance optimization.

Public signed feed independently verified after activation; immutable GitHub
asset digests match. APK signer, update key, package ID and save identities unchanged.
Live Web build-info and independently fetched app bytes both identify this commit:
app SHA-256 8fa0e8690ae35b230e37efac0f284f9da328e96ab9039fba49a9d112a6ea53aa.
PC 181533129 bytes, SHA-256
4d3fd249deecfa0f1c5b46ac079a5a0577424e499bc0f736b5c82038c0063a77.
APK 135514454 bytes, SHA-256
05e33bd12692cb0be8b65fec9b88cd86aa2255ef652fd1a2ad1df08c46ef468e.

NEXT player release: read live feed again; increase both build IDs beyond 3000003
(at least 3000004), previousVersionCode=3000003. Keep the standing release policy.
Before NEXT Web promotion, refresh rollback pins to run 47550050239, Web artifact
15945138758, commit e4733b11a246753442991078eef89f902824743a, digest
sha256:ebb0e428ef5f44b80efc59cc4aaa6bf4348926ae20d7ba0329d740e5d45be64a.
Current workflow intentionally pins the prior baseline for THIS completed promotion.

## Standing owner instruction for every Cloud continuation — 2026-12-05

After completing an authorized game fix/feature, TEST, BUILD PC + ANDROID FROM ONE
RELEASE COMMIT, then PUBLISH THROUGH THE EXISTING SIGNED IN-APP UPDATE CHANNEL.
Do not stop at pushing source or uploading temporary build artifacts, and do not
ask the owner to repeat this release instruction. Follow AGENTS.md's in-app update
policy and docs/APP_UPDATES.md. A later explicit draft/test-only or deferred-release
request takes precedence; documentation/research/diagnostics alone need no release.
This default does not authorize a main merge or production-hosting promotion.

Read the live feed and latest verified release below; increment both build IDs,
keep both keys/save identities fixed, refresh rollback pins, retain all mandatory
tests including real Android install-over, and activate only after success.
Independently verify the public signed feed and PC/APK hashes. Update this handoff
with the release commit, CI, durable download links and remaining device limits.
On failure fix/retry; do not bypass checks or claim release before activation.

## Previous verified release: native auto-update bootstrap — 2026-12-05

This section supersedes all pending/older release status below. Code commit
`e9ef023ae02fb71168d5a72e209c67b972d7f773`, branch `fix/raid-ai-lobby-20261204`.
[Run 47518211380](https://github.com/votrivalley/PKMSVV/actions/runs/47518211380),
attempt 2, completed SUCCESS: full native suite, both same-commit packages,
actual packaged Windows controller/LAN/updater IPC, permanent signed Android,
Beta promotion/live gates, real Android system install-over, signed feed activation.
No main merge, production hosting promotion, disabled gate or signing-key rotation.

- [PC portable EXE](https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-3000002-e9ef023ae02f/PKMSVV-LAN-3.0.0-Windows-x64.exe)
- [Android signed APK](https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-3000002-e9ef023ae02f/PKMSVV-3.0.0-Android-FULL-LAN-UPDATE.apk)
- [Web Beta](https://beta.pkmsvv-web.pages.dev/game/)
- [Durable GitHub release](https://github.com/votrivalley/PKMSVV/releases/tag/pkmsvv-beta-3000002-e9ef023ae02f)
- [Native installation proof, successful attempt](https://github.com/votrivalley/PKMSVV/actions/runs/47518211380/artifacts/15933128730)

Game version 3.0.0; bootstrap build/versionCode 3000002. Public signed beta feed:
https://raw.githubusercontent.com/votrivalley/PKMSVV/updates/beta.json
Independently fetched and verified with the pinned public key after activation;
both immutable release asset digests match the signed metadata. Live Web build-info
also identifies this code commit. Shared app SHA remains
`b8716571aee99f3fdd68bc78dada08e4882fea978b7aa4e63f5692e168be7e4a`.
PC: 181530852 bytes, SHA-256
`28d498598819c93330a5c59807e468008d54366e697c69eae2e6eae7d4323049`.
APK: 135512826 bytes, SHA-256
`ec42f2750e59f521faf6f529fdf94854dc2a990e7dfe0c7ec8a68cfa11b0a4dc`.
Permanent FULL LAN app ID and APK certificate remain unchanged (see policy).

Players install this bootstrap ONCE. PC checks/downloads signed updates in-app,
applies atomically on normal quit and stays closed; explicit Apply saves and
restarts. Android auto-downloads on Wi-Fi/unmetered networks, then uses the real
system installer with user confirmation/source permission. No uninstall or silent
install bypass. Settings > Update supports controller/keyboard/touch and opt-out.
Fully offline gameplay remains available; update preference is outside game saves.
See docs/APP_UPDATES.md and the permanent AGENTS release/key policy.

Real disposable Android API35 emulator proof: lower-code signed QA fixture 3000001
-> actual release APK 3000002 through the system Update button, forged feed refused,
corrupted staged APK refused, source permission checked, same-origin saved sentinel
retained. The fixture intentionally contains the new updater with a lower code and
WebView inspection; it is NOT the historical player APK and is NEVER distributed.
Physical Android install-over/gamepad/cross-device Wi-Fi remain unverified.

CI caught and fixed a genuine Android provider collision: the updater now uses its
own PKMSVVUpdateFileProvider component, separate from Capacitor's FileProvider.
The test uses Android WebView transport and dismisses Android's first-run immersive
tutorial before interacting with the installer. First attempt on the final commit
stopped at native download (ready=false); unchanged attempt 2 passed every gate.
The exact first download error was not retained; no check was skipped or weakened.
Completed earlier attempts with this defect are not supported player downloads.
The auxiliary qa/updater-emulator-20261205 branch is diagnostic-only, not a release.

NEXT player release: increase both update build and APK versionCode above 3000002
(at least 3000003), previousVersionCode=3000002; never change either pinned key,
package ID, origin, userData or wire format. Use all three release commit tags.
Before the NEXT Beta promotion update workflow rollback pins to this verified Web:
run 47518211380, artifact 15932197282, commit e9ef023ae02fb71168d5a72e209c67b972d7f773,
digest `sha256:470b13c05438da003815e71f9a8f19ef1d0e49ac5cc5d3271701d9082d456d8c`.
Current workflow retains the previous baseline for THIS completed promotion.
Require passed native + PC + APK + publish_web_test jobs for the rollback, even if
an unrelated downstream update QA job failed in that previous run.

## Previous verified release — original item sprites, Back and Rayquaza — 2026-12-05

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

## Follow-up: separate Galar material cards and missing Web asset staging

Owner clarified that the two fossil materials should be separate visible cards.
Each Galar recipe now shows two named ingredient cards, each with its own stock,
joined by +, with one restoration action. Inventory and recipes are unchanged:
Bird+Drake=Dracozolt, Bird+Dino=Arctozolt, Fish+Drake=Dracovish, Fish+Dino=Arctovish.
See https://bulbapedia.bulbagarden.net/wiki/Fossil for original game mechanics.

Run 47501472443 correctly blocked deployment: the new browser test found fossil
images missing in a clean build. prepare-web copies assets/css/js, not arbitrary
images subfolders. Fossils now live under assets/fossil-items, which every target
already stages. Real browser tests verify all 25 original item hashes by HTTP,
19 displayed fossil sprites and eight separate ingredient cards in three viewports.
The older incremental local test had manually staged images; it did not establish
fresh-package correctness. Keep the complete CI test, do not bypass it.

## Active correction after 153001ce — fossil/Berry source art, Back and finale

Owner rejected generated fossil and Berry item art. All 15 fossil materials and
all 10 Berry inventory items now use unchanged pinned PokeAPI/sprites PNGs at
`d7b009d97244ac1454f6ef44ed808ad5b9f8edab`. Manifests and SHA-256 are in
assets/fossil-items and assets/berry-items. E:/PelipperTown.Mod was inspected;
it has eight fossil variants and Old Amber, but not the complete Galar material
set. Use the full canonical item set, no traced SVG or generated pixel replacement.
The separately uploaded 3-tree/6-state minigame atlas is unchanged; do not claim
it has verified original-game provenance. No Berry or fossil rules/save changes.

Gen8 double-material icons fit separately with square aspect at desktop/mobile
widths. Upgrade Back pops to the Pokémon Upgrades tab or legacy chooser, with
controller B/keyboard following the same action and focus restoration. Chapter10
holds the existing Mega Rayquaza actor at dialogue beat 2, then plays the existing
upward escape animation at beat3; Pippi and ending/reward gates remain unchanged.

Run tests/fossil-upgrade-finale-browser.cjs against local and live compiled builds:
all 19 fossil images, actual source Berry bytes, nonoverlapping square bounds,
actual controller/pointer Back, unchanged disposable save, actual rendered Mega
sprite and flight class. Existing full retained release suite remains enabled.
Local additional ux-story-knowledge-qa.test.cjs has one pre-existing source-string
assertion failure (unrelated Skill Awakening order text transformed by locale API);
not changed or hidden by this task. Main targeted 81 units and seven signing units
pass; fresh full CI and native package validation are still required.

Android package revision is now config/android-release-build.json: versionName
3.0.0, versionCode 3000001 > previous 3000000, independently verified during config
and final APK verification. Shared game version stays 3.0.0. Permanent app ID,
alias and certificate MUST remain identical. This is no signing-key rotation.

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

## Current candidate: offline languages, controller and Shiny refresh — 2026-12-05

Continue Web/PC/Android work on `fix/raid-ai-lobby-20261204`; do not switch to
an older LAN/native branch or rotate Android signing. Current live Beta is the
verified `addf1b2316a37df96a9dd8e6ae6f304c5e3ab8a1` until a new promotion passes.
The first controller/locale QA commit `78fdee309b38dcaeddd12aef82554e2753994d42`
passed every retained native gate in run **47481712255**, without deployment.
Subsequent refinements must pass that same complete pipeline again.

Owner scope: remove Account tab while retaining save/profile data; Vietnamese
bank support and PayPal for all other languages; finish remaining language
coverage; controller review BEFORE all three exports. New feedback also requires
Nature names in the selected language and no Spanish after Normal/Shiny clicks.

The private native Normal/Shiny callback bypassed `MenuUI.open` wrappers.
A delegated, display-only update now restores the same menu labels/statistics
AFTER that original click/commit. Do not replace its save handler or award Shiny.
The same existing details renderer is also refreshed when selecting a new
Pokémon in either legacy saves or migrated PokéBox: Lickitung must not retain
Charmeleon’s Blaze, Nature or TM text. This is display-only; ability rolls and
all saved personal settings remain intact.
Already translated labels/details are protected against a second translation
(e.g. French Nature Solo / menu Explorer). All 25 Nature names use primary-source
foreign terms, with project Portuguese labels where primary data has no entry.
Dialogs retain opaque panels and text during opening; combat opacity is unchanged.

Local proof: 700 actual DOM Normal/Shiny toggles (25 Natures × 7 languages ×
desktop/touch), plus 84 real PokéBox partner changes across legacy/migrated
saves, with unchanged language, inventory/statistics and selected Nature;
224 foreign/native feature-screen cases; existing English144 with real save-safe
reloads and Co-op24 all passed. Controller Settings/lobby, hold/remap/select/scroll,
controller-story/save cancel, and the packaged Android-root browser controller
and shared Raid AI entry passed. Real local Electron controller / stalled-IP timeout / retry also passed.
An early-language-reload ERR_ABORTED startup race was corrected with trusted
DOM/save verification and eleven startup units. Real Windows packaged smoke is
required in CI.
Physical controller / phone install-over / cross-device Wi-Fi remain unverified.

Five foreign project packs cover 4,006 inventoried English UI strings plus native
aliases and curated terms. Full native linguistic review of long prose remains
pending; do not present machine drafts as native-reviewed translations. CJK fonts
are offline OFL subsets with exact glyph/pack fingerprints. Locale/font changes
change the compiled revision to invalidate cached language chunks.

See `docs/CONTROLLER_LOCALE_RELEASE_AUDIT.md`. The release workflow reuses the
exact green Web game for both Windows and permanently signed Android, runs native
Windows and Android-root controller checks, then permits Beta promotion. Missing
signer secrets or failed tests must fail closed. Do not skip tests, manufacture
a debug update, merge main, or claim a new release without checking actual jobs,
artifact hashes and live bytes. Download links are attached to the successful run.

## All AI Co-op lobbies follow the approved Raid layout — 2026-12-05

The owner approved the Raid lobby screenshot as the reference for all other
AI Co-op rooms and requested a thinner species control. Ordinary rooms now put
one native species picker inside each AI member card (above Remove), matching
Raid. The old shared species text input is hidden; Add still draws a random
species and each card can then be edited. Four-player grids fill four columns;
Survival Royale keeps its existing ten-slot limit and five-column layout.
Both Raid and ordinary species controls are 28px tall with compact padding.

`setBot` changes the exact bot in place across offline AI, direct Wi-Fi and
Node LAN. Preserve UID, slot order, room size, human picks and all save/rewards.
Only the Host in an open room can change a valid bot to a real national species.
Never implement this as kick+add, never permit guest/player mutation in combat.

QA: offline, real LAN sockets and deterministic Wi-Fi tests verify authority,
invalid IDs and closed-room rejection. The real browser gate covers six modes
× VI/EN × desktop/touch, changes species with unchanged UID, removes/adds bots,
measures the thin control and starts native gameplay with the selected species.
The same gate runs after promotion; all older release gates remain enabled.
Rollback baseline: verified `8d65c1cd` Beta, run47466180515.

## Co-op / Legendary Raid presentation parity — 2026-12-05

Owner feedback: AI Raid must look like the ordinary Co-op lobby, and ally HP
belongs in the normal left teammate HUD. Keep the existing boss HP display.

- AI Raid now uses the native `box wide`, `lobby-members`, `lob-card`, fields
  and buttons: player + up to three AI portraits, editable Pokémon, remove/add,
  empty slots, roster count and full-width Start. Menu and Leave retain the
  existing close/Co-op return handlers. Real LAN Raid member cards use the same
  format; unchanged snapshots do not recreate their animated portraits.
- The native Canvas `drawCoop` accepts an optional read-only mate list.
  Legendary Raid supplies actual party actors (including remote replicas).
  This reuses HP, downed state, rescue overlay and offscreen arrows without
  changing `G.Coop.active`, input, simulation or Host authority.
- The centered Raid panel retains boss name, HP, phase and timer. The custom
  miniature ally strips are removed.
- `fossil_lab` has an explicit Vietnamese/English lobby mode label instead of
  falling back to Survival. Mission ID and reward logic are unchanged.
- Browser acceptance compares four Co-op-style cards, real configured AI in
  gameplay, native Canvas teammate name draws, and a genuine fossil room label.
  Existing Raid LAN rescue/reconnect/upgrade/reward and 144 locale cases remain.
- Publish must verify the exact new compiled app and current combat UI source.
  Rollback baseline is the verified `588bf1de` Beta artifact from run47406436721.

## Shared normal/regional Pokémon profile — 2026-12-05

The owner requested one existing Pokémon profile format for regional species.
`src/pkmsvv-box-hub-ui.js` now shares Rank overview, Rank tab, four stat meters,
type palette and Details/Rank/Mastery tabs. Primary actions use the same
Use / Favorite / Team order. Box cards use the ordinary star colors and spacing.
Regional move/Ability information, personal upgrades and related links are in
Details; regional Mastery retains its own actual points and tier.

No progression costs, save IDs, independent ledgers, encounters or gameplay rules
changed. The locale browser gate compares normal and regional DOM order, actions,
stat labels and tabs in English/Vietnamese on desktop/touch, and exercises both
tabs. Existing Rank 0→5, branch, copy protection, saved upgrades and native combat
checks remain enabled. Promotion uses the previously verified `21feb6a6` Beta
artifact for rollback and runs all existing compiled/browser gates before publish.
Verify the latest workflow and live `build-info.json` before claiming deployment.

## English cleanup and authorized Web Beta deployment — 2026-12-05

Read [WEB_ENGLISH_BETA_20261205.md](WEB_ENGLISH_BETA_20261205.md).
The owner now explicitly authorized deploying the reviewed English/VI candidate
to the existing Beta website after full QA. Native 3DS and Android signing are
outside this promotion. Verify the actual deployment workflow result and live
`build-info.json` before reporting completion. Use actual Settings language
buttons/reload; never simulate a switch by merely assigning `G.I18n.lang`.

## Raid AI and independent regional species — 2026-12-04

Current fix branch: `fix/raid-ai-lobby-20261204`, based on Web commit
`9a9b6d7ee9bb566ce2720026265baf744c005e05`. Read
[RAID_REGIONAL_HANDOFF_20261204.md](RAID_REGIONAL_HANDOFF_20261204.md).
Custom PKMSVV species numbers 1026–1082 do not change saved virtual form IDs.
Verify actual push/CI status before assuming this source is live. No public
deployment, main merge or PC/APK release was performed in this checkpoint.
Native 3DS Alpha09.9 is on a separate branch, not this Web build.

## Historical work v1.5.37 — Dead Royale spectators and monetary reward audit

The user reports a **dead Royale player remains trapped under the skill-card
panel**. The new fix cancels the dead player's open skill, item and bond
pickers, discards subsequent queued cards, and restores `playing` from any
legacy `levelup/choice` state. Do not revive the player. After dying in
**Sống Còn only**, switch to a local-only spectator camera aimed at other
alive humans/AI, with ‹/› touch buttons and PC left/right arrow keys;
auto-advance if focused player dies and hide on match end. No match/network
authority or saved rewards are changed. Sống Sót still supports revives,
and Tranh Trứng still respawns after 8 seconds. Source:
`src/web/pkmsvv-spectator.js`,
`scripts/patch-arena-v1529.cjs`,
`scripts/patch-competitive-levelup.cjs`.
QA: `docs/QA_V1537.md`, `tests/royale-spectator.test.cjs`,
`tests/coop-platform-browser.cjs`.

User also asked **what money rewards currently exist**. Both Sống Còn and
Sống Sót use `round((floor(t/5)+floor(kills/4)+bosses*80+collectedCoins)*coinMul)`
PokéCoins from original `js/game.js`. Royale result board separately
shows `secondsAlive*10 + (winner?1000:0)` **ranking points only** — not
PokéCoins, no rank-tier cash payout. Competitive pickups award the collecting
player their own tickets and last-hit Shiny; Co-op shares those rewards.
Do NOT implement placement cash bonuses without separate user approval.
v1.5.37 Android versionCode **1005037**, preserve fixed signer and save.
Same-version Web/PC/Android/iOS QA required; do not auto-merge or Cloudflare
publish.

## Current work v1.5.36 — Competitive independent skill-card selection

The newest user requirement: **Sống Còn (Royale) and Tranh Trứng
(Egg Rush) must NOT stop the room when one player is choosing skill,
item or bond upgrades**; only Sống Sót Co-op retains the shared
level-up/wait-for-everybody pause. Game and LAN networking continue
ticking in competitive modes while a player's own card picker is open.
Personal selections are queued when several levels arrive close together;
Host frames advertise monotonic level sequence so packet loss does not
drop skill choices. Personal movement is frozen only while chooser open;
no competitive invulnerability introduced. Do not change XP curves,
personal tickets/Shiny, scores, or saves. Full QA: `docs/QA_V1536.md`,
`tests/competitive-nonblocking.test.cjs`,
`tests/coop-platform-browser.cjs`. v1.5.36 / Android versionCode
**1005036**, original permanent certificate/package ID. Never distribute
unverified artifact or debug APK; Web production deployment is a
separate step. Do not merge `main` without acceptance.

## Latest feature — v1.5.35: purple ×10 Gacha ticket for every completed chapter

Read `docs/QA_V1535.md`. User asked to make the game more forgiving:
**one purple Gacha ×10 ticket (`tickets.t10`) upon first completion
of each Chapter 0–3**. Chapter 0 requires a chosen starter; Chapters 1–3
require the saved `pkmsvvChapterNSeen` flag. Save-scoped permanent
claim map `pkmsvvChapterPurpleRewards` prevents replay/menu reload farming.
Existing completed chapters receive any missing reward retroactively when
their save next opens the main menu. Keep `tickets.t1`, Shiny, save and
other gameplay intact. DB merge unions claim flags and normal ticket ledger.
Version 1.5.35; Android versionCode **1005035**, unchanged permanent
signer/package ID. Full PC/Web/Android CI and real-device QA still required.
No debug APKs, cache wipes, auto main merge or Cloudflare publish.

## Latest user-approved competitive fairness — v1.5.34 (2026-10-28)

Supersedes ALL earlier references to competitive bot challenger tiers.
Read `docs/QA_V1534.md`. In **Tranh Trứng** each final row now shows
the real trainer Pokémon sprite plus "**Ron đã đoạt được 4 trứng, nở ra:**"
then individual hatched sprite/name/score additions and final points.
Mew 20, Ditto 10, others 5; shiny is **×2 PER EGG** (40/20/10).
Competitive egg Shiny rolls are Host-only independent (3% ordinary,
10% Ditto/Mew) and never use friendship/affinity/Shiny Charm or
account upgrades. Reveal all point additions before official #1–#4 winner.
Do not change normal Co-op/Solo egg friendship progression.

Both **Tranh Trứng** and **Sống Còn** normalize EVERY human and AI
Pokémon to the strongest real human's complete effective start-of-match
stat vector on match-local actors (HP/ATK/SPD/cooldown/reduction/regen/DF/SD).
`G.LanAI.normalizeMatch()` runs after `G.Coop.begin` on Host and
Guest. No +2/+3% AI challenger advantage or random Royale AI stat tiers.
No saved data or global species DEX is mutated; species moves remain
distinct. Co-op special challenger AI rules unchanged.
Android update v1.5.34 = versionCode 1005034, permanent fixed signer and
`com.votrivalley.pkmsvv.fulllan`. Do not distribute older or failed
artifacts, auto-deploy Web, clear saves or merge `main`.

# PKMSVV — handoff for Claude / cloud continuation

## Latest work — v1.5.33, 2026-10-28 (supersedes v1.5.32 Egg Rush rules)

Keep v1.5.32 Sống Còn/Co-op Rift repair, zone, Orb 6%, real Host-owned
support HP, support Walk/Idle sprite animation and Solo-like navigation.
**ONLY competitive Tranh Trứng now changes:** no mid-match egg hatching,
no active support Pokémon; collected eggs glide tightly beside owners like
the original Egg Rush. Host seals Mew 4%, Ditto 8%, other 88% identity using its own private RNG
on pickup and transmits dex=0 in live take packets. Finish at 10 eggs
total or minute 12; **six personal eggs do not win early**. At the end,
reveal each Pokémon sequentially (+20 Mew / +10 Ditto / +5 other), update
totals then reveal the official points-sorted #1–#4 result and winner.
This overrides the old v1.5.31/32 six-egg early finish and prior
request to make Egg Rush followers use Walk. See `docs/QA_V1533.md`.
Version `1.5.33` Android versionCode `1005033`, SAME fixed signing
certificate and package ID. Build only from final identical gameplay
source; no auto-merge, no cache wipe, no DEBUG APK distribution.

## Latest work — v1.5.32, 2026-10-28 (overrides older headers below)

Branch `feature/lan-local-beta`; no merge into main. Read `AGENTS.md`,
`docs/QA_V1532.md`, `docs/QA_V1531.md`, `docs/ANDROID_UPDATE_SIGNING.md` and
`docs/WIFI_CROSSPLAY.md` before changing gameplay or packaging. New v1.5.32:
red circle remains enabled after returning from a boss Rift (clear cached
`World.arena`); knocked-out Co-op/Royale participants are NOT freely revived
by Rift exit; Royale opening radius 1900, 30s one-support-nest cadence and max
3 unclaimed; normal enemy Orb chance 6%; real host-owned 50–80%-HP support
companions with thin bars, hit and heal sync in both Co-op and Royale.
Keep Egg Rush's competitive scoring/60s nest schedule unchanged.
All three multiplayer modes now use the Solo-style distance-trail companion
movement and real directional Walk/Idle sprite animation. See
`tests/lan-support-animation.test.cjs` and `docs/QA_V1532.md`; followers
retain 60% visual size and 85%-of-owner speed. Never restore frame-based
position lerp (caused visibly sliding supports in Sống Còn/Sống Sót/Tranh Trứng).
Android `versionCode=1005032`, original package ID, fixed forever signing key;
only verified `PKMSVV-Android-FULL-LAN-SIGNED-UPDATE` is distributable.
Existing v1.5.31 Web/Android/PC artifacts do NOT contain these fixes.
Do not claim v1.5.32 release/physical QA pass until the final build run passes
on all three platforms. Never delete save or publish a debug APK.


Updated: 2026-10-28, Asia/Saigon. Working version: **1.5.29 (unreleased)**.

## Active work — v1.5.29 (unreleased)

P0 Issue #7 source implementation and all three CI builds are complete. Read the
full linked v1.5.29 spec. Physical-device QA and old-install save migration remain open.
Do not interpret a build as acceptance of real Android/PC/Web networking.
The final user decision on 2026-10-28 is Wi-Fi-only crossplay: no Internet,
no rented service. PC/Web/APK each run their own Host using local WebRTC.
Manual offer + answer exchange uses QR, text or a file. The Internet room-service
prototype was removed and must not be revived as the default. See
`docs/WIFI_CROSSPLAY.md`. Physical mixed-device Wi-Fi QA remains outstanding.
Do not claim existing historical LAN-only behavior below implements this feature.

### Verified builds and permanent signing — 2026-10-28

All three release workflows passed on the SAME commit **915ba8c678cdc3379f440721ee17f759a1cc3028**:
PC 40565021889, Web 40565021820, Android 40565021872.
Documentation-only commits after this revision do not change these binaries.
Android now produces the verified permanent-key SIGNED-UPDATE, not a debug fallback.
Download links and remaining physical-device/performance limits: docs/QA_V1529.md.

The user explicitly authorized ONE permanent APK signing key (not an API key).
Read the mandatory root AGENTS.md and config/android-signing-identity.json.
All four existing GitHub signing Secrets describe this ONE identity. Never rotate,
regenerate, change app ID, weaken the verifier or publish debug fallback APKs.
The release-only workflow verifies the keystore AND final APK against the pin.

The protected local backup outside Git has now passed DPAPI encrypt/decrypt
roundtrip and keystore certificate verification. A substitute debug key was rejected.
The user explicitly approved encrypted-only password recovery after automatic
review initially rejected the unapproved proposal. Recovery succeeded without
changing the APK key; the temporary transport private key and GitHub branch were
removed. Local DPAPI recovery is bound to this Windows account/machine; use the
private Open-Recovery.cmd helper locally to make an independent password-manager
backup. Never print credentials or commit private backup material.

Historical inspection: supplied Downloads APK was 1.5.27 / 1005027; run
40486676126 was 1.5.28 / 1005028. Their debug certificates differ from each other,
from the cached local debug keystore, and from the new permanent release key.
No matching old private keystore was found on GitHub. A verified JSON save
migration is still required for old debug installs; do not uninstall/clear the
user's old app. The user says these APKs have not been shared publicly.

## Permanent publishing rule — Android (DO NOT OVERRIDE)

Every Android APK delivered to players as an **update** MUST use the same
`com.votrivalley.pkmsvv.fulllan` application ID, a strictly higher versionCode,
and the **persistent protected release signing keystore** stored in GitHub Actions
Secrets. Distribute only `PKMSVV-Android-FULL-LAN-SIGNED-UPDATE`; ephemeral
`DEBUG-TEST-ONLY` APKs are CI/debug output and NEVER player updates.
If release secrets are missing, block update publication rather than handing
out a debug APK. Back up player save JSON before any one-time signer migration.
See `docs/ANDROID_UPDATE_SIGNING.md`. Do not commit private .jks or passwords.

Starter-selection invariant: skipping the Chapter 0 story after setting a nickname,
or skipping the personality test, must ALWAYS open the starter Pokémon grid for
players without a chosen starter. No gameplay/menu route should silently treat
a missing starter as a completed onboarding. Regression test:
`tests/starter-onboarding-browser.cjs` in the Android packaging workflow.

## Current continuation — overrides historical 1.5.21 packaging notes below

- 1.5.23 Survival HUD keeps only own HP and a Survival ranking; no opponent HP
  list or duplicate support leaderboard. AI now kites monsters while roaming,
  and receives random normal/trained/elite capped upgrade profiles for Royale.
  Human rescue of a fallen Co-op AI is verified: within 56 px for 3 seconds,
  revives at half HP. Ranking uses compact “Sống” / “Ngủm” statuses.
  The four-minute audit retained 9/9 updated bots; old baseline ended at 209s.
  See LAN_1_5_23.md, docs/qa/survival-ai-1.5.23.json and listed runtime checks.

- Cloud work through `9d62a7d` added a genuine standalone `/ai/` engine with an
  in-memory room bus. Web AI does **not** need PC, Firebase or WebSocket.
- 1.5.22 packages that same engine into Android FULL LAN at `/ai/`, reusing the
  root offline assets. `prepare:android:full-lan` now also compiles this engine;
  allow time for the second build, and do not run vendor-mutating builds together.
- Android Co-op opens the shared three-mode menu. Its main menu click handler
  must call `PKMSVVCoop.open`, not `PKMSVVOpenAndroidLan` directly. The dialog
  installs even if offline game omits `G.MultiplayerUI`.
- Choosing AI routes to `/ai/` **before** checking the Android native bridge.
  Only human Host/Join actions invoke the native LAN picker with `{role,mode}`.
- Standalone bots randomize over the game dex, avoid duplicate species, and are
  removed after finishing a round, matching PC lobby lifecycle.
- Independent human LAN hosting on a phone or static website is still absent.
  Their Host action creates a room on the selected PC Host; showing a button is
  not evidence of a native Android/serverless Web transport Host.
- `tests/coop-platform-browser.cjs` starts from the actual Web/Android packaged
  menu, checks all three cards, enters real local AI gameplay, exercises match
  checkpoints and a second round. Android native dispatch is mocked in browser;
  this does not substitute for physical-device Wi-Fi QA.

Historical notes below describe 1.5.21 and must not override this section.
Repository: https://github.com/votrivalley/PKMSVV
Working branch: **feature/lan-local-beta**. Keep `main` untouched pending QA.

## First action: verify source before editing

Read this document, `package.json`, and `docs/LAN_1_5_18.md` through
`docs/LAN_1_5_21.md` (1.5.18 is `docs/LAN_AI_1_5_18.md`).
Run `git status --short`, `git log -8 --oneline`, and check your branch.
Do not assume an older GitHub head contains the current gameplay fixes.

The following local gameplay commits must be present in your history:

- `365371a`: real engine AI combat, terrain-aware navigation, legal automatic rewards.
- `a74ca0a`: clean completed AI rounds, random species, Egg Rush without PvP.
- `0b0d874`: independent Royale, support eggs, minute eggs, respawns, targeted kicks.
- `8285f2f`: natural nearby Co-op AI and individual two-support teams.

The subsequent release-preparation commit adds this handoff, versioned APK
metadata, web build metadata, and refreshed PWA cache names. Identify that commit
from `git log`; a document cannot contain its own commit hash.

At preparation time GitHub was still at `b8561f3`, while local source had the four
commits above. The connector returned `allforusers` with `push:false`; local Git
push was denied to `RVTGMzz`. User is reconnecting `votrivalley`. **Only a verified
remote branch head confirms synchronization.** Read `RELEASE-1.5.21.txt` supplied
with the download for the final local/remote IDs and upload status.

If GitHub is older, import the supplied source bundle first, in a new clone:

```sh
git clone -b feature/lan-local-beta PKMSVV-1.5.21-source.bundle PKMSVV
cd PKMSVV
git remote set-url origin https://github.com/votrivalley/PKMSVV.git
git fetch origin
# Review divergence before a normal fast-forward push. Never force push.
git push origin feature/lan-local-beta
```

Alternatively use the source ZIP (tracked files only) for review, or apply the
cumulative source.patch onto `b8561f3` with `git am`. Do not apply the patch if its
commits are already present. Release downloads are not committed into Git.

## User requirements implemented

- **Sống Sót / Co-op (2–4)**: bots move naturally near the group without rigid
  following or standing on top of the host. Each person and bot independently
  collects/incubates up to **2 own support Pokémon**. Supports follow and affect
  their owner only. Bots still fight, evade, collect eggs and prioritize rescue.
- **Sống Còn / Royale (2–10)**: last survivor; safe spread-out starts, independent
  AI roaming and spacing. Eggs/incubation stay enabled; max **2 own supports**
  per participant. Do not change this mode to Co-op following or Egg Rush respawn.
- **Tranh Trứng / Egg Rush (4)**: one egg at minute 1, then one randomly placed
  safe egg every 60 seconds, with announcement and directional HUD guidance.
  No old two-egg ceiling, six-egg victory or finite respawn count. Match lasts
  12 minutes; highest score wins. Respawn after **8 seconds**, half health and
  2 seconds invulnerability. **No damage between players/bots.** Environment and
  enemies still damage participants. Do not re-enable PvP.
- Bots use actual host `Player` engine abilities, damage, cooldowns and terrain
  rules. They choose from legal `G.LevelUp.offer` rewards, respecting move limits
  and Pokémon stats. Dead bots also acknowledge choices to prevent level-up lock.
- Random AI selects from committed roster of 966 playable species, including
  87 legendary/mythical entries. It avoids duplicates unless explicitly chosen.
  Level 1 is the match starting level; species stats are not copied from host.
- Host can kick a specific human/bot in the open lobby (not self), and choose a
  Pokémon species for a new AI or leave blank for random. Guests cannot kick.
- Finishing a match removes old bots, retains humans and reopens the lobby.
  Changing mode leaves/creates the right room instead of reusing a stale match.
- PC IP join has bounded health/load timeouts and retry; compiled LAN mode marker
  survives bundling. Original Pokémon mode cards restored. Menu capped at 30 FPS,
  gameplay at 60 FPS; Fast Start ZIP avoids portable EXE extraction on each launch.

## Important architecture and limits

- LAN simulation/game content is served by the **PC LAN Host 1.5.21**. Android
  and static web/PWA join that Host. Neither static hosting nor the APK turns a
  phone into a standalone native LAN transport Host. Do not promise this feature.
- Web and Android include complete offline solo game assets and a LAN entry UI.
  New LAN AI rules execute in PC-served LAN content, not the offline solo module.
- Keep save keys/origins intact. Different web domains, installed PWA, Android
  offline and LAN host can have separate saves; use existing JSON export/import.
- Android FULL LAN identity is `com.votrivalley.pkmsvv.fulllan`, separate from
  the original offline app. Debug signing keys may differ between build machines;
  export saves before replacing an installed build. Do not silently delete saves.
- No confirmed physical PC/Android Wi-Fi QA yet. Browser/engine multi-context
  tests and Windows executable checks on one PC do not prove cross-device LAN.

## Reproducible builds

Use Node 22 and fetch exact upstream commit:

```sh
npm install --no-audit --no-fund
git init vendor/pokesurvivor
git -C vendor/pokesurvivor remote add origin https://github.com/JPTER78/pokesurvivor.git
git -C vendor/pokesurvivor fetch --depth 1 origin 11fe868c640b62ac37beacc222e056bc4d9ec892
git -C vendor/pokesurvivor checkout --detach FETCH_HEAD
```

Patch scripts require clean upstream. Before **each independent** `prepare:game`,
`prepare:lan` or `prepare:cloudflare`, restore tracked upstream files:
`git -C vendor/pokesurvivor restore --worktree .`. Do not restore the main repo.
Do not run these builds simultaneously; they mutate the same upstream checkout.

- Web: `npm run prepare:cloudflare`, then `npm run test:cloudflare`.
  Deploy **contents of `dist/cloudflare` at site root**; `index.html`, `_headers`
  and `game/` must be at the deployment root, not inside an extra wrapper folder.
  Keep existing domain to retain browser saves. Static HTTPS hosting is required
  for PWA. `build-info.json` includes version and source revision.
- Android: follow `.github/workflows/build-android-full-lan.yml` exactly; JDK 21,
  Android platform/build-tools 36. `prepare:game`, `prepare:icons`,
  `prepare:android`, `test:android`, `prepare:android:full-lan`,
  `test:android:full-lan`, `npx cap add android`, `npx cap sync android`,
  `configure-android.cjs`, `configure-android-full-lan.cjs`,
  `apply-android-icons.cjs`, then the release-only signing steps and Gradle `:app:assembleRelease` in that workflow.
  The FULL LAN preparation changes tracked `capacitor.config.json`; restore it
  afterwards. Release APK filename and native version come from package.json.
- PC: `npm run prepare:lan`; use `lan-win.json`. Existing Fast Start 1.5.21 ZIP
  contains the unpacked Windows app; extract the whole ZIP before running EXE.

## Verification and next work

Completed before this packaging turn: 86 LAN/shared/egg unit tests; compiled
runtime checks `lan-ai-runtime.cjs`, `lan-rounds-runtime.cjs`,
`lan-mode-features-runtime.cjs`, `lan-coop-runtime.cjs`; PC UI/EXE smoke tests.
Packaging validation and actual deliverable status are in `RELEASE-1.5.21.txt`.
Do not confuse source-level checks, successful APK assembly and physical-device QA.

Next priority: play a complete match of each mode on a real PC plus Android on
the same Wi-Fi. Verify IP failure/retry, legal AI reward progression, water
avoidance, per-owner supports, recurring Egg Rush nests/respawn, final scoring,
return to lobby, then immediately start a second round and change modes.
Profile PC slowdowns using reproducible scenes before changing simulation rules.
Keep all fixes on LAN beta until this QA is complete.

## v1.5.24 — global first-run flow, single-source platform invariant

The rule is shared by PC LAN, Cloudflare HTML5 and Android FULL LAN: if the
player has no starter, neither skipping Chapter 0 (including after nickname)
nor skipping the personality questionnaire can bypass the starter grid.
Explicit starter selection must be committed and stored in the owned roster
before gameplay/menu access. All three workflows gate packaging on the SAME
`tests/starter-onboarding-browser.cjs` with different build roots. The Android
landscape CSS display/pointer-events fix remains scoped exclusively to
`src/android/compact-landscape.css`; never fork gameplay onboarding by platform.
Use PC Fast Start as the primary Windows delivery.

Android update distribution ALWAYS requires stable signing, same package ID
`com.votrivalley.pkmsvv.fulllan`, and increasing versionCode (1.5.24 -> 1005024).
Without protected stable signing secrets, a debug artifact is NOT an installable
upgrade to an existing release. Never advise uninstalling before save backup.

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

Independent local public-delivery check used the production Windows update manager
with a lower build: signed live feed -> complete 181530852-byte release download ->
exact SHA verification -> ready. No installer was executed or player save touched.
Proof: docs/reports/app-updater-bootstrap-20261205.json.

## 2026-12-11 — community PC baseline
Build 3000017 (c46d53f21566e23c1d24f5c37170d7daa0b0c023) is the community installer, not Build 32. See AGENTS.md community Windows gate and docs/APP_UPDATES.md. Build 36 candidate corrects Build 35's missing scheduler package entry, requires original Build 17 install-over before live feed activation, and retains all native QA. Actual Windows community device logs are not available; diagnostic results must be checked before reporting automatic update fixed.
