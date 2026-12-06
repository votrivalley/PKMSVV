// Pippi's first-time tips (Vietnamese lines from the Web guide, trimmed to what the 3DS build has).
// Which tips were already shown lives in its own file, never in the game save.
#pragma once

namespace ps {

enum GuideScene { GS_STARTER, GS_REGION, GS_EXPLORE, GS_COOP, GS_COUNT };

// Lines of one scene; returns how many (0 for an unknown scene).
int pkmsvv_guide_lines(int scene, const char* const** out);
// Bit mask of the scenes already shown (0 when the file is missing or unreadable).
unsigned pkmsvv_guide_load(const char* dir);
// Remembers that a scene was shown. False if the file could not be written.
bool pkmsvv_guide_mark(const char* dir, int scene);

}  // namespace ps
