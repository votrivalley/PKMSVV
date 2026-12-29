// Explore difficulty, Web 4.2 (src/pkmsvv-quick-region.js, commits 49b2bec and ceb647f of 2026-12-21).
// Pure functions: no state, so every console of a group computes exactly the same numbers.
//
// What the Web does and this file reproduces:
//  * Wild enemies of an isolated Explore run (Kanto..Paldea) get a smooth ramp from "easy start" to the
//    unchanged numbers, plus a regional factor: 70% of the live stats in Kanto, relaxing to 100% in Sky.
//  * The two timed bosses (badge at 15:00, final at 30:00) use eased HP tables times the same factor.
//  * Sky (index 9), co-op, Arena, Sống Còn, Khai quật, Tháp and the rest keep their own numbers.
// Mini-bosses are in pkmsvv_minis.h (spawned by core/spawner.cpp).
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>

namespace ps {
namespace explore {

// Web src/pkmsvv-quick-region.js: at 15:00 this share of the region bosses is a Legendary, the rest Epic.
constexpr float kBadgeLegendRate = 0.30f;
// Web src/pkmsvv-encounter-rarity-qa.js: wild Pokemon look ordinary (rarity 1-2) except this share, which is Rare (3).
constexpr float kCommonWildRate = 0.96f, kRareWildRate = 1.0f - kCommonWildRate, kRareWildHp = 1.2f, kRareWildDmg = 1.1f;

constexpr int kRegions = 10;
constexpr int kSky = 9;                   // Votri Valley: never eased
constexpr double kKantoStatShare = 0.49;  // Kanto keeps 49% of the 4.2 stats (70% of 70%, owner 2026-12-30)

constexpr uint32_t kBadgeHp[kRegions] = {18000, 22000, 27000, 33000, 41000, 50000, 61000, 75000, 92000, 100000};
constexpr uint32_t kFinalHp[kRegions] = {42000, 50000, 60000, 72000, 86000, 100000, 118000, 144000, 174000, 188000};

inline double js_round(double x) { return std::floor(x + 0.5); }

// Regional share of the 4.2 stats: 0.49 in Kanto, rising geometrically to 1.0 in Sky.
inline double region_factor(int index) {
  if (index < 0) index = 0;
  if (index > kSky) index = kSky;
  return std::pow(kKantoStatShare, double(kSky - index) / double(kSky));
}

inline double opening_scale(int index) { return index >= 8 ? 1.0 : (70.0 + 30.0 * double(index) / 8.0) / 100.0; }

// Multipliers on a wild enemy's HP and damage at second `seconds` of the run.
inline void mob_factors(int index, double seconds, double& hp, double& dmg, bool elite = false) {   // (elites follow the mini-boss ease)
  hp = dmg = 1.0;
  if (index < 0 || index >= kSky) return;
  double t = seconds == seconds ? seconds : 0.0;
  if (t < 0) t = 0;
  if (t > 1800) t = 1800;
  const double progress = std::fmin(1.0, t / 720.0), late = std::fmax(0.0, t - 720.0) / 1080.0;
  const double h = elite ? 0.72 + 0.08 * progress + 0.04 * late : 0.65 + 0.10 * progress + 0.07 * late;
  const double d = elite ? 0.66 + 0.08 * progress + 0.06 * late : 0.55 + 0.10 * progress + 0.13 * late;
  const double region = double(index) / 8.0;
  const double scale = opening_scale(index) * region_factor(index);
  hp = (h + (1.0 - h) * region) * scale;
  dmg = (d + (1.0 - d) * region) * scale;
}

// Even geometric HP ramp from 70% of Kanto's table value up to Paldea's (Web easedBossHp).
inline double eased_boss_hp(const uint32_t* table, int index) {
  if (index >= 8) return double(table[index]);
  const double start = double(table[0]) * 0.7;
  const double ramp = js_round(start * std::pow(double(table[8]) / start, double(index) / 8.0));
  return std::fmin(double(table[index]), ramp);
}

// HP and damage of the badge (final = false) or final boss. `source_damage` is the region's old damage figure.
inline void boss_stats(int index, bool final, double source_damage, double& hp, double& dmg) {
  if (index < 0) index = 0;
  if (index >= kRegions) index = kRegions - 1;
  const double old_dmg = std::fmax((final ? 43.0 : 24.0) + double(index) * 4.0, source_damage);
  const double previous = std::fmax(1.0, js_round(old_dmg * (index >= 8 ? 1.0 : 0.75 + 0.25 * double(index) / 8.0)));
  const double factor = region_factor(index);
  const double base_hp = eased_boss_hp(final ? kFinalHp : kBadgeHp, index);
  const double base_dmg = js_round(previous * opening_scale(index));
  hp = js_round(base_hp * factor);
  dmg = std::fmax(1.0, js_round(base_dmg * factor));
}

}  // namespace explore

// Regions whose 30-minute boss was beaten at least once (own file finals-v1.dat). Until then the 30-minute
// boss is the region mascot; afterwards any Legendary of the region (Web pickTimedBoss).
inline uint16_t finals_load(const char* dir) {
  if (!dir) return 0;
  char p[192];
  std::snprintf(p, sizeof(p), "%s/finals-v1.dat", dir);
  FILE* f = std::fopen(p, "rb");
  if (!f) return 0;
  uint8_t b[5] = {};
  const bool ok = std::fread(b, 1, 5, f) == 5 && b[0] == 'F' && b[1] == 'N' && b[2] == '1';
  std::fclose(f);
  return ok ? uint16_t(b[3] | (b[4] << 8)) : uint16_t(0);
}
inline bool finals_save(const char* dir, uint16_t mask) {
  if (!dir) return false;
  char p[192];
  std::snprintf(p, sizeof(p), "%s/finals-v1.dat", dir);
  FILE* f = std::fopen(p, "wb");
  if (!f) return false;
  const uint8_t b[5] = {'F', 'N', '1', uint8_t(mask & 255), uint8_t(mask >> 8)};
  const bool ok = std::fwrite(b, 1, 5, f) == 5;
  return std::fclose(f) == 0 && ok;
}
}  // namespace ps
