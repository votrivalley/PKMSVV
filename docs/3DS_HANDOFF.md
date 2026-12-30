# Continue native Alpha09.9 and the separate Web fixes

## Alpha10.0 checkpoint (2026-12-06)

Branch `feature/3ds-alola-badge-alpha100` (nothing pushed, no release). Read
`3DS_ALPHA100.md` first (what is built and how it was tested), then
`3DS_WEB_PARITY_MATRIX.md` (what is NOT). The Alpha09.9 notes below still describe the base.

Built since Alpha09.9, all with host tests (ASan) and emulator scenarios, none on real hardware:
ten Explore regions with the Web covers, Kecleon shop (Mint, Capsule, TM, Berry tab), Pikachu start,
Pippi first-time tips, Vietnamese text layers and font, news and settings, Co-op with AI teammates,
Sống Còn (battle royale vs AI), Giải Cứu Berry (ported from the Web source), Berry items, Research Lab
(fossils), Arena Solo 1v1 vs AI, support Pokémon from egg nests, Ký Ức chapters 1-7 with the Web illustrations on the top screen.

Rules that are this port's own and not the Web's, so do not mistake them for parity: the lab machine
unlocks after the first finished Co-op run with AI; AI Co-op counts as Sống Sót; Sống Còn zone numbers,
shared XP and AI-only lobby (the upstream Web royale code is not in the repository).

Next, in rough order of size: Champion Arena and PokéBox (done as box-v1.dat; the Web stores individual Pokémon, the 3DS save stores
species), Web save import,
crossplay, and above all real-hardware QA (touch, performance, SD writes, `.cia` install on a spare profile).

## Native checkpoint

Branch `feature/3ds-native-pipeline-alpha099`, based on Alpha09.8
`ff8bb1a954583159d66dc9eed197cadfbe9334ec`. Read all four companion documents:
`3DS_NATIVE_PORT_PIPELINE.md`, `3DS_WEB_PARITY_MATRIX.md`,
`3DS_UPSTREAM_SYNC.md`, `3DS_PERFORMANCE_REPORT.md`.

Changes: versioned literal Web-region export, real native boss consumption,
bounded reviewed upstream Quick Arceus patch, final-artifact runtime probes,
two-boot isolated save fixtures and five-minute skill soak. Retain 22 baseline
patches, Title ID `000400000F5B1400`, product `CTR-H-PK01`, save root
`sdmc:/3ds/pkmsvv-kanto01/`. Never overwrite or test on the user's real saves.

Local root: `C:\Users\win\Documents\ChatGPT\PKM SVV\PKMSVV`.
Local artifacts/evidence: `dist/native099/alpha099.{cia,3dsx}` and
`dist/native099/evidence099/`. Rebuild baseline is retained separately.
All eight emulator scenarios and selected 22 host sanitizer cases passed.
Do not substitute emulator success for hardware, audio, touch or full parity.
The ZIP is an experimental build; no public release/main merge is authorized.

CI: `.github/workflows/build-3ds-pipeline099.yml` builds baseline and final,
preserves inherited tests, adds host sanitizer suites and eight emulator
scenarios. Check its actual status before claiming CI success. No test should
be skipped/removed just to turn a build green. Workflow artifacts bind hashes
to that CI run, not automatically to locally built hashes.

## Separate Web checkpoint

Branch `fix/raid-ai-lobby-20261204`, original local commit `afc70f48`;
base Web `9a9b6d7ee9bb566ce2720026265baf744c005e05`.
Worktree under `dist/native099/web-fix`. Read
`docs/RAID_REGIONAL_HANDOFF_20261204.md` in that branch.

User explicitly chose regional forms as independent PKMSVV species.
Keep public custom numbers 1026–1082 in the checked-in map; do not call them
official National Dex numbers. Do not change existing saved virtual IDs.
Raid AI must open a configurable lobby, not immediately start a fixed team.
Regional Rank/upgrades use real normal copies of that exact form; never
spend Shiny, other species, invent receipts or alter personal reward laws.

The independent Web workflow retains all integrated native browser test
steps and adds the new UI regression. It does not publish Web or package
PC/APK. Physical platforms and the complete game remain unverified.

## Resume safely

1. Check branch heads and status; do not switch/reset a dirty worktree.
2. Read live CI results. If source push is blocked by account/network, use
   the local commits or bundled patches; do not claim GitHub is synchronized.
3. Finish evidence/docs/package verification and hardware QA before any
   stable release. Keep remaining parity rows explicit.
4. Android permanent signer rules in AGENTS.md remain unchanged. No new key,
   save key migration, 20-player limit or gameplay redesign is authorized.

## Pippi companion (alpha 10)

- Solo Explore runs only (not Co-op, Sống Còn, Rescue, Arena, QA). Core: `native100/pkmsvv_pippi.{h,cpp}`; engine hooks in `game.cpp` (`pippi_tick`), `player.cpp` (hurt flag and the bond-10 revive); app: `platform/3ds/app_pippi.cpp`.
- Rules are the Web's (`src/pkmsvv-pippi.js`): bond 1-10 from XP steps 0,2,5,9,14,20,27,35,44,54; five trainable skills (heal, buff, slow, shield, cousin Pikachu), 3 levels each, one training point per bond level above 1, gates 1/2/3/7/4; revive once a run at bond 10.
- XP: +1 at 2:00 and 5:00, +2 at 15:00 and 30:00, +1 for the first heal and the first assist of a run (3 a run at most). Not ported: the chest bonus, her personality chatter, her own sprite art (the Clefairy and Clefable sprites are used).
- Her words show as a small strip at the foot of the bottom screen; the top screen only draws her.
- Menu entry "Pippi" (15th, before Credits) opens bond, points and training. State lives in `pippi-v1.dat`, never in the save.
- Tests: host `PKMSVV100 Pippi ...` (2 cases) and the emulator scenario `pippi100` (CAST, REVIVE, FILE).
- Also in this build: the game is named "Pokémon CS" (icon, banner and SMDH from the Web art), the "Có gì mới" popup is hidden (`kNewsEnabled` in `app_news.cpp`; its entries are stale, update them before re-enabling), and 467 more Vietnamese strings.

## Champion Arena (Crown Journey): staged port

- Source: `src/pkmsvv-champion-arena.js` (Web). Stage 1 is done: `native100/pkmsvv_champion.{h,cpp}` holds the rules with no engine or screen code. Ten regions and their pools, map effects, balance, round stat ranges, timings, the regional Champion stand-ins (no Mega art on 3DS: Kanto and Unova use their own species), the 16-entrant bracket (AI results simulated, a semi final loss plays the third-place match), ranks, rewards (tickets and coins once per improved rank, nothing on a sealed replay), Crown Seals, history, and the file `champion-v1.dat`. Covered by the host test "Champion Arena (stage 1)".
- Not ported: Arena Points (the Web's MegaGacha), the 1v1 invite and Wi-Fi modes, the post-game league map picker UI, and Mega art for the Champion.
- Stage 2 (done): the tournament plays. Arena screen, Y opens the Champion region list (`app_champion.cpp`, scene `SC_PKM_CHAMP`; the list shows Ấn Chứng / Mở / Khóa per region and the top screen the Champion, map effect and balance). The flow is `champ_tick` in `game.cpp`, on the Arena Solo plumbing (`cfg.arena` + `cfg.champion = region + 1`): farm (x2 spawns and EXP; the 240 s opener has bosses at 1:30 and 3:00), opponent preview, 15 s warning, 3 s count, a 120 s duel (180 s per phase in the final) on the baseline stats with the map effect on both sides and the AI at `champ_round_ratio` x region balance, the Mega phase at 50% HP (HP x2, damage x2, speed x`champ_mega_speed`), third place after a semi final loss, the time limit goes to the higher HP% (a final has no timeout win). At the end the app pays once (`champ_claim_tick`): coins and tickets per `champ_settle`, the Crown Seal and history on a first win, `champion-v1.dat` saved.
- Differences from the Web (3DS rules): you duel with the run's Pokémon (no team pick), the farm uses the normal Explore map (no region biome swap), a death while farming counts as losing the round, no shot-cadence change at Mega, Hoenn's water slowdown hits both fighters (every 3DS Pokémon is a ground mover), no Arena Points or Wi-Fi, no post-game league.
- Tests: host (`Champion Arena in the engine`: rounds, Mega, third place, time limit) and emulator `champion100` (short clocks: 8 s opener farm, 5 s farms, 25 s fights; markers FLOW, MEGA, SEAL, FILE). `champion` is a screenshot-only demo of the region list.
- Stage 3 (done): Ký Ức chapters 8 and 10, and the Rayquaza fight.
  - Chapter 8 (Bí Mật Champion, 4 lines) opens with the Arena, as the Web hint says ("Mở Arena bằng cách hoàn thành Chương 7"): `pkmsvv_story_refresh` unlocks it once Chapter 7 is read and both Sống Sót and Sống Còn are done. Chapter 10 (Bầu Trời Hắc Hóa, 6 lines) opens with `pkmsvv_story_sky(seals >= 10 and Rayquaza defeated)`.
  - Chapter 9 (Sức Mạnh Mega, text ported) stays shut: its condition is "unlock a battle-ready Mega", and the 3DS has no Mega gacha or Mega sprites. `pkmsvv_story_native(9)` is false and the load mask drops its bit.
  - Rayquaza (Web `startSky`): with ten Crown Seals and not yet defeated, X on the Champion screen starts `cfg.champion = kChampSky` (`sky_tick` in `game.cpp`): Rayquaza 4200 HP, 90 speed, 28 damage, a shot every 1.55 s, your own run stats (no baseline, no farm), Mega at 50% HP (HP x2, damage x2), no timer; a fall loses. The win sets `sky=1` in `champion-v1.dat` (a line `SKY=1`, older files load as 0), opens Chapter 10 and pays nothing. 3DS differences: no sky biome and no speed change at Mega.
  - Bug fixed on the way: a fall during the tournament used to end the run through the plain "run over" path before `champ_tick` could see it, so no result was paid. The death branch in `Game::step` now skips `cfg.champion`, and `champ_tick` decides (lose the round, or the cup in the final).
  - Art: four more Web illustrations (`chapter7-seal`, `chapter7-mega`, `chapter10-darkening`, `chapter10-shadow-sky`; 19 in total) feed the top screen. Chapter 8 uses `chapter6-arena` and `chapter6-champion`.
  - Tests: host `Memories 8-10` (unlock rules, mask, ledger flag), `Sky Pillar in the engine` (Rayquaza, Mega, win, fall), `a fall loses the round`; emulator `sky100` (markers FLOW, MEGA, STORY, FILE).

- Mega (Web `src/pkmsvv-mega-phase3.js` + `src/pkmsvv-mega-gacha.js`), so that every console plays the same rules:
  - The pinned engine already had its own Mega (stones dropped in runs, 20 s, 40 s wait, +HP). With `cfg.pkmsvv_mega` (always on in this build) that is replaced by the Web rules: **Mega Energy** 0-100 (a real hit +1, a kill +2, a boss +3 more; burn/poison ticks and Judgment foes do not count; it does not charge during Mega, it refills during the wait), then **Y** gives 30 s of Mega with the move cooldowns x0.7 and no HP change, and 200 s must pass after it ends. No stone ever drops in a run (`roll_item`). The engine's "Megapiedra" upgrade has no effect (`mega_up` forced to 0). It is all deterministic engine state (`Player::mega_pk/mega_energy`), so lockstep co-op keeps the consoles in step; no Wi-Fi co-op for Pokémon CS exists yet, so that is untested.
  - The Arena Points banner (`core/pkmsvv_mega.{h,cpp}`, data `pkmsvv_mega_data.h` generated by `gen_mega_data.py` from the Web `data/mega-source-catalog.json`, 96 forms, 82 ordinary and 10 legendary stones): a pull costs 100 points and needs the first Crown Seal; legendary rate 1.5% with a guaranteed one on the 30th pull; a duplicate refunds 50 points (200 for a legendary). Points: Champion tournament rank 1 +40 the first time and +20 after, rank 2 +10, rank 3 +5, a new Crown Seal +100 once per region; titles and seals earned before this build pay once on load (`syncLegacyArena`). Screen: SELECT (or a tap on the footer line) on the Champion screen opens "ĐÁ MEGA". State: `mega-v1.dat`.
  - A form is playable when the base Pokémon is owned, its stone is owned, Chapter 3 was read and the first Crown Seal was earned (Web `isUnlocked`). **3DS differences:** only Charizard X, Excadrill and Lucario are playable (the engine has their art; the Web plays 11 forms); the other stones are collected but cannot be used; no Mega during the Arena duels or the tournament (the player has no Mega there; the Champion's Mega phase is the same as before); `sharedStone` forms and the story-locked legends are not playable. The first playable Mega opens **Memories Chapter 9** (`pkmsvv_story_mega`, Web `onMegaUnlocked`), so Chapters 1-10 are now all readable.
  - Tests: host `Mega: catalog, Arena Points banner, unlock rule and file` and `Mega in the engine` (energy, 30 s, 200 s, no stones in a run, species with no Mega), updated story tests; emulator `mega100` (markers GACHA, RUN, STORY, FILE).

- Co-op between real consoles (UDS, "Wi-Fi nearby"), with the Pokémon CS rules:
  - The pinned engine already had a full local-wireless room and deterministic lockstep (`net3ds`, `core/lockstep`, the `SC_COOP`/`SC_LOBBY` screens, up to 4 consoles). The first row of the Co-op screen ("Tạo phòng / Tham gia") opens it. What this build added is the payload: the room protocol did not carry any PKMSVV rule, so two consoles would have simulated different matches. Protocol 24 (`kMagic` is now 'PSSH', so it never talks to the original game) adds to the room config the flags the host decides (`pkmsvv_mega`, `royale`, `rescue`, `kanto_only`), the region index/generation and the kill/upgrade snapshots, and to each member its own `mega_forms`.
  - The mode picked with Y on the Co-op screen (Sống Sót / Sống Còn / Giải Cứu Berry) is now valid for rooms: the host's choice is what everyone plays (royale and rescue need 2..4 players; a packet asking for both, or for one with a single player, is normalised). `my_member()` sends the console's playable Mega forms; Mega Energy, the 30 s / 200 s rules and the Berry rescue reward then run the same on every console. The AI Co-op now also uses the Web Mega rules.
  - The "internet" tab (the original game's relay server) is hidden in the build, and the Co-op row forces the nearby tab.
  - Verified by host tests only: `real Co-op: the room carries the Pokemon CS rules and two consoles stay in step` (the wire round trip including hostile packets, and two `Game` instances built from the same room bytes with identical inputs keep equal `state_hash()` for 40 s in Sống Sót, Sống Còn and Giải Cứu Berry, with a Mega in it) plus the upstream `test_lockstep` suite (11/11). **Nothing here has run over a real UDS link: the emulator scenarios are single-console, so room discovery, joining and a match between two 3DS are untested until someone tries it on two consoles.**

- Tranh Trứng (Egg Rush), a fourth Co-op mode (Y on the Co-op chooser; AI run = you + 3 AI, rooms = 2-4 consoles):
  - Rules come from the Web source `src/web/pkmsvv-egg-rush.js` on `votrivalley/PKMSVV` branch `feature/v4-endgame-20261215`
    (newer than the pinned Web ref, used as design reference; the older doc `PKMSVV_V15_EGGS_AND_EGG_RUSH.md` disagrees with that code,
    the code wins): 12 minutes, one nest every 30 s placed outside every camera, ten eggs end the match, nearest living player within
    38 px takes it, sealed species rolled at pickup, points x2 for shiny, ranking by points / eggs / earlier last pickup, non-PvP,
    respawn after 2 s at 50% HP, coins 120/90/60/40.
  - Core: `native100/pkmsvv_eggrush.{h,cpp}` (pure rules) + engine hooks in `game.cpp` (`egg_tick`, state hash, bots walk to nests) +
    room protocol bit 16. App: nests, trailing eggs, edge arrow, small board, the reveal screen, coins and +1 support bond per egg.
  - 3DS-own deviations (not parity): the Web requires exactly 4 racers with bots filling, rooms here take 2-4 consoles; XP and level stay
    shared; the species is derived from the room seed on every console (a modified client could read it); no incubator or recruitment-egg
    prizes (coins and bond only), the shiny flag is not persisted, Jirachi's egg is not ported.
  - Verified: host tests (3 engine/rule tests + the Co-op room test now covers the fourth mode, 50 cases / 7562 assertions), emulator
    `egg100` (20x compressed match, all three markers) with screenshots of play, reveal and the chooser. Not verified on real consoles.

- Khai quật hóa thạch (Fossil Expedition), the fifth Co-op mode (Y on the Co-op chooser; AI run = you + 1-3 AI, rooms = 2-4 consoles):
  - Rules from `src/pkmsvv-fossil-expedition-core.cjs` + `FOSSIL_EXPEDITION_V2_FLOW`, `FOSSIL_BALANCE_20261210` and the stage-1 reward doc
    (`votrivalley/PKMSVV` branch `feature/v4-endgame-20261215`): three rocks far from the restorer and each other (3 strikes within 85 px,
    cadence 0.55 s), Golurk (1350 HP, 12 dmg, stands at Rotom) must be beaten and Rotom freed before 4:00 (Rotom's HP falls over those
    240 s; failing = lost at once), Rotom follows its rescuer at 165 px/s without teleporting, merges with the restorer within 110 px,
    then defend (waves of two every 18 s, 80% of the enemies go for the restorer, it has 720 HP, heals 1%/s and loses 0.68 HP/s per enemy near it, max 16) until 8:00.
    Mob tuning by party level (spawn/HP/damage 0.56/0.48/0.576 up to level 10, 0.70/0.60/0.68 from 25), x3 EXP, enemy speed +13.3% per
    two minutes (max +40%). Supplies at the first and third rock. Rewards: first clear 200 xu, replay 120, +20 per optional goal
    (restorer >= 60%, Rotom >= 50% when freed); first clear also gives Kabuto's Dome Fossil and unlocks the lab machine (`expedition-v1.dat`
    counts the clears; `fossil-v1.dat` takes the machine and the fossil).
    Web 4.2.2 newcomer-friendly numbers (commit 2761e4f of `develop/post-4.2-20261221`): the above is the 4.2.2 balance; every fallen trainer, human or AI,
    gets up alone after 3 s even when the whole team is down (the run no longer ends when everybody falls) and the AI no longer walks over to revive.
  - Core: `native100/pkmsvv_expedition.{h,cpp}`; engine: `fossil_tick` in `game.cpp` (placement, digging, boss, escort, waves), enemy targeting,
    spawn/HP/EXP tuning, bots (rocks, Rotom, restorer), room protocol bit 32; app: rocks with a durability bar, Rotom SOS/orb, restorer,
    arrows, small board, notices.
  - 3DS-own deviations (not parity): digging and freeing Rotom are automatic when a trainer stands within range (no action button);
    the supply of a milestone is one extra level-up card pick for everybody (the Web grants a random run-only item), no evolution offer after
    the second rock; Rotom flies straight to its rescuer (no path-finding detours); XP/level stay shared; the Web's Rift stays off;
    online remote humans are not part of the Web reward either, here a room pays every console.
  - Verified: host tests (rules, a two-console scripted mission with equal hashes, mode tuning and bot goals; the Co-op room test now has
    five modes; 53 cases / 7959 assertions), emulator `fossil100` (10x compressed mission, three markers) and a slow `fossilview` tour
    with screenshots of every phase. Not verified on real consoles.

- Đấu Boss Huyền thoại (Legendary Raid), the sixth Co-op mode (Y on the Co-op chooser; locked until Rayquaza is beaten = Chapter 10, as in the Web;
  AI run = you + 1-3 AI, rooms = 2-4 consoles):
  - Rules from `src/pkmsvv-legendary-raid-combat-qa.js`, `-rewards-qa.js` and the docs RELEASE_30_RANDOM_RAID_PLAN / RAID_AWARD_COLLECTION
    (`votrivalley/PKMSVV` branch `feature/v4-endgame-20261215`): a random legend out of the verified 27 (Mewtwo ... Miraidon, equal chances),
    a shared 5% shiny encounter, three phases (65% and 30% HP floors, the engine's own legendary arena) and an eight-minute limit.
    Rewards (own `raid-v1.dat`): +200 xu for a win; the first win gives the species (Pokédex), a shiny win the shiny (after the species),
    every other normal win adds one to a pity that ends at 14 with a surely-shiny encounter (AI runs; a room leaves the encounter to the
    engine's random). Defeat, timeout and abandon pay nothing.
  - Core: `native100/pkmsvv_raid.{h,cpp}` (roster, Web numbers per boss and variant, pick, shiny roll, ledger and file); engine: `raid_update`
    in `core/rift.cpp` re-uses `rift`/`riftboss` (arena, hazards, 3-phase kit), `cfg.raid`, room protocol bit 64; app: chooser row with the
    Chapter-10 lock, a small board (boss, shiny, phase, clock), ledger and notices.
  - 3DS-own deviations (not parity): the boss uses the engine's per-type attack kit, not the Web's per-species signature hazards; its HP is the
    engine's dps-calibrated legend HP scaled by the Web's relative toughness (Web HP / Mewtwo) x2 instead of the fixed Web HP, damage and speed
    scale the same way; six free card picks open the fight (the arena has no farm); bonds are not given; no species picker, no QA picker (as the Web
    owner asked); no Shiny/Normal Box materialisation (the 3DS save is per species) and no Web reward receipts.
  - Verified: host tests (roster, numbers, shiny roll, ledger and file; a two-console scripted fight with equal hashes, forced species and
    shiny, the clock, random draws; the Co-op room test now has six modes; 55 cases / 8551 assertions) and emulator `raid100` (win, reward,
    ledger). Not verified on real consoles.
- Chuyển Sinh (Web 4.0 prestige; Lab screen, press X): every owned Pokémon has its own level 0..100; each step asks three tasks and every level gives
  +0.2% HP and attack (max +20%) in Explore, Arena Solo and the Raid with AI (never in rooms, the weekly challenge or the Champion Arena).
  - Rules from `src/v4/prestige-core.cjs` (`votrivalley/PKMSVV` branch `feature/v4-endgame-20261215`): tasks(level) = defeats 500+50(n-1), Arena win
    1+(n-1)/20, and a rotating third task (Explore clear 1+(n-1)/20, Rift win 1+(n-1)/15, Raid win 1+(n-1)/25, fourth: Champion final 1+(n-1)/25).
  - 3DS deviations: no PokéBox Rank on the 3DS, so any owned Pokémon is eligible once Chapter 10 is done (Web: Rank 5); the Web's fourth task is the
    Tower floor, which is not ported, so a Champion Arena final replaces it; the Web counts the Pokémon that played, here it is the starter of the run
    (or your Arena duel Pokémon); the Web's per-instance Box becomes one ledger per species (`prestige-v1.dat`, a forged line is dropped).
  - Core: `native100/pkmsvv_prestige.{h,cpp}`; engine: `RunConfig::prestige_bp` boosts player 0 only; app: `prestige_tick` (run end), events from the
    Champion claim, `SC_PKM_PRESTIGE` list and detail screens; emulator `prestige100`.
  - Verified: host tests with sanitizers (57 cases, 8634 assertions); ARM build. Emulator `prestige100`: lock, events, advance, file and bonus markers all PASS; the Lab → X list and detail screens were captured. Not verified on real consoles.
- Web 4.0 moves, stage 1 (`gen_moves4.py` writes `native100/pkmsvv_moves4_data.h` and `pkmsvv_moves4_vis.h` from `tools/3ds-native/data/skill-wave1..9.json`, the Web profiles): 57 moves whose families the engine already has. Ten new move stats (`MS_LOWHP`..`MS_MUD`), `kBaseMoveCount`/`kBaseMoveStats` keep Web 3.x data packs and golden tests working, `kMaxMoves` is 320, lockstep magic `PSSI` (protocol 25). `tick_move` records the cast (hp factor, combo, ramp, recoil, tired) the way the Web `recordCast` does and `player_atk_for` multiplies by it. Missing: Hammer/Terrain/Geyser/Trail/Hitrun/Dive families (22 moves) and the 5 support moves (Detect, Shore Up, Roost, Synthesis, Jungle Healing); move icons; the Web says these numbers are not effect-certified.
- Web 4.0 moves, stage 2: the other 27 moves. New families `K_HAMMER`, `K_TERRAIN`, `K_GEYSER`, `K_HITRUN`, `K_DIVE` (field kinds `FK_HAMMER`, `FK_TERRAIN`, `FK_HITRUN`, `FK_DIVE`) ported from the Web `hammer-combat.js`, `terrain-combat.js` and `movement-combat.js` into `core/combat.cpp`; the table now holds 260 moves, `kBaseKindCount` keeps Web 3.x data packs working. The five support moves use the native guard, rest and regeneration code with the Web conditions. Two upstream tests changed only their expected numbers because the table grew (the forged-room test now uses 400 and 500 as out-of-range, the Dark count is 31 and 39). Emulator scenario `moves4100` (markers CAST, RUN): Pikachu gets crabhammer, fire-pledge, water-spout, volt-switch and dive and plays 40 s. Not done: the moves' own icons.
- Lulu (Web 4.0 companion; Lab screen, press Y): Eevee or one of its eight evolutions follows you in an Explore run; one companion per run (Pippi or Lulu).
  - Rules from `src/v4/lulu.js` (`votrivalley/PKMSVV` branch `feature/v4-endgame-20261215`): she starts as Eevee, becomes the chosen form after 1.6 s, then helps
    every 2.5 s against enemies within 240 of you with damage 10 + 3 x level: Eevee slow + brief guard, Vaporeon heal + slow area, Jolteon chain stun, Flareon
    burn with a burst every third hit, Espeon mark, Umbreon guard + hinder area, Leafeon mark + heal on the kill, Glaceon freeze area, Sylveon clear slow + area.
  - 3DS deviations: opens with Chapter 10 (the Web asks the first Sky Tower floor-50 chest; the Tower is not ported); the Golden Lulu statue (automatic form
    swaps, 9,999 Co-op Coins) is not ported because the 3DS has no Co-op Coins; Espeon's +18% mark bonus uses the engine's own shred status (+25%) for 3 s;
    her chatter is reduced to one line. Her pick is `lulu-v1.dat`.
  - Core: `native100/pkmsvv_lulu.{h,cpp}`; engine `lulu_tick` in `core/game.cpp` (`RunConfig::lulu`); app: `SC_PKM_LULU` list, `lulu_overlay`; emulator `lulu100`.
  - Verified: host tests with sanitizers (59 cases, 8735 assertions, every form casts at least twice); emulator `lulu100` (Eevee turns into Jolteon, casts, one
    companion per run, file round trip) and a screenshot of her following the player. Not verified on real consoles.

- Polish after Mega/Co-op: the engine's "Megapiedra" upgrade row is gone from the Pokémon sheet (it had no effect under the Web Mega rules); the Co-op list no longer says Sống Còn/Berry are AI-only; QA screenshot scenarios `megascreen` and `coopscreen`. Not ported and why: **Tranh Trứng** (no source in the repo, only the changelog line "race for ten eggs, final rankings"), **Khai quật hóa thạch** (the Web marks it "Chưa mở" and QA-only: `pkmsvv-fossil-expedition-native.js`, `docs/FOSSIL_EXPEDITION_V2_FLOW_2026-11-18.md`), **Đấu Boss Huyền thoại** (Web branch only, not in the pinned reference).
- Vietnamese gaps found by playing, not by guessing: in autotest the app records every English string that reaches the screen without a Vietnamese entry (`i18n_vi_record`, lines `PKMSVV_VIMISS` in `autotest.log`). A run of eight scenarios found only 26, almost all move names; the real ones are fixed: the Heal Orb texts, `Coin pouch`, `+1 hop`, species names inside sentences ("Kyurem is enraged!", "A shiny Lugia was waiting in the rift!" now match the `{x}` templates), and the move labels in the HUD (the move name is translated on its own before the level is added). About 2100 other dictionary gaps remain, nearly all web-account, cloud, gift and cosmetic text the 3DS build cannot show. The 84 new move names stay in English, as the Web writes them.
- Khai quat teammate AI follows Web 4.1 (commit 27376af, `fossilDecision`): `native100/pkmsvv_fossilai.h` is a pure port; `core/bot.h` (`Bot::fossil_decide`) feeds it the enemies, the people and the machine, and walks to the goal it returns: break out of an encirclement, revive only when the area is clear, guard a weak human, the Boss first, the most dangerous enemy by threat (not the nearest), kite when hurt, keep digging only while nothing is on top of the bot. Only where to stand changes; HP, damage, speed, rewards and the boss are untouched, and people are never driven by it (`Bot::humans`). The 3DS engine aims by its own rule, so the chosen target moves the bot but does not force the aim. Emulator `fossil100` now also prints `PKMSVV_FOSSIL100_AI_PASS` with the role counts (a real run: objective 3223, fight 5110, breakout 128; boss, guard, revive and kite are covered by host tests only, the scenario removes the boss at once). 2 host tests mirror the Web tests.
- Sky Tower (Thap Thien Khong) - rules only so far: `native100/pkmsvv_tower.h` ports `src/v4/tower-core.cjs` (50 floors, floor kinds and goals, enemy strength per floor, three difficulty modes, points per ten-floor section, checkpoint every ten, one-time section claims, boss/chest loot, 12 h cooldown, a text record) with one host test. Playable solo slice: Arena screen, X (after Chapter 10); `native100/pkmsvv_tower_run.*` runs the floors (kills, survive, elites, a guardian every ten), the single clock, per-floor enemy strength, checkpoints, 12 h wait, `tower-v1.dat`, coins and tickets; emulator `tower100` clears two floors at 60 FPS. Also ported: stairs and the floor-50 chest (a floor counts only when you walk onto them), twin bells on floors 5, 15, ... 45 (both within 25 s: +15% HP and bonus coins), Adversity purple circles (1.6 s warning, 12% max HP, every ~8.6 s). Stairs and bells are placed where a straight walk is clear. NOT ported: the Web arena maps, Shadow Mega guardians (legendary stand-ins), points/rewards screen, co-op. The Web marks its Tower as isolated solo alpha (balance, controller and hardware still unchecked).
- PokeBox Rank per species (Web 4.1 `pkmsvv-box-stage2.js`): `native100/pkmsvv_rank.h`, `rank-v1.dat`. An ordinary (not shiny) duplicate recruited locally becomes rank material (coins are still paid as before); Ranks rise on their own at 1+2+3+4+5 duplicates, +6% HP and damage a level, -5% cooldown from Rank 4, for player 0 in solo and AI runs (not weekly, not Wi-Fi rooms). The species card shows Rank and waiting duplicates. NOT ported: individual Pokemon (own nature/ability/lock/team), the Rank 3 branch trait, Ready Team 6 box, selling, Web-save rank import, duplicates earned before this build (the old refunds are already paid).
- PokeBox on the Collection screen: tiles show Rank (R1..R5) and a pink favourite mark; X marks a favourite (when the species has no costume to swap); START now also filters Favourites, With Rank and Max Rank; the species card shows the same. Favourites live in `rank-v1.dat` next to the Ranks. NOT ported: stored individual Pokemon, Ready Team 6 in the box, locks, selling.

## Explore difficulty (Web 4.2, 2026-12-21)
- `native100/pkmsvv_explore.h` ports `src/pkmsvv-quick-region.js` (commits 49b2bec and ceb647f of `develop/post-4.2-20261221`, newer than the pinned Web ref, so it is
  a deliberate catch-up and the pin is unchanged): wild enemies of a solo Explore run (Kanto..Paldea) get a ramp from an easy start (HP 0.65 / damage 0.55 at the
  beginning, rising with the run clock) times a regional factor of 0.49^((9-region)/9), i.e. 49% in Kanto and 100% in Sky (owner 2026-12-30; Web 4.2.3 and the pinned Web ref still have 0.70). Sky, groups, Arena, Sống Còn, Khai quật,
  Rescue and Tháp keep their numbers (`pkmsvv_explore_ease` in `enemies.cpp`).
- The two timed bosses use the eased HP tables times the same factor in every group size (Kanto badge boss 8,820 HP / 9 dmg, final 20,580 / 15; Sky unchanged
  100,000 / 188,000). The pack's old figures (28,000 / 62,000 for Kanto) are no longer used for the bosses.
- Mini-bosses are in `pkmsvv_minis.h`.
- Same strength on every platform (owner 2026-12-30): Android and PC run the Web code. The 3DS now draws the strength of wild Pokemon from every generation, as the
  Web does, and the region only decides how they look; regional forms and egg-only species are out of that draw; the 4% Rare rule applies to whichever Pokemon was
  drawn, also in hordes. Before this, wild HP was up to 22% higher (Paldea and Sky, late) or 16% lower than the Web. Measured in the real Web and in the 3DS core in all
  ten regions from 0:10 to 29:50: HP +0.3..2.0%, damage up to +1.1%, speed 0.1%, XP up to +0.8%; spawn rate, enemy cap, surges and both bosses are equal. The remaining 1%:
  the Web caches an empty Rare list in tiers rolled before Rares are allowed, so it hardly ever shows them. Host test `same wild strength in every region`.

## The 365 moves (2026-12-30)
- `gen_moves4.py` reads `data/v4` plus `data/december-moves-wave1..4.json` (copies of the Web `data/qa` files) and `data/web-move-ladders.json` (rank 2-5 upgrades exported
  from the running Web) and writes `pkmsvv_moves4_data.h`, `_vis.h` and `_ladder.h`. The 84 moves of 4.0 keep their ids; the 105 follow. `kMaxMoves` is 384 and `MoveBits` covers it
  (ids 256-259 could not be vetoed before). A signature move may have four owners (Ruination).
- `ladder_of()` in `moves.cpp`: the 189 newer moves use the Web's rank table; Earthquake, Surf and Geomancy have their own, and the base numbers of Earthquake and Surf are now the Web's.
- `combat.cpp`: `wake()` (Aqua Tail, Kowtow Cleave, Shadow Claw), extra critical chance is added to the player's, cooldowns go on while recovering from Hydro Cannon or Overheat,
  `shot_puddle()` leaves one puddle per shot (also where the shot ends), Torment uses the Web's trail cooldown floor.
- Golden data for the tests: `pkmsvv_test_moves365.h`. Do not edit it by hand.

## Sky Tower: arena and Shadow guardians (this stage)
- `native100/pkmsvv_tower_run.cpp`: every floor now starts in its own walled arena (`World::set_arena`, centred, radius 17 + floor/8 tiles up to 24, theme index
  `1 + (floor*7 + floor/10) % 17`, so it changes every floor) and the climber is put at its middle. The Web's arena is a square with 3x3 pillars (`src/v4/tower-map.js`);
  the 3DS one is round with the engine's themed pillars and pools.
- Elites and decade guardians are the Web's Shadow fighters (`src/v4/tower-guardians.js`): the 14-species rotation, HP 1350/2050/2850/3700/4550 by ten-floor tier
  (5600 on floor 50), damage 30 + 5 a tier, speed 57 + 6 a tier, ranged shots, and Mewtwo / Tyranitar / Rayquaza on floor 50 by mode. Not ported: the Shadow Mega art of
  floor 50 (a private sheet on the Web), the guardians' spell circles, the entrance marker and the minimap arrows of the Web.
- Host test `Sky Tower: every floor has a walled arena and the Shadow guardians follow the Web tiers`; emulator `tower100` still climbs (floor 3, 60 FPS).
- PokeBox individuals (Web 4.1 `pkmsvv-box-stage1/2.js`): `native100/pkmsvv_box.h`, file `box-v1.dat` (text, next to `rank-v1.dat`; the main save and its schema are untouched). Every recruited Pokemon is an individual with its own nature and ability slot (rolled like the Web's `makeOne`: slot 0/1 at random, the hidden one 5% of the time), a lock and a favourite mark. The species card has a fifth tab, "Cá thể": A makes an individual the fighter (its nature and ability become the species' and it is the partner), X locks, Y favourites, START adds or removes it from the Ready Team (one individual per species, six at most). The Ready Team is the Arena team: Arena Solo and the Champion Arena start the run with the team's individual of that species. Rank material = ordinary, unlocked, unmarked individuals that are not the fighter, not in the team and not the oldest ordinary one; Rank raises on its own from those, exactly like the Web, and the `rank-v1.dat` counter follows the spare count. The first start with the box migrates the owned species (one individual each, with the species' current traits), the shinies and the copies that were waiting. Kecleon Mints and Capsules change the fighter's traits too (`box_sync_fighter`). The Collection has a "Trong Đội" filter (START cycles it). Emulator scenario `boxlogic` checks that the team individual is applied for Arena runs and that a Mint or a Capsule changes the fighter. Not ported: selling, the Rank 3 branch, and old pulls cannot be re-rolled. The partner picked on other screens does not change the fighter until A is pressed on the Cá thể tab.

## Keeping the 3DS in step with the Web (drift check)
- `tools/3ds-native/web_drift_check.py` compares the balance numbers the port copied from the Web (Explore ease tables and ramps, every Khai quật number) with
  the 3DS sources, reading the Web side from any git ref with `git show` (nothing is checked out or changed):
  `python tools/3ds-native/web_drift_check.py --web-repo <clone of the Web repo> --ref origin/<branch>`. It prints one line per number and exits 1 on any
  DRIFT or MISSING (a MISSING means the Web file was reshaped and the check's pattern needs updating).
- Run it after every Web release. A DRIFT line is a number to copy over; no history reading needed. Add a number with one `Check(...)` line.
- Today it covers 15 numbers (all match `develop/post-4.2-20261221`). Rank costs, Tower rules and the Arena are still guarded only by their host tests; the next
  step to cut manual porting is to generate those headers from the Web files the way `export_web_pack.py` already does for the regions.
- Not automatable: new screens, new modes and new mechanics are C++ code and still have to be written once for the 3DS.

## Every Web / PC / Android release: how the 3DS follows (owner's rule, 2026-12-27)
The owner wants one port per release, next to PC/Android, with the same version number and the same notes, reaching
consoles through the in-game update. The 3DS version is the PC/Android release it has caught up with (4.2.4 now: prepared together with Web/PC/Android 4.2.4, not public yet).
1. Read the release's commits and notes; run `web_drift_check.py` against its branch for changed numbers.
2. Port what applies to `feature/3ds-alola-badge-alpha100`.
3. Add the release at the top of `tools/3ds-native/web_changelog_vi.txt`, copying the Web notes. `-` in the 3DS game,
   `~` only PC/Android/Web, `!` not ported. Never write `-` for something that is not in the game. Then run
   `python tools/3ds-native/gen_release.py`. This sets the version everywhere: menu, What's New, update check, CIA title version.
4. Host tests, emulator, full CI replay, as always.
5. PC/Android publish their release first. With the owner's explicit OK for that release, push the 3DS commit with
   `[release-3ds]` in its message: the workflow tests it and attaches `PKMSVV-3DS-<tag>.cia/.3dsx` to the public release
   of the same number. Without the marker nothing is published. No public release of that number: the attach job fails; re-run it later.
   A tag of a release that is not ported is refused (`RELEASE_NOT_PORTED_YET`), so old code never ships under a new number.
Limits: the game compares release numbers only, so a 3DS-only fix reaches players with the next number, not by replacing the
file of the same one. The marker path has not run on GitHub yet; the update has not been done end to end on a console.
Owed to the 3DS today: the `!` lines of the changelog (the Prestige task guide, automatic buff choice after MAX, search in the upgrade screen).

## First real-hardware report (2026-12-23, New 3DS, CIA)

The owner installed the CIA and played. Fixed afterwards: companions (Pippi, Lulu, hatched helpers) and eggs are now drawn in the Y-sorted world with their walk/idle sprites instead of an overlay; the Co-op chooser has a mode bar on the touch screen (L/R, D-pad, tap); Rifts open in solo region runs (4, 8, 12, 16, 25 min); the speed button cycles x1, x1.5, x2; the pause screen text is Vietnamese; `bot.h` had a 4-slot array for up to 8 moves (found by the sanitizers once Rifts opened). Still open: the Home Menu kept the old icon after installing over an older CIA (not reproduced; deleting the title in FBI and installing again should refresh it, the save folder on SD is not touched); no choice of which species the Co-op AI plays.

The owner's Pokemon CS icons (egg, Mega orb, berry, Pippi, fossil, Lab, co-op, trophy) are embedded from the Web art in `native100/pkmsvv_csicons.h` and used on the main menu tiles, eggs in the world, the Lab and the Mega screen; the Lab shows the chosen species' sprite and the Mega screen shows the Mega sprites. The HOME Menu icon is unchanged (waiting for the owner to say which image). The autotest `menu` flag crashes on an empty save because it skips onboarding (also in earlier builds); a normal first run was walked through in the emulator and is fine.

Main menu follows the Web flow: Pokémon opens a sub-page (collection, upgrades), Research Lab opens a sub-page (fossils, special powers / Mega stones, Pippi), and credits moved under Options (Y). No contributor credit was removed.

Lulu's portraits from the Web (`native100/pkmsvv_luluart.h`) show in her picker and, with a face for her state, on the run screen. The Sky Tower entry screen uses the Web's tower cover. Checked in the emulator (`lulu100`, `towerscreen`). Not ported from the Web Tower: the golden statue row and the lobby's companion cards.

Companion chatter: Pippi's intro, tease and cheer lines and Lulu's lines with her faces (`native100/pkmsvv_chatter.h`, copied from the Web) show in a bubble on the run screen; display only. Her 16 expression portraits are PMDCollab SpriteCollab portrait/0035 (CHUNSOFT; attribution required, non-commercial), downloaded 2026-12-23 with the owner's OK and checked against the hashes pinned in the Web `scripts/fetch-pippi-pmd.cjs` (`native100/pkmsvv_pippiart.h`). Still missing: her chest, item and fossil lines.

## Menu theo bản Web, nâng cấp toàn đội, khóa Pokédex
- Menu: L mở Pokémon (PokéBox, Pokédex, Nâng cấp), R là cửa hàng; thêm ô Tháp Thiên Không. Trang con ở `pkmsvv_app_pages.cpp`.
- Nâng cấp toàn đội (`team-v1.dat`), theo `src/pkmsvv-global-power.js`; chưa có "Diện tích chiêu" và "Thời gian hiệu lực".
- Chiêu mộ chỉ ra loài đã hạ trong Khám phá một mình, đã tiến hóa thành, ấp ra hoặc thắng ở Raid (`dex-v1.dat`). Sở hữu thôi không còn mở Pokédex, trừ dạng tiến hóa của Baby (luật Web).
  File cũ (`DX1`) được dọn một lần khi mở game: khóa lại loài ở vùng chưa tới; Pokémon và Rank đang có giữ nguyên. File mới ghi `DX2`.
- Khe nứt trong Khám phá theo Web (`rift.js` + `pkmsvv-rift-roster.js`): từ 1:15, thử mỗi 30 giây (20%, 40%…; có boss sống thì không tính), tồn tại 45 giây,
  boss Hiếm 75% / Sử thi 25% đúng vùng, HP 3200+9t, sát thương 36+t/20. Vẫn giữ bộ chiêu 3 giai đoạn của engine 3DS. Kịch bản giả lập: `rift100`.
- PokéBox mở ở trang "Tất cả vùng", L/R mới lọc từng vùng.
- Pippi, Lulu và Pokémon hỗ trợ (cả trứng) theo vào khe nứt như Web; ổ trứng chờ bên ngoài, không tính giờ. Raid vẫn không có bạn đồng hành.
- Gift Code (`pkmsvv_giftcode.h`, X ở menu, cạnh "Có gì mới"): đúng danh mục đóng gói của Web 4.2.3 (12 mã, 10 + 1 nhóm, chỉ lưu SHA-256). Đã nhận ghi vào `gift-v1.dat`
  trước khi cộng quà. Web thêm mã mới thì chép vào CUỐI `kEntries` với số nhóm mới, không đổi số cũ. Chưa port: danh mục ký số tải qua mạng (Web chưa đăng `updates/giftcodes.json`),
  mã hồ sơ cho quà cá nhân, và biên nhận quà khi nhập save từ Web (mã đã nhận trên Web vẫn nhận được một lần trên 3DS).
- Chiêu mộ có lại ×1 (1 vé) theo yêu cầu chủ dự án.
- Chuyển Sinh sửa theo `src/v4/prestige-core.cjs`: +0.5%/cấp, cần Rank 5 và Chương 10, tốn điểm Tháp.
- Chưa thử trên máy thật.

## Mystery Orb theo Web
- Theo `src/v14/orbs.js`: 6 loại, hàng đợi 10, dùng theo thứ tự nhặt, hồi 5 giây, viên đầu tiên rơi cạnh người chơi.
- Cầu Tầm Nhìn vẫn là cơ chế kho báu của 3DS (renderer cố định tỉ lệ, chưa phóng rộng tầm nhìn). Curaesfera không còn rơi.
- Phòng nghiên cứu → Kiến thức: hướng dẫn orb. "Thức tỉnh kỹ năng" chưa port nên không ghi; Cộng hưởng có trang riêng ở màn tạm dừng (X).

## Vòng góp ý 2026-12-24
- Xây dựng trong Phòng nghiên cứu (máy, ngoại hình, tượng vàng Pippi/Lulu 9999) và Xu Đồng Đội: tệp mới `coop-v1.dat`.
- PokéBox: đổi tính cách/đặc tính theo từng cá thể (`pkmsvv_app_box.cpp`). Loài có sau khi mở hộp (Pokémon khởi đầu
  của save mới) giờ được tạo cá thể.
- Nâng cấp từng Pokémon: thêm "Quên Kỹ Năng" (`forget-v1.dat`) thay hàng "thêm bị động" do bản port tự đặt. Chơi một mình.
- Nâng cấp toàn đội: thêm Vùng Kỹ Năng, Thời Lượng Kỹ Năng.
- Co-op: phím Y mở luật chơi của từng chế độ. Chiêu lao tới bấm tay (tự lao chỉ còn cho AI). Tắt thoại bạn đồng hành ở màn tạm dừng.
- Sprite Orb, Berry, huy hiệu PokéBox (Mew) lấy từ bản Web.
- Ghi công: trang ngắn nhúng trong chương trình (`build_credits.py` → `pkmsvv_credits.h`); giữ các dòng giấy phép bắt
  buộc (PolyForm Required Notice của JPTER78, CC BY-NC của SpriteCollab). RomFS `credits*.txt` không còn được dùng.
- Đã kiểm: test máy tính 83/83, orb 15/15, chụp giả lập các màn menu/phòng/co-op/PokéBox/tạm dừng. Chưa chụp nút lao tới
  trong co-op. Chưa thử trên máy thật.

## Vòng góp ý 2026-12-26
- Co-op: bảng thông tin chế độ chuyển xuống màn dưới, bên trái một bản đồ hẹp hơn. Thoại Pippi/Lulu dùng cùng ô đó.
- Đối chiếu với Web `develop/post-4.2-20261221`: thêm 7 Pokémon hỗ trợ còn thiếu (17 loài; `support-v1.dat` cũ vẫn đọc
  được), boss phút 15 là Huyền thoại 30% (trước 15%), boss phút 30 là linh vật vùng cho đến khi vùng được hoàn thành
  một lần (`finals-v1.dat`), quái hoang trong Khám phá vùng trông như loài hiếm độ 1-2, 4% hiếm độ 3 (giữ chỉ số theo mốc).
- Khác Web còn lại ở phần này: luật độ hiếm không áp dụng cho Tháp/co-op/khe nứt (3DS không sinh quái thường trong khe
  nứt); Web chọn loài mới cho từng con quái, 3DS chọn một danh sách mỗi trận.
- Chưa đối chiếu từng dòng: tỉ lệ và giá chiêu mộ, giá nâng cấp trong Phòng nghiên cứu, luật Đấu Trường, số của vật
  phẩm và Berry. Chưa thử trên máy thật.
- Lên cấp: 3 thẻ như Web (bỏ quy tắc 4 thẻ của bản port), nút "Đổi thẻ" bấm Y hoặc chạm khi còn lượt. Số lượt giữ
  nguyên (1 mỗi trận cộng nâng cấp); chưa đối chiếu được với Web vì mã game gốc không nằm trong repo.
- Người dùng đã chạy bản `500adacf` trên máy 3DS thật và gửi ảnh. Sửa theo góp ý: thoại Pippi/Lulu luôn dùng cỡ chữ nhỏ;
  hàng trong Xây dựng tên "Tượng vàng"; Bạc hà và Viên nang không còn con trỏ chọn, ánh sáng chạy qua các ô rồi dừng ở
  kết quả ngẫu nhiên (kết quả được quay và lưu trước khi chạy hiệu ứng, thoát giữa chừng không quay lại được).
- Âm lượng nhạc và hiệu ứng tăng 1,5 lần trên mẫu âm thanh (`louder` trong `audio3ds.cpp`), đỉnh trên 3/4 thang được nén
  để không rè. Độ to chỉ đánh giá được trên máy thật.
- Sửa lỗi cũ: dùng Bạc hà/Viên nang ở tab của loài khi chưa chọn cá thể ra trận thì cá thể không nhận kết quả
  (`App::box_follow`; kịch bản shop100 kiểm tra).
- Tên 25 tính cách để tiếng Anh hết (trước đó riêng Brave và Calm bị dịch). Sửa bản dịch ở `vi_dict.tsv` rồi chạy
  `gen_vi_dict.py`, không sửa tay `pkmsvv_vi_dict.cpp`: số đếm sai làm đọc tràn bộ nhớ.
- Tự cập nhật: cách đánh số cũ từ chối mọi tag 4.x, đã đổi (xem "Release numbers" trong `3DS_ALPHA100.md`). Vẫn chưa có
  release nào kèm file 3DS và chưa thử trọn vòng tải + cài trên máy thật. Người đang dùng bản đóng gói tay phải cài tay
  bản có sửa này một lần (bản cũ vẫn thấy bản mới, nhưng chưa ai kiểm tra).

## Sức mạnh đặc biệt theo Web 4.2.3 (sau af6ee484)

- Năm loại dùng chung một thanh năng lượng 100% (`Player::mega_energy`): đánh trúng +1, hạ quái +2, hạ boss +3; dùng thì về 0, đang bật thì không tích.
- Trang bị ở Chiêu mộ > Sức mạnh đặc biệt. Có tác dụng ở Khám phá một người và Raid với AI (`App::equip_power`). Mặc định vẫn là Mega.
- Dynamax/G-Max giữ phần trăm HP lúc bật và lúc tắt; Z-Power và Terastal đánh theo hệ của viên đã chọn.
- G-Max: 32 dạng (`pkmsvv_gmax.*`), quay Max Soup sau khi có Dynamax Band, mỗi 3 giây một đợt tuyệt kỹ. Lưu ở `gmax-v1.dat`; `power-v1.dat` không đổi định dạng.
- Hình G-Max không nằm trong repo: `fetch_gmax_art.py` lấy từ nguồn mà bản phát hành Web ghim sẵn, kiểm SHA-256, rồi `build_gmax_art.py` đóng gói. CI cục bộ dùng `PKMSVV_GMAX_CACHE`.
- (Đã thay ở mục "Mega: mở mọi dạng có hình" cuối file.) Mega: 9 dạng dùng được, cần Pokémon gốc, đá, Chương 3 và Chương 7. Băng chuyền còn 9 đá thường và 7 đá huyền thoại; đá huyền thoại quay được nhưng Web 4.2.3 không có chỗ nào mở khóa dạng đó, nên 3DS cũng khóa.
- Đền bù một lần 200 điểm cho mỗi loại đá đã quay trước khi dùng được (`mega-comp-v1.dat`).
- Điểm Arena: giải 60/30/15 (lặp lại 50; vùng đã có Ấn Chứng 50/25/10), Ấn Chứng 140, Solo 30/10, Rayquaza lần đầu 100.
- Chương 9 mở khi dùng một sức mạnh trong trận, không phải khi có đá.
- Giao thức Co-op lên 26: các máy phải cùng bản mới. Chưa thử trên máy 3DS thật.

## Cân bằng, Arena và Sưu tầm theo Web (sau 3af3f7f8)
- Số của chiêu: chạy `native100/build_web_moves.cjs <game/js>` bằng node khi Web đổi cân bằng, rồi cập nhật `gamedata.cpp` và golden
  trong `test_native100.cpp`. Bảng tiến hóa: `build_web_evo.cjs` → `pkmsvv_web_evo.h`.
- Một số test của engine gốc giữ số cũ đã chuyển sang số Web (tienda, sim, golden, datapack, save, halloween); không bỏ test nào.
- `pkmsvv_duel.*` là AI đấu; `Game::duel` là trạng thái. `pkmsvv_collect.h` là Sưu tầm và vé chương (`collect-v1.dat`).

## Mega: mở mọi dạng có hình (30/12/2026)

- Chủ dự án yêu cầu: dạng Mega nào có hình thì dùng được trong trận, và xác nhận hình đã được phép dùng công khai. Ghi công giữ nguyên trong `CREDITS.md`.
- 90 trong 96 dạng dùng được. Chưa có hình: Pyroar, Meowstic, Golisopod, Falinks, hai Magearna.
- Luật: có Pokémon gốc + đá + Chương 3 + Chương 7. Đá huyền thoại quay ra là dùng được. Mega Rayquaza không có đá: hạ Rayquaza ở Vùng Trời (`champ_.sky`) là mở.
- Loài có hai dạng (Charizard, Raichu, Mewtwo, Absol, Garchomp, Lucario): bấm A trong danh mục Mega để chọn; lưu ở file riêng `mega-pick-v1.dat`, không đụng save chính.
- API trong `pkmsvv_mega.h`: `mega_playable`, `mega_form_engine`, `mega_form_sprite`, `mega_have`, `mega_pair`, `mega_run_slots`.
- Sửa lỗi: đối thủ Arena/Champion hóa Mega trước đây hiện hình Mega Venusaur; nay dùng `mega_rival_engine`.
- Danh mục: Rayquaza hiện dáng của chính nó thay cho huy hiệu Mega phóng to.
- Giao thức Co-op lên 31: mọi máy trong phòng phải cùng bản. Chưa thử trên máy 3DS thật.
- Gigantamax (32 dạng) đã mở sẵn từ trước. Dynamax, Z-Power, Terastal không có hình riêng theo loài.
