// The Research Lab's room themes ("Đổi nền", Web src/pkmsvv-winter-lab.js 4.2.3): the room only, never a machine's level.
// Header-only and free of the engine so it is tested on its own. Own file labtheme-v1.dat, never the game save.
#pragma once
#include <cstdint>
#include <cstdio>
#include <string>

#include "core/pkmsvv_coopwallet.h"

namespace ps {
namespace labtheme {

enum Theme : int8_t { NONE = -1, CLASSIC, FULL, WINTER, COUNT };
inline const char* name(int t) {
  static const char* const n[COUNT] = {"Cơ bản", "Full · Phòng Hoàng gia", "Noel · Giới hạn"};
  return n[t < 0 || t >= COUNT ? 0 : t];
}
// winter-lights-2026: December 2026, by the console's own (local) clock
// The event is over from the next update on, whatever the clock says (owner 2026-12-30, Web PKMSVV_WINTER_RETIRED).
constexpr bool kWinterRetired = true;
constexpr int kListed = kWinterRetired ? int(WINTER) : int(COUNT);   // rooms the picker shows
inline bool winter_active(int64_t local_seconds, bool retired = kWinterRetired) { return !retired && local_seconds >= 1796083200LL && local_seconds < 1798761600LL; }
// machines with every perk at MAX
inline int maxed(const team::Levels& t, const coopwallet::Wallet& w) {
  int n = 0;
  for (int st = 0; st < coopwallet::ST_COUNT; ++st) {
    int s[coopwallet::kStationStats];
    const int k = coopwallet::station_stats(st, s);
    bool all = true;
    for (int i = 0; i < k; ++i) if (coopwallet::level(t, w, s[i]) < team::def(s[i]).max) all = false;
    n += all;
  }
  return n;
}
// what the room really shows for a saved choice (none yet: Christmas while it lasts)
inline int resolve(int pref, int maxed_machines, bool winter) {
  if (pref < 0 || pref >= COUNT) return winter ? WINTER : CLASSIC;
  if ((pref == WINTER && !winter) || (pref == FULL && maxed_machines != coopwallet::ST_COUNT)) return CLASSIC;
  return pref;
}
inline bool open(int t, int maxed_machines, bool winter) { return resolve(t, maxed_machines, winter) == t; }

inline std::string path(const char* dir) { return std::string(dir) + "/labtheme-v1.dat"; }
inline int load(const char* dir) {
  FILE* f = std::fopen(path(dir).c_str(), "rb");
  if (!f) return NONE;
  const int c = std::fgetc(f);
  std::fclose(f);
  return c >= '0' && c < '0' + COUNT ? c - '0' : int(NONE);
}
inline bool save(const char* dir, int t) {
  if (t < 0 || t >= COUNT) return false;
  FILE* f = std::fopen(path(dir).c_str(), "wb");
  if (!f) return false;
  const bool ok = std::fputc('0' + t, f) != EOF;
  return std::fclose(f) == 0 && ok;
}

}  // namespace labtheme
}  // namespace ps
