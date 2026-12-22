// Khai quật hóa thạch (Fossil Expedition): the Co-op mission, ported from the Web code
// src/pkmsvv-fossil-expedition-core.cjs (votrivalley/PKMSVV, branch feature/v4-endgame-20261215) and the docs
// FOSSIL_EXPEDITION_V2_FLOW / FOSSIL_BALANCE_20261210 / FOSSIL_COOP_REWARD_LOOP_STAGE1.
// Pure rules, no engine types: the engine (core/game.cpp) places the world objects, feeds positions and spawns the
// boss and the defence waves. The match is 8 minutes: dig three distant rocks (3 hits each), beat Golurk and free
// Rotom before 4:00, walk Rotom back to the old restorer, defend it until 8:00.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kExTime = 480;               // the match is won at 8:00
constexpr int kExRotomDeadline = 240;      // Rotom must be free before 4:00
constexpr int kExRockHits = 3;
constexpr float kExDigR = 85.0f, kExRescueR = 144.0f, kExMergeR = 110.0f;
constexpr float kExMachineHp = 720.0f;       // Web 4.2.2: doubled from 360
constexpr int kExBossDex = 623;            // Golurk
constexpr float kExBossHp = 1350.0f, kExBossDmg = 12.0f;
constexpr float kExWaveEvery = 18.0f;      // defence wave interval (s)
constexpr float kExXp = 3.0f;              // shared in-run EXP, x3 (Web 4.2.2; was x1.5)
constexpr float kExMachineRegen = 0.01f;   // the powered restorer heals 1% of its HP per second while it defends
constexpr float kExThreatDps = 0.68f;      // damage per second of each enemy near it
constexpr int kExThreatCap = 16;           // at most this many enemies count (was 8)
constexpr float kExAutoRevive = 3.0f;      // a fallen trainer or AI gets up alone after this many seconds
constexpr float kExDigCooldown = 0.55f;    // between two strikes of the same trainer
constexpr float kExRotomSpeed = 165.0f;    // escort pace (px/s)
constexpr float kExStageSeconds = 120.0f;  // +13.3% enemy speed every two minutes, at most three times

enum ExPhase { EX_EXCAVATE = 0, EX_RESCUE, EX_ESCORT, EX_DEFEND, EX_CLEARED, EX_FAILED };
enum ExFail { EXF_NONE = 0, EXF_ROTOM, EXF_MACHINE, EXF_PARTY };
enum ExDig { EXD_NONE = 0, EXD_HIT, EXD_DONE };

extern const float kExSiteOffset[3][2];    // from the restorer: three rocks far from it and from each other
extern const float kExRotomOffset[2];

struct ExSite { float x = 0, y = 0; uint8_t hits = 0; bool done = false; };

struct Expedition {
  int phase = EX_EXCAVATE;
  float elapsed = 0;
  ExSite site[3];
  int collected = 0;                       // rocks finished
  uint8_t supplies = 0;                    // bit 0: the supply of the first rock was claimed, bit 1: the third
  float mx = 0, my = 0, mhp = kExMachineHp; bool online = false;     // the restorer
  float rx = 0, ry = 0, rhp = 100; bool freed = false, merged = false;   // Rotom
  bool boss_spawned = false, boss_defeated = false;
  int fail = EXF_NONE;
  int optional = 0;                        // optional goals met at the end (machine >= 60%, Rotom >= 50%)
  bool done = false, cleared = false;
};

// The layout must be spread out as in the Web (begin): rocks >= 900 from the restorer and >= 1500 from each other,
// Rotom >= 850 from the restorer and >= 500 from every rock. False = the engine must look for other spots.
bool ex_layout_ok(float ox, float oy, const float sites[3][2], float rx, float ry);
bool ex_begin(Expedition& s, float ox, float oy, const float sites[3][2], float rx, float ry);

// One strike of a trainer at (ax, ay) on a rock. The nearest unfinished rock within kExDigR is hit.
int ex_dig(Expedition& s, float ax, float ay, int* site_out = nullptr);
bool ex_supply_ready(const Expedition& s, int stage);    // stage 1 or 3: a team milestone, once
void ex_supply_claim(Expedition& s, int stage);
// A trainer next to Rotom while Golurk is down frees it (the escort starts).
bool ex_rescue(Expedition& s, float ax, float ay);
// Rotom follows its leader at the escort pace, never closer than 45 px and without teleporting.
void ex_move_rotom(Expedition& s, float lx, float ly, float dt);
// `threats` = enemies within 150 px of the powered restorer. True when the match just ended.
bool ex_tick(Expedition& s, float dt, int threats, bool boss_down);
void ex_fail(Expedition& s, int reason);

float ex_speed_factor(float seconds);                    // 1.0, 1.133, 1.267, 1.4
float ex_rock_ratio(int hits);                           // the rock's durability bar: 1, .667, .333, 0
// Ordinary mobs of this mode, by the party's average level (<= 10 easiest, >= 25 the released baseline).
void ex_difficulty(float level, float& spawn, float& hp, float& damage);
int ex_coins(bool first_clear, int optional);            // 200 / 120 + 20 per optional goal

// How many times the mission was cleared (expedition-v1.dat, own file, never the game save).
int pkmsvv_expedition_load(const char* dir);
bool pkmsvv_expedition_save(const char* dir, int clears);

}  // namespace ps
