// Pippi, the story companion of the Web (src/pkmsvv-pippi.js): in a solo Explore run she follows you and helps.
// Bond (Thân thiết) 1..10 grows with XP earned in runs; each level above 1 gives a training point for her five
// skills (max 3 each). Her bond and training live in pippi-v1.dat, never in the game save.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kPippiRankMax = 10, kPippiTrainKinds = 5, kPippiTrainMax = 3;
enum PippiTrain : int8_t { PT_HEAL, PT_BUFF, PT_SLOW, PT_SHIELD, PT_COUSIN };
struct PippiState {
  int xp = 0;
  uint8_t train[kPippiTrainKinds] = {};
};

int pippi_rank(int xp);                                // 1..10 (XP steps 0,2,5,9,14,20,27,35,44,54)
int pippi_rank_from(int rank);                         // XP at the start of a rank
int pippi_rank_to(int rank);                           // XP needed for the next rank (0 at rank 10)
constexpr int kPippiResetPrice = 3000;                 // Kẹo Tái Huấn Luyện: all training points back
int pippi_points(const PippiState& s);                 // rank - 1 - points already spent
int pippi_gate(int key);                               // bond needed: heal 1, buff 2, slow 3, cousin 4, shield 7
enum PippiTrainResult : int8_t { PTR_OK, PTR_LOCKED, PTR_MAX, PTR_POINTS, PTR_INVALID };
PippiTrainResult pippi_train(PippiState& s, int key);

// Numbers of the casts (Web values).
float pippi_heal_gain(float max_hp, int lv, int train);        // 12% + 1.1% per rank + 2% per training level
float pippi_heal_period(int lv);                                // max(23, 31 - 0.6 * rank) seconds
float pippi_buff_factor(int lv, int train);                     // 1.08 + min(.09, rank*.01) + train * .015, 8 s, every 40 s
float pippi_slow_factor(bool boss, int train);                  // speed factor: .65 - train*.04 (boss .72 - train*.01)
float pippi_haste_mul(int train);                               // 1.10 + train * .05
float pippi_effect_secs(int lv, int train);                     // min(5, 2 + rank*.17 + train*.35)
float pippi_shield_secs(int train);                             // 1.8 + train * .35 (below 22% HP, every 90 s)
float pippi_cousin_chance(int train);                           // 0, 4, 6, 8 % per real hit
int pippi_cousin_limit(int train);                              // 0, 4, 8, 16 targets

enum PippiLine : int8_t { PL_HEAL, PL_BUFF, PL_SLOW, PL_SHIELD, PL_REVIVE, PL_SLEEP, PL_BOSS, PL_BOND, PL_COUSIN, PL_EVOLVE,
                          PL_TUTORIAL, PL_DANGER, PL_COUNT };
int pippi_lines(int event, const char* const** out);            // Vietnamese lines of the Web, per event

PippiState pippi_load(const char* dir);
bool pippi_save(const char* dir, const PippiState& s);

}  // namespace ps
