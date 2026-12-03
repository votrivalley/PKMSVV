# Pippi — tuyến truyện 10 chương, mốc nhận nhầm (2026-12-03)

User reopened the frozen RC1 scope specifically for Pippi story and the existing Cousin skill's unlock; no other gameplay expansion. Pippi is male, Southern Vietnamese, teasing but caring. New starts still use Pikachu. Before visible Chapter 5, Pippi treats the starter as his little cousin (anh/em, em họ); after reunion, tui/ní, bạn thân; addressing the real Pikachu cousin, anh/em. Older non-Pikachu starters retain neutral friendship before reunion; no forced starter changes.

| Chương | Beat |
|---|---|
| 1 Thức Tỉnh | Pippi finds a familiar Pikachu, assumes memory loss, promises to stay close. |
| 2 Những Mảnh Ký Ức | Familiar appearance, unfamiliar moves. Pippi dismisses the difference. |
| 3 Tiếng Vọng Thứ Tám | Orbs bring strange memories; Pippi notices changed personality, does not recognize the mistake yet. |
| 4 Mầm Sống Bị Lãng Quên | Protect small Pokémon together. Player doubts they are the cousin; Pippi still calls them family. |
| 5 Đồng Hành | Actual Pikachu cousin appears at Gate of Companions and recalls two Oran Berries owed, a private memory. Pippi realizes the mistake, chooses friendship, cousin offers to come help when called. |
| 6 Bí Mật Berry | Pippi worries about his friend's survival, not blood relation. |
| 7 Đấu Trường Vương Miện | Encourages independent combat; Pippi and cousin remain Explore-only. |
| 8 Bí Mật Champion | No need to prove worth to Pippi; win with own strength. |
| 9 Sức Mạnh Mega | Recognizes friend regardless of new appearance, no more mistaken identity. |
| 10 Hồi Kết Chuyển Sinh | Arceus reveals true other-world soul; Pippi accepts the whole identity. Existing Shiny/Legendary postgame epilogue and finale remain a complete story. |

Gate: existing pkmsvvChapter5Seen (complete/skip the scene, NOT completion of both multiplayer objectives). Old completed Chapter 10 is also accepted for compatibility. No new save key. Bond 4 and one training point remain necessary to learn first level; max 3. Actual HP loss in Explore only, 5/10/15% and 4/8/16 targets unchanged. UI had stale 4/6/8% text, corrected to runtime. No early proc even under QA 100% override. Stored legacy trained levels stay intact and resume after story scene; no point loss or refund; no new rewards for replay. Prior to scene, UI shows unknown locked skill and non-spoiler story requirement. New dialogue is bilingual where authored; preserve existing instructions and prior post-reunion ambient text where possible. Reuse existing Pikachu sprite in Chapter 5; no new artwork or unlock economy.

Testing: story/source and training units, guide, winter, existing companion tests, actual native touch training after Ch5 and reload, Chapter 10 controller story sweep. Pending new integrated CI. Previous RC1 package and rollback evidence is historical, not proof of revised candidate. No public deployment.

## Full-story continuity review (2026-12-03)
Read all 10 chapters, actual Orb runtime, Chapter unlock hints, power scope and Rayquaza finale. The initial Pippi edit left an obsolete Chapter 5 exact beat-count assertion (integrated #10 and December #53 FAIL before browser tests; Big Update #150 SUCCESS). Replace that assertion with scene identity and ordered reunion/tutorial coverage, keeping artwork checks. Correct story and Memories hints to actual milestones: first run returns, eight learned skills in a run (not one MAX move), six USED Orb types; Orb pickup available from the start outside Raid. Chapter 9 acknowledges supported postgame Raid powers; Pippi only accompanies Explore, not Raid. Narrative-only continuity choices: disturbed memory currents separate Pokemon and scatter the reborn player's memories, ten seals reconnect the current at Sky Pillar, Rayquaza is the guardian struggling with the disturbance, not a random villain. Arceus offers a second life and explains the missing memories in Ch10; retain player freedom to imagine previous identity. Move real cousin reunion ahead of the multiplayer instructions, seed lost-companion explanation; preserve all chapter objectives, reward gates and old save fields. No new story art or battle mechanics. Fresh QA required; no deploy.
