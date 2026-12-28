// Champion Arena (Crown Journey), stage 1: the rules and the ledger, with no engine or screen code.
// Ported from src/pkmsvv-champion-arena.js: ten regions, a 16-entrant knockout bracket (AI results are simulated),
// regional map effects and balance, rewards and Crown Seals. The duel itself comes in stage 2.
// State lives in champion-v1.dat (seals, cups, paid ranks, history), never in the game save.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kChampRegions = 10;
constexpr int kChampSeats = 16;
constexpr int kChampRounds = 5;            // 16 -> 8 -> 4 -> final, plus the third-place match
constexpr int kChampHistory = 75;
constexpr int kChampSky = kChampRegions + 1;   // cfg.champion value of the Rayquaza challenge (Chapter 10), after the ten regions

// Round indexes: 0 preliminary (16), 1 quarter, 2 semi, 3 final, 4 third place.
constexpr float kChampFirstPrep = 300.0f, kChampPrep = 120.0f, kChampFight = 120.0f, kChampFinalPhase = 180.0f;
constexpr float kChampFirstPreview = 60.0f, kChampNextPreview = 30.0f, kChampWarn = 15.0f;
constexpr float kChampCountdown = 3.0f, kChampMegaTransition = 1.0f;
constexpr float kChampFarmSpawnMul = 2.0f, kChampFarmXpMul = 2.0f;
// Farm mini-bosses (Web 4.2): minute 4 of the opener, and one minute into the farm before the final.
constexpr float kChampOpenerBossAt = 240.0f, kChampFinalBossAt = 60.0f;
constexpr float kChampBossHp[2] = {450.0f, 850.0f};
// The farm of each region (Web REGION_FARM_BALANCE).
struct ChampFarm { float density, hp, dmg, spd; };
inline ChampFarm champ_farm(int region) {
  const float i = float(region < 0 ? 0 : region >= kChampRegions ? kChampRegions - 1 : region);
  return {1 + i * 0.025f, 1 + i * 0.045f, 1 + i * 0.023f, 1 + i * 0.008f};
}

struct ChampMapEffect {
  const char* name;       // "Kanto · Đồng cỏ"
  const char* hint;       // Vietnamese one-line rule
  float atk, spd;
  bool ground_only;       // the speed change only hits ground movers (Hoenn · Nước)
};
struct ChampBalance { float hp, atk, tempo; };
struct ChampChampion { int dex; const char* name; bool temporary; };

const char* champ_region_name(int region);        // "Kanto" ... "Tháp Thiên Không"
int champ_region_dex(int region);                 // the region's cover species
ChampMapEffect champ_map_effect(int region);
ChampBalance champ_balance(int region);
const char* champ_round_name(int round);          // "Vòng sơ kết", "Tứ kết", ...
void champ_round_range(int round, float* lo, float* hi);   // AI stats vs the player: [.90,1.10] ... [1.10,1.25]
float champ_round_ratio(int round, float unit);   // lo + (hi - lo) * clamp(unit)
// Without Mega art the regional Champion is a stand-in species (only Kanto and Unova use their own).
ChampChampion champ_champion(int region);
int champ_pool(int region, const int** out);      // species of the region's tournament
float champ_prep_secs(int round);                 // 300 for the opener, 120 after
float champ_preview_secs(int round);              // 60 / 30
float champ_fight_secs(int round);                // 120, and 180 per phase for the final
// Mega phase of a Champion final: at 50% HP the Champion refills to double HP and hits twice as hard.
float champ_mega_speed(int region);               // min(1.32, 1.16 + region * .018)

// Duel stages of one round (the farm between rounds is CS_PREP).
enum ChampStage : int8_t { CS_PREP, CS_COUNT, CS_FIGHT, CS_MEGA, CS_DONE };

// The AI's numbers for a round: the Arena Solo baseline (320 HP, 112 speed, 11 damage, 2.5 s shots) times a ratio in
// the round's range (not clamped to 1.2: the final goes up to 1.25) and the region's balance; the final is 10% quicker.
struct ChampAi { float hp, spd, dmg, shot_cd; };
ChampAi champ_ai(float ratio, int region, int round);

// ---- ledger ----
struct ChampHistory { int8_t region; int16_t dex; int8_t rank; };
struct ChampLedger {
  uint8_t seal[kChampRegions] = {};           // Crown Seals (one per region, forever)
  uint8_t trophy[kChampRegions] = {};         // won a final in that region
  uint8_t reward_rank[kChampRegions] = {};    // best rank already paid (0 = none)
  uint8_t reward_tickets[kChampRegions] = {};
  uint8_t sky = 0;                            // Rayquaza was defeated (opens Chapter 10)
  int hist_n = 0;
  ChampHistory hist[kChampHistory];
};
bool champ_region_unlocked(const ChampLedger& l, int region);   // region 0, a held seal, or all earlier seals
bool champ_story_completed(const ChampLedger& l);                // all ten seals
int champ_next_story_region(const ChampLedger& l);
int champ_seal_count(const ChampLedger& l);
// The Rayquaza challenge (Web startSky): all ten seals and not defeated yet. One real fight, no rewards but Chapter 10.
bool champ_sky_open(const ChampLedger& l);

struct ChampSettle { int tickets; int coins; bool paid; bool new_cup; };
int champ_tickets_for_rank(int rank);            // 1: 10, 2: 6, 3: 3, else 0
int champ_coins_for_rank(int rank);              // 1: 500, 2: 350, 3: 200, else 120
// Pays a finished tournament once per improved rank and region. A region whose seal is held pays nothing on replay.
// `league` (post-game) pays no tickets or coins here (the Web pays Arena Points, which 3DS does not have).
ChampSettle champ_settle(ChampLedger& l, int region, int rank, bool cup, bool league);
bool champ_claim_seal(ChampLedger& l, int region, bool story_mode);   // needs the cup, once per region
void champ_history_add(ChampLedger& l, int region, int dex, int rank);

// ---- bracket ----
enum ChampTier : uint8_t { CT_NOVICE, CT_TRAINED, CT_ELITE, CT_HUMAN };
struct ChampSeat { int8_t id; int16_t dex; uint8_t tier; };      // id 0 is the player, 1..15 the AI
struct ChampRng { uint32_t s = 2463534242u; float next(); };     // xorshift32, [0,1)
struct ChampBracket {
  ChampSeat seat[kChampSeats];
  int n = 0;                                  // entrants left in the current round
  ChampSeat semi_loser[2];
  int n_semi = 0;
  int round = 0;
};
// Opponent species come from the region's pool; the first three AI (all, in the league) are elite.
void champ_bracket_make(ChampBracket& b, ChampRng& rng, int region, bool league, int player_dex);
ChampSeat champ_player_opponent(const ChampBracket& b);          // id -1 when the player is gone
// Resolves the current round: the player's match by `player_won`, the others by the AI odds. Moves on to the next round,
// except a semi final loss, which goes to the third-place match (round 4).
void champ_bracket_advance(ChampBracket& b, ChampRng& rng, bool player_won);
// Who the player faces now (final: the regional Champion, elite; third place: the other semi loser).
ChampSeat champ_next_opponent(const ChampBracket& b, int champion_region);
int champ_rank_on_loss(int round);               // 0: 9, 1: 5, 3: 2, 4: 4 (a semi final loss plays the third-place match instead)
int champ_rank_on_third_place(bool won);         // 3 or 4
bool champ_ai_beats(const ChampSeat& a, const ChampSeat& b, ChampRng& rng);   // elite .68, trained .5, novice .35

// ---- file ----
ChampLedger champ_load(const char* dir);
bool champ_save(const char* dir, const ChampLedger& l);

}  // namespace ps
