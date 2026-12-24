// Team upgrades ("Nâng cấp toàn đội"): permanent bonuses for every Pokémon, bought with coins.
// Rules and prices from the Web src/pkmsvv-global-power.js (v0.8.2: base * grow^rank, rounded to 10, times 3).
// Retired Web perks are not offered. AREA and DURATION sit at the end so older team-v1.dat files still load.
// Own file team-v1.dat; the main save is untouched apart from the coins spent.
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>

namespace ps {
namespace team {

enum Perk { POWER, RAPID, VITAL, GUARD, REACH, LEARNING, FORTUNE, CRIT, OPENING, REROLL, AREA, DURATION, COUNT };
struct Def { const char* name; const char* unit; int max, base; float grow; };
inline const Def& def(int i) {
  static const Def d[COUNT] = {
    {"Sức mạnh Toàn Đội", "+12% sát thương", 10, 100, 1.32f}, {"Tăng tốc Kỹ Năng", "-5% hồi chiêu", 8, 140, 1.36f},
    {"Sinh lực", "+25 HP", 8, 80, 1.33f},                    {"Giáp Toàn Đội", "-4% sát thương nhận", 8, 120, 1.39f},
    {"Hút kinh nghiệm", "+15% bán kính nhặt", 6, 70, 1.34f},  {"Ham học hỏi", "+10% EXP", 8, 90, 1.38f},
    {"Tích lũy", "+12% xu", 8, 110, 1.46f},                  {"Đòn chí mạng", "+4% chí mạng", 6, 140, 1.40f},
    {"Khởi đầu áp đảo", "bắt đầu với 2 chiêu", 1, 250, 1.00f}, {"Đổi thẻ", "+1 đổi thẻ mỗi trận", 3, 180, 1.85f},
    {"Vùng Kỹ Năng", "+10% phạm vi", 5, 180, 1.48f},           {"Thời Lượng Kỹ Năng", "+10% hiệu lực", 5, 160, 1.48f}};
  return d[i < 0 || i >= COUNT ? 0 : i];
}
struct Levels { uint8_t lv[COUNT] = {}; };

inline int64_t cost(int i, int level) {
  const Def& d = def(i);
  if (level < 0 || level >= d.max) return 0;
  return int64_t(std::floor(double(d.base) * std::pow(double(d.grow), level) / 10.0 + 0.5)) * 10 * 3;
}
inline bool buy(Levels& t, int64_t& coins, int i) {
  if (i < 0 || i >= COUNT || t.lv[i] >= def(i).max) return false;
  const int64_t c = cost(i, t.lv[i]);
  if (coins < c) return false;
  coins -= c; ++t.lv[i];
  return true;
}
inline bool load(const char* dir, Levels& t) {
  t = Levels();
  char p[192];
  std::snprintf(p, sizeof(p), "%s/team-v1.dat", dir);
  FILE* f = std::fopen(p, "rb");
  if (!f) {   // earlier builds wrote it beside the save folder instead of inside it
    std::snprintf(p, sizeof(p), "%steam-v1.dat", dir);
    f = std::fopen(p, "rb");
  }
  if (!f) return false;
  uint8_t b[4 + COUNT] = {};
  const size_t got = std::fread(b, 1, sizeof(b), f);   // files written before AREA / DURATION hold ten levels
  const bool ok = got >= 4 + 10 && b[0] == 'T' && b[1] == 'M' && b[2] == '1';
  std::fclose(f);
  if (ok) for (int i = 0; i < COUNT && i + 4 < int(got); ++i) t.lv[i] = b[4 + i] > def(i).max ? uint8_t(def(i).max) : b[4 + i];
  return ok;
}
inline bool save(const char* dir, const Levels& t) {
  char p[192], tmp[200];
  std::snprintf(p, sizeof(p), "%s/team-v1.dat", dir);
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", p);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  uint8_t b[4 + COUNT] = {'T', 'M', '1', 0};
  for (int i = 0; i < COUNT; ++i) b[4 + i] = t.lv[i];
  bool ok = std::fwrite(b, 1, sizeof(b), f) == sizeof(b);
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp); return false; }
  std::remove(p);
  return std::rename(tmp, p) == 0;
}

}  // namespace team
}  // namespace ps
