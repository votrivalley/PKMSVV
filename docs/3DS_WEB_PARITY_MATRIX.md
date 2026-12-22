# Native/Web parity at Alpha10.0

See `3DS_ALPHA100.md` for evidence added after Alpha09.9.

| Area | Native state | Evidence / remaining work |
|---|---|---|
| Native ARM11 runtime | Present | Rebuilt baseline and final 3DSX/CIA, actual Azahar execution |
| Existing Kanto–Kalos regions | Present, inherited | Generated actual boss scale/gates, six-region host checks |
| Alola | New in Alpha10 | Host cast/boss/gate and 10 min bot checks, Azahar gate and 45 s run; terrain placeholder |
| Region Badge persistence | Hardened in Alpha10 | Host strict-rename tests, two-boot emulator check; hardware unverified |
| Galar/Paldea/Tháp Thiên Không | New in Alpha10 | Host gen-purity, boss and kill-gate tests; Azahar gate and 45 s runs; Tower: own round arena per floor, Web Shadow guardian tiers, stairs, twin bells, Adversity circles; Web square map, Shadow Mega art and spell circles not ported |
| Boss clock 15/30 minutes, kill-gated badge/final | Present | Actual native host spawn/kill tests and Kalos emulator gate |
| Generated region mascot/HP/damage/chance | New narrow integration | JSON/header drift tests + runtime probe |
| Eight learned moves/Fusion/paged touch UI | Present, inherited | Native Fusion, touch and skill assertions |
| Explore 1x/1.5x speed controls | Present, inherited | Native real-time speed QA |
| Explore balance (Web 4.2: Kanto 70%, tapering to Sky) | Present | Wild enemies of a solo run and both timed bosses; mini-boss ramp not ported; host test `Explore ease` |
| Native save and fallback | Existing ABI retained | Native .bak fallback and separate-boot fixture write/read |
| 1025 national species / all forms | Not certified as complete | Existing engine tables/assets retained, not a new full roster port |
| PokéBox, per-species Rank and individual Pokémon | Partial | Rank 0..5 per species from recruited duplicates (+6% HP/damage a level, -5% cooldown from 4), shown on the species card. Collection tiles show Rank and favourites, with Favourites/Rank filters. No individual Pokémon, locks, Ready Team in the box, Rank 3 branch or Web-save rank import. |
| Legendary Raid (Co-op mode 6) | Partial | Random legend of 27, 5% shiny, 3 phases, 8 min, +200, species/shiny/pity ledger, Chapter-10 gate; engine kit instead of per-species Web hazards, HP calibrated, no Web receipts/Box |
| Chuyển Sinh (Web 4.0 prestige) | Partial | Levels 0..100 per species, 3 tasks per step with the Web table, +0.2% HP/attack per level in Explore, Arena Solo and the Raid with AI; no PokéBox Rank (any owned Pokémon once Chapter 10 is done), the Tower task is replaced by a Champion final; rooms, weekly and Champion Arena stay neutral |
| Lulu companion (Web 4.0) | Partial | Eevee + 8 forms with the Web numbers, 1.6 s evolve, 2.5 s help, one companion per run (Lab Y); opens with Chapter 10 (no Tower), no Golden Lulu statue, no auto form swaps, Espeon bonus via the engine shred status |
| 84 new Web 4.0 moves | Partial | All 84 moves are in the table (260 in all) with the Web numbers, bilingual text and type effects, and the Web damage rules: more damage at low HP, combo and ramp factors, self recoil, recovery after heavy charges, finishing blows. The five new families (hammer, terrain, geyser, hit-and-run, dive; Torment is filed with terrain) and the five support moves (Detect; Shore Up and Roost only under 40% HP; Synthesis and Jungle Healing only when hurt) are written from the Web combat modules and tested on the host. The emulator scenario `moves4100` casts one move of each new family for 40 s (all five cast; 59.8 FPS average in Azahar). Missing: own move icons (type icons stand in) and a real-device check. The Web marks these 84 as alpha, not certified against the original effects. |
| Web full story / ten chapters (Ký Ức) | Partial | All ten chapters are playable with the Web's Vietnamese lines and illustrations (chapter 1 is the intro the app already owned; 2-10 come from `pkmsvv_story_data.h`, generated from the Web source) and are unlocked by real play with the Web gates: first finished run, 8 moves in one run, 6 Orb types, Sống Sót + Sống Còn, 5 Berry types, Arena (chapter 8), the first playable Mega (chapter 9), ten Crown Seals + Rayquaza (chapter 10). The 16 illustrations are shown on the top screen with the text on the bottom. Missing: animation, the Pippi sprite, the Web's purple-reward sync and an in-game check on a real console. |
| Pippi first-time tips | New in Alpha10 | Host test (lines and flag file); emulator screenshot |
| Pippi companion (Bond, support skills, chat) | Partial | Bond 1-10 from XP, five trainable skills (heal, buff, slow, shield, cousin Pikachu) with the Web numbers and gates, one revive per run at bond 10, Pippi's Vietnamese lines in a strip on the bottom screen, a menu entry for bond and training, state in `pippi-v1.dat`. Solo Explore only (not Co-op, Sống Còn, Rescue or Arena); no Pippi sprite animation in the story. Host tests and the `pippi100` scenario pass; no real-console check. |
| Sống Còn (battle royale) | Partial | 2-4 players with AI teammates, shrinking zone, no revive, last alive wins, ranks, completion recorded. Not the Web rules byte for byte (upstream code absent), no Wi-Fi rooms, no 10-player rooms, shared XP |
| Memories chapters 5-10 | Done on the host and in the emulator | Text is generated from the Web source (`pkmsvv_story_data.h`); the line counts of chapters 8, 9 and 10 (4, 9, 6) were checked against the Web arrays, chapters 5-7 were not recounted. Covered by the host test "Memories 8-10" and the `champion100`, `mega100` and `sky100` scenarios. |
| Arena Solo 1v1 vs AI | Partial | Web numbers and unlock rule, species-based Ready Team, engine ranged AI; no Wi-Fi invite |
| Champion Arena | Partial | Ten regions with their Champions, the 16-entrant bracket, farm then 120 s duels, Mega phase at 50% HP, third place, ranks, once-per-rank rewards, Crown Seals, `champion-v1.dat`, the Rayquaza fight and Chapter 10. Host tests plus the `champion100` and `sky100` scenarios. Missing: Arena Points, Wi-Fi and 1v1 invite modes, the post-game league map, Mega art for Champions, a team pick (you duel with the run's Pokémon). |
| Support Pokémon (egg nests) | Partial | Nests, hatching, ten helpers, bond file; no enemy aggro on helpers, no Ditto move copying, simple egg drawing |
| Berry items | Partial | Ten Berries, Web prices and effects, shop tab, pre-run picker (max 2), consumption, `berry-v1.dat`. Starf and Enigma come from Giải Cứu Berry only, no Berry sprites |
| Giải Cứu Berry (Co-op mode) | Partial | Rules, numbers and rewards from the Web source; AI teammates only, normal difficulty only, simple trees, no Wi-Fi rooms |
| Tranh Trứng (Co-op mode) | Partial | Rules from the Web code (nests, sealed eggs, ranking, coins, bond); AI run = you + 3 AI, rooms 2-4 consoles, no incubator prizes, species derived from the room seed |
| Khai quật hóa thạch (Co-op mode) | Partial | Rocks, Golurk, Rotom escort, restorer defence, Web 4.2.2 numbers (720-HP restorer with 1%/s repair, mobs at 80% of the old curve, x3 EXP, everybody gets up alone after 3 s) and reward loop (200/120 + 20, Kabuto, machine); automatic dig/rescue, one extra card as supply, no Rift, no evolution offer |
| Research lab (fossils) | Partial | 15 materials, 15 recipes, Web drop rates and region pools; breaking a rock in Explore can drop a fossil; the lab revives the fossil Pokémon; fossils are removed from gacha and wild spawns. The Web unlocks the machine with the first Co-op lab mission, which the 3DS lacks: the 3DS unlocks it with the first finished Co-op run with AI teammates (a stand-in, not the Web rule). No lab art, no Pippi lab lines, no dex-defeat ledger entry |
| Region cover art | Ported (10 images) | Native `cover100` scenario and screenshots; other Web art not ported |
| Main menu, Kecleon shop, Bag | Partly aligned in Alpha10 | See `3DS_WEB_MENU_AUDIT.md`; Co-op, Berry, TM Trống, Kẹo Tái Huấn Luyện open |
| All items/evolutions/Fusion combinations | Partial inherited implementation | Full table-by-table and gameplay audit remains |
| Web save import into native | Partial | Put the Web export (.json, the envelope or a bare save) at `sdmc:/3ds/pkmsvv-kanto01/import/web-save.json`; on the next start it is merged with the console save (both sides kept, Web wins only where the 3DS has nothing), the console save is first copied to `save.antes-de-importar.json`, the merge is refused if it would lose anything, and the file is renamed `web-save.da-nhap.json` (or `.loi.json` with a notice). Host-tested; not yet tried with a real Web export on a console. |
| Co-op chooser and AI teammates | New in Alpha10 | Host test with three bots, Azahar `aicoop100`; room play between consoles not tested |
| Three-mode cross-platform multiplayer | Not certified here | No PC/Web/APK/3DS crossplay claim |
| Old 3DS / New 3DS hardware performance | Unverified | New3DS-mode Azahar only, hardware QA still required |
| Physical touch/controller/audio/install-over | Unverified | Injected native autotest input is not physical hardware QA |

Do not mark a checklist complete merely because a data row or UI label exists.
Next slices should select one bounded feature and add actual engine acceptance.
