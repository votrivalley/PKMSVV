// Explore mini-bosses and boss guards (Web 4.2.3: js/data/enemies.js BOSS_SLOTS, js/systems/spawner.js spawnBoss,
// src/pkmsvv-quick-region.js exploreDifficulty(mini), src/pkmsvv-encounter-rarity-qa.js, src/v15/boss-support.js).
// Pure tables and formulas; the engine side is core/enemies.cpp, core/spawner.cpp and core/enemy.cpp.
#pragma once
#include <cmath>

#include "core/pkmsvv_explore.h"

namespace ps {
namespace minis {

struct Slot { int at; float hp, dmg, xp; int bst0, bst1; };
constexpr int kSlots = 5;
constexpr Slot kSlot[kSlots] = {{180, 1400, 34, 220, 490, 545}, {360, 3200, 42, 420, 520, 580}, {540, 5600, 48, 680, 540, 600},
                                {720, 9000, 56, 1000, 580, 700}, {900, 16000, 68, 1800, 600, 700}};
constexpr float kRareRate = 0.04f, kRareHp = 1.2f, kRareDmg = 1.1f;   // look: tier 2, or Rare (3) with 4%

// Which species a minute allows (Web eligibleByTime): total strength, evolution depth and rarity caps.
struct Band { int from; float total; int depth, rarity; };
constexpr Band kBand[7] = {{0, 355, 0, 3}, {120, 400, 0, 3}, {240, 445, 1, 4}, {360, 490, 1, 4}, {480, 545, 2, 4}, {600, 600, 2, 5}, {720, 9999, 2, 999}};
inline const Band& band(float t) {
  int k = 0;
  for (int i = 0; i < 7; ++i) if (t >= float(kBand[i].from)) k = i;
  return kBand[k];
}

// Multipliers on the slot's HP (x1.35) and damage (x1.2) at second t. region < 0: no Explore ease (Sky, groups).
inline void scale(int slot, double t, int players, int region, double& hp, double& dmg) {
  hp = dmg = 1 + t / 600;
  if (players > 1) hp *= (1 + 0.3 * (players - 1)) * 1.4;
  if (t < 600) { hp *= 0.8 + 0.2 * t / 600; dmg *= 0.8 + 0.2 * t / 600; }
  if (kSlot[slot].at >= 900) { hp *= 1.5; dmg *= 1.25; }
  if (region < 0 || region >= explore::kSky) return;
  const double p = std::fmin(1.0, t / 720), late = std::fmin(1.0, std::fmax(0.0, t - 720) / 1080), r = double(region) / 8;
  const double h = 0.72 + 0.08 * p + 0.04 * late, d = 0.66 + 0.08 * p + 0.06 * late;
  const double k = explore::opening_scale(region) * explore::region_factor(region);
  hp *= (h + (1 - h) * r) * k;
  dmg *= (d + (1 - d) * r) * k;
}

// ---- guards ----
enum Role { G_PARALYZE, G_PHYSICAL, G_SLOW, G_SPECIAL, G_HEAL, G_SLEEP };
struct Guard { int dex; int role; float cd; };
constexpr int kGuards = 6;
constexpr Guard kGuard[kGuards] = {{172, G_PARALYZE, 10}, {447, G_PHYSICAL, 13}, {173, G_SLOW, 10}, {360, G_SPECIAL, 13}, {440, G_HEAL, 12}, {174, G_SLEEP, 12}};
constexpr float kGuardLook = 0.6f;   // drawn at 60%
inline int guard_count(float r01) { return r01 < 0.5f ? 1 : r01 < 0.82f ? 2 : 3; }

}  // namespace minis
}  // namespace ps
