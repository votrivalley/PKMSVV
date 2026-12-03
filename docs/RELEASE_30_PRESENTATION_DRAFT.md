# 3.0 — proposed in-game bilingual release notes (NOT published)

Prepared against the exact green Noel QA source `d4f4e927d0feefea002a4ca633b401b3751f4e30`, run 47051805429. Preserve the existing consolidated single bilingual What's New entry, including original project attribution. This is a proposed editorial update, not a release date or version bump. The current frozen runtime retains `1.5.93` in package.json and the Settings version label, and `2026-11-03` in src/pkmsvv-changelog-history.js. Do not simply change package.json and call it 3.0.

| Vietnamese | English |
| --- | --- |
| Pokémon Sống Sót trở thành Pokémon Chuyển Sinh: tỉnh giấc trong hình hài Pikachu và đồng hành cùng Pippi qua câu chuyện 10 chương. | Pokémon Survival becomes Pokémon Chuyển Sinh: wake up as Pikachu and join Pippi on a ten-chapter adventure. |
| Khám phá Pokémon từ Gen 1–9, với Pokédex 1.025 loài, Huy hiệu Vùng, Boss mốc 15 và 30 phút. | Explore Pokémon from Generations 1–9, with a 1,025-species Pokédex, regional badges and 15- and 30-minute boss milestones. |
| PokéBox hỗ trợ đội hình 6 Pokémon, bản sao, Rank, Nature, Ability, TM, Shiny và hình thái vùng đã sở hữu. | PokéBox supports six-member teams, duplicates, Rank, Natures, Abilities, TMs, Shiny Pokémon and owned regional forms. |
| Khám phá 5 loại sức mạnh đặc biệt: Mega Evolution, Dynamax, Gigantamax, Z-Move và Terastal. | Discover five special power systems: Mega Evolution, Dynamax, Gigantamax, Z-Moves and Terastal. |
| Ấp trứng, Tinh thông, Pokémon hỗ trợ, Giải Cứu Berry, Fusion và các thử thách Arena tiếp tục đồng hành trong hành trình. | Hatch eggs, earn Mastery, recruit support Pokémon and enjoy Berry Rescue, Fusion and Arena challenges. |
| Sau chương 10, mở Thử thách Huyền thoại và hành trình săn Shiny Legendary; Mewtwo và Rayquaza có thử thách riêng. | Complete Chapter 10 to unlock Legendary Challenges and Shiny Legendary hunting, with separate Mewtwo and Rayquaza encounters. |
| Raid có thể chơi cùng AI. Raid LAN người thật cần Host nội bộ tương thích; Web tĩnh và Android standalone không cung cấp Node Raid Host. | Raid with AI companions. Human LAN Raids require a compatible local Host; static Web and standalone Android do not provide a Node Raid Host. |
| Mùa đông có phòng nghiên cứu Noel, lịch quà, nhiệm vụ và 7 skin Pokémon, trong đó 3 skin có Shiny chính thức. Trang phục chỉ thay ngoại hình trong Khám phá Solo. | Winter brings a Christmas research lab, gift calendar, mission and seven Pokémon costumes, three with authentic Shiny versions. Costumes are visual-only in Solo Explore. |
| Cải thiện điều khiển, giao diện và hệ thống bảo vệ dữ liệu. Sao lưu JSON trước khi cập nhật, không xóa save cũ. | Improved controls, interface and save protection. Back up to JSON before updating; do not delete your existing save. |

Credit: Pokémon Chuyển Sinh là dự án Việt hóa và mở rộng phi thương mại của Votri Valley, dựa trên PokéSurvivor do JPTER78 phát triển. Không phải sản phẩm Pokémon chính thức. / Pokémon Chuyển Sinh is a noncommercial localization and expansion by Votri Valley, based on PokéSurvivor by JPTER78. It is not an official Pokémon product.

## Release metadata checklist (pending explicit approval)

- Proposed version 3.0.0; Android versionCode 3000000. Preserve FULL LAN app ID, HTTPS origin, permanent signing identity and Windows app ID. No debug package distribution.
- Once approved, make the minimum audited bilingual changelog + Settings version + package version/description changes, run localization and signing-identity checks, compare actual game/resources against the frozen baseline, and re-run integrated same-source package gates. The engine digest will legitimately change for the edited UI text; pin new evidence rather than claiming the earlier QA hash is the released hash.
- Keep technical upstream `game/version.json` / cache digests generated from actual bundle bytes. Do not overwrite them with semantic marketing version or re-enable the upstream updater.
- Keep player-facing language truthful: only seven Normal and three genuine Shiny costumes; skin battle scope Solo Explore, Stantler Faint fallback; local preference and permanent saved receipt. No promises of new public human Raid transport.
- Confirm actual device/controller and save migration, credits/distribution rights, exact public Web scope and fresh verified rollback before publishing. No date for launch until authorized.

## QA candidate implementation
The 3.0.0 editorial update is now applied to the isolated QA branch; see src/pkmsvv-changelog-history.js and scripts/patch-v15-menu-qa.cjs. It is not authorization to distribute. New integrated and package evidence is required. The previous frozen reproduction remains a verified fallback.

## Final 3.0.0 RC1 green and frozen
[47081947680](https://github.com/votrivalley/PKMSVV/actions/runs/47081947680) is SUCCESS at `8bb9bff9d727ec6af3bb741a2e69dc4adbd64470`: actual version 3.0.0, native gameplay and compiled bilingual/mobile presentation, Web, Windows portable and Android debug package checks all PASS. Exact 3.0.0 lock: [config/release-30-rc1.json](../config/release-30-rc1.json); previous Noel and no-costume locks preserved. Stop scope expansion. See [RELEASE_30_RC1_CHECKLIST.md](RELEASE_30_RC1_CHECKLIST.md) and [RELEASE_30_FINAL_HANDOFF.md](RELEASE_30_FINAL_HANDOFF.md) for verified evidence and remaining owner approval, credits, real-device, signing and release gates. No production publication.
