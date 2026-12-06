// Berry: ten consumable items equipped (up to two) before an Explore run. Numbers, prices and rules are the
// Web ones (src/pkmsvv-berry.js). Own state file (berry-v1.dat), never the game save.
// Starf and Enigma are only rewards of Giải Cứu Berry (core/game.cpp rescue_tick, the Web's Rescue Berry).
#pragma once
#include <cstdint>

namespace ps {

constexpr int kBerryTypes = 10;
enum BerryId { BE_ORAN, BE_SITRUS, BE_LIECHI, BE_SALAC, BE_GANLON, BE_LEPPA, BE_LUM, BE_PETAYA, BE_STARF, BE_ENIGMA };

struct BerryState {
  uint16_t bag[kBerryTypes] = {};   // max 999 each
  uint16_t used = 0;                // bit i: Berry i was used in a run (Web chapter 6 counts 5 types)
  uint16_t rescue_wins = 0;
};

const char* pkmsvv_berry_name(int id);
const char* pkmsvv_berry_desc(int id);    // one line, Vietnamese
int pkmsvv_berry_price(int id);           // 0 = not sold (Rescue Berry reward only)
int pkmsvv_berry_tier(int id);            // 1 common, 2 rare, 3 ultra-rare

enum BerryBuy { BB_OK = 0, BB_BAD, BB_RARE, BB_NO_COINS, BB_FULL };
// Pays with `coins` and adds one Berry. Nothing changes unless it returns BB_OK.
int pkmsvv_berry_buy(BerryState& st, int64_t& coins, int id);
// Takes one Berry out of the bag for a run. False when there is none.
bool pkmsvv_berry_take(BerryState& st, int id);
int pkmsvv_berry_total(const BerryState& st);
int pkmsvv_berry_types_used(const BerryState& st);

// Giải Cứu Berry rewards (Web rollRewards/rewardBerry): each saved tree may give one Berry, and a team that
// keeps all three trees alive always gets one more. pct = percent of each tree left (0 = lost).
float pkmsvv_berry_rescue_chance(float pct, bool easy);
int pkmsvv_berry_reward_pick(float roll, float pick);   // Enigma 1.5%, Starf 3%, Petaya 7.5%, Lum 8%, else Oran..Leppa
int pkmsvv_berry_rescue_rewards(const float pct[3], bool easy, uint32_t seed, int out[4]);   // returns how many

// What the equipped Berries do during one run. Pure: the engine reads the multipliers and applies them.
struct BerryRun {
  int8_t ids[2] = {-1, -1};
  int n = 0;
  float elapsed = 0;
  bool once[kBerryTypes] = {};
  float power_until = 0, lum_until = 0, enigma_until = 0;
  int8_t starf = -1;                    // Starf copies one of Liechi, Salac, Ganlon, Leppa
  float atk_k = 1, spd_k = 1, cd_k = 1; // multipliers currently applied to the player
  bool has(int id) const { return ids[0] == id || ids[1] == id; }
};
struct BerryTick { float atk_k, spd_k, cd_k; bool cleanse; };
struct BerryHurt { float heal_frac; };

void pkmsvv_berry_start(BerryRun& run, const int* ids, int n, float starf_roll);
BerryTick pkmsvv_berry_tick(BerryRun& run, float dt, bool slowed);
float pkmsvv_berry_armor(const BerryRun& run);                       // fraction of damage Ganlon removes
BerryHurt pkmsvv_berry_after_hurt(BerryRun& run, float hp_frac, bool alive, bool slowed);
// Enigma: 8% chance to survive a fatal blow, once per run. Returns the seconds of invulnerability (0 = no).
float pkmsvv_berry_enigma(BerryRun& run, float roll);

BerryState pkmsvv_berry_load(const char* dir);
bool pkmsvv_berry_save(const char* dir, const BerryState& st);

}  // namespace ps
