// Shared rules for the ten native Explore regions (Kanto .. Tháp Thiên Không).
#pragma once

#include <cstdint>

#include "core/gamedata.h"

namespace ps {

// pkmsvv_region_gen is region index + 1, so the Sky Pillar (index 9) is 10: every
// generation, but never a regional form.
constexpr int kPKMSVVSkyGen = 10;

inline bool pkmsvv_gen_ok(int region_gen, const Mon& p) {
  return p.reg == 0 && (region_gen == kPKMSVVSkyGen || p.gen == region_gen);
}

// Terrain per region from the engine's existing biomes: Galar uses the dojo
// (Fighting), Paldea the red desert (Fire), the Sky Pillar the peak (Dragon/Sky).
// Kanto..Alola keep the biome they always had.
inline int pkmsvv_region_biome(int index) {
  static const int8_t kBiome[10] = {0, 1, 2, 3, 4, 5, 6, 9, 11, 12};
  return index >= 0 && index < 10 ? kBiome[index] : 0;
}

// Chiêu mộ odds of the PKMSVV Web Beta 4.2.3 (Legendary 0.8%, Common 45.7%; the engine had 1.5% and 45%).
// Applied at start-up instead of editing the generated engine table, so the engine's own data
// tests keep their reference and a signed data pack can still replace it.
inline void pkmsvv_apply_web_gacha_rates() {
  static const float kWeb[5] = {45.7f, 30.0f, 17.0f, 6.5f, 0.8f};   // rarity 1..5
  for (int i = 0; i < 5; ++i) kGachaRates[i] = kWeb[i];
}

}  // namespace ps
