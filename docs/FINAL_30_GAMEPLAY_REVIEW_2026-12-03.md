# Pokémon Chuyển Sinh 3.0 — final gameplay concept and scope review

2026-12-03 ICT. User requested overall concept review and preparation of the last build. Scope freeze, not authorization to deploy publicly. This supersedes the older RC1 conceptual handoff but does not erase earlier evidence.

## Final design

Identity: Pokémon survivor with automated main attacks, movement and evasion, skill-build choices, selective manual dash/Orb/power activation, persistent collection and a personality-rich companion. Avoid transforming it into a manual-combat MOBA or an endless collection of unrelated modes.

- Primary loop: Explore regions, survive and learn moves, earn discovery and resources, develop owned Pokémon/companion, return with a new build. Region progression at 15/30 minutes supplies short/long objectives. Keep current optional speed-up and active skill AUTO; no new combat inputs.
- Progression: fixed Pikachu prologue, first-run reflections, all eight learned skills, use six Orb types, real Chapter 5 reunion + existing Bond 4/point Call Cousin gate; Co-op and Royale completion, five Berry types, Arena/Champion, first usable Mega, ten seals/Rayquaza, true ending. Egg Rush remains optional. AI options mean the main story is not inherently dependent on finding a human party.
- Collection: discovery/PokéBox, normal/Shiny and regional forms, Rank/Nature/Ability/TM, Mastery and eggs, fossils. Distinct acquisition routes should reward playing, not simply repeatedly rolling Gacha. Preserve earned ownership, regional identity and existing save.
- Long-term strategy: one selected special power, Fusion, Berry/Orb, support slots and Pippi in Solo Explore. No extra transformation stack or new currency. Arena/competitive fights preserve independent rules and skill-focused decisions.
- Mode purpose: Explore = progression; Survival Co-op = cooperation; Royale = competing; Egg Rush = optional egg collection/reward; Berry Rescue = defense/resource; Fossil lab = restoration unlock; Arena/Champion = mastery/clear gates; research lab = management and optional cosmetics. Keep cosmetic Mastery distinct from power.
- Endgame: Chapter 10 ends main story. Normal Mewtwo/Rayquaza then each owned-species Shiny Hunt and separate pity; solo/AI and opt-in private LAN party, actual boss phases, rescue/wipe, independent settlement. No Chapter 11, no compulsory endgame grind to finish main story. Static Cloudflare supports no direct human Raid transport; do not advertise that as available.

## Review conclusions and boundaries

Concept is coherent and sufficient for 3.0. No new mode, move class, upgrade, reward economy, story chapter or asset expansion needed to release. Main product risks are information overload and pacing of ten Champion runs / first Mega draw, rare collection completion, high-upgrade late-game boss difficulty, and performance/controls on physical devices. Preserve current rates and timers rather than speculative rebalance: scripted QA verifies rules and selected scenarios but does not establish real-player completion time, win rates or balance across 1,025 species. Use fresh-player and migrated-save playtest feedback for post-release tuning. Existing 30-min stress proof is from an earlier checkpoint; browser integration is not a device benchmark.

## Exact current evidence

Source 9c26ae22045c14e3578052867cd03632ed882d44. December #54 (47023228255) SUCCESS. Integrated #11 (47023228269) FAILURE: precisely one stale case-sensitive story-intro assertion, expected capital Chắc but edited dialogue uses lowercase chắc. 80/81 in the companion/story group; other native unit groups green. The actual Chapter 5 browser test passed with real sprite scene, ordered recognition, locked before, trained after, persisted reload (16 beats); actual controller Chapter 10 ending PASS. All other native browser gates passed, including roster 1025, regional actors 112 variants, G-Max, five Raid powers, solo/AI Raid, regional/reconnect/upgrades/rescue and real 4-profile lobby, WebRTC survival and Rift resync. Browser-tested app SHA-256 84071bd1047c7b774ce667c24741a11b5ce62cca5a1de8984d7ca638a2bb6799.

## Final candidate pipeline

Fix obsolete case-sensitive assertion only; no runtime gameplay changes. Final marker [final-30-qa] starts normal full integrated suite. ONLY after native job SUCCESS, run the Windows and Linux package matrix in the same workflow and check exact compiled app SHA from the successful same-run integrated job as well as the browser-tested #11 digest. Static Web, native Windows host smoke, debug Android root browser and APK verification remain in scope. Linux also compares verified prior Beta archive against candidate in five artwork directories (Pokemon, regions, Pippi, research and story); report all missing and changed hashes, fail closed on missing files. No downloaded artwork stitching or unreviewed replacement. Report-only artifacts, no binaries or deployment. Retain previous package and rollback results as historical.

Outstanding before public release: review inventory diff/any missing assets, exact live rollback check before promotion, asset rights/attribution (including G-Max source and roster license), physical device/save acceptance, permanent Android signature, authorized 3.0.0 version stamp and final public deployment decision. Use current package version 1.5.93 for this report-only run. Do not imply build/install/distribution is complete until confirmed.
