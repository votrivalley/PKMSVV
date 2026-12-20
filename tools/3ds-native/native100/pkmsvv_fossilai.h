// Khai quật (Fossil Expedition) - how an AI teammate chooses WHERE to stand and WHO to fight.
// A port of the Web 4.1 `fossilDecision` (src/lan/lan-ai.js, commit 27376af), pure and header-only
// so it can be tested without a Game. Only the goal and the target are chosen here: nothing in this
// file touches HP, damage, speed, rewards or the boss, and human players are never driven by it.
// Order of the rules (the Web order): break out of an encirclement, revive when the area is clear,
// guard a weak human, the Boss, the most dangerous enemy (not the nearest), kite when hurt.
#pragma once
#include <cmath>

namespace ps {
namespace fossilai {

struct Pt {
  float x = 0, y = 0, hp = 0, max_hp = 1;
  bool dead = false, boss = false;
};

enum Role { R_OBJECTIVE = 0, R_FIGHT, R_BOSS, R_GUARD, R_REVIVE, R_BREAKOUT, R_KITE };

struct Ctx {
  const Pt* enemies = nullptr; int ne = 0;   // every enemy near the bot (dead ones are skipped)
  const Pt* humans = nullptr; int nh = 0;    // the human players
  const Pt* mates = nullptr; int nm = 0;     // every other player (humans and bots)
  bool has_machine = false; float mx = 0, my = 0;
  bool defend = false, rescue = false;       // the phase
  bool has_assigned = false; float ax = 0, ay = 0;   // the rock, Rotom or restorer the bot would walk to
  bool ranged = false;
};

struct Decision {
  Role role = R_OBJECTIVE;
  bool has_goal = false; float gx = 0, gy = 0;
  int target = -1;   // index into Ctx::enemies
};

constexpr float kEngage = 520, kGuard = 260, kSurround = 150, kReviveClear = 130, kDigClear = 210;
constexpr int kSurroundCount = 4;
constexpr float kLowSelf = 0.35f, kLowAlly = 0.45f;

inline float sq(float ax, float ay, float bx, float by) { return (ax - bx) * (ax - bx) + (ay - by) * (ay - by); }

// How dangerous an enemy is to `pl`, measured around `anchor` (the weak ally, the machine or the bot itself).
inline float threat(const Pt& e, const Pt& pl, float anchor_x, float anchor_y) {
  const float mhp = e.max_hp > 0 ? e.max_hp : (e.hp > 0 ? e.hp : 1.0f);
  float big = mhp / (pl.max_hp > 0 ? pl.max_hp : 100.0f) / 6.0f;
  if (big > 1) big = 1;
  float near = std::sqrt(sq(e.x, e.y, anchor_x, anchor_y)) / 300.0f;
  if (near > 1) near = 1;
  float far = std::sqrt(sq(e.x, e.y, pl.x, pl.y)) / kEngage;
  if (far > 1) far = 1;
  return (e.boss ? 3.0f : 0.0f) + big + (1 - near) * 1.5f + (1 - far);
}

inline Decision decide(const Pt& pl, const Ctx& c) {
  Decision d;
  const float hp = pl.max_hp > 0 ? pl.hp / pl.max_hp : 1.0f;
  const float standoff = c.ranged ? 125.0f : 63.0f;
  auto live = [&](int i) { return !c.enemies[i].dead; };
  auto at = [&](const Pt& t, float dist, float& gx, float& gy) {
    float L = std::sqrt(sq(pl.x, pl.y, t.x, t.y));
    if (L < 0.0001f) L = 1;
    gx = t.x + (pl.x - t.x) / L * dist; gy = t.y + (pl.y - t.y) / L * dist;
  };

  // 1. surrounded, or hurt with something on top of the bot: break out away from the pack
  int packed = 0; float cx = 0, cy = 0;
  for (int i = 0; i < c.ne; ++i)
    if (live(i) && sq(c.enemies[i].x, c.enemies[i].y, pl.x, pl.y) < kSurround * kSurround) { ++packed; cx += c.enemies[i].x; cy += c.enemies[i].y; }
  if (packed >= kSurroundCount || (hp < kLowSelf && packed > 0)) {
    cx /= float(packed); cy /= float(packed);
    float L = std::hypot(pl.x - cx, pl.y - cy); if (L < 0.0001f) L = 1;
    float ally_x = c.mx, ally_y = c.my, best = -1; bool have_ally = c.has_machine;
    for (int i = 0; i < c.nm; ++i) {   // the healthiest living friend
      if (c.mates[i].dead) continue;
      const float r = c.mates[i].max_hp > 0 ? c.mates[i].hp / c.mates[i].max_hp : 0;
      if (r > best) { best = r; ally_x = c.mates[i].x; ally_y = c.mates[i].y; have_ally = true; }
    }
    float gx = pl.x + (pl.x - cx) / L * 200.0f, gy = pl.y + (pl.y - cy) / L * 200.0f;
    if (have_ally && sq(ally_x, ally_y, pl.x, pl.y) > kSurround * kSurround) {
      float toA = std::hypot(ally_x - pl.x, ally_y - pl.y); if (toA < 0.0001f) toA = 1;
      gx = (gx + pl.x + (ally_x - pl.x) / toA * 160.0f) / 2; gy = (gy + pl.y + (ally_y - pl.y) / toA * 160.0f) / 2;
    }
    d.role = R_BREAKOUT; d.has_goal = true; d.gx = gx; d.gy = gy;
    return d;
  }

  // 2. protect a weak human: revive when the area is clear, otherwise stand between them and the threat
  int weak = -1; float weak_r = 1e9f;
  for (int i = 0; i < c.nh; ++i) {
    const Pt& h = c.humans[i];
    if (h.max_hp <= 0) continue;
    const float r = h.hp / h.max_hp;
    if (r < kLowAlly && sq(h.x, h.y, pl.x, pl.y) < (kGuard * 2.2f) * (kGuard * 2.2f) && r < weak_r) { weak_r = r; weak = i; }
  }
  int downed = -1; float downed_d = 1e30f;
  for (int i = 0; i < c.nm; ++i) {
    if (!c.mates[i].dead) continue;
    const float dd = sq(c.mates[i].x, c.mates[i].y, pl.x, pl.y);
    if (dd < 420.0f * 420.0f && dd < downed_d) { downed_d = dd; downed = i; }
  }
  if (downed >= 0) {
    bool clear = true;
    for (int i = 0; i < c.ne && clear; ++i)
      if (live(i) && sq(c.enemies[i].x, c.enemies[i].y, c.mates[downed].x, c.mates[downed].y) < kReviveClear * kReviveClear) clear = false;
    if (clear) { d.role = R_REVIVE; d.has_goal = true; d.gx = c.mates[downed].x; d.gy = c.mates[downed].y; return d; }
  }
  if (weak >= 0) {
    const Pt& w = c.humans[weak];
    int menace = -1; float mt = -1e9f;
    for (int i = 0; i < c.ne; ++i) {
      if (!live(i) || sq(c.enemies[i].x, c.enemies[i].y, w.x, w.y) >= kGuard * kGuard) continue;
      const float t = threat(c.enemies[i], pl, w.x, w.y);
      if (t > mt) { mt = t; menace = i; }
    }
    if (menace >= 0) {
      const Pt& m = c.enemies[menace];
      float L = std::hypot(m.x - w.x, m.y - w.y); if (L < 0.0001f) L = 1;
      const float off = c.ranged ? 60.0f : 36.0f;
      d.role = R_GUARD; d.has_goal = true; d.gx = w.x + (m.x - w.x) / L * off; d.gy = w.y + (m.y - w.y) / L * off;
      d.target = menace;
      return d;
    }
  }

  // 3. the Boss first, then the most dangerous enemy by threat, never just the nearest
  const float anchor_x = c.has_machine ? c.mx : pl.x, anchor_y = c.has_machine ? c.my : pl.y;
  int boss = -1;
  for (int i = 0; i < c.ne; ++i)
    if (live(i) && c.enemies[i].boss && sq(c.enemies[i].x, c.enemies[i].y, pl.x, pl.y) < (kEngage * 1.5f) * (kEngage * 1.5f)) { boss = i; break; }
  int close_n = 0, close_dig = 0;
  for (int i = 0; i < c.ne; ++i) {
    if (!live(i)) continue;
    const float dd = sq(c.enemies[i].x, c.enemies[i].y, pl.x, pl.y);
    if (dd < kEngage * kEngage) ++close_n;
    if (dd < kDigClear * kDigClear) ++close_dig;
  }
  int target = boss;
  if (target < 0 && (c.defend || c.rescue || close_n > 0)) {
    float bt = -1e9f;
    for (int i = 0; i < c.ne; ++i) {
      if (!live(i)) continue;
      const bool in_pool = (c.defend && c.has_machine) ? sq(c.enemies[i].x, c.enemies[i].y, c.mx, c.my) < 380.0f * 380.0f
                                                       : sq(c.enemies[i].x, c.enemies[i].y, pl.x, pl.y) < kEngage * kEngage;
      if (!in_pool) continue;
      const float t = threat(c.enemies[i], pl, anchor_x, anchor_y);
      if (target < 0 || t > bt) { bt = t; target = i; }
    }
  }
  if (target >= 0 && hp < kLowSelf) {   // hurt: fight from the far side of the engagement range
    d.role = R_KITE; d.has_goal = true; d.target = target;
    at(c.enemies[target], c.ranged ? 230.0f : 190.0f, d.gx, d.gy);
    return d;
  }
  // keep digging only while nothing is on top of the bot; otherwise defend yourself and the dig crew
  if (target >= 0 && (!c.has_assigned || close_dig > 0 || c.defend || c.rescue || boss >= 0)) {
    d.role = boss >= 0 ? R_BOSS : R_FIGHT; d.has_goal = true; d.target = target;
    at(c.enemies[target], standoff, d.gx, d.gy);
    return d;
  }
  d.role = R_OBJECTIVE; d.has_goal = c.has_assigned; d.gx = c.ax; d.gy = c.ay;
  return d;
}

}  // namespace fossilai
}  // namespace ps
