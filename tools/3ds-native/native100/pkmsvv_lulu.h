// Lulu, the Web 4.0 companion (src/v4/lulu.js, votrivalley/PKMSVV branch feature/v4-endgame-20261215): Eevee, or one of its eight
// evolutions, follows you in an Explore run and helps every 2.5 s. One companion per run: Pippi OR Lulu.
// 3DS adaptation: she opens with Chapter 10 (the Web asks the first Sky Tower floor-50 chest, the Tower is not ported) and the
// choice lives in the Lab (Y). The Golden Lulu statue (automatic form swaps, 9,999 Co-op Coins) is not ported: no Co-op Coins here.
// Her pick lives in lulu-v1.dat, never in the game save.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kLuluForms = 9;
struct LuluForm { int16_t dex; const char* name; const char* help; };
const LuluForm& lulu_form(int i);                 // 0 = Eevee (stay Eevee), 1..8 = the eight evolutions, in the Web order
int lulu_index_of(int dex);                       // -1 when it is not one of her forms

constexpr float kLuluPeriod = 2.5f;               // seconds between her helps
constexpr float kLuluEvolveAt = 1.6f;             // she starts as Eevee and changes form after this long
constexpr float kLuluHitDelay = 0.6f;             // the first help after changing form
constexpr float kLuluRange = 240.0f;              // enemies within this distance of you can be helped against
float lulu_base_damage(int level);                // 10 + 3 * level

// Areas around you (Vaporeon, Umbreon, Glaceon, Sylveon): radius, slow factor, slow seconds, damage multiplier.
struct LuluArea { float radius, slow, secs, mult; };
bool lulu_area(int dex, LuluArea& out);

struct LuluState { int8_t pick = -1; };           // -1: Pippi goes with you; 0..8: the form Lulu will become
LuluState lulu_load(const char* dir);
bool lulu_save(const char* dir, const LuluState& s);

}  // namespace ps
