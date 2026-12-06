# Menu, Co-op and shop: Web Beta versus native 3DS

Web observed in the live Beta (https://beta.pkmsvv-web.pages.dev/game/) on
2026-12-06 with a throwaway profile. Native read from the Alpha10 sources. Not
every Web screen was opened: PokéBox, Arena (locked) and Memories were not.

| Area | Web Beta | Native 3DS Alpha10 | Gap |
|---|---|---|---|
| New profile | Pikachu for everyone | Pikachu (this change; was a quiz) | Existing saves keep their partner |
| Web account | Not shown | Upstream login removed from first run, menu and settings | Done |
| Main menu | Khám phá, Pokémon, Phòng nghiên cứu, Co-op, Arena, Chiêu mộ, Kecleon shop, Túi đồ, Nhiệm vụ, Tùy chọn, Ký Ức, Có gì mới | Alpha10: Khám phá, Pokémon, Phòng nghiên cứu, Co-op gốc, Chiêu mộ, Kecleon shop, Túi đồ, Nhiệm vụ, Tùy chọn, Nâng cấp, Ký Ức, Credits, Thoát | Phòng nghiên cứu is the third item (fossils only); no Arena; Ký Ức has chapters 1-7 only; Sống Còn and Giải Cứu Berry play with AI only; Co-op still the engine one; Nâng cấp kept because the native game needs it |
| Co-op | Sống Sót (2–4), Sống Còn (2–10), Tranh Trứng (4), Giải Cứu Berry (4), Khai quật hóa thạch (2–4), Đấu Boss Huyền thoại (after chapter 10); host / join / play with AI | Alpha10: Web-style chooser; Sống Sót with 1–3 AI teammates works; room host/join is the engine's (local wireless, untested with two consoles) | Five modes missing; no PC/Web/APK crossplay |
| Shop tabs | Cửa hàng, Berry, Túi đồ | Cửa hàng and Túi đồ (also its own menu entry), Vietnamese | No Berry tab |
| Shop items | Bạc hà 1500 (random), Viên nang 1500 (random, 5% hidden), Kẹo Tái Huấn Luyện 3000, TM Trống 500, 8 daily TMs | Alpha10: Bạc hà 1500 and Viên nang 1500, both random as on the Web; Hidden Capsule not sold (stock kept, usable with X); 8 daily TMs | Kẹo Tái Huấn Luyện (needs Pippi) and TM Trống (needs a new save field) not ported |
| Bag | Own menu entry, pick target Pokémon, sell at half price | Own menu entry; items are used from the Pokémon sheet (A twice); Y twice sells at half price | Target is picked on the sheet, not in the bag |
| Recruitment | Only Pokémon defeated in Explore; Pokémon and Special Power tabs | Upstream gacha, no discovery gate, regional forms tab | Different rule |
| Gacha rates | 0.5 / 6.5 / 17 / 30 / 46 % (legendary to common), shiny 1% | Alpha10: same table; pity after 70 pulls and the Iris charm are the engine's | Web pity unchecked; Pokédex discovery gate not ported (needs a "seen" save field) |
| Missions | Missions, achievements, profile; daily with reroll, weekly | Missions, achievements, statistics | Close; reroll not checked |
| Settings | Audio, graphics, controls, accessibility, support, info; Pippi chat toggle | Alpha10: one Vietnamese list (language fixed to Vietnamese) | No tabs, no support/donate |
| Research lab | Present | Fossil lab only | Partial |
| Arena | Present | Absent | Not ported |
| Pippi | Companion, tips, chat | First-time tips only (Alpha10) | Companion features missing |
| Season event, save backup | Christmas event, backup/restore button | Upstream Halloween event; no backup button | Not ported |

Changed in Alpha10: the first two rows, the menu, the shop tabs and items, the bag, selling and the Vietnamese shop text. The daily TM list still differs: the native engine gives everyone the same eight, the Web swaps the last for one the partner can learn. Everything else above is unchanged.

Sprites and art (checked after the first audit): the native game still uses the engine's own
Pokémon sprites (1,175 normal, 1,159 shiny), not the Web sprites. Ported from the Web so far:
the ten region covers. Not ported: Pippi and lab art, story art, fossil and Berry items, menu
icons, Mega 8-direction sheets, regional-form sprites (1026-1082). Fusion icons are skipped on
purpose.

Side observation on the Web itself: in the Vietnamese shop, TM type names were
shown in Spanish (Volador, Eléctrico, Acero).
