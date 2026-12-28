// The Web's six skill and Mystery Orb achievements (src/v14/orb-achievements.js). They live beside the engine's own list, whose
// size is part of the data packs, and keep their counters in their own file orbach-v1.dat, never in the game save.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>

namespace ps {
namespace orbach {

struct Def { const char* name; const char* desc; int8_t tier; int goal; int coins, t1, t10; const char* title; };
enum Id { SLOT8, LEARN8, ORB_FIRST, ORB_10, ORB_USE10, ORB_SIX, COUNT };   // the bit of `done`: append only
constexpr Def kDefs[COUNT] = {
  {"Tám Ô Thức Tỉnh", "Mở khóa vĩnh viễn toàn bộ 8 ô kỹ năng.", 2, 8, 300, 0, 0, nullptr},
  {"Bát Kỹ Toàn Năng", "Học đủ 8 kỹ năng trong một trận.", 2, 1, 0, 2, 0, "Bát Kỹ"},
  {"Ký Ức Đầu Tiên", "Nhặt Mystery Orb đầu tiên.", 1, 1, 150, 0, 0, nullptr},
  {"Người Nhặt Ký Ức", "Nhặt tổng cộng 10 Mystery Orb qua các trận.", 2, 10, 0, 2, 0, nullptr},
  {"Cứu Nguy Đúng Lúc", "Sử dụng tổng cộng 10 Mystery Orb.", 2, 10, 400, 0, 0, nullptr},
  {"Chủ Nhân Lục Cầu", "Dùng đủ cả 6 loại Mystery Orb, không cần trong cùng một trận.", 3, 6, 0, 0, 1, "Chủ Nhân Orb"},
};

struct Stats {
  uint32_t picked = 0, used = 0;   // up to a million, as on the Web
  uint8_t mask = 0;                // Orb types used
  uint8_t eight = 0;               // eight moves learned in one run
  uint8_t done = 0;                // rewards paid
};
constexpr uint32_t kCap = 1000000;
inline uint32_t add(uint32_t v, uint32_t n) { return n > kCap - (v > kCap ? kCap : v) ? kCap : v + n; }
inline int bits(unsigned m) { int n = 0; for (m &= 63u; m; m >>= 1) n += int(m & 1u); return n; }
inline int value(const Stats& s, int id, int slots) {
  switch (id) {
    case SLOT8: return slots;
    case LEARN8: return s.eight ? 1 : 0;
    case ORB_FIRST: case ORB_10: return int(s.picked);
    case ORB_USE10: return int(s.used);
    case ORB_SIX: return bits(s.mask);
    default: return 0;
  }
}
// Bits that are reached and not paid yet.
inline uint8_t pending(const Stats& s, int slots) {
  uint8_t m = 0;
  for (int i = 0; i < COUNT; ++i) if (!(s.done & (1u << i)) && value(s, i, slots) >= kDefs[i].goal) m |= uint8_t(1u << i);
  return m;
}

constexpr int kBytes = 20;
inline void encode(const Stats& s, uint8_t* b) {
  std::memcpy(b, "OA1", 4);
  for (int i = 0; i < 4; ++i) { b[4 + i] = uint8_t(s.picked >> (i * 8)); b[8 + i] = uint8_t(s.used >> (i * 8)); }
  b[12] = s.mask; b[13] = s.eight; b[14] = s.done; b[15] = 0;
  uint32_t h = 2166136261u;
  for (int i = 0; i < 16; ++i) h = (h ^ b[i]) * 16777619u;
  for (int i = 0; i < 4; ++i) b[16 + i] = uint8_t(h >> (i * 8));
}
inline bool decode(const uint8_t* b, Stats& s) {
  Stats r;
  if (std::memcmp(b, "OA1", 4)) return false;
  for (int i = 0; i < 4; ++i) { r.picked |= uint32_t(b[4 + i]) << (i * 8); r.used |= uint32_t(b[8 + i]) << (i * 8); }
  r.mask = b[12]; r.eight = b[13]; r.done = b[14];
  uint8_t c[kBytes];
  encode(r, c);
  if (std::memcmp(b, c, kBytes) || r.picked > kCap || r.used > kCap || r.mask > 63 || r.eight > 1 || r.done > 63) return false;
  s = r;
  return true;
}
inline bool load(const char* dir, Stats& s) {
  s = Stats();
  for (const char* n : {"orbach-v1.dat", "orbach-v1.dat.tmp"}) {   // (.tmp: the power went out between the two renames of save())
    char p[224];
    std::snprintf(p, sizeof(p), "%s/%s", dir, n);
    FILE* f = std::fopen(p, "rb");
    if (!f) continue;
    uint8_t b[kBytes];
    const bool ok = std::fread(b, 1, sizeof(b), f) == sizeof(b) && decode(b, s);
    std::fclose(f);
    if (ok) return true;
  }
  return false;
}
inline bool save(const char* dir, const Stats& s) {
  char p[224], tmp[232];
  std::snprintf(p, sizeof(p), "%s/orbach-v1.dat", dir);
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", p);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  uint8_t b[kBytes];
  encode(s, b);
  bool ok = std::fwrite(b, 1, sizeof(b), f) == sizeof(b);
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp); return false; }
  std::remove(p);
  return std::rename(tmp, p) == 0;
}
}  // namespace orbach
}  // namespace ps
