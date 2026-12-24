// "Quên Kỹ Năng", the per-Pokemon upgrade of the Web (scripts/patch-skill-forget.cjs, src/pkmsvv-forget-skill.js):
// 600 coins once per species; in a solo run, once it has 8 moves a level-up card lets you forget one of them.
// Own file forget-v1.dat (one bit per species): the main save and its schema are not touched.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>

namespace ps {
namespace forget {
constexpr int kPrice = 600;
constexpr int kBytes = 160;   // 1280 species
struct Set { uint8_t bits[kBytes] = {}; };
inline bool has(const Set& s, int dex) { return dex > 0 && dex < kBytes * 8 && (s.bits[dex / 8] >> (dex % 8)) & 1; }
inline bool buy(Set& s, int64_t& coins, int dex) {
  if (dex <= 0 || dex >= kBytes * 8 || has(s, dex) || coins < kPrice) return false;
  coins -= kPrice;
  s.bits[dex / 8] |= uint8_t(1u << (dex % 8));
  return true;
}
inline bool load(const char* dir, Set& s) {
  std::memset(s.bits, 0, sizeof(s.bits));
  FILE* f = std::fopen((std::string(dir) + "/forget-v1.dat").c_str(), "rb");
  if (!f) return false;
  Set t;
  const bool ok = std::fread(t.bits, 1, sizeof(t.bits), f) == sizeof(t.bits);
  std::fclose(f);
  if (ok) s = t;
  return ok;
}
inline bool save(const char* dir, const Set& s) {
  const std::string p = std::string(dir) + "/forget-v1.dat", tmp = p + ".tmp";
  FILE* f = std::fopen(tmp.c_str(), "wb");
  if (!f) return false;
  bool ok = std::fwrite(s.bits, 1, sizeof(s.bits), f) == sizeof(s.bits);
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp.c_str()); return false; }
  std::remove(p.c_str());
  return std::rename(tmp.c_str(), p.c_str()) == 0;
}
}  // namespace forget
}  // namespace ps
