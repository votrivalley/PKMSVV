// Cộng hưởng kỹ năng (Web Fusion 2.0, src/pkmsvv-bond-fusion.js 4.2.3): in solo Explore, two different moves at their top level
// can resonate, once per run. Both moves stay; a hit leaves a mark for 5 s and the second one sets it off, at most every 3 s.
#pragma once
#include <cstdint>

namespace ps {
struct Game;
struct Player;
struct Enemy;
struct MoveInst;

enum Resonance : int8_t { RS_FIRE_WIND, RS_WATER_ELECTRIC, RS_ICE_PHYSICAL, RS_POISON_GRASS, RS_GHOST_PSYCHIC, RS_COUNT };
struct ResonanceInfo { const char* name; const char* pair; const char* effect; uint32_t color; float radius, scale; };
extern const ResonanceInfo kResonance[RS_COUNT];
constexpr float kResonanceMark = 5, kResonanceCooldown = 3;

bool resonance_eligible(const Game& g, const Player& p);              // the mode allows it (used or not)
// Two moves of `p` that make the recipe; with `need_max` both must be at the top level. a/b: positions in p.moves (may be null).
bool resonance_pair(const Player& p, int recipe, bool need_max = true, int* a = nullptr, int* b = nullptr);
bool resonance_ready(const Game& g, const Player& p, int recipe);     // can be chosen now
bool resonance_activate(Game& g, Player& p, int recipe);
int resonance_card(const Game& g, const Player& p);                   // recipe of the level-up card, or -1
// A learned move `m` of p.moves has just dealt `dmg` to `e` (which may be dead). Returns how many enemies the reaction hit.
int resonance_after_hit(Game& g, Player& p, Enemy& e, const MoveInst& m, float dmg);
}  // namespace ps
