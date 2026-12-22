#include "core/pkmsvv_expedition.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>

namespace ps {

const float kExSiteOffset[3][2] = {{-1340, -790}, {1420, -840}, {150, 1600}};
const float kExRotomOffset[2] = {-940, 1450};

static float dist(float ax, float ay, float bx, float by) { return std::hypot(ax - bx, ay - by); }

bool ex_layout_ok(float ox, float oy, const float sites[3][2], float rx, float ry) {
  for (int i = 0; i < 3; ++i) {
    if (dist(sites[i][0], sites[i][1], ox, oy) < 900.0f) return false;
    if (dist(sites[i][0], sites[i][1], rx, ry) < 500.0f) return false;
    for (int j = 0; j < 3; ++j)
      if (i != j && dist(sites[i][0], sites[i][1], sites[j][0], sites[j][1]) < 1500.0f) return false;
  }
  return dist(rx, ry, ox, oy) >= 850.0f;
}

bool ex_begin(Expedition& s, float ox, float oy, const float sites[3][2], float rx, float ry) {
  if (!ex_layout_ok(ox, oy, sites, rx, ry)) return false;
  s = Expedition();
  for (int i = 0; i < 3; ++i) { s.site[i].x = sites[i][0]; s.site[i].y = sites[i][1]; }
  s.mx = ox; s.my = oy;
  s.rx = rx; s.ry = ry;
  return true;
}

int ex_dig(Expedition& s, float ax, float ay, int* site_out) {
  if (s.done || s.phase != EX_EXCAVATE) return EXD_NONE;
  int best = -1;
  float bd = kExDigR;
  for (int i = 0; i < 3; ++i) {
    if (s.site[i].done) continue;
    const float d = dist(s.site[i].x, s.site[i].y, ax, ay);
    if (d <= bd) { bd = d; best = i; }
  }
  if (best < 0) return EXD_NONE;
  ExSite& r = s.site[best];
  if (r.hits < kExRockHits) ++r.hits;
  if (site_out) *site_out = best;
  if (r.hits >= kExRockHits) {
    r.done = true;
    ++s.collected;
    if (s.collected >= 3) s.phase = EX_RESCUE;
    return EXD_DONE;
  }
  return EXD_HIT;
}

bool ex_supply_ready(const Expedition& s, int stage) {
  if (s.done || (stage != 1 && stage != 3)) return false;
  const uint8_t bit = stage == 1 ? 1 : 2;
  return !(s.supplies & bit) && s.collected >= stage;
}

void ex_supply_claim(Expedition& s, int stage) { s.supplies |= stage == 1 ? 1 : 2; }

bool ex_rescue(Expedition& s, float ax, float ay) {
  if (s.done || s.phase != EX_RESCUE) return false;
  if (!s.boss_spawned || !s.boss_defeated) return false;
  if (s.elapsed >= kExRotomDeadline) return false;
  if (dist(ax, ay, s.rx, s.ry) > kExRescueR) return false;
  s.freed = true;
  s.phase = EX_ESCORT;
  return true;
}

void ex_move_rotom(Expedition& s, float lx, float ly, float dt) {
  if (s.phase != EX_ESCORT || dt <= 0) return;
  const float dx = lx - s.rx, dy = ly - s.ry, d = std::hypot(dx, dy);
  if (d < 50.0f) return;
  const float step = std::fmin(d - 45.0f, kExRotomSpeed * dt);
  if (step <= 0) return;
  s.rx += dx / d * step;
  s.ry += dy / d * step;
}

void ex_fail(Expedition& s, int reason) {
  if (s.done) return;
  s.done = true;
  s.cleared = false;
  s.fail = reason;
  s.phase = EX_FAILED;
}

bool ex_tick(Expedition& s, float dt, int threats, bool boss_down) {
  if (s.done || dt < 0) return false;
  s.elapsed += dt;
  if (s.collected >= 3) {
    s.boss_spawned = true;
    if (boss_down) s.boss_defeated = true;
  }
  if (!s.freed) {
    // Rotom is losing its duel against the ancient automaton.
    s.rhp = std::fmax(0.0f, 100.0f * (1.0f - s.elapsed / float(kExRotomDeadline)));
    if (s.elapsed >= float(kExRotomDeadline) || s.rhp <= 0) { ex_fail(s, EXF_ROTOM); return true; }
  }
  if (s.phase == EX_ESCORT && dist(s.rx, s.ry, s.mx, s.my) <= kExMergeR) {
    s.merged = true;
    s.online = true;
    s.phase = EX_DEFEND;
  }
  if (s.phase == EX_DEFEND && s.mhp > 0) {
    // Web 4.2.2: recovery and incoming damage are integrated over the same time, so a big enough swarm still wins.
    const int t = threats < 0 ? 0 : (threats < kExThreatCap ? threats : kExThreatCap);
    const float rate = kExMachineHp * kExMachineRegen - float(t) * kExThreatDps;
    s.mhp = std::fmax(0.0f, std::fmin(kExMachineHp, s.mhp + rate * dt));
  }
  if (s.mhp <= 0) { ex_fail(s, EXF_MACHINE); return true; }
  if (s.elapsed >= float(kExTime)) {
    if (!s.online || !s.merged) { ex_fail(s, EXF_MACHINE); return true; }
    s.phase = EX_CLEARED;
    s.done = true;
    s.cleared = true;
    s.optional = (s.mhp >= kExMachineHp * 0.6f ? 1 : 0) + (s.rhp >= 50.0f ? 1 : 0);
    return true;
  }
  return false;
}

float ex_speed_factor(float seconds) {
  if (!(seconds == seconds)) return 1.0f;
  int stage = int(std::floor(std::fmax(0.0f, seconds) / kExStageSeconds));
  if (stage > 3) stage = 3;
  return 1.0f + (0.20f * 2.0f / 3.0f) * float(stage);
}

float ex_rock_ratio(int hits) {
  if (hits < 0) hits = 0;
  if (hits > kExRockHits) hits = kExRockHits;
  return 1.0f - float(hits) / float(kExRockHits);
}

void ex_difficulty(float level, float& spawn, float& hp, float& damage) {
  const float l = level >= 1.0f ? level : 1.0f;
  float t = (l - 10.0f) / 15.0f;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  spawn = 0.56f + (0.70f - 0.56f) * t;
  hp = 0.48f + (0.60f - 0.48f) * t;            // Web 4.2.2: ordinary mobs at 80% of the old curve
  damage = 0.576f + (0.68f - 0.576f) * t;
}

int ex_coins(bool first_clear, int optional) {
  if (optional < 0) optional = 0;
  if (optional > 2) optional = 2;
  return (first_clear ? 200 : 120) + 20 * optional;
}

static bool ex_path(char* out, size_t n, const char* dir) {
  if (!dir || !*dir) return false;
  return std::snprintf(out, n, "%s/expedition-v1.dat", dir) < int(n);
}

int pkmsvv_expedition_load(const char* dir) {
  char path[240];
  if (!ex_path(path, sizeof(path), dir)) return 0;
  FILE* f = std::fopen(path, "rb");
  if (!f) return 0;
  int n = 0;
  if (std::fscanf(f, "PKMSVV-EXPEDITION-1\nclears=%d", &n) != 1) n = 0;
  std::fclose(f);
  return n < 0 ? 0 : n > 99999 ? 99999 : n;
}

bool pkmsvv_expedition_save(const char* dir, int clears) {
  char path[240], tmp[260];
  if (!ex_path(path, sizeof(path), dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  const bool ok = std::fprintf(f, "PKMSVV-EXPEDITION-1\nclears=%d\n", clears < 0 ? 0 : clears) > 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
