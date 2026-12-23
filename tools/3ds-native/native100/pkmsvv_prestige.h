// Chuyển Sinh (Prestige), Web 4.0 "Kỷ Nguyên Chuyển Sinh": per-Pokémon levels 0..100, three tasks each, +0.2% HP and attack per
// level (max +20%) in Explore, Arena Solo and the Raid with AI; rooms and PvP stay neutral. Rules from src/v4/prestige-core.cjs
// (votrivalley/PKMSVV, branch feature/v4-endgame-20261215). Pure rules, no engine types.
// 3DS adaptation: the 3DS has no PokéBox Rank (the Web asks Rank 5), so any owned Pokémon is eligible once Chapter 10 is done,
// and the Web's fourth third-task ("tower-floor", the Tower is not ported) is the Champion Arena final.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kPrestigeMax = 100;
constexpr int kPrestigeBpPerLevel = 50;        // 0.5% in basis points (Web prestige-core bonusBasisPoints)
constexpr int kPrestigeSlots = 1100;           // dex numbers 0..1099 (the ledger is indexed by dex)

enum PrestigeTask { PT_DEFEATS = 0, PT_ARENA_WIN, PT_EXPLORE_CLEAR, PT_RIFT_WIN, PT_RAID_WIN, PT_TOWER_FLOOR, PT_COUNT };

struct PrestigeGoal { int task = 0; int goal = 0; };
// The three tasks of the step from `level` to `level + 1` (level 0..99). Returns false for a finished Pokémon.
bool prestige_tasks(int level, PrestigeGoal out[3]);

struct PrestigeRow { uint8_t level = 0; uint32_t progress[3] = {}; };
struct PrestigeLedger { PrestigeRow row[kPrestigeSlots]; };

bool prestige_valid(const PrestigeRow& r);                       // progress within the goals, level within 0..100
// Adds `amount` to the task of that kind in the current step. true if something changed (a task of that kind exists
// and is not complete yet). Level 100 takes nothing.
bool prestige_record(PrestigeRow& r, int task, int amount);
bool prestige_ready(const PrestigeRow& r);                        // all three tasks complete and level < 100
bool prestige_advance(PrestigeRow& r);                            // level + 1, progress cleared
int prestige_bp(int level);                                       // level * 50 basis points
int prestige_tower_cost(int level);                               // Tower points for the step: 10 + 5 per ten levels
float prestige_mult(int level);                                   // 1 + bp / 10000
const char* prestige_task_name(int task);

PrestigeLedger* pkmsvv_prestige_load(const char* dir);            // heap, caller owns (new); never null
bool pkmsvv_prestige_save(const char* dir, const PrestigeLedger& l);

}  // namespace ps
