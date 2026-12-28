// Thap Thien Khong (Sky Tower) - the rules of the Web 4.0 tower, as pure code so they can be tested alone.
// A port of src/v4/tower-core.cjs: 50 floors, one kind of floor each, a checkpoint every ten, three
// difficulty modes, points per ten-floor section, rewards staged with the record.
// What this file never does: touch combat, spawn an enemy or decide an outcome. The engine reports what
// happened (a floor was cleared) and these rules say what it is worth.
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <string>

namespace ps {
namespace tower {

constexpr int kMaxFloor = 50;
constexpr int64_t kCooldownMs = 12LL * 60 * 60 * 1000;   // 12 hours from the moment you enter

struct Mode {
  int seconds;    // the whole climb, not one floor
  int hp;         // enemy health, percent
  int percent;    // points and coins, percent
  int boss;       // single tickets for a ten-floor boss
  int chest;      // single tickets from the top chest
  int ten;        // ten-ticket packs from the top chest
  bool adversity; // violet circles (not in the 3DS build yet)
};
constexpr Mode kModes[3] = {
  {240, 115, 100, 2, 0, 1, false},
  {180, 130, 120, 3, 5, 1, false},
  {180, 150, 140, 4, 0, 2, true},
};

enum FloorKind { FK_KILLS = 0, FK_SURVIVAL, FK_ELITE, FK_BOSS };
struct Floor {
  int number = 0; FloorKind kind = FK_KILLS;
  int enemy_bp = 10000;   // enemy strength in basis points (10000 = x1.00)
  bool checkpoint = false, final_floor = false;
  int goal = 0;           // kills to make, seconds to survive, or guardians to beat
};

// Round the cumulative points per ten-floor section, not every small reward.
inline int points(int n, const Mode& m) {
  const int base = 1 + (n - 1) / 10, before = ((n - 1) % 10) * base;
  auto scaled = [&](int x) { return int(double(x) * m.percent / 100.0 + 0.5); };
  return scaled(before + base + (n % 10 == 0 ? 5 : 0)) - scaled(before);
}

inline bool floor_info(int n, Floor& f) {
  if (n < 1 || n > kMaxFloor) return false;
  const bool boss = n % 10 == 0;
  f.number = n;
  f.kind = boss ? FK_BOSS : (n - 1) % 3 == 0 ? FK_KILLS : (n - 1) % 3 == 1 ? FK_SURVIVAL : FK_ELITE;
  f.enemy_bp = 10000 + 300 * (n - 1);
  f.checkpoint = boss && n < kMaxFloor;
  f.final_floor = n == kMaxFloor;
  f.goal = boss ? 1 : f.kind == FK_KILLS ? 30 + 5 * n : f.kind == FK_SURVIVAL ? 45 + 2 * n : 1 + n / 10;
  return true;
}

struct Record {
  int highest = 0;            // the highest floor ever cleared
  int claimed[5] = {0, 0, 0, 0, 0}; int nclaimed = 0;   // ten-floor sections already paid
  int64_t next_entry = 0;     // ms since the epoch: when you may climb again
  int points = 0;
};

inline bool valid(const Record& r) {
  if (r.highest < 0 || r.highest > kMaxFloor || r.nclaimed < 0 || r.nclaimed > 5 || r.points < 0) return false;
  for (int i = 0; i < r.nclaimed; ++i) {
    const int n = r.claimed[i];
    if (n < 10 || n > r.highest || n % 10 != 0 || (i > 0 && n <= r.claimed[i - 1])) return false;
  }
  return true;
}

// The floor you resume from after a defeat or an exit: the last ten-floor checkpoint, never above floor 40.
inline int checkpoint(const Record& r) {
  const int c = (r.highest / 10) * 10;
  return c > 40 ? 40 : c;
}

// Web 4.2 routes: Normal, Hard and Adversity each keep their own floors and paid sections. Hard opens once Normal's floor 50
// is cleared and paid, Adversity once Hard's is. Points and the 12-hour wait are shared and live in the Normal record.
inline bool won(const Record& r) { return r.highest == kMaxFloor && r.nclaimed > 0 && r.claimed[r.nclaimed - 1] == kMaxFloor; }
inline bool can_enter(const Record& normal, const Record& hard, int mode) {
  return mode == 0 || (mode == 1 && won(normal)) || (mode == 2 && won(normal) && won(hard));
}

// A floor was cleared: you can only clear the next one, or one you already beat.
inline bool complete(Record& r, int n) {
  if (!valid(r) || n < 1 || n > kMaxFloor || n > r.highest + 1) return false;
  if (n > r.highest) r.highest = n;
  return true;
}

// Pay the reward of a ten-floor section once.
inline bool claim(Record& r, int n) {
  if (!valid(r) || n < 10 || n > r.highest || n % 10 != 0 || r.nclaimed >= 5) return false;
  for (int i = 0; i < r.nclaimed; ++i) if (r.claimed[i] == n) return false;
  int k = r.nclaimed++;
  r.claimed[k] = n;
  while (k > 0 && r.claimed[k - 1] > r.claimed[k]) { const int t = r.claimed[k]; r.claimed[k] = r.claimed[k - 1]; r.claimed[k - 1] = t; --k; }
  return true;
}

struct Loot { int coins = 0, single = 0, ten = 0; };
// What clearing floor `n` is worth. `first`: the first clear of this ten-floor section.
inline Loot loot(int n, bool first, bool bell, const Mode& m) {
  Loot l;
  l.coins = int((first ? m.percent : 0) + (bell ? m.percent * 1.5 : 0));
  if (n % 10 == 0) {
    l.single = n == kMaxFloor ? m.chest : m.boss;
    l.ten = n == kMaxFloor ? m.ten : 0;
  }
  return l;
}

// The climb is over when the clock runs out; this is the one rule the engine asks every frame.
inline int seconds_left(const Mode& m, double elapsed) {
  const int left = int(std::ceil(double(m.seconds) - elapsed - 1e-8));
  return left < 0 ? 0 : left;
}

inline std::string serialize(const Record& r) {
  std::string s = "v1 " + std::to_string(r.highest) + " " + std::to_string(r.points) + " " + std::to_string(r.next_entry) + " " + std::to_string(r.nclaimed);
  for (int i = 0; i < r.nclaimed; ++i) s += " " + std::to_string(r.claimed[i]);
  return s;
}
inline bool parse(const std::string& s, Record& r) {
  Record t; char tag[8] = {0}; long long ne = 0; int off = 0, n = 0;
  if (std::sscanf(s.c_str(), "%7s %d %d %lld %d%n", tag, &t.highest, &t.points, &ne, &t.nclaimed, &off) != 5 || std::string(tag) != "v1") return false;
  if (t.nclaimed < 0 || t.nclaimed > 5) return false;
  t.next_entry = ne;
  const char* p = s.c_str() + off;
  for (int i = 0; i < t.nclaimed; ++i) { int used = 0; if (std::sscanf(p, " %d%n", &t.claimed[i], &used) != 1) return false; p += used; ++n; }
  if (!valid(t)) return false;
  r = t;
  return true;
}

}  // namespace tower
}  // namespace ps
