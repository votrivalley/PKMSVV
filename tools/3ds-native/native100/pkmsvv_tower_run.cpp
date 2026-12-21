// Thap Thien Khong: one climb on the 3DS engine. A 3DS slice of the Web 4.0 tower (src/v4/tower.js):
// the floors, goals, enemy strength, the single clock and the checkpoints follow the Web rules; the
// arena, the guardians (the Web's Shadow Mega ones), the bells and the adversity circles do not exist
// here: the floors are fought on the normal map and the guardians are legendary stand-ins.
#include "core/pkmsvv_tower_run.h"

#include <cmath>
#include <cstdio>

#include "core/game.h"
#include "core/pkmsvv_tower.h"

namespace ps {

namespace {

const int16_t kGuardian[5] = {150, 249, 384, 250, 483};   // floor 10, 20, 30, 40, 50
const int16_t kElite[5] = {94, 130, 142, 149, 248};

int alive_target(Game& g) {
  for (const Enemy& e : g.enemies)
    if (e.id == g.tw.target_id && !e.dead) return 1;
  return 0;
}

void clear_floor_actors(Game& g) {
  g.enemies.clear();
  g.corpses.clear();
  g.projectiles.clear();
  combat_clear_fields(g);
  g.hazards.clear();
}

void start_floor(Game& g, int n) {
  tower::Floor f;
  if (!tower::floor_info(n, f)) return;
  TowerRun& t = g.tw;
  clear_floor_actors(g);
  t.floor = n;
  t.kind = int8_t(f.kind);
  t.goal = f.goal;
  t.progress = 0;
  t.floor_t = 0;
  t.kills0 = g.players[0].kills;
  t.target_id = -1;
  t.scaled_from = g.next_enemy_id;
  char b[96];
  static const char* kWhat[4] = {"Hạ quái", "Trụ vững", "Quái tinh anh", "Thủ lĩnh"};
  std::snprintf(b, sizeof(b), "Tầng %d - %s: %d%s", n, kWhat[f.kind], f.goal, f.kind == tower::FK_SURVIVAL ? "s" : "");
  g.say(b, 3.0f);
}

void spawn_target(Game& g, const tower::Floor& f) {
  const Player& p = g.players[0];
  const bool boss = f.kind == tower::FK_BOSS;
  EnemyDef d;
  d.dex = boss ? kGuardian[(f.number / 10 - 1) % 5] : kElite[(f.number + g.tw.progress) % 5];
  d.behavior = BH_CHASE;
  d.hp = boss ? 900.0f + float(f.number) * 40.0f : (260.0f + float(f.number) * 8.0f);
  d.spd = boss ? 52.0f : 60.0f;
  d.dmg = boss ? 16.0f : 11.0f;
  d.xp = boss ? 30.0f : 8.0f;
  float x = p.x + 230.0f, y = p.y;
  if (!g.world.is_free(x, y, 26)) x = p.x - 230.0f;
  if (!g.world.is_free(x, y, 26)) { x = p.x; y = p.y - 200.0f; }
  d.hp *= float(tower::kModes[g.cfg.tower].hp) / 100.0f;
  Enemy* e = enemy_spawn(g, d, x, y, Scale3(), boss);
  if (e) g.tw.target_id = e->id;
}

void floor_cleared(Game& g) {
  TowerRun& t = g.tw;
  t.cleared = t.floor;
  clear_floor_actors(g);
  char b[64];
  std::snprintf(b, sizeof(b), "Qua tầng %d!", t.floor);
  g.say(b, 2.0f);
  if (t.floor >= tower::kMaxFloor) {
    t.done = 1;
    game_end_run(g, false);
    return;
  }
  t.pause = 2.0f;
}

}  // namespace

int tower_time_left(const Game& g) {
  if (g.cfg.tower < 0 || g.cfg.tower > 2) return 0;
  return tower::seconds_left(tower::kModes[g.cfg.tower], g.tw.elapsed);
}

void tower_tick(Game& g, float dt) {
  if (g.cfg.tower < 0 || g.cfg.tower > 2 || g.tw.done) return;
  TowerRun& t = g.tw;
  const tower::Mode& mode = tower::kModes[g.cfg.tower];
  if (t.floor == 0) {   // the first tick of the climb
    t.first = g.cfg.tower_floor >= 1 && g.cfg.tower_floor <= tower::kMaxFloor ? g.cfg.tower_floor : 1;
    start_floor(g, t.first);
    return;
  }
  t.elapsed += dt;
  if (tower::seconds_left(mode, t.elapsed) <= 0) {
    t.done = 2;
    g.say("Hết giờ!", 3.0f);
    game_end_run(g, false);
    return;
  }
  if (t.pause > 0) {
    t.pause -= dt;
    if (t.pause <= 0) start_floor(g, t.floor + 1);
    return;
  }
  t.floor_t += dt;

  tower::Floor f;
  if (!tower::floor_info(t.floor, f)) return;

  // the floor's strength, applied once to every new enemy
  const float scale = float(f.enemy_bp) / 10000.0f;
  for (Enemy& e : g.enemies) {
    if (e.dead || e.id < t.scaled_from) continue;
    const float hp = scale * float(mode.hp) / 100.0f;
    e.max_hp *= hp;
    e.hp *= hp;
    e.dmg *= std::sqrt(scale);
  }
  t.scaled_from = g.next_enemy_id;

  if (f.kind == tower::FK_KILLS) {
    t.progress = g.players[0].kills - t.kills0;
  } else if (f.kind == tower::FK_SURVIVAL) {
    t.progress = int(t.floor_t);
  } else {   // elites and guardians come one at a time
    if (t.target_id >= 0 && !alive_target(g)) { ++t.progress; t.target_id = -1; }
    if (t.target_id < 0 && t.progress < t.goal && t.floor_t > 1.0f) {
      spawn_target(g, f);
      t.scaled_from = g.next_enemy_id;   // (the target has its own numbers, already set for the floor)
    }
  }
  if (t.progress >= t.goal) floor_cleared(g);
}

}  // namespace ps
