// Thap Thien Khong: the state of one climb (solo). The rules are in pkmsvv_tower.h; this only counts
// what happens floor by floor. The tick itself is in pkmsvv_tower_run.cpp.
#pragma once
#include <cstdint>

namespace ps {

class Game;

struct TowerRun {
  int8_t done = 0;          // 0 climbing, 1 the top was cleared, 2 the clock ran out
  int floor = 0;            // the floor being played (0: not started yet)
  int first = 1;            // the floor this climb started on
  int cleared = 0;          // the highest floor cleared in this climb (0: none)
  int goal = 0, progress = 0;
  int8_t kind = 0;          // tower::FloorKind
  float elapsed = 0, floor_t = 0;
  float pause = 0;          // the short rest between floors
  int kills0 = 0;           // the player's kills when the floor began
  int target_id = -1;       // the elite or guardian that has to fall
  int32_t scaled_from = 0;  // enemies with an id at or above this one still need the floor scaling
  // the goal is met: walk to the stairs (floor 50: the top chest) to clear the floor
  int8_t ready = 0, leave_first = 0;
  float sx = 0, sy = 0;
  // twin bells (floors 5, 15, ...): touch both within 25 s, +15% HP and bonus coins
  int8_t bell = 0, bell_hits = 0;
  float bell_cx = 0, bx = 0, by = 0;
  uint64_t belled = 0;      // bit n-1: both bells were rung on floor n
  float curse_cool = 0;     // Adversity: purple circles
};

void tower_tick(Game& g, float dt);
int tower_time_left(const Game& g);

}  // namespace ps
