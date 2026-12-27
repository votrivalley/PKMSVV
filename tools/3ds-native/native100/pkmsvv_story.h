// "Ký Ức" (Memories): the 10 story chapters of the Web build and which of them the 3DS build can unlock.
// Progress lives in its own file (story-progress-v1.dat), never in the game save, and never imports Web progress.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kStoryChapters = 10;   // Web order: 1 Thức Tỉnh .. 10 Hồi Kết Chuyển Sinh
constexpr int kStoryNativeChapters = 10;   // chapters 1..8 and 10 can be earned on 3DS; 9 (Mega) needs the Mega gacha, which 3DS lacks

struct StoryState {
  unsigned unlocked = 1u;   // bit i = chapter i+1 can be opened (chapter 1 always)
  unsigned seen = 0;        // bit i = chapter i+1 was read to the end
  unsigned orbs = 0;        // bit k = Mystery Orb type k was used in some run (chapter 4)
  unsigned mp = 0;          // finished matches: MP_COOP, MP_ROYALE, MP_EGGRUSH (chapters 6-7 need the first two)
};
enum { MP_COOP = 1, MP_ROYALE = 2, MP_EGGRUSH = 4 };

const char* pkmsvv_story_title(int ch);    // "Chương 2 · Những Mảnh Ký Ức"; "" when out of range
const char* pkmsvv_story_hint(int ch);     // how to unlock it (Vietnamese, as the Web build says)
bool pkmsvv_story_native(int ch);          // true when this build can unlock/play it (chapters 1..10)
// Lines of chapter 2..4 (chapter 1 is the intro the app already owns); returns the count, 0 otherwise.
int pkmsvv_story_lines(int ch, const char* const** speakers, const char* const** lines);   // chapters 2..10

// The Web illustration behind line `i` of chapter 2..10 ("" otherwise): a name from pkmsvv_story_art_names().
const char* pkmsvv_story_art(int ch, int i);
int pkmsvv_story_art_count();
const char* pkmsvv_story_art_name(int i);

int pkmsvv_story_orb_types(const StoryState& st);   // distinct Orb types used so far
// Triggers. Each returns true when it unlocked a new chapter (so the app can tell the player).
bool pkmsvv_story_run_finished(StoryState& st);                 // chapter 2: a run was completed
bool pkmsvv_story_moves(StoryState& st, int moves_in_run);      // chapter 3: >= 8 moves learned in one run
bool pkmsvv_story_orbs(StoryState& st, unsigned used_mask);     // chapter 4: >= 6 distinct Orb types
bool pkmsvv_story_mark_seen(StoryState& st, int ch);
// A match finished for real (Web recordMultiplayerCompletion): returns true when it was a new mode.
bool pkmsvv_story_mp(StoryState& st, unsigned mode_bit);
int pkmsvv_story_mp_required(const StoryState& st);   // how many of Sống Sót / Sống Còn are done (0..2)
// Chapters 5..7: 5 after reading 4; 6 after reading 5 and finishing both modes; 7 also needs 5 Berry types used.
// Call after reading a chapter, finishing a match or using a Berry. Returns true if a chapter opened.
bool pkmsvv_story_refresh(StoryState& st, int berry_types_used);
// Web arenaUnlocked: chapter 7 read and both Sống Sót and Sống Còn finished. That also opens chapter 8 (refresh does it).
bool pkmsvv_story_arena_open(const StoryState& st);

// Chapter 10: ten Crown Seals and Rayquaza defeated (Web tenChampionCompleted + pkmsvvRayquazaDefeated). Returns true if it opened.
bool pkmsvv_story_mega(StoryState& st, bool first_mega_unlocked);   // chapter 9: the first special power used
bool pkmsvv_story_sky(StoryState& st, int seals, bool rayquaza_defeated);

StoryState pkmsvv_story_load(const char* dir);   // missing/damaged file => only chapter 1
bool pkmsvv_story_save(const char* dir, const StoryState& st);

}  // namespace ps
