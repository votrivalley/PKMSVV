// PokeBox with individual Pokemon (Web 4.1 stage 1/2, src/pkmsvv-box-stage1.js and -stage2.js).
// Every individual has its own Nature and Ability slot (rolled when it is recruited), a lock and a favourite mark.
// One of them is the fighter and up to six form the Ready Team (the Web uses the six for Arena Solo and the Champion Arena).
// Spare copies of a species are the material of its Rank: only ordinary (not shiny), unlocked, unmarked ones that are not the
// fighter, not in the team and not the oldest ordinary one (the "first", which is never spent) count, exactly like the Web.
// Header-only and free of the engine, so it is tested on its own. Its file is box-v1.dat, a text file next to rank-v1.dat:
// the main save and its schema are not touched.
// Not ported from the Web: selling, the Rank 3 branch trait and the receipts of old Gacha pulls.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>

#include "core/pkmsvv_rank.h"

namespace ps {
namespace box {

constexpr int kMax = 3600;       // 1025 species + 1025 shinies + the copies that are waiting for a Rank
constexpr int kTeam = 6;
constexpr int kNatures = 25;
enum : uint8_t { BX_SHINY = 1, BX_LOCK = 2, BX_FAV = 4 };

struct Item {
  uint32_t id = 0;
  uint16_t dex = 0;
  uint8_t nature = 0, slot = 0, flags = 0;
};

struct Box {
  Item it[kMax];
  int n = 0;
  uint32_t next_id = 1;
  uint32_t selected = 0;           // the fighter (0: none)
  uint32_t team[kTeam] = {};       // the Ready Team (0: empty slot)
};

// Empty the box without building a temporary (a Box is about 43 KB: far too much for the 3DS stack).
inline void clear(Box& b) {
  b.n = 0;
  b.next_id = 1;
  b.selected = 0;
  for (int k = 0; k < kTeam; ++k) b.team[k] = 0;
}

inline int find(const Box& b, uint32_t id) {
  if (!id) return -1;
  for (int i = 0; i < b.n; ++i) if (b.it[i].id == id) return i;
  return -1;
}
inline bool shiny(const Item& x) { return (x.flags & BX_SHINY) != 0; }
inline bool locked(const Item& x) { return (x.flags & BX_LOCK) != 0; }
inline bool fav(const Item& x) { return (x.flags & BX_FAV) != 0; }
inline bool in_team(const Box& b, uint32_t id) {
  if (!id) return false;
  for (int k = 0; k < kTeam; ++k) if (b.team[k] == id) return true;
  return false;
}
inline int team_count(const Box& b) {
  int c = 0;
  for (int k = 0; k < kTeam; ++k) if (b.team[k] && find(b, b.team[k]) >= 0) ++c;
  return c;
}
// the species of the team member in slot k (0: empty)
inline int team_dex(const Box& b, int k) {
  if (k < 0 || k >= kTeam) return 0;
  const int i = find(b, b.team[k]);
  return i >= 0 ? b.it[i].dex : 0;
}
inline bool team_has_dex(const Box& b, int dex) {
  for (int k = 0; k < kTeam; ++k) if (team_dex(b, k) == dex) return true;
  return false;
}

// A new individual. 0 when the box is full or the data is out of range.
inline uint32_t add(Box& b, int dex, bool is_shiny, int nature, int slot) {
  if (b.n >= kMax || dex < 1 || dex >= rank::kNational || nature < 0 || nature >= kNatures || slot < 0 || slot > 2) return 0;
  Item& x = b.it[b.n++];
  x.id = b.next_id++;
  x.dex = uint16_t(dex);
  x.nature = uint8_t(nature);
  x.slot = uint8_t(slot);
  x.flags = is_shiny ? BX_SHINY : 0;
  return x.id;
}

// the individuals of a species, oldest first. Returns how many (up to cap).
inline int list(const Box& b, int dex, int* out, int cap) {
  int c = 0;
  for (int i = 0; i < b.n && c < cap; ++i) if (b.it[i].dex == dex) out[c++] = i;
  return c;
}
inline int count_ordinary(const Box& b, int dex) {
  int c = 0;
  for (int i = 0; i < b.n; ++i) if (b.it[i].dex == dex && !shiny(b.it[i])) ++c;
  return c;
}
inline int first_ordinary(const Box& b, int dex) {
  for (int i = 0; i < b.n; ++i) if (b.it[i].dex == dex && !shiny(b.it[i])) return i;
  return -1;
}
// May this individual be spent as Rank material?
inline bool spendable(const Box& b, int i) {
  const Item& x = b.it[i];
  return !shiny(x) && !locked(x) && !fav(x) && x.id != b.selected && !in_team(b, x.id) && i != first_ordinary(b, x.dex);
}
inline int spare(const Box& b, int dex) {
  int c = 0;
  for (int i = 0; i < b.n; ++i) if (b.it[i].dex == dex && spendable(b, i)) ++c;
  return c;
}
// Remove the oldest `count` spendable individuals of a species. Returns how many were removed.
inline int spend(Box& b, int dex, int count) {
  int removed = 0;
  for (int i = 0; i < b.n && removed < count;) {
    if (b.it[i].dex == dex && spendable(b, i)) {
      for (int j = i + 1; j < b.n; ++j) b.it[j - 1] = b.it[j];
      --b.n;
      ++removed;
    } else {
      ++i;
    }
  }
  return removed;
}
// Raise the Rank of a species with its spare individuals (1+2+3+4+5). Keeps the Rank counter equal to the spare count.
inline int auto_rank(rank::Ranks& r, Box& b, int dex) {
  if (!rank::in_range(dex)) return 0;
  if (dex >= rank::kNational) return rank::auto_rank(r, dex);   // regional forms have no individuals
  int gained = 0;
  while (r.level[dex] < rank::kMax) {
    const int need = r.level[dex] + 1;
    if (spare(b, dex) < need) break;
    spend(b, dex, need);
    ++r.level[dex];
    ++gained;
  }
  const int sp = spare(b, dex);
  r.copies[dex] = uint8_t(sp > 255 ? 255 : sp);
  return gained;
}

inline bool toggle(Box& b, uint32_t id, uint8_t flag) {
  const int i = find(b, id);
  if (i < 0) return false;
  b.it[i].flags = uint8_t(b.it[i].flags ^ flag);
  return true;
}
inline bool select(Box& b, uint32_t id) {
  if (find(b, id) < 0) return false;
  b.selected = id;
  return true;
}
// Add to or remove from the Ready Team. False when it is full (nothing changes).
inline bool team_toggle(Box& b, uint32_t id) {
  if (find(b, id) < 0) return false;
  for (int k = 0; k < kTeam; ++k) if (b.team[k] == id) { b.team[k] = 0; return true; }
  for (int k = 0; k < kTeam; ++k) if (!b.team[k] || find(b, b.team[k]) < 0) { b.team[k] = id; return true; }
  return false;
}

// "v1 N next sel t1 t2 t3 t4 t5 t6" then one "id dex nature slot flags" per individual, one line each.
inline std::string serialize(const Box& b) {
  std::string s = "v1 " + std::to_string(b.n) + " " + std::to_string(b.next_id) + " " + std::to_string(b.selected);
  for (int k = 0; k < kTeam; ++k) s += " " + std::to_string(b.team[k]);
  s += "\n";
  for (int i = 0; i < b.n; ++i) {
    const Item& x = b.it[i];
    s += std::to_string(x.id) + " " + std::to_string(x.dex) + " " + std::to_string(x.nature) + " " + std::to_string(x.slot) + " " +
         std::to_string(x.flags) + "\n";
  }
  return s;
}
// All or nothing: a damaged file leaves `out` as it was.
inline bool parse(const char* text, Box& out) {
  if (!text || text[0] != 'v' || text[1] != '1') return false;
  const char* p = text + 2;
  char* e = nullptr;
  auto num = [&](unsigned long& v) {
    v = std::strtoul(p, &e, 10);
    if (e == p) return false;
    p = e;
    return true;
  };
  unsigned long n = 0, nid = 0, sel = 0, tm[kTeam] = {};
  if (!num(n) || !num(nid) || !num(sel)) return false;
  for (int k = 0; k < kTeam; ++k) if (!num(tm[k])) return false;
  if (n > static_cast<unsigned long>(kMax) || nid < 1 || nid > 0x7fffffffUL) return false;
  Box* t = new Box();
  bool ok = true;
  for (unsigned long i = 0; i < n && ok; ++i) {
    unsigned long id = 0, dex = 0, nat = 0, slot = 0, fl = 0;
    if (!num(id) || !num(dex) || !num(nat) || !num(slot) || !num(fl)) { ok = false; break; }
    if (id < 1 || id >= nid || dex < 1 || dex >= static_cast<unsigned long>(rank::kNational) || nat >= static_cast<unsigned long>(kNatures) || slot > 2 || fl > 7) { ok = false; break; }
    for (int j = 0; j < t->n; ++j) if (t->it[j].id == id) { ok = false; break; }
    if (!ok) break;
    Item& x = t->it[t->n++];
    x.id = static_cast<uint32_t>(id);
    x.dex = static_cast<uint16_t>(dex);
    x.nature = static_cast<uint8_t>(nat);
    x.slot = static_cast<uint8_t>(slot);
    x.flags = static_cast<uint8_t>(fl);
  }
  if (ok) {
    t->next_id = static_cast<uint32_t>(nid);
    if (find(*t, static_cast<uint32_t>(sel)) >= 0) t->selected = static_cast<uint32_t>(sel);
    int c = 0;
    for (int k = 0; k < kTeam; ++k) {
      const uint32_t id = static_cast<uint32_t>(tm[k]);
      bool dup = false;
      for (int j = 0; j < c; ++j) if (t->team[j] == id) dup = true;
      if (id && find(*t, id) >= 0 && !dup) t->team[c++] = id;
    }
    out = *t;
  }
  delete t;
  return ok;
}

}  // namespace box
}  // namespace ps
