// "Ký Ức" (Memories): the 10 story chapters of the Web build and which of them the 3DS build can unlock.
// Progress lives in its own file (story-progress-v1.dat), never in the game save, and never imports Web progress.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kStoryChapters = 10;   // Web order: 1 Thức Tỉnh .. 10 Hồi Kết Chuyển Sinh
constexpr int kStoryNativeChapters = 4;   // chapters 1..4 can be earned on 3DS; 5..10 need Web-only features

struct StoryState {
  unsigned unlocked = 1u;   // bit i = chapter i+1 can be opened (chapter 1 always)
  unsigned seen = 0;        // bit i = chapter i+1 was read to the end
  unsigned orbs = 0;        // bit k = Mystery Orb type k was used in some run (chapter 4)
};

const char* pkmsvv_story_title(int ch);    // "Chương 2 · Những Mảnh Ký Ức"; "" when out of range
const char* pkmsvv_story_hint(int ch);     // how to unlock it (Vietnamese, as the Web build says)
bool pkmsvv_story_native(int ch);          // true when this build can unlock/play it
// Lines of chapter 2..4 (chapter 1 is the intro the app already owns); returns the count, 0 otherwise.
int pkmsvv_story_lines(int ch, const char* const** speakers, const char* const** lines);

int pkmsvv_story_orb_types(const StoryState& st);   // distinct Orb types used so far
// Triggers. Each returns true when it unlocked a new chapter (so the app can tell the player).
bool pkmsvv_story_run_finished(StoryState& st);                 // chapter 2: a run was completed
bool pkmsvv_story_moves(StoryState& st, int moves_in_run);      // chapter 3: >= 8 moves learned in one run
bool pkmsvv_story_orbs(StoryState& st, unsigned used_mask);     // chapter 4: >= 6 distinct Orb types
bool pkmsvv_story_mark_seen(StoryState& st, int ch);

StoryState pkmsvv_story_load(const char* dir);   // missing/damaged file => only chapter 1
bool pkmsvv_story_save(const char* dir, const StoryState& st);

}  // namespace ps
