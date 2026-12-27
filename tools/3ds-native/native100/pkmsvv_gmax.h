// Gigantamax as in the Web (src/pkmsvv-special-power-qa.js + src/pkmsvv-web-gmax-waves-qa.js): 32 species, each with its own
// sprite and a signature wave every 3 seconds of a 12-second Dynamax. The table is generated (tools/3ds-native/gen_gmax_data.py).
#pragma once
#include <cstdint>

#include "core/gamedata.h"

namespace ps {

struct Game;
struct Player;

constexpr int kGmaxCount = 32;
constexpr int kGmaxSpriteBase = 3700;   // sprite number of form i in romfs/spr: 3700 + i
constexpr int kGmaxDurBase = 60000;     // AnimMeta.dur of these sprites indexes their own duration table

enum GmaxEffect : uint8_t { GX_HEAL, GX_BURN, GX_SLOW, GX_STUN, GX_CHAIN, GX_COIN, GX_SHIELD, GX_POISON, GX_PULL };
struct GmaxForm { int16_t dex; const char* move; int8_t type; uint8_t effect; float radius, damage, param; SpriteMeta sprite; };

const GmaxForm& gmax_form(int i);                       // 0..31, by dex
int gmax_index(int dex);                                // -1 when the species has no Gigantamax form
inline bool gmax_is_sprite(int sprite) { return sprite >= kGmaxSpriteBase && sprite < kGmaxSpriteBase + kGmaxCount; }
const SpriteMeta* gmax_sprite_meta(int sprite);
const AnimMeta* gmax_shiny_meta(int sprite, int anim);  // the Shiny sheet's own geometry, nullptr when it is the normal one
uint8_t anim_dur(int i);                                // kAnimDur, or the table above

void gmax_begin(Player& p);
void gmax_end(Player& p);
void gmax_tick(Game& g, Player& p, float dt);           // waves at 3, 6, 9 and 12 seconds

}  // namespace ps
