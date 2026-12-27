// AI allies in Đấu Boss Huyền thoại (Web src/pkmsvv-raid-party-qa.js choose() and src/pkmsvv-combat-tactics-qa.js evade()).
// Only where to walk is decided: hold the attack range around the boss, and leave a warned zone or beam before it lands.
// No teleport, no invulnerability. A fallen teammate nearby is helped up when nothing threatens (the 3DS rescue rule).
#pragma once
#include <cmath>

#include "core/game.h"

namespace ps {
namespace raidai {

constexpr float kRange = 140;
struct Pt { float x, y; };

inline float margin(const Hazard& h, float x, float y, float r) {
  const float pad = r * 0.6f;
  if (!h.beam) return std::hypot(x - h.x, y - h.y) - h.r - pad;
  const float dx = x - h.x, dy = y - h.y, ca = std::cos(h.angle), sa = std::sin(h.angle);
  const float along = dx * ca + dy * sa, side = std::fabs(-dx * sa + dy * ca);
  return std::fmax(std::fmax(-r - along, along - h.len - r), side - h.w / 2 - pad);
}

// Returns true while it is dodging (think again sooner).
inline bool choose(const Game& cg, int who, float& ax, float& ay) {
  Game& g = const_cast<Game&>(cg);   // (the world caches its chunks while it is asked)
  const Player& p = g.players[who];
  const Enemy* boss = g.enemy_by_id(g.rift.boss_id);
  if (!boss || boss->dead || p.dead) { ax = ay = 0; return false; }
  auto open = [&](float x0, float y0, float x1, float y1) {
    const int n = std::max(1, int(std::ceil(dist(x0, y0, x1, y1) / 9)));
    for (int i = 1; i <= n; ++i)
      if (!g.world.is_free(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, p.r + 2, true)) return false;
    return true;
  };
  const float speed = clamp(p.base_spd * p.spd_mul, 0.0f, 500.0f), r = p.r + 10;
  // Around the boss, one step sideways when already in range.
  const float d = dist(p.x, p.y, boss->x, boss->y);
  const float to = std::atan2(p.y - boss->y, p.x - boss->x) + (d > kRange * 0.83f && d < kRange * 1.17f ? (who == 2 ? -0.22f : 0.22f) : 0.0f);
  Pt goal = {boss->x + std::cos(to) * kRange, boss->y + std::sin(to) * kRange};
  if (p.hp > p.max_hp * 0.25f) {
    float best = 420 * 420;
    for (int i = 0; i < g.nplayers; ++i) {
      const Player& o = g.players[i];
      if (i == who || !o.active || !o.dead) continue;
      const float q = dist2(p.x, p.y, o.x, o.y);
      if (q < best) { best = q; goal = {o.x, o.y}; }
    }
  }
  const float angle = std::atan2(goal.y - p.y, goal.x - p.x);

  // ---- dodge ----
  const Hazard* th[24]; int nth = 0;
  bool need = false;
  for (const Hazard& h : g.hazards) {
    if (h.hit || h.safe || nth >= 24) continue;
    const float left = h.delay - h.t;
    if (left < 0 || left > 1.45f || margin(h, p.x, p.y, r) > speed * std::fmin(left, 0.8f) + 45) continue;
    th[nth++] = &h;
    const float t = std::fmin(0.65f, left);
    need = need || margin(h, p.x, p.y, r) < 8 || margin(h, p.x + ax * speed * t, p.y + ay * speed * t, r) < 8;
  }
  if (need && speed > 0) {
    float best = -1e30f, bx = 0, by = 0;
    const float travel = std::fmin(speed * 0.45f, 90.0f);
    for (int i = -1; i < 16; ++i) {
      const float a = angle + i * kPi / 8, dx = i < 0 ? 0 : std::cos(a), dy = i < 0 ? 0 : std::sin(a);
      const Pt end = {p.x + dx * travel, p.y + dy * travel};
      if (!open(p.x, p.y, end.x, end.y)) continue;
      float worst = 1e9f, sum = 0;
      for (int k = 0; k < nth; ++k) {
        const float t = std::fmin(th[k]->delay - th[k]->t, 0.7f);
        Pt pos = {p.x + dx * speed * t, p.y + dy * speed * t};
        if (!open(p.x, p.y, pos.x, pos.y)) pos = end;
        const float m = margin(*th[k], pos.x, pos.y, r);
        worst = std::fmin(worst, m); sum += clamp(m, -300.0f, 80.0f);
      }
      const float score = std::fmin(80.0f, worst) * 8 + sum + (dist(p.x, p.y, goal.x, goal.y) - dist(end.x, end.y, goal.x, goal.y)) * 0.12f;
      if (score > best) { best = score; bx = dx; by = dy; }
    }
    ax = bx; ay = by;
    return true;
  }

  // ---- hold the range ----
  const float step = clamp(speed * 0.32f, 18.0f, 72.0f);
  float best = 1e30f, bx = 0, by = 0;
  for (int i = -1; i < 16; ++i) {
    const float a = angle + i * kPi / 8, dx = i < 0 ? 0 : std::cos(a), dy = i < 0 ? 0 : std::sin(a);
    const float x = p.x + dx * step, y = p.y + dy * step;
    if (!open(p.x, p.y, x, y)) continue;
    float n = dist(x, y, goal.x, goal.y);
    for (const Hazard& h : g.hazards) if (!h.hit && hazard_inside(h, x, y, p.r + 8)) n += 220;
    for (int k = 0; k < g.nplayers; ++k) {
      const Player& o = g.players[k];
      if (k == who || !o.active || o.dead) continue;
      const float q = dist(x, y, o.x, o.y);
      if (q < 38) n += (38 - q) * 3;
    }
    if (dist(x, y, boss->x, boss->y) < p.r + boss->r + 10) n += 100;
    if (n < best) { best = n; bx = dx; by = dy; }
  }
  ax = bx; ay = by;
  return false;
}

}  // namespace raidai
}  // namespace ps
