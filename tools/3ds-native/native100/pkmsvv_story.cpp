#include "core/pkmsvv_story.h"

#include <cstdio>
#include <cstring>

#include "core/pkmsvv_story_data.h"

namespace ps {
namespace {

const char* const kTitles[kStoryChapters] = {
    "Chương 1 · Thức Tỉnh",          "Chương 2 · Những Mảnh Ký Ức", "Chương 3 · Tiếng Vọng Thứ Tám",
    "Chương 4 · Mầm Sống Bị Lãng Quên", "Chương 5 · Đồng Hành",       "Chương 6 · Bí Mật Berry",
    "Chương 7 · Đấu Trường Vương Miện", "Chương 8 · Bí Mật Champion", "Chương 9 · Sức Mạnh Mega",
    "Chương 10 · Bầu Trời Hắc Hóa"};

// The unlock conditions are the Web ones (chapterUnlockHints in src/pkmsvv-story.js).
const char* const kHints[kStoryChapters] = {
    "Bắt đầu hành trình",
    "Hoàn thành trận đầu tiên và trở về",
    "Học đủ 8 kỹ năng trong một trận",
    "Dùng đủ 6 loại Mystery Orb",
    "Đọc xong Chương 4",
    "Đọc Chương 5 và hoàn thành cả Sống Sót lẫn Sống Còn",
    "Dùng 5 loại Berry khác nhau (sau Chương 6)",
    "Mở Arena: đọc Chương 7, hoàn thành Sống Sót và Sống Còn",
    "Đọc Chương 7 rồi dùng một sức mạnh đặc biệt trong trận: Mega, Dynamax, G-Max, Z-Power hoặc Terastal",
    "Thu thập 10 Ấn Chứng Vương Miện và đánh bại Rayquaza (Giải Champion)"};

struct Chapter { const PKMSVVStoryLine* rows; int n; };
const Chapter kChapters[] = {
    {kPKMSVVChapter2, kPKMSVVChapter2Count},
    {kPKMSVVChapter3, kPKMSVVChapter3Count},
    {kPKMSVVChapter4, kPKMSVVChapter4Count},
    {kPKMSVVChapter5, kPKMSVVChapter5Count},
    {kPKMSVVChapter6, kPKMSVVChapter6Count},
    {kPKMSVVChapter7, kPKMSVVChapter7Count},
    {kPKMSVVChapter8, kPKMSVVChapter8Count},
    {kPKMSVVChapter9, kPKMSVVChapter9Count},
    {kPKMSVVChapter10, kPKMSVVChapter10Count},
};

constexpr const char* kHead = "PKMSVV_STORY_V1\n";
constexpr unsigned kNativeMask = (1u << kStoryNativeChapters) - 1u;
constexpr unsigned kMpMask = MP_COOP | MP_ROYALE | MP_EGGRUSH;
constexpr unsigned kOrbBits = 0x7Fu;   // the engine has 7 Orb types

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/story-progress-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

int popcount(unsigned v) { int n = 0; for (; v; v &= v - 1) ++n; return n; }

bool unlock(StoryState& st, int ch) {   // ch is 1-based
  const unsigned bit = 1u << (ch - 1);
  if (st.unlocked & bit) return false;
  st.unlocked |= bit;
  return true;
}

}  // namespace

const char* pkmsvv_story_title(int ch) { return ch >= 1 && ch <= kStoryChapters ? kTitles[ch - 1] : ""; }
const char* pkmsvv_story_hint(int ch) { return ch >= 1 && ch <= kStoryChapters ? kHints[ch - 1] : ""; }
bool pkmsvv_story_native(int ch) { return ch >= 1 && ch <= kStoryNativeChapters; }

int pkmsvv_story_lines(int ch, const char* const** speakers, const char* const** lines) {
  if (ch < 2 || ch > kStoryNativeChapters) return 0;
  // The rows are {speaker, line} pairs; expose them as two parallel views without copying text.
  static const char* sp[9][24];
  static const char* ln[9][24];
  const Chapter& c = kChapters[ch - 2];
  if (c.n > 24) return 0;
  for (int i = 0; i < c.n; ++i) { sp[ch - 2][i] = c.rows[i].speaker; ln[ch - 2][i] = c.rows[i].line; }
  if (speakers) *speakers = sp[ch - 2];
  if (lines) *lines = ln[ch - 2];
  return c.n;
}

int pkmsvv_story_orb_types(const StoryState& st) { return popcount(st.orbs & kOrbBits); }

bool pkmsvv_story_run_finished(StoryState& st) { return unlock(st, 2); }

bool pkmsvv_story_moves(StoryState& st, int moves_in_run) {
  return moves_in_run >= 8 && (st.unlocked & 2u) && unlock(st, 3);
}

bool pkmsvv_story_orbs(StoryState& st, unsigned used_mask) {
  st.orbs |= used_mask & kOrbBits;
  return pkmsvv_story_orb_types(st) >= 6 && (st.unlocked & 4u) && unlock(st, 4);
}

bool pkmsvv_story_mark_seen(StoryState& st, int ch) {
  if (!pkmsvv_story_native(ch) || !(st.unlocked & (1u << (ch - 1)))) return false;
  const unsigned bit = 1u << (ch - 1);
  if (st.seen & bit) return false;
  st.seen |= bit;
  return true;
}

const char* pkmsvv_story_art(int ch, int i) {
  if (ch < 2 || ch > kStoryNativeChapters) return "";
  const Chapter& c = kChapters[ch - 2];
  return i >= 0 && i < c.n ? c.rows[i].art : "";
}

namespace {
const char* const kArtNames[] = {"eyes", "gate", "reveal", "chapter1-echo", "chapter1-fragments", "chapter2-orbs",
                                 "chapter2-shadow", "chapter3-nest", "chapter3-hatch", "chapter5-gate", "chapter5-trials",
                                 "chapter6-arena", "chapter6-champion", "chapter6-berry-grove", "chapter6-berry-rescue",
                                 "chapter7-seal", "chapter7-mega", "chapter10-darkening", "chapter10-shadow-sky"};
}
int pkmsvv_story_art_count() { return int(sizeof(kArtNames) / sizeof(kArtNames[0])); }
const char* pkmsvv_story_art_name(int i) { return i >= 0 && i < pkmsvv_story_art_count() ? kArtNames[i] : ""; }

bool pkmsvv_story_mp(StoryState& st, unsigned mode_bit) {
  if (!(mode_bit & kMpMask) || (mode_bit & (mode_bit - 1)) || (st.mp & mode_bit)) return false;
  st.mp |= mode_bit;
  return true;
}

int pkmsvv_story_mp_required(const StoryState& st) { return ((st.mp & MP_COOP) ? 1 : 0) + ((st.mp & MP_ROYALE) ? 1 : 0); }

bool pkmsvv_story_arena_open(const StoryState& st) { return (st.seen & 64u) && pkmsvv_story_mp_required(st) == 2; }

bool pkmsvv_story_refresh(StoryState& st, int berry_types_used) {
  bool changed = false;
  if ((st.seen & 8u) && unlock(st, 5)) changed = true;
  const bool modes = pkmsvv_story_mp_required(st) == 2;
  if ((st.seen & 16u) && modes && unlock(st, 6)) changed = true;
  if ((st.seen & 16u) && modes && berry_types_used >= 5 && unlock(st, 7)) changed = true;
  if (pkmsvv_story_arena_open(st) && unlock(st, 8)) changed = true;   // the Arena is open: the Champions chapter can be read
  return changed;
}

bool pkmsvv_story_mega(StoryState& st, bool first_mega_unlocked) {   // Web onSpecialPowerUsed: the first special power used in a run opens Chapter 9
  return first_mega_unlocked && unlock(st, 9);
}

bool pkmsvv_story_sky(StoryState& st, int seals, bool rayquaza_defeated) {
  return seals >= 10 && rayquaza_defeated && unlock(st, 10);
}

StoryState pkmsvv_story_load(const char* dir) {
  StoryState st;
  char path[240];
  if (!path_of(path, dir)) return st;
  FILE* f = std::fopen(path, "rb");
  if (!f) return st;
  char buf[96] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  const size_t head = std::strlen(kHead);
  unsigned u = 0, s = 0, o = 0, m = 0;
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0) return st;
  const int got = std::sscanf(buf + head, "U=%u S=%u O=%u M=%u", &u, &s, &o, &m);
  if (got < 3) return st;   // (an older file has no M: no matches recorded yet)
  st.unlocked = (u & kNativeMask) | 1u;
  st.seen = s & st.unlocked;
  st.orbs = o & kOrbBits;
  st.mp = got == 4 ? (m & kMpMask) : 0;
  return st;
}

bool pkmsvv_story_save(const char* dir, const StoryState& st) {
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  const bool ok = std::fprintf(f, "%sU=%u S=%u O=%u M=%u\n", kHead, st.unlocked & kNativeMask, st.seen & kNativeMask,
                               st.orbs & kOrbBits, st.mp & kMpMask) > 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
