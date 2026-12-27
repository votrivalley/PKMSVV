// Gift codes of the Web (src/pkmsvv-giftcode.js, 4.2.3): free rewards, one claim per reward group and save.
// The bundled catalogue holds only SHA-256 digests, as in the Web. Own file gift-v1.dat, never the game save.
// Not ported: the signed online catalogue (the Web has not published one) and personal codes bound to a profile ID.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>

#include "core/pkmsvv_update.h"

namespace ps {
namespace giftcode {

struct Reward { int32_t coins, t10, arena, coop; };
struct Entry { const char* digest; uint8_t group; int64_t from; Reward r; };
// The bit of a group in gift-v1.dat is its number here: append new groups, never renumber.
//   0 community-thanks-2026 · 1..9 community-2026-01..09 · 10 community-v40
constexpr int64_t kDec8 = 1796688000000LL;   // 2026-12-08T00:00:00Z
constexpr Entry kEntries[] = {
  {"4da1620009dd3766af7b37e80188ef7d9250e7dbda01bb60fda039adcbec602c", 0, kDec8, {50000, 10, 1000, 500}},
  {"c8df75f093faa14cfa0d50d5b529e49d7b5e67cbe62dbd7207fe593b3b47d684", 0, kDec8, {50000, 10, 1000, 500}},
  {"b230cb01d7141457b1f5166738b150469f960b860a73f37ba0320b37d02a0527", 1, kDec8, {2000, 1, 0, 100}},
  {"fbfa0edf08d07798a59dd076469037ad58b6675e7ed997df812f4c779de1abf6", 2, kDec8, {5000, 1, 100, 120}},
  {"7a335b9830b7a371df44a8546eab1d5c2dc6896ee58d227f21e80e80105ce18d", 3, kDec8, {5000, 2, 100, 150}},
  {"5e71ade3ef189d17c5084f98a79df8ff33bbbd5b3a8899e839396a86ab1cc8bc", 4, kDec8, {10000, 0, 0, 200}},
  {"e12387f711215150239360b35a403ff906982a7af41af193a37a2589a38839e1", 5, kDec8, {8000, 1, 150, 200}},
  {"b4bbd68fec67fe57994c999e1e91de29c7bb73547c2c779f3aba7a97e2d361c0", 6, kDec8, {10000, 2, 200, 250}},
  {"3ef95725df17f1756777de3f3dca2ddbbe39c3fd0d34dd95801b8169ad0036b0", 7, kDec8, {10000, 1, 200, 250}},
  {"8ee6c74377512bc5206f714ac967aab7bcc5dd66247194c5dfc027e793018dea", 8, kDec8, {15000, 3, 300, 300}},
  {"751db4f1d8c24e8d4997eaa39d1ce4ede44877207512ce8fcfc3efc532a764c5", 9, kDec8, {20000, 3, 500, 350}},
  {"c9dcfad606b6ba7c8b2a4a7109048ae70a850a53451f4ef3268fc8dd956ba555", 10, 0, {40000, 4, 400, 400}},
};
constexpr int kEntryCount = int(sizeof(kEntries) / sizeof(kEntries[0]));
constexpr const char* kNoticeCode = "CHUYENSINH716250";   // the one code the Web announces in the game
constexpr int kNoticeGroup = 8;
constexpr int kCodeMax = 64;

enum Result : uint8_t { GC_OK, GC_UNKNOWN, GC_EARLY, GC_CLAIMED, GC_SAVE };
inline const char* message(Result r) {
  switch (r) {
    case GC_UNKNOWN: return "Mã không hợp lệ hoặc chưa phát hành.";
    case GC_EARLY: return "Mã chưa đến hạn. Kiểm tra lại ngày giờ của máy 3DS.";
    case GC_CLAIMED: return "Save này đã nhận mã hoặc nhóm quà này.";
    case GC_SAVE: return "Không ghi được thẻ SD. Chưa nhận quà, mã vẫn dùng được.";
    default: return "";
  }
}

// Trim, upper case, 4 to 64 of A-Z 0-9 '-'. out holds kCodeMax + 1.
inline bool normalize(const char* in, char* out) {
  out[0] = 0;
  if (!in) return false;
  while (*in == ' ') ++in;
  size_t n = std::strlen(in);
  while (n && in[n - 1] == ' ') --n;
  if (n < 4 || n > size_t(kCodeMax)) return false;
  for (size_t i = 0; i < n; ++i) {
    char c = in[i];
    if (c >= 'a' && c <= 'z') c = char(c - 32);
    if (!((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-')) { out[0] = 0; return false; }
    out[i] = c;
  }
  out[n] = 0;
  return true;
}
inline const Entry* find(const char* code) {
  char c[kCodeMax + 1];
  if (!normalize(code, c)) return nullptr;
  uint8_t d[32];
  char hex[65];
  PkSha256 h;
  h.add(c, std::strlen(c));
  h.done(d);
  for (int i = 0; i < 32; ++i) std::snprintf(hex + i * 2, 3, "%02x", d[i]);
  for (const Entry& e : kEntries) if (!std::strcmp(e.digest, hex)) return &e;
  return nullptr;
}

struct Claims { uint32_t groups = 0; };
inline bool claimed(const Claims& c, int group) { return (c.groups >> group) & 1u; }
// Marks the claim; the caller saves it BEFORE paying, so an interrupted claim can never pay twice.
inline Result redeem(Claims& c, const char* code, int64_t now_ms, Reward& out) {
  out = Reward{0, 0, 0, 0};
  const Entry* e = find(code);
  if (!e) return GC_UNKNOWN;
  if (now_ms < e->from) return GC_EARLY;
  if (claimed(c, e->group)) return GC_CLAIMED;
  c.groups |= 1u << e->group;
  out = e->r;
  return GC_OK;
}

inline bool load(const char* dir, Claims& c) {
  c = Claims();
  char p[192];
  std::snprintf(p, sizeof(p), "%s/gift-v1.dat", dir);
  FILE* f = std::fopen(p, "rb");
  if (!f) {   // the power went out between the two renames of save()
    std::snprintf(p, sizeof(p), "%s/gift-v1.dat.tmp", dir);
    f = std::fopen(p, "rb");
  }
  if (!f) return false;
  uint8_t b[12];
  const bool ok = std::fread(b, 1, sizeof(b), f) == sizeof(b) && std::memcmp(b, "GC1", 4) == 0;
  std::fclose(f);
  if (!ok) return false;
  uint32_t g = 0, inv = 0;
  for (int i = 0; i < 4; ++i) { g |= uint32_t(b[4 + i]) << (i * 8); inv |= uint32_t(b[8 + i]) << (i * 8); }
  if (g != ~inv) return false;
  c.groups = g;
  return true;
}
inline bool save(const char* dir, const Claims& c) {
  char p[192], tmp[200];
  std::snprintf(p, sizeof(p), "%s/gift-v1.dat", dir);
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", p);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  uint8_t b[12] = {'G', 'C', '1', 0};
  for (int i = 0; i < 4; ++i) { b[4 + i] = uint8_t(c.groups >> (i * 8)); b[8 + i] = uint8_t(~c.groups >> (i * 8)); }
  bool ok = std::fwrite(b, 1, sizeof(b), f) == sizeof(b);
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp); return false; }
  std::remove(p);
  return std::rename(tmp, p) == 0;
}

}  // namespace giftcode
}  // namespace ps
