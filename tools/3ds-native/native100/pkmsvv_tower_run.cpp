// Thap Thien Khong: one climb on the 3DS engine. A 3DS slice of the Web 4.0 tower (src/v4/tower.js):
// the floors, goals, enemy strength, the single clock, the checkpoints, the stairs and top chest, the
// twin bells and the Adversity circles follow the Web rules. Every floor is fought in its own walled arena
// (a round arena with a theme that changes every floor; the Web's is a square with pillars) and the elites and
// guardians are the Web's "Shadow" fighters with its HP/damage tiers; the Shadow Mega art of floor 50 is not
// here (the Web ships it as a private sheet), so Mewtwo, Tyranitar and Rayquaza fight in their normal form.
#include "core/pkmsvv_tower_run.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

#include "core/game.h"
#include "core/pkmsvv_tower.h"

namespace ps {

namespace {

// Web src/v4/tower-guardians.js: the rotation of Shadow fighters (elites and decade guardians, in spawn order)
const int16_t kShadow[14] = {399, 937, 6, 526, 623, 212, 24, 693, 169, 149, 330, 646, 213, 721};
const int16_t kFinal[3] = {150, 248, 384};   // floor 50 by mode: Mewtwo, Tyranitar, Rayquaza
const int8_t kShadowBehavior[5] = {BH_CHASE, BH_CHARGER, BH_RANGED, BH_CHASE, BH_CHARGER};
const float kShadowHp[5] = {1350, 2050, 2850, 3700, 4550};

// how many elite / guardian fighters came before this floor (Web `pick`), plus the one in this floor
int shadow_index(int n, int count) {
  int index = count;
  for (int j = 3; j < n; ++j) {
    tower::Floor f;
    if (tower::floor_info(j, f) && (f.kind == tower::FK_BOSS || f.kind == tower::FK_ELITE)) index += f.goal;
  }
  return index;
}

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

// the straight walk from the player to (x, y) is clear (no water or rocks on the way)
bool lane(Game& g, float x, float y) {
  const Player& p = g.players[0];
  const float d = std::hypot(x - p.x, y - p.y);
  const int steps = int(d / 8.0f) + 1;
  for (int i = 1; i <= steps; ++i) {
    const float k = float(i) / float(steps);
    if (!g.world.is_free(p.x + (x - p.x) * k, p.y + (y - p.y) * k, 10)) return false;
  }
  return true;
}

// a reachable spot, about `d` pixels from the player if there is one, else nearer
void spot(Game& g, float d, float& x, float& y) {
  const Player& p = g.players[0];
  for (float k = 1.0f; k > 0.2f; k -= 0.2f)
    for (int i = 0; i < 16; ++i) {
      const float a = 6.2831853f * float(i) / 16.0f;
      x = p.x + std::cos(a) * d * k;
      y = p.y + std::sin(a) * d * k;
      if (lane(g, x, y)) return;
    }
  x = p.x + 40;
  y = p.y;
}

// the first of the two bells: both it and its mirror on the other side must be reachable
void bell_spot(Game& g, float& x, float& y) {
  const Player& p = g.players[0];
  static const float kRise[7] = {0, -40, 40, -90, 90, -150, 150};
  for (float d = 300; d >= 80; d -= 40)
    for (int i = 0; i < 7; ++i) {
      x = p.x + d;
      y = p.y + kRise[i];
      if (lane(g, x, y) && lane(g, p.x - d, y)) return;
    }
  spot(g, 80, x, y);
}

void add_curse(Game& g) {
  const Player& p = g.players[0];
  Hazard* h = hazard_add(g);
  if (!h) return;
  h->x = p.x;
  h->y = p.y;
  h->r = 64;
  h->delay = 1.6f;
  h->pct = 0.12f;
  h->pure = true;
  h->color = 0x8d39e9;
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
  t.ready = 0;
  t.curse_cool = 6;
  t.bell = n % 10 == 5 ? 1 : 0;
  t.bell_hits = 0;
  {   // this floor's own arena: walls all round, a theme that changes every floor, the climber at its middle
    const int theme = 1 + (n * 7 + n / 10) % 17;   // not the plain meadow and not the Judgment ruins
    const float radius = 17.0f + float(std::min(7, n / 8));
    g.world.set_arena(true, 0, 0, radius, theme, false);
    Player& pl = g.players[0];
    pl.x = 0;
    pl.y = 0;
    g.camera.x = pl.x;
    g.camera.y = pl.y;
  }
  if (t.bell) {
    t.bell_cx = g.players[0].x;
    bell_spot(g, t.bx, t.by);
  }
  char b[96];
  static const char* kWhat[4] = {"Hạ quái", "Trụ vững", "Quái tinh anh", "Thủ lĩnh"};
  std::snprintf(b, sizeof(b), "Tầng %d - %s: %d%s", n, kWhat[f.kind], f.goal, f.kind == tower::FK_SURVIVAL ? "s" : "");
  g.say(b, 3.0f);
}

void spawn_target(Game& g, const tower::Floor& f) {
  const Player& p = g.players[0];
  const bool boss = f.kind == tower::FK_BOSS;
  EnemyDef d;
  const int idx = shadow_index(f.number, g.tw.progress);
  d.dex = boss && f.number == tower::kMaxFloor ? kFinal[g.cfg.tower % 3] : kShadow[idx % 14];
  d.behavior = int8_t(kShadowBehavior[idx % 5]);
  const int tier = std::min(4, (f.number - 1) / 10);
  if (boss) {   // Web: HP 1350/2050/2850/3700/4550 (5600 at the summit), damage 30 + 5 a tier, speed 57 + 6 a tier
    d.hp = f.number == tower::kMaxFloor ? 5600.0f : kShadowHp[tier];
    d.dmg = 30.0f + float(tier) * 5.0f + (f.number == tower::kMaxFloor ? 5.0f : 0.0f);
    d.spd = 57.0f + float(tier) * 6.0f;
    d.shot_dmg = 15.0f + float(tier) * 3.0f;
    d.shot_cd = 1.4f;
    d.range = 260;
  } else {
    d.hp = 260.0f + float(f.number) * 8.0f;
    d.spd = 60.0f;
    d.dmg = 11.0f;
    d.shot_dmg = 7.0f;
    d.shot_cd = 1.6f;
    d.range = 240;
  }
  d.xp = boss ? 30.0f : 8.0f;
  float x = p.x + 230.0f, y = p.y;
  if (!g.world.is_free(x, y, 26)) x = p.x - 230.0f;
  if (!g.world.is_free(x, y, 26)) { x = p.x; y = p.y - 200.0f; }
  d.hp *= float(tower::kModes[g.cfg.tower].hp) / 100.0f;
  Enemy* e = enemy_spawn(g, d, x, y, Scale3(), boss);
  if (e) g.tw.target_id = e->id;
}

// the goal is met: the stairs (or the top chest) appear
void floor_done(Game& g) {
  TowerRun& t = g.tw;
  t.ready = 1;
  clear_floor_actors(g);
  spot(g, 150, t.sx, t.sy);
  t.leave_first = 0;
  g.say(t.floor >= tower::kMaxFloor ? "Đến mở rương!" : "Đến cầu thang!", 2.0f);
}

void floor_cleared(Game& g) {
  TowerRun& t = g.tw;
  t.ready = 0;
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
    clear_floor_actors(g);
    if (t.pause <= 0) start_floor(g, t.floor + 1);
    return;
  }
  t.floor_t += dt;

  tower::Floor f;
  if (!tower::floor_info(t.floor, f)) return;
  Player& p = g.players[0];
  if (t.bell && t.bell_hits < 2) {
    if (t.floor_t > 25) t.bell = 0;
    else if (std::hypot(p.x - t.bx, p.y - t.by) <= 44) {
      ++t.bell_hits;
      t.bx = 2 * t.bell_cx - t.bx;   // the second bell hangs on the other side
      if (t.bell_hits == 2) {
        p.hp = std::fmin(p.max_hp, p.hp + std::ceil(p.max_hp * 0.15f));
        t.belled |= uint64_t(1) << (t.floor - 1);
        t.bell = 0;
        g.say("Chuông đôi! Hồi 15% HP, thêm xu", 2.5f);
      }
    }
  }
  if (t.ready) {   // no more enemies: only the walk is left, and the clock keeps running
    g.enemies.clear();
    g.projectiles.clear();
    if (std::hypot(p.x - t.sx, p.y - t.sy) <= 34) floor_cleared(g);
    return;
  }
  if (mode.adversity && (t.curse_cool -= dt) <= 0) {
    add_curse(g);
    t.curse_cool = 1.6f + 7.0f;
  }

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
  if (t.progress >= t.goal) floor_done(g);
}

}  // namespace ps
