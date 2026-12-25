// Support Pokémon from egg nests (Web src/v15/eggs.js): two follower slots, found in solo runs, hatched by
// fighting, each with its own help (stun, buffs, heal, shield, magnet, slow, sleep, Ditto, Mew).
// "Bond" (how many times a species hatched) is kept in support-v1.dat, never in the game save.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kSupportSlots = 2;
constexpr int kSupportKinds = 17;
enum SupportRole : int8_t { SU_PARALYZE, SU_PHYSICAL, SU_SLOW, SU_SPECIAL, SU_HEAL, SU_SHIELD, SU_MAGNET, SU_SLEEP, SU_DITTO, SU_MEW,
                             SU_SPEED, SU_CLEANSE, SU_POISON, SU_BURN, SU_REPEL, SU_GUARD, SU_WISH };
struct SupportDef { int16_t dex; SupportRole role; float period; float power; const char* label; };
const SupportDef& pkmsvv_support_def(int kind);   // 0..16, in the Web order

constexpr float kNestCollect = 2.0f, kNestRadius = 38.0f, kHatchBase = 24.0f, kHatchMin = 32.0f / 3.0f;
constexpr float kNestFirst = 55.0f, kEggHitPenalty = 3.0f, kEggHitLockout = 5.0f;

struct SupportBond { uint16_t hatched[kSupportKinds] = {}; };

float pkmsvv_support_affinity(const SupportBond& b, int kind);          // 0..1 (goal: 100, Ditto 50, Mew/Jirachi 25)
float pkmsvv_support_multiplier(const SupportBond& b, int kind);        // 1 .. 1.6
float pkmsvv_support_cooldown(const SupportBond& b, int kind, bool shiny);
float pkmsvv_support_shiny_chance(const SupportBond& b, int kind);      // 1.5% (Ditto/Mew/Jirachi 5%), doubled at max bond
int pkmsvv_support_roll(const SupportBond& b, float roll);              // Ditto 8%, Mew 4%, Jirachi 4% (doubled at max bond)
// Seconds left to hatch: kills and levels (`boost`) speed it up, hits (`penalty`) slow it.
float pkmsvv_support_hatch_left(float age, float boost, float penalty);

SupportBond pkmsvv_support_load(const char* dir);
bool pkmsvv_support_save(const char* dir, const SupportBond& b);

}  // namespace ps
