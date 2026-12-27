// Đấu Boss Huyền thoại (Legendary Raid): the sixth Co-op mode. Rules ported from the Web code
// src/pkmsvv-legendary-raid-combat-qa.js, src/pkmsvv-legendary-raid-rewards-qa.js and the docs
// RELEASE_30_RANDOM_RAID_PLAN / RAID_AWARD_COLLECTION (votrivalley/PKMSVV, branch feature/v4-endgame-20261215).
// Pure rules, no engine types. The fight (core/rift.cpp opens the arena, core/enemy.cpp runs the boss) uses the Web's
// absolute HP, phase floors, locks and cast order: one random legend out of 27, a 5% shiny encounter, an 8-minute limit, and a per-species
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
float raid_hp_scale(int dex, bool shiny);   // toughness relative to Mewtwo (information only)

// ---- The fight (Web pkmsvv-legendary-raid-combat-qa.js) ----
constexpr float kRaidLock = 1.25f;                          // nobody hurts it while it changes phase
constexpr float kRaidFloor[3] = {0.65f, 0.30f, 0.0f};       // no hit takes it below its phase floor
constexpr float kRaidArenaR = 22;                           // tiles
constexpr float kRaidCtrlCap = 0.6f;                        // stun and sleep never last longer on it
constexpr float kRaidPartyHp = 1.6f, kRaidPeerHp = 0.2f;    // HP with AI allies / per extra player in a room
float raid_team_hp(float hp, int players, bool ai);
// Attack codes in the order of the engine's BossAtk; kRaidSign is the signature, kRaidOwn lets the boss choose.
enum RaidAtk : int { kRaidSlam, kRaidDash, kRaidLeap, kRaidRain, kRaidBeam, kRaidNova, kRaidVolley, kRaidSign = 100, kRaidOwn = 101 };
int raid_attack(int dex, int phase, int cast);              // cast: 1, 2, 3... since the phase began
int raid_type(int dex);                                     // the type of its ordinary attacks (engine type id)
const char* raid_signature_name(int dex, int phase);        // phases 2 and 3
struct RaidShape { bool beam; float x, y, r, angle, len, w, delay, dmg; };
constexpr int kRaidMaxShapes = 32;
// The signature's warned zones and beams, frozen when the cast starts. Returns how many (0: no signature).
int raid_signature(int dex, int phase, bool shiny, float bx, float by, float tx, float ty, float dmg, RaidShape* out, int& type, uint32_t& color);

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
