# Story art for the native 3DS build

Copied unchanged from the PKMSVV Web branch (`src/story-art/`). The project owner states that they own
these illustrations. Pokémon artwork inside them is © Nintendo / Creatures / GAME FREAK; keep the credits
in NOTICE.md.

`tools/3ds-native/native100/build_story_art.py` crops each to 400x240 and converts it to a RomFS texture
(`romfs/gfx/story_<name>.t3x`) at build time. Nothing here is a save file.
