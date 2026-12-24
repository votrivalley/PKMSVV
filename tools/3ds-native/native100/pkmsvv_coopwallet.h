// Co-op Coins ("Xu Đồng Đội"), the research machines and the two golden statues of the Web
// (data/pkmsvv-coop-lab-catalog.json, src/pkmsvv-coop-lab-core.cjs, src/pkmsvv-big-update-qa.js, src/v4/tower.js).
// Header-only and free of the engine so it is tested on its own. Own file coop-v1.dat, never the game save.
#pragma once
#include <cstdint>
#include <cstdio>
#include <string>

#include "core/pkmsvv_team.h"

namespace ps {
namespace coopwallet {

// The five stations, in the order of their art (kLabStation).
enum Station { ST_SUPPORT, ST_FOSSIL, ST_MEGA, ST_BERRY, ST_COMPANION, ST_COUNT };
constexpr int kStationStats = 3;
inline int station_stats(int st, int out[kStationStats]) {
  static const int8_t m[ST_COUNT][kStationStats] = {
    {team::LEARNING, team::REACH, -1}, {team::VITAL, team::GUARD, -1}, {team::POWER, team::CRIT, team::RAPID},
    {team::AREA, team::DURATION, -1}, {team::FORTUNE, team::REROLL, -1}};
  int n = 0;
  if (st >= 0 && st < ST_COUNT) for (int i = 0; i < kStationStats; ++i) if (m[st][i] >= 0) out[n++] = m[st][i];
  return n;
}
inline const char* station_name(int st) {
  static const char* const n[ST_COUNT] = {"Trạm hỗ trợ", "Máy phục nguyên", "Máy Mega", "Máy Berry", "Đài đồng hành"};
  return n[st < 0 || st >= ST_COUNT ? 0 : st];
}

enum Flag : uint8_t { GOLD_PIPPI = 1, GOLD_LULU = 2, HIDE_PIPPI = 4, HIDE_LULU = 8 };
constexpr uint32_t kStatuePrice = 9999;
constexpr uint32_t kMaxCoins = 9999999;
struct Wallet {
  uint32_t coins = 0;
  uint8_t research[team::COUNT] = {};   // absolute target rank per perk, bought with Co-op Coins
  uint8_t flags = 0;
};

// Permanent stats are the higher of the coin level and the researched rank: the two never stack.
inline int level(const team::Levels& t, const Wallet& w, int perk) {
  if (perk < 0 || perk >= team::COUNT) return 0;
  const int a = t.lv[perk], b = w.research[perk];
  const int v = a > b ? a : b;
  return v > team::def(perk).max ? team::def(perk).max : v;
}
inline team::Levels effective(const team::Levels& t, const Wallet& w) {
  team::Levels e;
  for (int i = 0; i < team::COUNT; ++i) e.lv[i] = uint8_t(level(t, w, i));
  return e;
}
inline uint32_t price(int perk, int lv) { return perk == team::REROLL ? 160u + uint32_t(lv) * 80u : 80u + uint32_t(lv) * 40u; }
enum Result : uint8_t { CW_OK, CW_LOCKED, CW_MAX, CW_COINS, CW_OWNED, CW_BAD };
// machine: the Fossil Lab machine is open (the first Co-op clear).
inline Result research(Wallet& w, const team::Levels& t, int perk, bool machine) {
  if (perk < 0 || perk >= team::COUNT || perk == team::OPENING) return CW_BAD;
  if (!machine) return CW_LOCKED;
  const int lv = level(t, w, perk);
  if (lv >= team::def(perk).max) return CW_MAX;
  const uint32_t p = price(perk, lv);
  if (w.coins < p) return CW_COINS;
  w.coins -= p;
  w.research[perk] = uint8_t(lv + 1);
  return CW_OK;
}
inline bool upgraded(const Wallet& w, int st) {
  int s[kStationStats];
  const int n = station_stats(st, s);
  for (int i = 0; i < n; ++i) if (w.research[s[i]] > 0) return true;
  return false;
}
inline Result buy_statue(Wallet& w, uint8_t flag, bool allowed) {
  if (flag != GOLD_PIPPI && flag != GOLD_LULU) return CW_BAD;
  if (w.flags & flag) return CW_OWNED;
  if (!allowed) return CW_LOCKED;
  if (w.coins < kStatuePrice) return CW_COINS;
  w.coins -= kStatuePrice;
  w.flags |= flag;
  return CW_OK;
}

// What a finished co-op match pays.
inline int reward_coop(double seconds) {
  if (seconds < 60) return 0;
  const int c = int(seconds / 60) * 10;
  return c > 200 ? 200 : c;
}
inline int reward_rank(int rank) { static const int c[4] = {120, 90, 60, 40}; return rank >= 1 && rank <= 4 ? c[rank - 1] : 0; }
inline int reward_rescue(int trees) { return trees > 0 ? 60 + 20 * (trees > 3 ? 3 : trees) : 0; }
inline int reward_fossil(bool first, int optional) { return (first ? 200 : 120) + 20 * (optional < 0 ? 0 : optional > 2 ? 2 : optional); }
inline int reward_raid(bool shiny) { return shiny ? 300 : 200; }
inline int earn(Wallet& w, int amount) {
  if (amount <= 0) return 0;
  const uint32_t room = kMaxCoins - (w.coins > kMaxCoins ? kMaxCoins : w.coins);
  const uint32_t add = uint32_t(amount) > room ? room : uint32_t(amount);
  w.coins += add;
  return int(add);
}

constexpr int kFileBytes = 4 + 4 + 1 + team::COUNT;
inline bool load(const char* dir, Wallet& w) {
  w = Wallet();
  FILE* f = std::fopen((std::string(dir) + "/coop-v1.dat").c_str(), "rb");
  if (!f) return false;
  uint8_t b[kFileBytes] = {};
  const bool ok = std::fread(b, 1, sizeof(b), f) == sizeof(b) && b[0] == 'C' && b[1] == 'W' && b[2] == '1';
  std::fclose(f);
  if (!ok) return false;
  w.coins = uint32_t(b[4]) | (uint32_t(b[5]) << 8) | (uint32_t(b[6]) << 16) | (uint32_t(b[7]) << 24);
  if (w.coins > kMaxCoins) w.coins = kMaxCoins;
  w.flags = b[8];
  for (int i = 0; i < team::COUNT; ++i) w.research[i] = b[9 + i] > team::def(i).max ? uint8_t(team::def(i).max) : b[9 + i];
  return true;
}
inline bool save(const char* dir, const Wallet& w) {
  const std::string p = std::string(dir) + "/coop-v1.dat", tmp = p + ".tmp";
  FILE* f = std::fopen(tmp.c_str(), "wb");
  if (!f) return false;
  uint8_t b[kFileBytes] = {'C', 'W', '1', 0, uint8_t(w.coins), uint8_t(w.coins >> 8), uint8_t(w.coins >> 16), uint8_t(w.coins >> 24), w.flags};
  for (int i = 0; i < team::COUNT; ++i) b[9 + i] = w.research[i];
  bool ok = std::fwrite(b, 1, sizeof(b), f) == sizeof(b);
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp.c_str()); return false; }
  std::remove(p.c_str());
  return std::rename(tmp.c_str(), p.c_str()) == 0;
}

}  // namespace coopwallet
}  // namespace ps
