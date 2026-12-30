# Native 3DS Alpha10.0 — Alola and Region Badge ledger

Branch `feature/3ds-alola-badge-alpha100`, on top of Alpha09.9
`34eeea01b3da1447a760ebe239bbd775e9c57530`. Engine pin, Web reference pin,
toolchain digest, Title ID, product code, save root and save ABI are unchanged.
CIA version 0.10.0. Experimental QA, not a stable release, not pushed or merged.

## Changes

- All ten regions are now playable. Galar (Gen 8, Eternatus) and Paldea (Gen 9, Terapagos)
  follow Alola; the Sky Pillar (Tháp Thiên Không, Rayquaza) opens only with all nine earlier
  badges and draws from every generation but never regional forms. Terrain reuses existing
  engine biomes (Galar: dojo, Paldea: red desert, Sky: peak), not the Web maps. The Web row
  for each region (boss HP, damage, 15/30 minute timers) is the one used.
- Alola (index 6, Gen 7) is playable after the Kalos badge: native Gen 7 cast,
  Web boss row (15 min 76000 HP, 30 min Necrozma #800 146000 HP), thief #722.
  Terrain is the engine's existing biome slot 6, not a port of the Web map.
- `core/pkmsvv_badges` replaces six copied save/load blocks. Same file names and
  marker bytes; `alola-progress-v1.{dat,bak}` is new.
- A damaged copy is moved to `<name>.corrupt` before writing, so saving does not
  depend on `rename()` replacing a file. The old code did depend on it. Whether
  real hardware refuses is **unconfirmed**: Azahar on Linux allows the replace
  (`PKMSVV_BADGE100_FS rename_over_existing=allowed`).
- A failed badge write notifies once and retries every 5 s while the claiming run
  is still in memory (old code retried every frame, silently).
- Notices no longer call already playable regions unported.
- New profiles start as Pikachu after the current Web prologue; the upstream
  personality quiz is skipped. Existing saves are not modified.
- The upstream pokesurvivor.com account prompt, menu shortcut (X) and settings
  row are removed.

- Pippi tips: a dialogue box (Clefairy sprite, Vietnamese lines from the Web guide) shows once on
  the first menu, the region chooser, before the first Explore run, and the Co-op chooser. Lines that
  promise things the 3DS does not have (Pippi healing or buffing, Berry, PokéBox, Research Lab) were
  left out or trimmed; the dash line uses X. "Shown" flags live in `pippi-guide-v1.dat`, not the save.
  This is only the tips, not the Pippi companion: no Bond, no support skills, no portraits, no chat.
- Vietnamese UI, in three layers. (1) About 190 strings written in the code were translated in
  place (match screens, collection, upgrades, Chiêu mộ, ficha, Co-op rooms). (2) A Vietnamese layer
  sits on top of the engine's own English translation (`i18n_set_vi`): `vi_dict.tsv` holds ~520
  exact strings and `vi_templates.tsv` ~100 number templates (missions, achievements, rarity
  names), turned into `pkmsvv_vi_dict.cpp` by `gen_vi_dict.py`. (3) Settings, the "Có gì mới"
  screen (now PKMSVV notes, with a "Chưa có" list) and the Co-op chooser are fully Vietnamese.
  The language is fixed to Vietnamese; the Spanish/English toggle and the upstream update row are gone.
  NOT translated: the engine's 3,500-entry Web table beyond the ~620 entries above (ability and move
  descriptions, many names, long texts), the account, update and gift screens, and Pokémon, move
  and Z-Move names (kept in English, as the Web does for moves).
- Co-op: the menu opens a chooser in the Web layout (six modes listed; only Sống Sót exists).
  "Tạo phòng / Tham gia" goes to the engine's own room screen (local wireless or its relay, which is
  disabled in this build). "Chơi với 1/2/3 AI" starts a Sống Sót run with bot teammates in the
  single-player step loop. Sống Còn, Tranh Trứng, Berry, Fossil and Legendary Raid are not ported.
- Chiêu mộ odds follow the Web Beta: Legendary 0.5% (engine had 1.5%), Common 46% (45%).
  Applied at start-up; the pity (a Legendary guaranteed after 70 pulls) and the free pulling of
  any species are still the engine's, so the real Legendary rate stays above 0.5%.
- Main menu follows the Web order and names; Túi đồ and Kecleon shop have their own
  entries. Kecleon shop is Vietnamese, Bạc hà and Viên nang are random as on the Web,
  the Hidden Capsule is no longer sold, and Bag items sell for half price (Y twice).
  Not done: Kẹo Tái Huấn Luyện, TM Trống, Berry tab, Co-op replacement.

- Vietnamese font: Pixelify Sans, the large UI font, lacked 92 Vietnamese letters (Ọ, ạ, ế, ơ, ư...),
  so the build had borrowed them from DejaVu, which did not match. `pkmsvv_fix_viet_font.py` now draws
  the missing dot-below, hook and horn marks on the font's own pixel grid and assembles all of them.
  The capital C is opened up too: it read as O ("CHỌN" looked like "OHỌN"). Stacked marks on capitals
  sit side by side to stay inside the line. Judged by eye on the emulator; not tested on hardware.
- The ten Web region covers are now the top-screen background of the region selector
  (darker while a region is locked). Source: `assets/3ds-native/region-covers/`, the
  owner's Web assets, centre-cropped to 400x240 and converted to RomFS textures at build
  time (`build_region_covers.py`, needs `tex3ds`). The Fusion icons were deliberately
  not ported (owner decision).

Menu, Co-op and shop differences: `3DS_WEB_MENU_AUDIT.md`.

Apply with `python tools/3ds-native/prepare_native.py <fresh v1.0.0 tree>`
(default `--alpha 100`). CI: `.github/workflows/build-3ds-pipeline100.yml`.
The 099 workflow and its eight scenarios are kept.

## Verification (local WSL replay of the workflow, not GitHub Actions)

- Selected host suites with ASan/UBSan: 30 cases, 42,904 assertions passed.
- Full host run (count in `qa/host-full.log`); 2 cases excluded by name:
  the upstream title check (this fork renames the game) and the weekly golden
  (the committed golden data has fewer than 40 weeks and the upstream Web
  sources to regenerate it are not published). Both also fail on Alpha09.9.
- Twenty Azahar 2126.2 scenarios (the previous ones plus `galar`, `paldea`, `sky` and their gate runs): the eight Alpha09.9 ones, `alolagate`, 45 s `alola`,
  `cover100` (all ten covers load at 400x240 and free), `shop100` (real Mint, Capsule, Hidden Capsule and sell screens), `badge100write`,
  `badge100read` (separate boots).
- Manual emulator pass: new profile, story, starter, Explore, Alola run reached
  through the real menu; six Alpha09-format badge files unlocked Alola.

## Performance (Azahar, New 3DS mode, software GL on a PC)

| Run | Median / p95 / p99 frame | Worst | Frames > 50 ms |
|---|---|---|---|
| Alpha09.9 rebuild, 300 s soak | 17 / 17 / 20 ms | 209 ms | 1 |
| Alpha10, 300 s soak | 17 / 17 / 20 ms | 210 ms | 1 |
| Alpha10, 45 s Alola | 17 / 17 / 19 ms | 214 ms | 2 |

This says nothing about Old/New 3DS hardware.

## Known issues and not verified

- Sky Pillar: the Web has its own progression for this region; only its boss row, unlock rule
  (nine badges) and mixed-generation pool are implemented. The rest is unverified.
- The Galar, Paldea and Sky terrain slots are existing biomes with their old (Spanish) names.
- Glyphs I drew (dot below, hook, horn, stacked marks) were checked on the emulator only.

- The inherited engine "What's new" screen (English, mentions pokesurvivor3ds.com) still
  opens on first boot.
- `tests/test_tienda.cpp` was edited: the Hidden Capsule is no longer purchasable, so its
  "not enough coins" check now expects "not on sale".
- Item prices stay in Pokémonedas; the Web daily-TM swap is not applied.

- No physical hardware: boot, audio, touch, buttons, install-over, SD behaviour.
- No 30-minute real-time Alola match; the 30 min boss was reached by time skip.
- If a badge write keeps failing until another run starts, that claim is lost.
- QA mode `region` on a save with no partner crashes (null Pokémon in
  `player_init`). Normal boot sends new players to starter selection first.
  Inherited, left unchanged.
- The minimap names the Alola terrain "Rift · Emerald Jungle".
- Rebuilding one tree twice is byte-identical, but the rebuilt Alpha09.9 3DSX
  differs from the earlier local one (`91d4953b…` vs `09e96655…`). Same size and
  identical RomFS (4697 files); cause of the code difference not determined.
- Ký Ức (menu item 11): chapters 1-7. The top screen shows the Web illustration of each line (15 images from
  `assets/3ds-native/story-art/`, converted to RomFS textures at build time), the bottom screen the dialogue; progress is in
  `story-progress-v1.dat` (separate from the game save). Chapters 8-10 are shown
  locked because they need Arena, Mega and Crown Seals, which the 3DS build lacks.
  The chapter lines mention Fusion and LAN as the Web does. Host tests
  (`PKMSVV100 Memories`) and emulator `story100` cover the unlock order and the file;
  not run on real hardware.
- Research lab (menu item 3): fossils dug from broken rocks in Explore, revived into the 15
  fossil Pokémon; state in `fossil-v1.dat`; fossil species are removed from gacha pools and wild
  bags. The machine unlocks after the first finished Co-op run with AI (a 3DS stand-in for the
  Web's Co-op lab mission). The menu is now 13 items in 5 rows. Host tests and emulator
  `lab100` cover rolls, the guaranteed Dome Fossil, revival and the file; not run on hardware.
- Berry: ten Berries with the Web prices and rules (Oran, Sitrus, Liechi, Salac, Ganlon, Leppa, Lum,
  Petaya, Starf, Enigma). Bought in the shop's third tab, up to two picked before each Explore run
  (10 s, START to go, B for none), consumed on use, effects in the solo run only. State in `berry-v1.dat`.
  Starf and Enigma are only rewards of Giải Cứu Berry (below). Host tests cover the numbers and the engine hooks (cooldown, armour, heal, Enigma);
  emulator `berry100` covers buy, equip and the file; not run on hardware.
- Also in this build: 304 more Vietnamese strings (natures, Orbs, plates, in-run texts).
- Sống Còn (Co-op chooser, Y switches Sống Sót / Sống Còn): 2 to 4 players, you plus 1-3 AI teammates
  (the engine's four-player limit; no Wi-Fi rooms yet). Rules follow docs/BATTLE_ROYALE_10_NGUOI.md and the
  Web menu text "vòng an toàn thu nhỏ, người cuối thắng": shared map and monsters, HP 0 = out for good (no
  revive), spectating, a red safe zone that shrinks from 700 px to 90 px (2 px/s, 6% max HP per second
  outside), last one alive wins, ranks by order of elimination (a tie goes to the higher slot). The
  upstream Web game code (js/net/coop.js and friends) is not in this repository, so the zone numbers, the
  shared XP/level-ups and the AI-only lobby are this port's own design, not a copy of the Web rules.
  Finishing a match (a real ending, not quitting) records Sống Còn; a Sống Sót match needs 60 s, or a wiped
  team after 5 s (AI teammates count, a deliberate 3DS rule). Progress is in `story-progress-v1.dat` (M=).
- Giải Cứu Berry (Co-op chooser, Y cycles the modes): ported from the Web source (src/pkmsvv-berry-rescue.js,
  which is in this repository). Three trees of 180 HP, enemies walk to the nearest living tree and bite it (0.11 HP/s
  per enemy within 105 px, at most 3/s, x1.8 with a boss close), boss waves at 4:00 and 8:00 (3800 and 7900 HP),
  enemy speed +13.3% per two minutes, no Rift, Judgment or story bosses, players cannot walk through a trunk, bots
  patrol the trees with the Web's defendGoal. At 8:00 the match is won once the last boss is down (or 30 s later);
  all trees lost = defeat. Rewards: each tree left rolls 30-35% for a Berry, all three trees alive always gives one
  more (Enigma 1.5%, Starf 3%, Petaya 7.5%, Lum 8%, else Oran..Leppa), added to your Berry bag only (AI have none).
  Your teammates are AI (2-4 players, no Wi-Fi rooms), only the normal difficulty (no Easy), simple C2D trees.
  Host tests and emulator `rescue100` (the 480 s compressed 20x, real bosses and ending) cover it.
- Arena Solo 1v1 vs AI (menu item 5, Web src/pkmsvv-arena-solo.js): locked until chapter 7 is read and both
  Sống Sót and Sống Còn are finished. Ready Team of up to 6 owned species (`arena-v1.dat`; the Web keeps
  individual Pokémon in PokéBox, the 3DS save only has species). 10-15 min farm with x2 spawns and XP and no
  story bosses, Rift or Judgment, 30 s warning, 10 s pick on the bottom screen, 3 s intro, then a duel: 320 HP
  baseline with your learned moves against a rival from the Web pool at 90-120% of it, in a walled arena that
  shrinks from 20 to 9 tiles after 150 s; at 240 s the higher HP fraction wins. Not ported: the Wi-Fi invite,
  the Champion tournament, Crown Seals, Arena points. The rival uses the engine's ranged enemy behaviour, not
  the Web's champion AI, and coins earned while farming are kept as in any run. Menu labels now use one size.
  Host tests (`PKMSVV100 Arena Solo`) and emulator `arena100` cover it; not run on hardware.
- Support Pokémon from egg nests (Web src/v15/eggs.js), real solo runs only: two slots; a nest appears off
  screen (first at 55 s, then about every 100 s) with an edge arrow; stand on it 2 s; the egg hatches by fighting
  (24 s, -1.5 s per kill, -5 s per level, at least 10.7 s, +3 s per hit); eight babies plus Ditto 8% and Mew 4%
  help (stun, physical/special buff, slow, heal, shield, magnet, sleep, Ditto hit, Mew area); stats 50-80% (Shiny
  100%); they take capped contact damage and a new nest follows 20-60 s after one faints. Bond per species is in
  `support-v1.dat`. Not ported: enemies targeting supports, projectiles and hazards hitting them, Ditto copying
  your moves (it uses the Web's own fallback hit), egg art. Off in weekly, group and QA runs unless QA asks.
  Host tests (`PKMSVV100 support eggs`) and emulator `eggs100` cover it; not run on hardware.
- Self-update (the owner asked for it on 2026-12-08, replacing the notice-only version): once per launch the
  game reads the repository's public releases in the background. A newer release that carries a 3DS file shows a
  bar on the menu; START then A downloads it. The file must be from this repository and match the size and the
  SHA-256 GitHub publishes; a .cia must also have this Title ID and a higher title version. It installs as the
  game closes. The installed title is never deleted first (the engine's own installer would delete on failure and
  is not used), so a failed install leaves the old version. A .3dsx is swapped, keeping `anterior.3dsx`. Where
  self-install is impossible the screen shows a QR code. Trust model: whoever can publish a release in this
  repository can ship code to players (no separate signing key).
  To ship 3DS with PC/Android see "Every Web / PC / Android release" in `3DS_HANDOFF.md`. No release carries a 3DS file yet.
  Release numbers: the first rule stopped at 3.64 and refused every 4.x tag. Since 2026-12-26 the CIA title version is
  `1024 + (X-3)*8192 + Y*128 + Z` (3.0.0 to 9.63.127; the hand builds up to 11f2c915 are 1024; since 2026-12-27 every build carries the number of the release it has caught up with), in `pkmsvv_update.cpp` and
  `release_serial.py`, which the workflow calls. makerom 0.19.0 drops the middle six bits of that number (found
  2026-12-27 before the first public file), so `cia_version.py` writes it into the finished CIA and reads it back. A patch number above 127 or a minor above 63 stops the build.
  Checked: host tests (SHA-256 vectors, asset picking, title versions); emulator `update100`; manual emulator
  runs of the real GitHub request, a real redirected download verified by SHA-256 (a wrong hash leaves no file),
  and CIA install (wrong title refused, right one installed, same version refused). NOT checked: any of it on a
  real console, and no end-to-end update from a real release.
- Memories chain: chapter 5 opens by reading chapter 4; chapter 6 needs chapter 5 read and both modes
  finished; chapter 7 also needs 5 Berry types used. Chapters 8-10 still need Arena, Mega and Crown Seals.
  Host tests (`PKMSVV100 Memories chain`, `Sống Còn`) and emulator `royale100` cover it; not run on hardware.
- Pippi's tips only (no Pippi companion), chapters 8-10, regional Rank,
  Raid lobby, Web save import and crossplay are not implemented.
- Raid and Explore bosses follow Web 4.2.3 (`pkmsvv_raid`, `pkmsvv_raidai.h`, `pkmsvv_minis.h`): fixed boss HP, locks at
  65% and 30%, species signatures, no free opening levels, mini-bosses at 3/6/9/12/15 minutes, boss guards. Co-op protocol
  is 27, so every console in a room needs this build. Emulator `raid100` and `mini100`. Not run on hardware. Open differences: `3DS_LOGIC_AUDIT_4.2.3.md`.
- Web 4.2.3 numbers for level cards, personal upgrades, Arena Solo, Champion, Berry Rescue, Tower routes and the incubator
  price (Co-op Coins). Hard and Adversity floors live in `tower-hard-v1.dat` and `tower-adversity-v1.dat`; an old Tower
  record counts as Normal. Co-op protocol is 28. Host tests `Web 4.2.3 numbers`. Not run on hardware.
- Web controls (`pkmsvv_pad.h`, `pad-v1.dat`), decorated lab rooms (`pkmsvv_labtheme.h`, `labtheme-v1.dat`), Web 4.2.3 recruit
  odds and 150-pull guarantee, every move firing in every mode, 3-8 skill slots per player, Wisdom card, boss control limits
  and the Pippi training reset. Co-op protocol is 29. Host tests `PKMSVV100 pad`, `lab theme`, `recruit`, `every move`,
  `Wisdom`, `boss cannot be kept stunned`. Not run on hardware; frame rate with four full move sets is not measured.
- Web 4.2.3 Legendary "+" moves (`move_plus_info`), regional forms in solo Explore (`pkmsvv_forms.h`, `rank-forms-v1.dat`) and
  the two-form Eternamax final of Galar. Host tests `PKMSVV100 signature plus`, `regional forms`, `Eternamax`; emulator scenarios
  `form100` and `emx100`. Solo only: the co-op protocol stays 29. Not run on hardware.
- Skill resonance (`pkmsvv_resonance.*`), Prestige milestones and auras (`pkmsvv_prestige.h`, `csfx-v1.dat`) and the six Orb
  achievements (`pkmsvv_orbach.h`, `orbach-v1.dat`), from Web 4.2.3. Host tests `PKMSVV100 resonance`, `prestige milestones`, `Orb achievements`;
  emulator scenario `reso100`. `moves4100` now brings an enemy next to the player, because it passed only by luck of the run.
  Solo only: the co-op protocol stays 29. Not run on hardware.
- Item art of the special powers (`build_power_items.py` -> `pkmsvv_poweritems.h`, `draw_power_item`): the Web's own Mega Stone tiles
  and pictograms on the recruit screens and in the Lab catalog, now a grid that also lists the Dynamax Band and the 32 Max Soups.
  Species whose soup is not owned are silhouettes, as on the Web. Not run on hardware.
- Web balance and duels (after 3af3f7f8): 103 move numbers, buffs, enemy curve, drops, held items and the evolution choice of the Web;
  Arena/Champion rival port (`pkmsvv_duel.*`), Song Con zone, collection goals and chapter tickets (`pkmsvv_collect.h`,
  `collect-v1.dat`). Golden values come from the Web's own code run in node. Co-op protocol is 30. Not run on hardware.

- Every Mega form with its own art (90 of 96) can be used in a run; legendary forms open with their stone, Mega Rayquaza by beating
  Rayquaza in the Sky; species with two forms keep a choice in `mega-pick-v1.dat`. Arena and Champion rivals show their own Mega. Co-op
  protocol is 31. Host test `PKMSVV100 every Mega form shows its own art, not the ordinary Pokemon`; `mega100`, `arena100`, `champion100`.
  Not run on hardware.
- Owner request of 2026-12-30, same change on the Web branch `feature/web-mega-all-art`: Kanto keeps 49% of the 4.2 stats (70% of the
  former 70%) and the share rises to 100% in Sky; the Christmas lab room is retired whatever the clock says (a saved choice falls back
  to the basic room, `labtheme-v1.dat` is not rewritten). Co-op protocol is 32. `web_drift_check.py` against the pinned Web ref reports
  the Kanto share as different on purpose, because the pin is unchanged. Not run on hardware.
- The 105 December moves (365 in all), the Web's rank upgrades for the 189 newer moves, and the same Explore strength as the Web in every region.
  Co-op protocol is 33: every console of a room needs this build. Host tests `all 365 moves`, `one slash forward`, `recovering after Hydro Cannon`,
  `one puddle per shot`, `same wild strength`; emulator scenario `moves365`. Not run on hardware.
- Version 4.3.0 (serial 4003000, CIA title version 9600), prepared together with Web/PC/Android 4.3.0; not public yet. A console on 4.2.3
  is offered it by the in-game update once the release carries the 3DS files. Host test `the 4.3.0 release reaches a console on 4.2.3`.
