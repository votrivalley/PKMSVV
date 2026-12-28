// Regional forms in Explore (Web src/pkmsvv-regional-encounters-qa.js) and their Vietnamese names.
// Solo runs in Alola, Galar (also Hisui) and Paldea: one form at a time, from 2:00, every 90 s, at most 12 per run.
#pragma once
#include <cstdio>
#include <cstdint>
#include <cstring>
#include "anim.h"
#include "gamedata.h"

namespace ps {
namespace forms {

constexpr float kFirst = 120, kInterval = 90, kBackoff = 8, kLast = 1790, kShiny = 1.0f / 64;
constexpr int kMaxPerRun = 12;

inline int region_of(int reg) { return reg == 1 ? 6 : reg == 2 || reg == 3 ? 7 : reg == 4 ? 8 : -1; }   // Explore region index
inline int rarity_at(float t) { return t >= 900 ? 5 : t >= 600 ? 4 : t >= 300 ? 3 : 2; }

// Which form comes now: one you do not have yet first. `have(dex, shiny)` tells what is owned. 0 = none.
template <class Have, class Next>
int choose(int region, float t, Have have, Next next, bool& shiny) {
  shiny = false;
  if (region < 6 || region > 8 || t < kFirst || t > kLast) return 0;
  static int16_t all[96], pick[96];
  int n = 0, ns = 0;
  for (int i = 0; i < kDexCount && n < 96; ++i)
    if (region_of(kDex[i].reg) == region && kDex[i].rarity >= 1 && kDex[i].rarity <= rarity_at(t)) all[n++] = kDex[i].dex;
  if (!n) return 0;
  for (int i = 0; i < n; ++i) ns += has_shiny(all[i]) ? 1 : 0;
  shiny = next() < kShiny && ns > 0;
  int np = 0;
  for (int pass = 0; pass < 2 && !np; ++pass)
    for (int i = 0; i < n; ++i)
      if ((!shiny || has_shiny(all[i])) && (pass || !have(int(all[i]), shiny))) pick[np++] = all[i];
  return pick[int(next() * float(np)) % np];
}

// "Rattata de Alola" -> "Rattata Alola", the three Tauros breeds as on the Web. Safe to call again.
inline void rename_all() {
  static char names[96][40];
  static const char* const kFrom[4] = {" de Alola", " de Galar", " de Hisui", " de Paldea"};
  static const char* const kTo[4] = {" Alola", " Galar", " Hisui", " Paldea"};
  int n = 0;
  for (int i = 0; i < kDexCount && n < 96; ++i) {
    Mon& m = kDex[i];
    if (m.reg < 1 || m.reg > 4 || !m.name) continue;
    const char* at = std::strstr(m.name, kFrom[m.reg - 1]);
    if (!at) continue;
    const char* breed = std::strstr(at, "Acu") ? " (Thủy)" : std::strstr(at, "Ardiente") ? " (Hỏa)" : std::strstr(at, "Combat") ? " (Chiến đấu)" : "";
    std::snprintf(names[n], sizeof(names[n]), "%.*s%s%s", int(at - m.name), m.name, kTo[m.reg - 1], breed);
    m.name = names[n++];
  }
}

}  // namespace forms
}  // namespace ps
