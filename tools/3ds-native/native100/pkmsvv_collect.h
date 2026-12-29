// Collection goals of the Web (js/data/pkmsvv-collection.js, js/ui/pkmsvv-collection-ui.js) and the purple ticket each finished
// story chapter pays once (src/pkmsvv-story.js syncChapterPurpleRewards). Own file collect-v1.dat, never the game save.
//   stamp      3 minutes with an owned Pokemon, once per species: 150 coins
//   stamps     10 / 25 / 50 / 100 / 250 / 500 / all: 500 .. 50000, 100000 coins
//   region     every Pokemon of a Gen: 5000 coins + one x10 ticket; every Shiny of it: 10000 coins
//   today      3 minutes with the assigned Pokemon: 500 coins + 2 tickets
//   this week  3 minutes with each of three: 2500 coins + one x10 ticket
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>

#include "core/anim.h"
#include "core/gamedata.h"
#include "core/pkmsvv_story.h"
#include "core/save.h"

namespace ps {
namespace collect {

constexpr int kDex = 1025, kGens = 9, kStampSeconds = 180, kGoals = 7;
constexpr int kGoal[kGoals] = {10, 25, 50, 100, 250, 500, 0};   // 0: every species
constexpr int kGoalCoins[kGoals] = {500, 1250, 3000, 7000, 20000, 50000, 100000};

struct State {
  uint8_t stamp[(kDex + 8) / 8] = {};
  uint8_t goals = 0;                 // bit i: kGoal[i] was paid
  uint16_t gens = 0, shinies = 0;    // bit gen-1
  uint32_t day = 0, week = 0;        // yyyymmdd of today / of its Monday
  int16_t daily = 0;
  uint8_t daily_done = 0, daily_claimed = 0;
  int16_t weekly[3] = {};
  uint8_t weekly_done = 0, weekly_claimed = 0;   // done: bit per Pokemon
  uint16_t chapters = 0;             // bit i: the ticket of chapter i+1 was paid
};
struct Gift { int coins = 0, t1 = 0, t10 = 0; bool any() const { return coins || t1 || t10; } };

inline bool counts(const Mon& m) { return m.reg == 0 && m.dex >= 1 && m.dex <= kDex; }
inline bool stamped(const State& c, int dex) { return dex >= 1 && dex <= kDex && (c.stamp[dex >> 3] >> (dex & 7) & 1); }
inline int stamps(const State& c) { int n = 0; for (int i = 1; i <= kDex; ++i) n += stamped(c, i); return n; }
inline int species() { int n = 0; for (int i = 0; i < kDexCount; ++i) n += counts(ps::kDex[i]); return n; }
inline int goal(int i, int total) { return kGoal[i] ? kGoal[i] : total; }
inline int weekly_count(const State& c) { int n = 0; for (int16_t d : c.weekly) n += d > 0; return n; }
inline int weekly_got(const State& c) { return (c.weekly_done & 1) + (c.weekly_done >> 1 & 1) + (c.weekly_done >> 2 & 1); }

inline uint32_t civil(int64_t days) {   // days since 1970-01-01 -> yyyymmdd
  const int64_t z = days + 719468, era = (z >= 0 ? z : z - 146096) / 146097;
  const unsigned doe = unsigned(z - era * 146097), yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
  const unsigned doy = doe - (365 * yoe + yoe / 4 - yoe / 100), mp = (5 * doy + 2) / 153, d = doy - (153 * mp + 2) / 5 + 1, m = mp < 10 ? mp + 3 : mp - 9;
  return uint32_t(int64_t(yoe) + era * 400 + (m <= 2)) * 10000 + m * 100 + d;
}
inline void periods(int64_t now_ms, uint32_t& day, uint32_t& week) {   // (the console clock is local time)
  const int64_t days = now_ms >= 0 ? now_ms / 86400000 : (now_ms - 86399999) / 86400000;
  day = civil(days);
  week = civil(days - ((days % 7) + 7 + 3) % 7);   // its Monday
}
inline uint32_t hash(uint32_t date, int dex) {   // FNV-1a of "yyyy-mm-dd:dex", the Web's tie-break
  char key[32];
  std::snprintf(key, sizeof(key), "%04u-%02u-%02u:%d", unsigned(date / 10000), unsigned(date / 100 % 100), unsigned(date % 100), dex);
  uint32_t h = 2166136261u;
  for (const char* p = key; *p; ++p) h = (h ^ uint8_t(*p)) * 16777619u;
  return h;
}
// The least played of your Pokemon, up to n.
inline int ordered(const Save& s, uint32_t date, int16_t* out, int n) {
  int got = 0;
  uint32_t oh[3] = {};
  for (int i = 0; i < kDexCount; ++i) {
    const Mon& m = ps::kDex[i];
    if (!counts(m) || !s.owns(m.dex)) continue;
    const uint32_t h = hash(date, m.dex);
    int at = got;
    while (at > 0 && (s.pused[m.dex] < s.pused[out[at - 1]] || (s.pused[m.dex] == s.pused[out[at - 1]] && h < oh[at - 1]))) --at;
    if (at >= n) continue;
    for (int k = got < n ? got : n - 1; k > at; --k) { out[k] = out[k - 1]; oh[k] = oh[k - 1]; }
    out[at] = m.dex; oh[at] = h;
    if (got < n) ++got;
  }
  return got;
}
inline bool ensure(State& c, const Save& s, int64_t now_ms) {   // true: a new day or week began
  uint32_t day, week;
  periods(now_ms, day, week);
  bool changed = false;
  if (c.day != day) {
    c.day = day; c.daily = 0; c.daily_done = c.daily_claimed = 0;
    ordered(s, day, &c.daily, 1);
    changed = true;
  }
  if (c.week != week) {
    c.week = week; c.weekly_done = c.weekly_claimed = 0;
    for (int16_t& d : c.weekly) d = 0;
    ordered(s, week, c.weekly, 3);
    changed = true;
  }
  return changed;
}
inline Gift check(State& c, const Save& s) {
  Gift g;
  const int have = stamps(c), total = species();
  for (int i = 0; i < kGoals; ++i)
    if (have >= goal(i, total) && !(c.goals >> i & 1)) { c.goals |= uint8_t(1u << i); g.coins += kGoalCoins[i]; }
  bool all[kGens + 1], shiny[kGens + 1], any[kGens + 1] = {}, anysh[kGens + 1] = {};
  for (int i = 0; i <= kGens; ++i) all[i] = shiny[i] = true;
  for (int i = 0; i < kDexCount; ++i) {
    const Mon& m = ps::kDex[i];
    if (!counts(m) || m.gen < 1 || m.gen > kGens) continue;
    any[m.gen] = true;
    if (!s.owns(m.dex)) all[m.gen] = false;
    if (has_shiny(m.dex)) { anysh[m.gen] = true; if (!s.owns_shiny(m.dex)) shiny[m.gen] = false; }
  }
  for (int i = 1; i <= kGens; ++i) {
    const uint16_t bit = uint16_t(1u << (i - 1));
    if (any[i] && all[i] && !(c.gens & bit)) { c.gens |= bit; g.coins += 5000; g.t10 += 1; }
    if (anysh[i] && shiny[i] && !(c.shinies & bit)) { c.shinies |= bit; g.coins += 10000; }
  }
  return g;
}
// The end of a run: dex is who you finished as (a regional form does not count).
inline bool run_end(State& c, const Save& s, int dex, double seconds, int64_t now_ms, Gift& g) {
  if (!(seconds >= kStampSeconds) || dex < 1 || dex > kDex) return false;
  bool changed = ensure(c, s, now_ms);
  if (!s.owns(dex)) return changed;
  if (!stamped(c, dex)) { c.stamp[dex >> 3] |= uint8_t(1u << (dex & 7)); g.coins += 150; changed = true; }
  if (c.daily == dex && !c.daily_done) { c.daily_done = 1; changed = true; }
  for (int i = 0; i < 3; ++i) if (c.weekly[i] == dex && !(c.weekly_done >> i & 1)) { c.weekly_done |= uint8_t(1u << i); changed = true; }
  const Gift more = check(c, s);
  g.coins += more.coins; g.t10 += more.t10;
  return changed || more.any();
}
inline bool daily_ready(const State& c) { return c.daily > 0 && c.daily_done && !c.daily_claimed; }
inline bool weekly_ready(const State& c) { return weekly_count(c) > 0 && weekly_got(c) == weekly_count(c) && !c.weekly_claimed; }
inline Gift claim(State& c, bool weekly) {
  Gift g;
  if (weekly) { if (weekly_ready(c)) { c.weekly_claimed = 1; g.coins = 2500; g.t10 = 1; } }
  else if (daily_ready(c)) { c.daily_claimed = 1; g.coins = 500; g.t1 = 2; }
  return g;
}
// One x10 ticket for each chapter read to the end (chapter 5 also needs Song Sot and Song Con), old ones included.
inline int chapter_tickets(State& c, const StoryState& st) {
  int n = 0;
  for (int i = 0; i < kStoryChapters; ++i) {
    if (!(st.seen >> i & 1u) || (i == 4 && pkmsvv_story_mp_required(st) < 2) || (c.chapters >> i & 1)) continue;
    c.chapters |= uint16_t(1u << i);
    ++n;
  }
  return n;
}

constexpr int kStampBytes = int(sizeof(State::stamp));
constexpr int kFileBytes = 4 + kStampBytes + 1 + 2 + 2 + 4 + 4 + 2 + 2 + 6 + 2 + 2 + 4;
inline uint32_t sum(const uint8_t* b, int n) { uint32_t h = 2166136261u; for (int i = 0; i < n; ++i) h = (h ^ b[i]) * 16777619u; return h; }
inline void pack(const State& c, uint8_t* b) {
  int k = 0;
  auto put = [&](uint32_t v, int n) { for (int i = 0; i < n; ++i) b[k++] = uint8_t(v >> (8 * i)); };
  put(0x31434B50u, 4);   // "PKC1"
  for (uint8_t v : c.stamp) b[k++] = v;
  put(c.goals, 1); put(c.gens, 2); put(c.shinies, 2); put(c.day, 4); put(c.week, 4); put(uint16_t(c.daily), 2); put(c.daily_done, 1); put(c.daily_claimed, 1);
  for (int16_t d : c.weekly) put(uint16_t(d), 2);
  put(c.weekly_done, 1); put(c.weekly_claimed, 1); put(c.chapters, 2);
  put(sum(b, k), 4);
}
inline bool unpack(State& c, const uint8_t* b) {
  int k = 0;
  auto get = [&](int n) { uint32_t v = 0; for (int i = 0; i < n; ++i) v |= uint32_t(b[k++]) << (8 * i); return v; };
  if (get(4) != 0x31434B50u) return false;
  for (uint8_t& v : c.stamp) v = b[k++];
  c.goals = uint8_t(get(1)); c.gens = uint16_t(get(2)); c.shinies = uint16_t(get(2)); c.day = get(4); c.week = get(4);
  c.daily = int16_t(get(2)); c.daily_done = uint8_t(get(1)); c.daily_claimed = uint8_t(get(1));
  for (int16_t& d : c.weekly) d = int16_t(get(2));
  c.weekly_done = uint8_t(get(1) & 7); c.weekly_claimed = uint8_t(get(1)); c.chapters = uint16_t(get(2));
  const int body = k;
  if (get(4) != sum(b, body)) return false;
  if (c.daily < 0 || c.daily > kDex) return false;
  for (int16_t d : c.weekly) if (d < 0 || d > kDex) return false;
  return true;
}
inline bool read(const std::string& path, State& c) {
  FILE* f = std::fopen(path.c_str(), "rb");
  if (!f) return false;
  uint8_t b[kFileBytes] = {};
  const bool ok = std::fread(b, 1, sizeof(b), f) == sizeof(b);
  std::fclose(f);
  State n;
  if (!ok || !unpack(n, b)) return false;
  c = n;
  return true;
}
inline bool load(const char* dir, State& c) {
  c = State();
  const std::string p = std::string(dir) + "/collect-v1.dat";
  return read(p, c) || read(p + ".tmp", c);   // (.tmp: the console was switched off between the two steps of a save)
}
inline bool save(const char* dir, const State& c) {
  const std::string p = std::string(dir) + "/collect-v1.dat", tmp = p + ".tmp";
  FILE* f = std::fopen(tmp.c_str(), "wb");
  if (!f) return false;
  uint8_t b[kFileBytes];
  pack(c, b);
  bool ok = std::fwrite(b, 1, sizeof(b), f) == sizeof(b);
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp.c_str()); return false; }
  std::remove(p.c_str());
  return std::rename(tmp.c_str(), p.c_str()) == 0;
}

}  // namespace collect
}  // namespace ps
