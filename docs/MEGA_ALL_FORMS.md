# Every Mega with its own art is playable (2026-12-30)

Same rules as the Nintendo 3DS edition.

- 88 of 96 catalog forms can be used in battle (36 before, of which only a few were enabled). 83 of them also have Shiny art.
- Without their own art, so not listed: Pyroar, Meowstic (both), Golisopod, Falinks, Magearna (both). Tatsugiri Droopy/Stretchy share Curly's stone and art.
- To use one: own the Pokémon, own its stone, finish Chapters 3 and 7. Legendary and mythical forms follow the same rule. Mega Rayquaza has no stone and opens after beating Rayquaza in the Sky.
- A species with two forms (Charizard, Mewtwo, Raichu, Absol, Garchomp, Lucario...) uses the one chosen in the Mega screen. It is kept in the new save field `megaPick`; older builds ignore it.
- Mega types come from `data/mega-battle-data.json` (PokeAPI, `scripts/gen-mega-battle-data.cjs`). Stats are the ratio Mega/base of the official numbers.
- Extra art is installed by `scripts/build-mega-extra-forms.cjs` when `PKMSVV_MEGA_SPRITE_PACK=1`, from the pinned inventory `data/mega-upstream-3ds-candidates.json`. Permission: `MEGA_RELOADED_PERMISSION_REQUEST.md`.
- The Mega Stone banner now holds every usable stone, so one particular stone is rarer than before.

Tests: `mega-phase3`, `mega-ui-phase2`, `mega-extra-forms` (unit), `mega-all-forms-browser.cjs` (real build in Chrome: every sheet, form choice by keyboard, six transformations).
