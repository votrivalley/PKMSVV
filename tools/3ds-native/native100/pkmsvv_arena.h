// Arena Solo 1v1 vs AI. Numbers are the Web ones (src/pkmsvv-arena-solo.js).
// The Web keeps a "Ready Team of 6" of individual Pokemon in PokeBox; the 3DS save stores species, so the team
// here is up to 6 owned species, in its own file (arena-v1.dat), never the game save.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kArenaTeam = 6;
constexpr float kArenaPrepMin = 300, kArenaPrepMax = 300;   // Web 4.2: 5 minutes of farming
constexpr float kArenaBossAt = 240, kArenaBossHp = 450;      // one mini-boss at minute 4, never below 450 HP
constexpr float kArenaWarn = 30, kArenaSelect = 10, kArenaIntro = 3, kArenaDuel = 240, kArenaShrinkFrom = 150;
constexpr float kArenaFarmMult = 2;                          // spawns and XP while preparing
// Everyone fights the duel with the same baseline stats; learned moves are kept.
constexpr float kArenaHp = 320, kArenaAtk = 1.3f, kArenaSpd = 112, kArenaDef = 110;

enum ArenaStage : int8_t { AR_PREP, AR_WARN, AR_SELECT, AR_INTRO, AR_FIGHT, AR_DONE };

struct ArenaTeam { int16_t dex[kArenaTeam] = {}; };   // 0 = empty slot

struct ArenaAi { float hp, spd, dmg, shot_cd; };
float pkmsvv_arena_factor(float roll);           // 0.9 .. 1.2 of your normalized stats
ArenaAi pkmsvv_arena_ai(float factor);
int pkmsvv_arena_rival(int mine, float roll);    // a species from the Web pool, never yours
float pkmsvv_arena_radius(float fight_seconds);  // in tiles: 20, shrinking to 9 after 150 s

bool pkmsvv_arena_has(const ArenaTeam& t, int dex);
int pkmsvv_arena_count(const ArenaTeam& t);
// Adds or removes a species (at most six, no repeats). Returns true when the team changed.
bool pkmsvv_arena_toggle(ArenaTeam& t, int dex);

ArenaTeam pkmsvv_arena_load(const char* dir);
bool pkmsvv_arena_save(const char* dir, const ArenaTeam& t);

}  // namespace ps
