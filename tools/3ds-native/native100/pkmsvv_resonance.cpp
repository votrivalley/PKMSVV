#include "core/pkmsvv_resonance.h"

#include <algorithm>
#include <cstdio>
#include <cstring>

#include "core/game.h"

namespace ps {

const ResonanceInfo kResonance[RS_COUNT] = {
  {"Bão Lửa", "Lửa + kỹ năng gió", "Đòn gió trúng dấu lửa tạo vụ nổ lửa và làm chậm quanh mục tiêu.", 0xff8849, 120, 0.45f},
  {"Lôi Vũ", "Nước + Điện", "Điện đánh trúng dấu nước sẽ lan sát thương tới tối đa 4 quái khác.", 0xffe163, 180, 0.55f},
  {"Băng Toái", "Băng + đòn vật lý", "Đòn vật lý phá dấu băng, gây sát thương lan và choáng ngắn.", 0x9eeaff, 110, 0.5f},
  {"Độc Hoa", "Độc + Cỏ", "Quái mang cả dấu độc và cỏ khi bị hạ sẽ phát tán sát thương độc.", 0xbc83e8, 145, 0.5f},
  {"Tâm Ảnh", "Ma + Tâm linh", "Chiêu Tâm linh kích nổ dấu linh hồn do chiêu Ma tạo ra.", 0xb99bff, 135, 0.6f},
};

static bool is_wind(const MoveInst& m) {
  static const char* const kWind[] = {"gust", "air-cutter", "air-slash", "hurricane", "twister", "razor-wind", "silver-wind"};
  for (const char* w : kWind) if (!std::strcmp(m.d().id, w)) return true;
  return false;
}
static bool side_a(int r, const MoveInst& m) {
  static const int8_t kType[RS_COUNT] = {T_FIRE, T_WATER, T_ICE, T_POISON, T_GHOST};
  return m.type() == kType[r];
}
static bool side_b(int r, const MoveInst& m) {
  switch (r) {
    case RS_FIRE_WIND: return is_wind(m);
    case RS_WATER_ELECTRIC: return m.type() == T_ELECTRIC;
    case RS_ICE_PHYSICAL: return m.cat() == CAT_PHYSICAL;
    case RS_POISON_GRASS: return m.type() == T_GRASS;
    default: return m.type() == T_PSYCHIC;
  }
}
// Web damages() + ownerLegal() + readyMove()
static bool usable(const Player& p, const MoveInst& m, bool need_max) {
  if (m.cat() != CAT_PHYSICAL && m.cat() != CAT_SPECIAL) return false;
  const int k = m.kind();
  if (kind_is_status(k) || k == K_GUARD || k == K_SCREEN || k == K_REST || k == K_DECOY || k == K_BUFF || k == K_WEATHER || !(m.get(MS_DMG) > 0)) return false;
  bool only = false, mine = false;
  for (int d : m.d().only) if (d) { only = true; mine = mine || d == p.dex; }
  return (!only || mine) && (!need_max || m.lvl >= move_max_lvl());
}

bool resonance_eligible(const Game& g, const Player& p) {
  const RunConfig& c = g.cfg;
  return g.nplayers == 1 && &p == &g.players[0] && p.active && !p.dead && c.kanto_only && !c.arena && !c.rescue && !c.royale && !c.eggrush &&
         !c.fossil && !c.raid && !c.weekly && c.tower < 0 && !judgment_active(g) && g.state != ST_OVER;
}

bool resonance_pair(const Player& p, int r, bool need_max, int* a, int* b) {
  if (r < 0 || r >= RS_COUNT) return false;
  for (int i = 0; i < p.nmoves; ++i) {
    if (!side_a(r, p.moves[i]) || !usable(p, p.moves[i], need_max)) continue;
    for (int j = 0; j < p.nmoves; ++j) {
      if (j == i || p.moves[j].def == p.moves[i].def || !side_b(r, p.moves[j]) || !usable(p, p.moves[j], need_max)) continue;
      if (a) *a = i;
      if (b) *b = j;
      return true;
    }
  }
  return false;
}

bool resonance_ready(const Game& g, const Player& p, int r) { return g.res_id < 0 && resonance_eligible(g, p) && resonance_pair(p, r); }

bool resonance_activate(Game& g, Player& p, int r) {
  if (!resonance_ready(g, p, r)) return false;
  g.res_id = int8_t(r);
  g.res_next = 0;
  char b[64];
  std::snprintf(b, sizeof(b), "Cộng hưởng: %s", kResonance[r].name);
  g.say(b, 3.2f);
  g.fx.ring(p.x, p.y, 8, 120, kResonance[r].color, 0.8f, 6);
  g.sfx(SFX_LEGEND);
  return true;
}

int resonance_card(const Game& g, const Player& p) {
  int list[RS_COUNT], n = 0;
  for (int r = 0; r < RS_COUNT; ++r) if (resonance_ready(g, p, r)) list[n++] = r;
  return n ? list[std::max(0, p.level) % n] : -1;
}

static int react(Game& g, Player& p, int32_t src, float x, float y, float dmg) {
  const int r = g.res_id;
  const ResonanceInfo& ri = kResonance[r];
  struct Near { float d; int32_t id; };
  static Near near[kMaxEnemies];
  Enemy* list[kMaxEnemies];
  int m = 0;
  const int n = g.query_circle(x, y, ri.radius, list, kMaxEnemies);
  for (int i = 0; i < n; ++i) {
    const Enemy& o = *list[i];
    const float d = (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y);
    if (o.dead || o.arceus || o.judge || d > ri.radius * ri.radius || (r == RS_WATER_ELECTRIC && o.id == src)) continue;
    near[m++] = {d, o.id};
  }
  std::sort(near, near + m, [](const Near& a, const Near& b) { return a.d != b.d ? a.d < b.d : a.id < b.id; });
  m = std::min(m, r == RS_WATER_ELECTRIC ? 4 : 5);
  int hits = 0;
  for (int i = 0; i < m; ++i) {
    Enemy* o = g.enemy_by_id(near[i].id);   // (a defeat may move the pool)
    if (!o || o->dead) continue;
    const bool boss = o->boss || o->legend;
    const float amount = dmg * ri.scale * (boss ? 0.5f : 1.0f);
    if (!(amount > 0)) continue;
    enemy_hurt(g, *o, amount, ri.color);
    p.dmg_dealt += amount;
    ++hits;
    o = g.enemy_by_id(near[i].id);
    if (!o || o->dead) continue;
    if (r == RS_FIRE_WIND) enemy_apply_slow(*o, 0.2f, boss ? 0.35f : 1.0f);
    else if (r == RS_ICE_PHYSICAL) enemy_apply_stun(*o, boss ? 0.12f : 0.4f);
    else if (r == RS_POISON_GRASS) enemy_apply_slow(*o, 0.15f, boss ? 0.35f : 1.0f);
  }
  g.fx.ring(x, y, 8, ri.radius, ri.color, 0.45f, 4);
  g.fx.burst(x, y, ri.color, 8, 100);
  ++g.res_hits;
  return hits;
}

int resonance_after_hit(Game& g, Player& p, Enemy& e, const MoveInst& m, float dmg) {
  const int r = g.res_id;
  if (r < 0 || !(dmg > 0) || g.state != ST_PLAYING || e.arceus || e.judge || !resonance_eligible(g, p) || !usable(p, m, true)) return 0;
  const bool a = side_a(r, m), b = side_b(r, m);
  if ((!a && !b && r != RS_POISON_GRASS) || !resonance_pair(p, r)) return 0;
  auto held = [&](int def) { for (int i = 0; i < p.nmoves; ++i) if (p.moves[i].def == def) return usable(p, p.moves[i], true); return false; };
  if (e.res_until < g.time || (e.res_a >= 0 && !held(e.res_a)) || (e.res_b >= 0 && !held(e.res_b))) e.res_a = e.res_b = -1;
  const bool trig = r == RS_POISON_GRASS ? e.dead && (e.res_a >= 0 || a) && (e.res_b >= 0 || b) && (e.res_a >= 0 || e.res_b >= 0)
                                         : b && e.res_a >= 0 && e.res_a != m.def;
  if (trig && g.time >= g.res_next) {
    e.res_a = e.res_b = -1;
    g.res_next = g.time + kResonanceCooldown;
    return react(g, p, e.id, e.x, e.y, dmg);
  }
  if (e.dead) { e.res_a = e.res_b = -1; return 0; }
  if (a) e.res_a = m.def;
  if (b) e.res_b = m.def;
  if (a || b) e.res_until = g.time + kResonanceMark;
  return 0;
}
}  // namespace ps
