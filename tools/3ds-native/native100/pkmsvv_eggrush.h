// Tranh Trứng (Egg Rush), ported from the Web (src/web/pkmsvv-egg-rush.js on the v4-endgame branch).
// Four trainers race for ten sealed eggs: one nest appears every 30 s out of everyone's view, an egg is counted the
// moment it is picked up (the match ends when 10 are taken or after 12 minutes; the Web's older design note said
// "6 points wins", but its code does not), and the eggs follow their trainer unhatched. Their species stay sealed until the end: Mew / Jirachi 20 points, Ditto 10, the rest 5,
// shiny x2. Highest points wins. Nobody can hurt another trainer, and a fallen trainer gets up after 2 s.
// This file is the pure part (no engine): numbers, the Web's hash random, the species roll and the ranking.
#pragma once
#include <cstdint>

namespace ps {

constexpr float kEggTime = 720.0f;          // 12 minutes
constexpr int kEggMax = 10;                 // eggs in one match
constexpr float kEggSpawnEvery = 30.0f;     // one nest per 30 s, the first at 0:30
constexpr float kEggRespawn = 2.0f;         // a fallen trainer gets up after this many seconds (50% HP, 2 s safe)
constexpr float kEggPick = 38.0f;           // pickup radius
constexpr int kEggMaxNests = 26;            // 720 / 30 = 24 (+2 of margin)
constexpr int kEggMaxPets = kEggMax + 2;
constexpr int kEggPlayers = 4;

// The Web's `rand(k)`: a hash of the match seed, 0 <= r < 1 (the same on every console).
float pkmsvv_egg_rand(uint32_t seed, int k);

// Start corners: (-300,-225) (300,225) (-300,225) (300,-225), turned by seed % 4.
void pkmsvv_egg_start(uint32_t seed, int i, float& x, float& y);

// Points of an egg by species (Mew 151 / Jirachi 385: 20, Ditto 132: 10, the rest 5) and its shiny chance.
int pkmsvv_egg_value(int dex);
float pkmsvv_egg_shiny_chance(int dex);     // Mew / Ditto / Jirachi 10%, the rest 3%

// The sealed species: roll < 4% Mew, < 12% Ditto, else one of the 8 ordinary ones. Returns the support kind
// (core/pkmsvv_support.h: 0..7 ordinary, 8 Ditto, 9 Mew). The Web never skews it by bond or luck.
int pkmsvv_egg_kind(float roll);

// Nest placement attempt `tries` for the n-th nest (1-based): where to look, relative to `origin`.
// `screen` is the diagonal of the camera view; the minimum distance to everyone is screen + 80.
void pkmsvv_egg_try(uint32_t seed, int n, int tries, float screen, float& dx, float& dy);

// Final order. points desc, then eggs desc, then who picked an egg first (at asc, 0 = never), then slot.
// `order[0]` is the winner. Returns n.
int pkmsvv_egg_rank(int n, const int* points, const int* eggs, const float* at, int* order);

// Coins by final rank, as the Web credits them (120 / 90 / 60 / 40).
int pkmsvv_egg_coins(int rank);             // rank 1..4, 0 otherwise

}  // namespace ps
