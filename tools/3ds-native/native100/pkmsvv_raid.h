// Đấu Boss Huyền thoại (Legendary Raid): the sixth Co-op mode. Rules ported from the Web code
// src/pkmsvv-legendary-raid-combat-qa.js, src/pkmsvv-legendary-raid-rewards-qa.js and the docs
// RELEASE_30_RANDOM_RAID_PLAN / RAID_AWARD_COLLECTION (votrivalley/PKMSVV, branch feature/v4-endgame-20261215).
// Pure rules, no engine types. The fight itself is the engine's three-phase legendary arena (core/rift.cpp,
// core/riftboss.cpp): one random legend out of 27, a 5% shiny encounter, an 8-minute limit, and a per-species
// ledger (first win gives the species, a shiny win the shiny, normal wins build a pity that ends in a shiny).
#pragma once
#include <cstdint>

namespace ps {

constexpr int kRaidCount = 27;             // the verified roster of the Web (Mewtwo ... Miraidon)
constexpr float kRaidTime = 480.0f;        // eight-minute cap
constexpr float kRaidShinyRate = 0.05f;    // provisional shared Shiny encounter chance
constexpr int kRaidPityMax = 14;           // normal wins after owning the species; the next encounter is shiny
constexpr int kRaidCoins = 200;            // Co-op coins for a win
constexpr float kRaidBaseHp = 9600.0f;     // Mewtwo, normal (4800 x 2): 1.0 in raid_hp_scale

struct RaidProfile {
  int dex = 0;
  const char* name = "";
  float hp = 0, dmg = 0, spd = 0;          // the Web numbers for this variant (HP already x2, shiny x1.5 HP, x1.3 dmg, x1.1 spd)
  bool ranged = true;                      // 'ranged' or 'charger' behaviour in the Web table
};

int raid_dex(int idx);                      // dex number of a roster slot, 0 if out of range
int raid_index(int dex);                    // roster slot of a dex number, -1 if it is not in the roster
bool raid_profile(int dex, bool shiny, RaidProfile& out);
int raid_pick(float r01);                   // uniform choice over the roster, r01 in [0,1)
// The 3DS engine calibrates a legend's HP to the team's real damage; this ratio keeps the Web's relative toughness
// between bosses and widens the window for the longer limit.
float raid_hp_scale(int dex, bool shiny);

struct RaidLedger {
  struct Row { bool normal = false, shiny = false; uint8_t clears = 0; } row[kRaidCount];
};
enum RaidAward { RA_NONE = 0, RA_NORMAL, RA_SHINY };

// The encounter is shiny with 5%, or surely when the species has reached its pity.
bool raid_encounter_shiny(const RaidLedger& l, int idx, float r01);
// What a win pays: the species first, then the shiny (when the encounter was shiny), else pity +1 (max 14).
// A defeat, a timeout or an abandon changes nothing.
RaidAward raid_settle(RaidLedger& l, int idx, bool shiny, bool won);
int raid_progress(const RaidLedger& l);     // species with a normal win

RaidLedger pkmsvv_raid_load(const char* dir);
bool pkmsvv_raid_save(const char* dir, const RaidLedger& l);

}  // namespace ps
