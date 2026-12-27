// Recruitment gate (Web src/pkmsvv-dex-defeats-qa.js): a species can be recruited once its Pokédex entry is open, that is
// defeated in a solo Explore run or reached by evolution (owned species stay open). Old saves keep what they own.
// Own file dex-v1.dat; the main save is untouched.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>

namespace ps {
namespace dexgate {

constexpr int kBytes = 160;   // bit per dex number, up to 1279
struct Set { uint8_t bits[kBytes] = {}; };
inline bool has(const Set& s, int dex) { return dex > 0 && dex < kBytes * 8 && (s.bits[dex >> 3] >> (dex & 7) & 1); }
inline bool add(Set& s, int dex) {
  if (dex <= 0 || dex >= kBytes * 8 || has(s, dex)) return false;
  s.bits[dex >> 3] |= uint8_t(1u << (dex & 7));
  return true;
}
inline void remove(Set& s, int dex) { if (dex > 0 && dex < kBytes * 8) s.bits[dex >> 3] &= uint8_t(~(1u << (dex & 7))); }

// Evolutions of the egg-only Baby species (Web EGG_PARENT): recruited once owned or evolved into, not by defeating one.
inline bool baby_evolution(int dex) {
  static const int16_t k[] = {176, 468, 106, 107, 237, 124, 125, 466, 126, 467, 183, 184, 202, 315, 407, 358,
                              185, 122, 113, 242, 143, 448, 226, 849};
  for (int d : k) if (d == dex) return true;
  return false;
}

// Files written before "DX2" could hold species nobody met in Explore (the rifts brought Legendaries of every
// generation, and every owned species was opened). An entry stays when it can be real: hatched or won in a raid, or its
// region has been reached; a Legendary only fights there as the Badge boss, so it also needs that region's Badge.
inline bool can_be_real(int gen, bool form, bool leg, bool hatched_or_raid, const bool badge[10]) {
  if (hatched_or_raid) return true;
  if (form || gen < 1 || gen > 9) return false;
  if (leg) return badge[gen - 1];
  return gen == 1 || badge[gen - 2] || badge[gen - 1];
}

inline bool merge(Set& into, const Set& from) {
  bool changed = false;
  for (int i = 0; i < kBytes; ++i) {
    const uint8_t v = uint8_t(into.bits[i] | from.bits[i]);
    changed = changed || v != into.bits[i];
    into.bits[i] = v;
  }
  return changed;
}
inline bool load(const char* dir, Set& s, bool* old = nullptr) {
  if (old) *old = false;
  s = Set();
  char p[192];
  std::snprintf(p, sizeof(p), "%s/dex-v1.dat", dir);
  FILE* f = std::fopen(p, "rb");
  if (!f) {   // earlier builds wrote it beside the save folder instead of inside it
    std::snprintf(p, sizeof(p), "%sdex-v1.dat", dir);
    f = std::fopen(p, "rb");
  }
  if (!f) return false;
  uint8_t b[4 + kBytes];
  const bool ok = std::fread(b, 1, sizeof(b), f) == sizeof(b) && (std::memcmp(b, "DX1", 4) == 0 || std::memcmp(b, "DX2", 4) == 0);
  std::fclose(f);
  if (ok) std::memcpy(s.bits, b + 4, kBytes);
  if (ok && old) *old = b[2] == '1';
  return ok;
}
inline bool save(const char* dir, const Set& s) {
  char p[192], tmp[200];
  std::snprintf(p, sizeof(p), "%s/dex-v1.dat", dir);
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", p);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  uint8_t b[4 + kBytes];
  std::memcpy(b, "DX2", 4);
  std::memcpy(b + 4, s.bits, kBytes);
  bool ok = std::fwrite(b, 1, sizeof(b), f) == sizeof(b);
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp); return false; }
  std::remove(p);
  return std::rename(tmp, p) == 0;
}

}  // namespace dexgate
}  // namespace ps
