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

// Milestone perks (Web src/v4/prestige-store.js awaken / tick / incoming / outgoing). `n` is the level; 0 gives nothing.
struct PrestigePerk { int level; const char* text; };
constexpr PrestigePerk kPrestigePerks[] = {
  {5, "Tốc độ +5%"}, {10, "Chí mạng +5 điểm % · Hào quang lam"}, {20, "Hồi chiêu giảm 5%"}, {25, "Hào quang tím"},
  {30, "Sát thương trùm +10%"}, {40, "Giảm 8% sát thương nhận"}, {50, "Hồi sinh 1 lần/trận với 30% HP · Hào quang vàng"},
  {60, "Thêm 10% tốc độ"}, {70, "Sát thương chí mạng +25%"}, {75, "Hào quang đỏ"}, {80, "Hồi 1% HP mỗi 5 giây"},
  {90, "Thêm 15% sát thương trùm"}, {100, "Hào quang cầu vồng · Dưới 30% HP: thức tỉnh 12 giây"}};
constexpr int kPrestigePerkCount = int(sizeof(kPrestigePerks) / sizeof(kPrestigePerks[0]));
constexpr float kPrestigeWakeTime = 12, kPrestigeWakeCd = 90;
inline float prestige_speed(int n) { return n >= 60 ? 1.15f : n >= 5 ? 1.05f : 1.0f; }
inline float prestige_crit(int n) { return n >= 10 ? 0.05f : 0.0f; }
inline float prestige_cooldown(int n) { return n >= 20 ? 0.95f : 1.0f; }
inline float prestige_crit_damage(int n) { return n >= 70 ? 1.25f : 1.0f; }
inline float prestige_dealt(int n, bool boss, bool awake) { return (boss && n >= 30 ? (n >= 90 ? 1.25f : 1.1f) : 1.0f) * (awake ? 1.8f : 1.0f); }
inline float prestige_taken(int n, bool awake) { return (n >= 40 ? 0.92f : 1.0f) * (awake ? 0.5f : 1.0f); }
// Aura colour; 0 = none. Level 100 turns through the rainbow (hue 55 degrees a second).
inline uint32_t prestige_aura(int n, bool awake, float age) {
  if (n < 10) return 0;
  if (awake) return 0xfffbe3;
  if (n >= 100) {
    const float h = float(int(age * 55) % 360) / 60.0f, x = 1 - (h - 2 * int(h / 2) > 1 ? h - 2 * int(h / 2) - 1 : 1 - (h - 2 * int(h / 2)));
    const float r = h < 1 || h >= 5 ? 1 : h < 2 || h >= 4 ? x : 0, g = h < 1 || (h >= 3 && h < 4) ? x : h < 3 ? 1 : 0, b = h < 2 ? 0 : h < 3 || h >= 5 ? x : 1;
    auto c = [](float v) { return uint32_t((0.3f + 0.7f * v) * 255); };   // hsl(h, 100%, 65%)
    return c(r) << 16 | c(g) << 8 | c(b);
  }
  return n >= 75 ? 0xff5050 : n >= 50 ? 0xffcd36 : n >= 25 ? 0xc088ff : 0x56cfff;
}

PrestigeLedger* pkmsvv_prestige_load(const char* dir);            // heap, caller owns (new); never null
bool pkmsvv_prestige_save(const char* dir, const PrestigeLedger& l);

}  // namespace ps
