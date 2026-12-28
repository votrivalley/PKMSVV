// PokeBox Rank per species (Web 4.1, src/pkmsvv-box-stage2.js): 0..5, shared by the whole species.
// Raising Rank n -> n+1 spends n+1 duplicates of that species (1+2+3+4+5 = 15 over its life).
// Each Rank gives +6% HP and damage; from Rank 4, cooldowns are 5% shorter. Ranks up on its own (the
// Web does the same since 2026-12-20). Shiny forms are never spent. Duplicates still pay their coins.
// Also keeps the PokeBox favourites. Not ported: the Rank 3 branch trait and per-individual Pokemon (nature, ability, lock).
#pragma once
#include <cstdint>
#include <cstdio>
#include <string>

namespace ps {
namespace rank {

constexpr int kNational = 1026;   // dex 1..1025: rank-v1.dat and the PokéBox individuals
constexpr int kSlots = 1200;      // and the regional forms from 1026 on (kMaxDex): their own file rank-forms-v1.dat
constexpr int kMax = 5;

struct Ranks {
  uint8_t level[kSlots] = {};
  uint8_t copies[kSlots] = {};   // duplicates waiting to be spent
  bool fav[kSlots] = {};         // PokeBox favourites
};

inline bool in_range(int dex) { return dex > 0 && dex < kSlots; }
// duplicates that can still be used by this species
inline int room(const Ranks& r, int dex) {
  if (!in_range(dex)) return 0;
  const int n = r.level[dex], left = 15 - n * (n + 1) / 2 - r.copies[dex];
  return left > 0 ? left : 0;
}
// One ordinary (not shiny) duplicate was recruited. False when the species needs no more.
inline bool add_copy(Ranks& r, int dex) {
  if (room(r, dex) <= 0) return false;
  ++r.copies[dex];
  return true;
}
// Spend what there is. Returns the Ranks gained.
inline int auto_rank(Ranks& r, int dex) {
  if (!in_range(dex)) return 0;
  int gained = 0;
  while (r.level[dex] < kMax && r.copies[dex] >= r.level[dex] + 1) {
    r.copies[dex] = uint8_t(r.copies[dex] - (r.level[dex] + 1));
    ++r.level[dex];
    ++gained;
  }
  return gained;
}
inline int bonus_percent(int level) { return level > 0 ? level * 6 : 0; }   // HP and damage
inline float cooldown_mul(int level) { return level >= 4 ? 0.95f : 1.0f; }

inline std::string serialize(const Ranks& r, bool forms = false) {
  std::string s = "v1";
  const int a = forms ? kNational : 1, z = forms ? kSlots : kNational;
  for (int d = a; d < z; ++d)
    if (r.level[d] || r.copies[d]) s += " " + std::to_string(d) + ":" + std::to_string(r.level[d]) + ":" + std::to_string(r.copies[d]);
  for (int d = a; d < z; ++d)
    if (r.fav[d]) s += " f" + std::to_string(d);
  return s;
}
inline bool parse(const std::string& s, Ranks& out) {
  if (s.compare(0, 2, "v1") != 0) return false;
  Ranks t;
  const char* p = s.c_str() + 2;
  int d = 0, l = 0, c = 0, used = 0;
  for (;;) {
    if (std::sscanf(p, " %d:%d:%d%n", &d, &l, &c, &used) == 3) {
      if (!in_range(d) || l < 0 || l > kMax || c < 0 || c > 15) return false;
      t.level[d] = uint8_t(l);
      t.copies[d] = uint8_t(c);
    } else if (std::sscanf(p, " f%d%n", &d, &used) == 1) {
      if (!in_range(d)) return false;
      t.fav[d] = true;
    } else break;
    p += used;
  }
  while (*p == ' ' || *p == '\n' || *p == '\r') ++p;
  if (*p) return false;   // junk is refused, never half read
  out = t;
  return true;
}

}  // namespace rank
}  // namespace ps
