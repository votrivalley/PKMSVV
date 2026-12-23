// Special power items as in the Web game (src/pkmsvv-special-power-qa.js): Dynamax Band, Z-Crystals and Tera Crystals,
// drawn with Arena Points (100 each, never a duplicate), then equipped on one species. Mega stones keep their own banner
// (core/pkmsvv_mega.h). Gigantamax needs forms the 3DS does not have, so it has no pool here.
// Header-only and free of the engine, so it is tested on its own. Own file power-v1.dat, never the game save.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>

namespace ps {
namespace powers {

constexpr int kCost = 100;
constexpr int kTypes = 18;
constexpr int kDex = 1200;

enum Kind : uint8_t { NONE = 0, DYNA = 1, ZMOVE = 2, TERA = 3, KINDS };

struct Items {
  bool band = false;            // Dynamax Band (shared by every species)
  uint32_t z = 0, tera = 0;     // one bit per type
  uint8_t load[kDex] = {};      // species -> equipped Kind
  uint8_t type[kDex] = {};      // species -> chosen crystal type, for ZMOVE and TERA
};

inline int count_bits(uint32_t v) {
  int n = 0;
  for (int i = 0; i < kTypes; ++i) n += (v >> i) & 1u;
  return n;
}
inline int owned(const Items& s, Kind k) { return k == DYNA ? int(s.band) : k == ZMOVE ? count_bits(s.z) : k == TERA ? count_bits(s.tera) : 0; }
inline int total(Kind k) { return k == DYNA ? 1 : (k == ZMOVE || k == TERA) ? kTypes : 0; }
inline bool can_buy(const Items& s, Kind k, long long points) { return total(k) > owned(s, k) && points >= kCost; }

// One draw among what is still missing. Returns the type drawn (0 for the Band), or -1 when nothing changed.
inline int buy(Items& s, Kind k, long long& points, float roll) {
  if (!can_buy(s, k, points)) return -1;
  int got = 0;
  if (k == DYNA) s.band = true;
  else {
    uint32_t& mask = k == ZMOVE ? s.z : s.tera;
    int left = total(k) - owned(s, k), pick = int(roll * float(left));
    if (pick >= left) pick = left - 1;
    if (pick < 0) pick = 0;
    for (got = 0; got < kTypes; ++got)
      if (!((mask >> got) & 1u) && pick-- == 0) break;
    mask |= 1u << got;
  }
  points -= kCost;
  return got;
}

// The crystal types this species can use: a Z-Crystal must match one of its types, any Tera Crystal works.
inline uint32_t usable_types(const Items& s, Kind k, int type1, int type2) {
  if (k == TERA) return s.tera;
  if (k != ZMOVE) return 0;
  uint32_t mine = 0;
  if (type1 >= 0 && type1 < kTypes) mine |= 1u << type1;
  if (type2 >= 0 && type2 < kTypes) mine |= 1u << type2;
  return s.z & mine;
}
inline bool unlocked(const Items& s, Kind k, int type1, int type2) { return k == DYNA ? s.band : usable_types(s, k, type1, type2) != 0; }
// The equipped crystal type, or the first usable one when the choice no longer fits.
inline int chosen_type(const Items& s, int dex, Kind k, int type1, int type2) {
  const uint32_t ok = usable_types(s, k, type1, type2);
  if (dex > 0 && dex < kDex && ((ok >> s.type[dex]) & 1u)) return s.type[dex];
  if (type1 >= 0 && type1 < kTypes && ((ok >> type1) & 1u)) return type1;
  for (int i = 0; i < kTypes; ++i)
    if ((ok >> i) & 1u) return i;
  return -1;
}
inline bool equip(Items& s, int dex, Kind k, int type, int type1, int type2) {
  if (dex <= 0 || dex >= kDex) return false;
  if (k == NONE) { s.load[dex] = NONE; return true; }
  if (!unlocked(s, k, type1, type2)) return false;
  if (k != DYNA) {
    if (type < 0 || type >= kTypes || !((usable_types(s, k, type1, type2) >> type) & 1u)) return false;
    s.type[dex] = uint8_t(type);
  }
  s.load[dex] = k;
  return true;
}
// What a run of this species starts with (NONE when nothing usable is equipped).
inline Kind active(const Items& s, int dex, int type1, int type2) {
  if (dex <= 0 || dex >= kDex) return NONE;
  const Kind k = Kind(s.load[dex]);
  return k < KINDS && k != NONE && unlocked(s, k, type1, type2) ? k : NONE;
}

// "PWR1 band z tera" then "dex kind type" per species with something equipped.
inline std::string serialize(const Items& s) {
  std::string out = "PWR1 " + std::to_string(int(s.band)) + " " + std::to_string(s.z) + " " + std::to_string(s.tera) + "\n";
  for (int d = 1; d < kDex; ++d)
    if (s.load[d]) out += std::to_string(d) + " " + std::to_string(int(s.load[d])) + " " + std::to_string(int(s.type[d])) + "\n";
  return out;
}
// All or nothing: a damaged file leaves `out` as it was.
inline bool parse(const std::string& text, Items& out) {
  static Items t;
  t = Items();
  unsigned band = 0, z = 0, tera = 0;
  int off = 0;
  if (std::sscanf(text.c_str(), "PWR1 %u %u %u%n", &band, &z, &tera, &off) != 3) return false;
  if (band > 1 || z >= (1u << kTypes) || tera >= (1u << kTypes)) return false;
  t.band = band != 0;
  t.z = z;
  t.tera = tera;
  const char* p = text.c_str() + off;
  while (true) {
    while (*p == ' ' || *p == '\r' || *p == '\n') ++p;
    if (!*p) break;
    unsigned dex = 0, kind = 0, type = 0;
    int used = 0;
    if (std::sscanf(p, "%u %u %u%n", &dex, &kind, &type, &used) != 3) return false;
    if (dex < 1 || dex >= unsigned(kDex) || kind >= unsigned(KINDS) || type >= unsigned(kTypes)) return false;
    t.load[dex] = uint8_t(kind);
    t.type[dex] = uint8_t(type);
    p += used;
  }
  out = t;
  return true;
}
inline bool load(const char* dir, Items& s) {
  s = Items();
  FILE* f = std::fopen((std::string(dir) + "/power-v1.dat").c_str(), "rb");
  if (!f) return false;
  std::string text;
  char buf[512];
  size_t got;
  while ((got = std::fread(buf, 1, sizeof(buf), f)) > 0 && text.size() < 32768) text.append(buf, got);
  std::fclose(f);
  return parse(text, s);
}
inline bool save(const char* dir, const Items& s) {
  const std::string path = std::string(dir) + "/power-v1.dat", tmp = path + ".tmp";
  FILE* f = std::fopen(tmp.c_str(), "wb");
  if (!f) return false;
  const std::string text = serialize(s);
  bool ok = std::fwrite(text.data(), 1, text.size(), f) == text.size();
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp.c_str()); return false; }
  std::remove(path.c_str());
  return std::rename(tmp.c_str(), path.c_str()) == 0;
}

}  // namespace powers
}  // namespace ps
