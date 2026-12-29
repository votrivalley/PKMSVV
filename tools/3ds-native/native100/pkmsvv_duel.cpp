// See pkmsvv_duel.h. Every number comes from the Web's src/pkmsvv-combat-tactics-qa.js (4.2.3).
#include "core/pkmsvv_duel.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

#include "core/game.h"
#include "core/pkmsvv_gmax.h"
#include "core/pkmsvv_mega.h"
#include "core/pkmsvv_web_balance.h"
#include "core/power.h"
#include "core/stats.h"

namespace ps {
namespace duel {
namespace {

float cl(float v, float lo, float hi) { return std::fmin(hi, std::fmax(lo, v)); }
double cld(double v, double lo, double hi) { return std::min(hi, std::max(lo, v)); }
float pos(float v, float fallback) { return std::isfinite(v) && v > 0 ? v : fallback; }

bool is_close(int k) {
  return k == K_MELEE || k == K_SPIN || k == K_ORBIT || k == K_AURA || k == K_DASH || k == K_BLITZ || k == K_LEAP || k == K_BOOM || k == K_SCISSOR;
}
bool is_ranged(int k) {
  switch (k) {
    case K_PROJECTILE: case K_BEAM: case K_HOMING: case K_CHAIN: case K_TURRET: case K_METEOR: case K_BOOMERANG: case K_BOUNCE:
    case K_WAVE: case K_CONE: case K_CHARGE: case K_QUAKE: case K_VORTEX: case K_SHOVE: case K_STUN: case K_NOVA: return true;
    default: return false;
  }
}

void shot_geometry(const MoveInst& m, float& speed, float& life, float& r) {
  speed = cl(pos(m.get(MS_SPEED), 200) * 0.82f, 150, 310);
  life = cl(pos(m.get(MS_LIFE), 1.4f), 0.4f, 2.4f);
  r = cl(pos(m.get(MS_SIZE), 7), 5, 12);
}
float melee_radius(const MoveInst& m) { return cl(pos(m.get(MS_RADIUS), 60), 36, 115); }

float reach_of(const MoveInst& m, int fam) {
  if (fam == FM_MELEE) return melee_radius(m) + 18;
  if (fam == FM_BEAM) return cl(pos(m.get(MS_RADIUS), 250), 150, 410);
  if (fam == FM_ZONE) return cl(pos(m.get(MS_RANGE), 280), 180, 390);
  if (fam == FM_BUFF) return 430;
  float speed, life, r;
  shot_geometry(m, speed, life, r);
  return std::fmin(420.0f, speed * life + r);
}
float effective_reach(const KitMove& v, const Player& p) {
  if (v.family == FM_MELEE) return std::fmin(v.reach, melee_radius(v.m) + std::fmax(0.0f, p.r) * 0.6f);
  if (v.family == FM_SHOT || v.family == FM_NOVA) return std::fmin(420.0f, v.reach + std::fmax(0.0f, p.r));
  return v.reach;
}

uint32_t color_of(int type) { return type >= 0 && type < T_COUNT ? kTypeColor[type] : 0xffb7cf; }
constexpr uint32_t kPowerColor[] = {0xffffff, 0xef749f, 0xffe08a, 0x7fe8ff, 0xc282ff, 0xef749f};
constexpr float kPowerTime[] = {0, 12, 0, 30, 30, 12};

float boost_for(const Game& g, int cat) {
  const State& d = g.duel;
  if (d.boost_until <= d.team_clock || d.boost_cat != cat) return 0;
  for (const Enemy& e : g.enemies) if (e.id == d.boost_by) return e.dead || e.hp <= 0 ? 0 : d.boost_amount;
  return 0;
}

// Where you will be in `lead` seconds if you keep walking: one look every 0.16 s, never your buttons.
void aim_point(Game& g, const Player& p, float lead, float& x, float& y) {
  const State& d = g.duel;
  float dx = d.ovx * cl(lead, 0, 0.3f), dy = d.ovy * cl(lead, 0, 0.3f);
  const float n = std::hypot(dx, dy);
  if (n > 45) { dx *= 45 / n; dy *= 45 / n; }
  x = p.x + dx; y = p.y + dy;
  if (!g.world.is_free(x, y, std::fmax(3.0f, p.r * 0.4f), true)) { x = p.x; y = p.y; }
}

Hazard* mark(Game& g, const Enemy& e, float delay, float dmg, int type, int cat, uint32_t color) {
  Hazard* h = hazard_add(g);
  if (!h) return nullptr;
  h->delay = delay; h->dmg = dmg; h->type = int8_t(type); h->cat = int8_t(cat); h->color = color; h->own = e.id;
  return h;
}
void drop_marks(Game& g, int32_t id) {   // only the warnings that have not gone off
  for (int i = g.hazards.n; i-- > 0;) if (g.hazards[i].own == id && !g.hazards[i].hit) g.hazards.remove_ordered(i);
}

void power_equip(Game& g, const Enemy& e, bool allowed) {
  State& d = g.duel;
  d.power = PW_NONE;
  if (!allowed || d.round == 3) return;   // the final keeps its own scripted Mega
  int opt[5], n = 0;
  opt[n++] = PW_DYNAMAX; opt[n++] = PW_ZMOVE; opt[n++] = PW_TERA;
  if (mega_battle_bit_for_dex(e.dex) >= 0) opt[n++] = PW_MEGA;
  if (gmax_index(e.dex) >= 0) opt[n++] = PW_GMAX;
  char id[32];
  std::snprintf(id, sizeof(id), "power:%s:%d", d.round >= 0 ? "champion" : "solo", std::max<int>(0, d.round));
  d.power = int8_t(opt[std::min(n - 1, int(std::floor(hash(e.dex, id) * n)))]);
  d.power_type = e.types[0] >= 0 ? e.types[0] : int8_t(T_NORMAL);
  for (int i = 0; i < d.nkit; ++i)
    if (d.kit[i].own && d.kit[i].family != FM_BUFF) { d.power_type = int8_t(d.kit[i].m.type()); break; }
}

void power_stop(Game& g, Enemy& e) {
  State& d = g.duel;
  if (!d.power_on) return;
  if (d.bonus_hp > 0) {
    const float k = cl(e.hp / std::fmax(1.0f, e.max_hp), 0, 1);
    e.max_hp = std::fmax(1.0f, e.max_hp - d.bonus_hp);
    e.hp = e.dead ? 0 : e.max_hp * k;
    d.bonus_hp = 0;
  }
  if (d.visual) {
    const int8_t dir = e.anim.dir;
    if (e.anim.dex != d.old_sprite) e.anim.init(d.old_sprite, d.old_anim_scale, e.shiny);
    e.anim.scale = d.old_anim_scale; e.anim.dir = dir;
    e.scale = d.old_scale; e.body_h = d.old_body;
    d.visual = false;
  }
  d.power_on = false; d.power_left = 0;
}

void power_visual(Game& g, Enemy& e) {
  State& d = g.duel;
  int sprite = 0;
  if (d.power == PW_MEGA) {
    const int bit = mega_battle_bit_for_dex(e.dex), slot = bit >= 0 ? mega_battle_slot(bit) : -1;
    if (slot >= 0 && kMegas[slot].own_sprite) sprite = kMegas[slot].sprite;
  } else if (d.power == PW_GMAX) sprite = kGmaxSpriteBase + gmax_index(e.dex);
  d.old_sprite = e.anim.dex; d.old_anim_scale = e.anim.scale; d.old_scale = e.scale; d.old_body = e.body_h;
  const float grown = e.anim.scale * (d.power == PW_DYNAMAX || d.power == PW_GMAX ? 1.8f : 1.0f);
  if (sprite) { const int8_t dir = e.anim.dir; e.anim.init(sprite, grown, e.shiny); e.anim.dir = dir; }
  else e.anim.scale = grown;
  e.scale = grown;
  e.body_h = body_height(sprite ? sprite : e.dex, grown);
  d.visual = true;
}

void power_activate(Game& g, Enemy& e) {
  State& d = g.duel;
  if (d.power_on || !fights(g, e)) return;
  if (d.power == PW_MEGA || d.power == PW_DYNAMAX || d.power == PW_GMAX) power_visual(g, e);
  if (d.power == PW_DYNAMAX || d.power == PW_GMAX) { d.bonus_hp = e.max_hp; e.max_hp *= 2; e.hp *= 2; }
  d.power_on = true; d.power_left = kPowerTime[d.power]; d.ring = 0;
  g.fx.ring(e.x, e.y, 12, std::fmax(70.0f, e.r * 4), kPowerColor[d.power], 0.65f, 5);
  char b[96];
  const Mon* m = mon_by_dex(e.dex);
  std::snprintf(b, sizeof(b), "%s · %s", m ? m->name : "", power_name(d.power));
  g.say(b, 1.8f);
}

void begin_cast(Enemy& e, int id, float wind, float after, float ang) {
  BossAI& ai = e.ai;
  ai.cast = int8_t(id); ai.ct = 0; ai.wind = wind; ai.after = after; ai.ang = ang; ai.go = false; ai.fired = false;
}

bool power_try(Game& g, Enemy& e, const Player& p, float dist) {
  State& d = g.duel;
  if (d.power == PW_NONE) return false;
  bool strike = false;
  float wind = 0.85f;
  const char* label = power_name(d.power);
  if (!d.power_used) {
    if (d.power_clock < 9 || (d.casts < 3 && d.power_clock < 15) || dist > 300 || e.hp / e.max_hp > 0.86f) return false;
    if (d.power == PW_ZMOVE) {
      if (dist > 240) return false;
      strike = true; wind = 1.15f; label = kZMoveName[d.power_type];
    }
    d.power_used = true;
  } else if (d.power == PW_GMAX && d.power_on && !d.signature && d.power_left <= 10 && d.power_left >= 1.6f && dist <= 235) {
    strike = true; wind = 1.05f; d.signature = true;
    label = gmax_form(gmax_index(e.dex)).move;
  } else return false;
  float ax, ay;
  aim_point(g, p, 0.20f, ax, ay);
  const uint32_t col = kPowerColor[d.power];
  begin_cast(e, kCastPower, wind, 0.4f, std::atan2(ay - e.y, ax - e.x));
  d.strike = strike;
  if (strike)
    if (Hazard* h = mark(g, e, wind, std::fmin(pos(e.dmg, 1) * 1.75f, pos(p.max_hp, 320) * 0.23f), d.power_type, e.cat, col)) { h->x = ax; h->y = ay; h->r = 76; }
  e.anim.play(A_CHARGE, 1.15f);
  g.fx.ring(e.x, e.y, e.r, e.r * 3, col, wind, 3);
  g.fx.dmg_text(e.x, e.y - e.body_h - 8, label, col, true);
  return true;
}

int pick(Game& g, const Enemy& e, const Player& p, float dist) {
  State& d = g.duel;
  const float hp = cl(e.hp / std::fmax(1.0f, e.max_hp), 0, 1);
  int best = -1;
  double score = -1e30;
  for (int i = 0; i < d.nkit; ++i) {
    const KitMove& v = d.kit[i];
    if (v.ready > 0 || dist > effective_reach(v, p)) continue;
    double value = 0;
    if (v.family == FM_BUFF) {
      if (d.uses >= 2 || d.buff_until > d.clock) continue;
      const int stat = v.m.d().buff;
      if (stat == BS_REGEN) { if (hp > 0.55f) continue; value = 3.2; }
      else if (stat == BS_DEF) { if (hp > 0.75f || e.shield > 0) continue; value = 2.7; }
      else { if (hp < 0.25f || dist > 260) continue; value = 0.85; }
    } else {
      const double mult = type_mult(v.m.type(), p.mon->types);
      value = 1 + std::min(1.2, std::max(-1.5, (mult - 1) * 0.48)) + v.power * 0.34 + (v.own ? 0.35 : 0) +
              (v.family == FM_MELEE && dist < 95 ? 0.8 : 0) + (d.build.style == ST_KEEP_RANGE && v.family != FM_MELEE ? 0.30 : 0);
      if (v.family == FM_NOVA && dist > v.reach * 0.8f) value -= 0.65;
      if (boost_for(g, v.m.cat()) > 0) value += 0.7;
      if (power_mult(d, v.m.type()) > 1.4f) value += 0.8;
      if (d.control_until > d.team_clock && (v.family == FM_SHOT || v.family == FM_BEAM || v.family == FM_ZONE)) value += 0.55;
    }
    value += std::min(1.2, (d.clock - v.last) * 0.07) - (d.last == v.m.def ? 1.2 : 0) + v.rank * 0.12;
    if (value > score) { score = value; best = i; }
  }
  return best;
}

void equip(Game& g, const Enemy& e, const Player& p) {
  State& d = g.duel;
  d.nkit = 0;
  const Profile& b = d.build;
  const int round = std::max<int>(0, d.round);
  const int count = std::min(kMaxKit, std::max(3, b.attacks + b.support + (round >= 2 ? 1 : 0)));
  const double avg = b.nmoves ? b.lvl_sum / b.nmoves : 1;
  const int level = std::min(8, std::max(1, int(std::floor(avg + 0.5)) + (round >= 2 ? 1 : 0)));
  static int16_t ids[kMaxMoves];
  static KitMove pool[kMaxMoves];
  static bool taken[kMaxMoves];
  int n = 0;
  const int total = move_pool_for_dex(e.dex, e.types, ids, kMaxMoves);
  for (int i = 0; i < total; ++i) {
    const MoveDef& def = kMoves[ids[i]];
    const int fam = family(def);
    const bool own = def.type == e.types[0] || def.type == e.types[1];
    if (!fam || (!own && def.type != T_NORMAL)) continue;
    bool dup = false;
    for (int k = 0; k < n; ++k) if (pool[k].m.def == ids[i]) dup = true;
    if (dup) continue;
    KitMove v;
    v.m = move_instance(ids[i], std::min(level, move_max_lvl()));
    v.family = int8_t(fam); v.own = own; v.rank = hash(e.dex, def.id); v.reach = reach_of(v.m, fam);
    taken[n] = false;
    pool[n++] = v;
  }
  int sel[kMaxKit], ns = 0;
  unsigned families = 0;
  enum { ANY_ATTACK, FAR_ATTACK, MELEE_ATTACK, BUFFS };
  auto take = [&](int what) {
    int at = -1;
    double best = -1;
    for (int i = 0; i < n; ++i) {
      const KitMove& v = pool[i];
      if (taken[i] || (what == BUFFS) != (v.family == FM_BUFF)) continue;
      if ((what == FAR_ATTACK && v.family == FM_MELEE) || (what == MELEE_ATTACK && v.family != FM_MELEE)) continue;
      const double s = (v.own ? 3 : 0) + (families >> v.family & 1u ? 0 : 1.8) + v.rank;
      if (s > best) { best = s; at = i; }
    }
    if (at < 0 || ns >= kMaxKit) return false;
    taken[at] = true; families |= 1u << pool[at].family; sel[ns++] = at;
    return true;
  };
  float power[kMaxMoves];
  int attacks = 0;
  for (int i = 0; i < n; ++i) if (pool[i].family != FM_BUFF) power[attacks++] = pool[i].m.get(MS_DMG);
  if (!attacks) return;   // no usable attack: it fights like any boss
  take(ANY_ATTACK);
  if (count > 1) take(FAR_ATTACK);
  if (count > 2) take(MELEE_ATTACK);
  if (count >= 4 && attacks >= 2) take(BUFFS);
  while (ns < count && take(ANY_ATTACK)) {}
  std::sort(power, power + attacks);
  const float median = power[attacks / 2];
  for (int i = 0; i < ns; ++i) {
    KitMove v = pool[sel[i]];
    const float cd = pos(webbal::effective_cd(v.m.kind(), pos(v.m.get(MS_CD), 2), p.cd_mul, v.m.get(MS_DUR)), pos(v.m.get(MS_CD), 2) * p.cd_mul);
    v.cd = v.family == FM_BUFF ? cl(cd + 5, 8, 18) : cl(cd * 1.6f + 1.6f, 2.2f, 9);
    v.power = v.family == FM_BUFF ? 0 : cl(v.m.get(MS_DMG) / std::fmax(1.0f, median), 0.60f, 1.45f);
    v.ready = i * 0.18f;
    d.kit[d.nkit++] = v;
  }
}

float clearance(const Enemy& e, const Projectile& s, float vx, float vy, float horizon, float* when) {
  const float x = s.x - e.x, y = s.y - e.y, dx = s.vx - vx, dy = s.vy - vy, den = dx * dx + dy * dy;
  const float t = den > 0 ? cl(-(x * dx + y * dy) / den, 0, horizon) : 0;
  if (when) *when = t;
  return std::hypot(x + dx * t, y + dy * t) - (std::fmax(0.0f, e.r) + std::fmax(0.0f, s.r) + 5);
}

bool footwork(Game& g, Enemy& e, const Player& p, float spd, float dt, float& vx, float& vy) {
  State& d = g.duel;
  if (dt <= 0) return false;
  d.wait = std::fmax(0.0f, d.wait - dt); d.hold = std::fmax(0.0f, d.hold - dt);
  if (e.ai.cast != BA_NONE || e.stun_t > 0 || e.sleep_t > 0 || e.jump.on) { d.hold = 0; d.has_axis = false; return false; }
  const float speed = std::fmin(spd, std::hypot(vx, vy));
  if (speed <= 0) return false;
  auto safe = [&](float ax, float ay, float seconds) {
    const float travel = speed * seconds;
    const int n = std::max(1, int(std::ceil(travel / 10)));
    for (int i = 1; i <= n; ++i) if (!g.world.is_free(e.x + ax * travel * i / n, e.y + ay * travel * i / n, e.r + 2, false)) return false;
    return true;
  };
  if (d.hold > 0 && d.has_axis) {
    if (safe(d.axis_x, d.axis_y, std::fmin(0.12f, d.hold))) { vx = d.axis_x * speed; vy = d.axis_y * speed; return true; }
    d.hold = 0; d.has_axis = false;
  }
  if (d.wait > 0) return false;
  d.wait = 0.18f;
  struct Threat { const Projectile* s; float horizon, margin, t; };
  Threat th[13];
  int n = 0;
  for (const Projectile& s : g.projectiles) {
    if (!s.friendly || s.orb || s.boom > 0 || s.homing > 0 || s.ghost || s.dmg <= 0) continue;
    bool done = false;
    for (int k = 0; k < s.nhits; ++k) if (s.hits[k] == e.id) done = true;
    if (done) continue;
    const float horizon = std::fmin(0.42f, s.life - s.t);
    if (horizon <= 0.08f || dist2(e.x, e.y, s.x, s.y) > 380.0f * 380.0f || std::hypot(s.vx, s.vy) < 30) continue;
    Threat t{&s, horizon, 0, 0};
    t.margin = clearance(e, s, vx, vy, horizon, &t.t);
    if (t.t < 0.06f || t.margin > 7) continue;
    int at = n;   // the 12 that arrive first
    while (at > 0 && th[at - 1].t > t.t) { th[at] = th[at - 1]; --at; }
    th[at] = t;
    if (n < 12) ++n;
  }
  if (!n) return false;
  float baseline = 1e30f;
  for (int i = 0; i < n; ++i) baseline = std::fmin(baseline, th[i].margin);
  const float dir = std::atan2(vy, vx), away = std::sqrt(dist2(e.x, e.y, p.x, p.y));
  float best = -1e30f, bx = 0, by = 0;
  for (float off : {kPi / 2, -kPi / 2, kPi / 4, -kPi / 4, 3 * kPi / 4, -3 * kPi / 4, kPi}) {
    const float ax = std::cos(dir + off), ay = std::sin(dir + off);
    if (!safe(ax, ay, 0.38f)) continue;
    const float end = std::sqrt(dist2(e.x + ax * speed * 0.38f, e.y + ay * speed * 0.38f, p.x, p.y));
    if (end > std::fmax(330.0f, away + 12)) continue;   // a duel, not a chase
    float c = 1e30f;
    for (int i = 0; i < n; ++i) c = std::fmin(c, clearance(e, *th[i].s, ax * speed, ay * speed, th[i].horizon, nullptr));
    if (c < baseline + 8) continue;
    const float s = std::fmin(50.0f, c) - std::fmax(0.0f, end - away) * 0.16f - std::fabs(off) * 2;
    if (s > best) { best = s; bx = ax; by = ay; }
  }
  if (best <= -1e29f) return false;
  d.axis_x = bx; d.axis_y = by; d.has_axis = true; d.hold = 0.36f; d.wait = 1.05f;
  vx = bx * speed; vy = by * speed;
  return true;
}

bool stage_fight(const Game& g) {
  if (!g.duel.on || g.players[0].dead || g.cfg.champion == kChampSky) return false;
  return g.cfg.champion ? g.champ_stage == CS_FIGHT : g.arena_stage == AR_FIGHT;
}

}  // namespace

const char* power_name(int power) {
  switch (power) {
    case PW_DYNAMAX: return "Dynamax";
    case PW_GMAX: return "Gigantamax";
    case PW_ZMOVE: return "Z-Power";
    case PW_TERA: return "Terastal";
    case PW_MEGA: return "Mega Evolution";
    default: return "";
  }
}

double hash(int dex, const char* id) {
  uint32_t n = uint32_t(dex ? dex : 1) * 997u;
  for (const char* c = id; *c; ++c) n = n * 31u + uint8_t(*c);
  return n / 4294967296.0;
}

int family(const MoveDef& d) {
  switch (d.kind) {
    case K_BUFF: return d.buff == BS_DEF || d.buff == BS_REGEN || d.buff == BS_ATK || d.buff == BS_PATK || d.buff == BS_SATK ? FM_BUFF : FM_NONE;
    case K_PROJECTILE: case K_CONE: return d.v[MS_DMG] > 0 ? FM_SHOT : FM_NONE;
    case K_NOVA: return d.v[MS_DMG] > 0 ? FM_NOVA : FM_NONE;
    case K_BEAM: case K_CHARGE: return d.v[MS_DMG] > 0 ? FM_BEAM : FM_NONE;
    case K_MELEE: case K_SPIN: case K_AURA: return d.v[MS_DMG] > 0 ? FM_MELEE : FM_NONE;
    case K_METEOR: case K_QUAKE: return d.v[MS_DMG] > 0 ? FM_ZONE : FM_NONE;
    default: return FM_NONE;
  }
}

Profile profile(const Player& p) {
  Profile b;
  b.hp = pos(p.max_hp, 320); b.atk = pos(p.base_atk, 1.3f) * pos(p.atk_mul, 1); b.spd = pos(p.base_spd, 112) * pos(p.spd_mul, 1);
  bool melee = false;
  for (int i = 0; i < p.nmoves && i < 8; ++i) {
    const MoveInst& m = p.moves[i];
    if (m.def < 0) continue;
    const MoveDef& def = m.d();
    if (def.only[0] && def.only[0] != p.dex && def.only[1] != p.dex && def.only[2] != p.dex) continue;
    const float cd = cl(pos(webbal::effective_cd(m.kind(), pos(m.get(MS_CD), 2), p.cd_mul, m.get(MS_DUR)), 2), 0.12f, 60);
    const float fit = pos(player_atk_for(p, m), b.atk), dmg = cl(m.get(MS_DMG), 0, 1000000);
    const bool close = is_close(m.kind()), ranged = is_ranged(m.kind());
    const double weight = close ? 0.46 : ranged ? 0.55 : 0.35, count = cld(pos(m.get(MS_COUNT), 1), 1, 3);
    const double hit = std::min(100000.0, double(dmg) * fit / cd * weight * (1 + (count - 1) * 0.22));
    ++b.nmoves; b.lvl_sum += std::max<int>(1, m.lvl);
    if (dmg > 0) {
      ++b.attacks; b.pressure += hit;
      b.duel_pressure += std::min(260000.0, hit * (close ? 1.45 : ranged ? 2.6 : 2.0));
      if (close) b.close += hit; else if (ranged) b.ranged += hit;
    } else ++b.support;
  }
  if (p.nslots > 0) for (int j = 0; j < p.slot_n[p.active_slot]; ++j) if (p.moves[p.slots[p.active_slot][j]].kind() == K_MELEE) melee = true;
  const float taken = p.mon ? (pos(stats_taken(p.mon, CAT_PHYSICAL), 1) + pos(stats_taken(p.mon, CAT_SPECIAL), 1)) / 2 : 1;
  b.mitigation = cl(taken * (1 - cl(player_reduction(p), 0, 0.8f)) * (melee ? 0.75f : 1), 0.12f, 2);
  b.regen = cl(player_regen(p), 0, b.hp);
  b.style = b.close > std::max(1.0, b.pressure) * 0.55 ? ST_KEEP_RANGE : b.ranged > std::max(1.0, b.pressure) * 0.64 ? ST_PRESS : ST_MIXED;
  return b;
}

Stats stats(const Profile& b, const Ratios& q, int champion_round) {
  const bool champ = champion_round >= 0;
  const int r = std::min(4, std::max(0, champion_round));
  static const float kSeconds[5] = {20, 22, 24, 26, 24}, kHit[5] = {0.052f, 0.06f, 0.067f, 0.073f, 0.067f};
  auto ratio = [](float v) { return double(cl(pos(v, 1), 0.9f, 1.25f)); };
  const double seconds = champ ? kSeconds[r] : 20, cap = double(b.hp) * (champ ? 42 : 32), minimum = b.hp * ratio(q.hp);
  Stats s;
  s.hp = float(std::floor(std::max(minimum, std::min(cap, b.duel_pressure * seconds * ratio(q.hp))) + 0.5));
  const double base = std::max(11.0 * b.atk / 1.3, double(b.hp) * (champ ? kHit[r] : 0.06f) / b.mitigation + std::min(b.hp * 0.04, b.regen * 1.2));
  const double ceiling = double(b.hp) * (champ && r == 3 ? 0.13 : 0.20);
  s.dmg = float(std::floor(std::max(1.0, std::min(ceiling, base * ratio(q.dmg))) * 100 + 0.5) / 100);
  s.spd = float(std::floor(cld(b.spd * ratio(q.spd), 35, 420) + 0.5));
  s.tempo = float(cld(1 - b.attacks * 0.022 - b.support * 0.012 - std::min(0.10, b.pressure / std::max(1.0f, b.hp) * 0.22) - (champ ? r * 0.025 : 0), 0.68, 1));
  s.shot_cd = std::fmax(0.9f, 2.5f * s.tempo);
  return s;
}

void preserve(Player& p, const Mon& before, bool swapped) {
  if (swapped && p.mon) {
    const float hp = pos(p.max_hp, 320), atk = pos(p.base_atk, 1.3f), spd = pos(p.base_spd, 112);
    p.max_hp = std::fmax(1.0f, pos(p.mon->hp, hp) + std::fmax(0.0f, hp - pos(before.hp, hp)));
    p.base_atk = pos(p.mon->atk, atk) * atk / pos(before.atk, atk);
    p.base_spd = pos(p.mon->spd, spd) * spd / pos(before.spd, spd);
  }
  p.hp = p.max_hp;
  p.invuln = 2;
}

void begin(Game& g, Enemy& e, const Profile& b, const Stats& s, int champion_round, bool powers) {
  State& d = g.duel;
  const Player& p = g.players[0];
  const Helper h0 = d.help[0], h1 = d.help[1];   // (the helpers may already be on the field)
  const int8_t nh = d.nhelp;
  d = State();
  d.help[0] = h0; d.help[1] = h1; d.nhelp = nh;
  d.on = true; d.rival = e.id; d.round = int8_t(champion_round); d.build = b; d.st = s;
  d.ox = p.x; d.oy = p.y;
  equip(g, e, p);
  if (d.nkit) power_equip(g, e, powers);
}

void helpers(Game& g, Enemy& champion) {
  State& d = g.duel;
  const Player& p = g.players[0];
  static const int16_t kDex[6] = {172, 173, 174, 360, 440, 447};
  int left[6], n = 0;
  for (int i = 0; i < 6; ++i) if (mon_by_dex(kDex[i])) left[n++] = kDex[i];
  const int want = std::min(n, d.round == 0 ? (g.champ_rng.next() < 0.5f ? 1 : 2) : 2);
  const int32_t boss = champion.id;
  const float cx = champion.x, cy = champion.y, cdmg = champion.dmg;
  d.nhelp = 0;
  for (int i = 0; i < want; ++i) {
    const int at = std::min(n - 1, int(g.champ_rng.next() * n)), dex = left[at];
    for (int k = at; k + 1 < n; ++k) left[k] = left[k + 1];
    --n;
    EnemyDef def;
    def.dex = int16_t(dex); def.behavior = BH_CHASE; def.guard = true; def.xp = 0;   // (guard: allowed in every region)
    def.hp = std::fmax(15.0f, float(jsround(std::fmax(1.0f, p.max_hp) * 0.22f)));
    def.spd = std::fmax(50.0f, float(jsround(p.base_spd * 0.90f)));
    def.dmg = std::fmax(0.1f, float(jsround(cdmg * 0.23f * 100)) / 100);
    Enemy* e = enemy_spawn(g, def, cx + (i == 0 ? -65.0f : 65.0f), cy + 64, Scale3());
    if (!e) break;
    e->max_hp = e->hp = def.hp; e->dmg = def.dmg; e->spd = def.spd; e->xp = 0;
    Helper& h = d.help[d.nhelp++];
    h = Helper();
    h.id = e->id;
    h.role = dex == 440 ? SP_HEAL : dex == 173 ? SP_SLOW : dex == 174 ? SP_SLEEP : dex == 447 ? SP_PHYSICAL : dex == 360 ? SP_SPECIAL : SP_ATTACK;
  }
  (void)boss;
}

void stop(Game& g) { g.duel = State(); }

void transition(Game& g, Enemy& e) {
  State& d = g.duel;
  if (!d.on) return;
  if (e.ai.cast == kCastSkill && !e.ai.fired) ++d.interrupted;
  e.ai.cast = BA_NONE;
  e.ai.cd = std::fmax(0.85f, e.ai.cd);
  for (int i = 0; i < d.nhelp; ++i) d.help[i].pending = false;
  d.control_until = 0;
}

bool fights(const Game& g, const Enemy& e) { return g.duel.on && e.id == g.duel.rival && !e.dead && e.hp > 0 && stage_fight(g); }
int helper_of(const Game& g, const Enemy& e) {
  if (g.duel.on) for (int i = 0; i < g.duel.nhelp; ++i) if (g.duel.help[i].id == e.id) return i;
  return -1;
}
bool frozen(const Game& g, const Enemy& e) { return g.cfg.champion && g.champ_stage == CS_MEGA && (e.id == g.champ_target || helper_of(g, e) >= 0); }

void before_status(Game& g, Enemy& e, float dt) {
  State& d = g.duel;
  if (!d.on || e.id != d.rival) return;
  const bool alive = fights(g, e);
  if ((e.ai.cast == kCastSkill || e.ai.cast == kCastPower) && (!alive || e.stun_t > 0 || e.sleep_t > 0)) {
    if (e.ai.cast == kCastSkill && !e.ai.fired) ++d.interrupted;
    e.ai.cast = BA_NONE;
    e.ai.cd = std::fmax(0.85f, e.ai.cd);
    drop_marks(g, e.id);
  }
  if (d.power == PW_NONE) return;
  if (!alive) { power_stop(g, e); return; }
  const float t = cl(dt, 0, 0.25f);
  d.power_clock += t;
  if (!d.power_on) return;
  d.power_left = std::fmax(0.0f, d.power_left - t);
  if (d.power_left <= 1e-6f) { power_stop(g, e); return; }
  d.ring -= t;
  if (d.ring <= 0) { d.ring = 1.2f; g.fx.ring(e.x, e.y, e.r, e.r * 2.6f, kPowerColor[d.power], 0.45f, 3); }
}

void skill_clock(Game& g, float dt) {
  State& d = g.duel;
  const Player& p = g.players[0];
  const float t = cl(dt, 0, 0.25f);
  d.clock += t;
  for (int i = 0; i < d.nkit; ++i) d.kit[i].ready = std::fmax(0.0f, d.kit[i].ready - t);
  d.ot += t;
  if (d.ot < 0.16f) return;
  float vx = (p.x - d.ox) / d.ot, vy = (p.y - d.oy) / d.ot;
  const float speed = std::hypot(vx, vy), limit = cl(pos(p.base_spd * p.spd_mul, 150), 40, 420);
  if (speed > limit) { vx *= limit / speed; vy *= limit / speed; }
  d.ovx = d.ovx * 0.35f + vx * 0.65f; d.ovy = d.ovy * 0.35f + vy * 0.65f;
  d.ox = p.x; d.oy = p.y; d.ot = 0;
}

void plan(Game& g, Enemy& e, float dt) {
  State& d = g.duel;
  BossAI& ai = e.ai;
  if (ai.cast != BA_NONE || e.jump.on || e.stun_t > 0 || e.sleep_t > 0) return;
  d.plan_left -= std::fmax(0.0f, dt);
  if (d.plan_left > 0) return;
  if (d.build.style == ST_KEEP_RANGE) {   // keeps away from a close fighter, but always leaves windows to come back in
    ai.far_like = 0.60f; ai.far = d.plan_far;
    d.plan_left = ai.far ? 3.6f : 2.4f; d.plan_far = !ai.far;
    ai.mode_t = d.plan_left + 0.2f;
  } else if (d.build.style == ST_PRESS) {
    ai.far_like = 0.2f; ai.far = false; d.plan_left = 2.8f; ai.mode_t = 3;
  } else d.plan_left = 2.8f;
}

float power_mult(const State& d, int type) {
  if (!d.power_on) return 1;
  if (d.power == PW_MEGA) return 1.3f;
  if (d.power == PW_DYNAMAX || d.power == PW_GMAX) return 1.4f;
  return d.power == PW_TERA && d.power_type == type ? 1.8f : 1;
}

bool start(Game& g, Enemy& e, float dist) {
  State& d = g.duel;
  if (!d.nkit) return false;
  const Player& p = g.players[0];
  if (power_try(g, e, p, dist)) return true;
  const int at = pick(g, e, p, dist);
  if (at < 0) return true;
  KitMove& v = d.kit[at];
  const MoveInst& m = v.m;
  const int f = v.family;
  const uint32_t col = color_of(m.type());
  float ax, ay;
  aim_point(g, p, f == FM_ZONE ? 0.27f : 0.20f, ax, ay);
  const float ang = std::atan2(ay - e.y, ax - e.x);
  const float wind = f == FM_BUFF ? 0.72f : f == FM_BEAM ? cl(pos(m.get(MS_CHARGE), 0.85f), 0.8f, 1.25f) : f == FM_ZONE ? 0.95f : f == FM_MELEE ? 0.68f : 0.62f;
  begin_cast(e, kCastSkill, wind, 0.3f, ang);
  d.cur = int8_t(at); v.ready = v.cd; v.last = d.clock; d.last = m.def; ++d.casts;
  float damage = pos(e.dmg, 1) * v.power;
  if (d.buff_until > d.clock && (d.buff_stat == BS_ATK || d.buff_stat == (m.cat() == CAT_PHYSICAL ? BS_PATK : BS_SATK))) damage *= 1 + d.buff_amount;
  const float power = power_mult(d, m.type());
  damage = std::fmin(damage * (1 + boost_for(g, m.cat())) * power, pos(e.dmg, 1) * (power > 1 ? 1.95f : 1.5f));
  d.cast_dmg = damage;
  if (f == FM_BEAM || f == FM_MELEE || f == FM_ZONE)
    if (Hazard* h = mark(g, e, wind, damage, m.type(), m.cat(), col)) {
      h->x = f == FM_ZONE ? ax : e.x; h->y = f == FM_ZONE ? ay : e.y;
      if (f == FM_BEAM) { h->beam = true; h->angle = ang; h->len = v.reach; h->w = cl(pos(m.get(MS_WIDTH), 26), 20, 55); }
      else h->r = f == FM_MELEE ? melee_radius(m) : cl(pos(m.get(MS_RADIUS), 48), 32, 85);
    }
  e.anim.play(A_CHARGE, 1.2f);
  g.fx.ring(e.x, e.y, e.r, e.r * 2.2f, col, wind, 2);
  g.fx.dmg_text(e.x, e.y - e.body_h - 8, m.d().name, col, true);
  return true;
}

bool cast(Game& g, Enemy& e, float dt) {
  State& d = g.duel;
  BossAI& ai = e.ai;
  if (!fights(g, e)) { ai.cast = BA_NONE; return false; }
  ai.ct += std::fmax(0.0f, dt);
  if (ai.ct >= ai.wind && !ai.fired) {
    ai.fired = true;
    if (ai.cast == kCastPower) {
      if (d.strike) e.anim.play(A_ATTACK, 1.2f); else power_activate(g, e);
    } else {
      const KitMove& v = d.kit[d.cur];
      const MoveInst& m = v.m;
      ++d.resolved;
      if (v.family == FM_SHOT || v.family == FM_NOVA) {
        const bool nova = v.family == FM_NOVA;
        const int n = nova ? int(cl(std::floor(pos(m.get(MS_COUNT), 8) + 0.5f), 6, 12)) : int(cl(std::floor(pos(m.get(MS_COUNT), 1) + 0.5f), 1, 5));
        const float spread = nova ? 2 * kPi * (n - 1) / n : cl(pos(m.get(MS_SPREAD), pos(m.get(MS_ARC), 0.5f)), 0.16f, 1.15f);
        float speed, life, r;
        shot_geometry(m, speed, life, r);
        for (int i = 0; i < n; ++i) {
          const float a = ai.ang + (n == 1 ? 0 : (float(i) / (n - 1) - 0.5f) * spread);
          Projectile* s = proj_spawn(g);
          if (!s) break;
          s->x = e.x; s->y = e.y; s->vx = std::cos(a) * speed; s->vy = std::sin(a) * speed;
          s->r = r; s->life = life; s->dmg = d.cast_dmg; s->friendly = false; s->color = color_of(m.type());
          s->mtype = int8_t(m.type()); s->mcat = int8_t(m.cat());
          const int look = m.type() >= 0 ? m.type() : int(T_NORMAL);
          s->has_vis = true; s->vis_proj = kTypeShape[look]; s->vis_pal = int8_t(look);
        }
        e.anim.play(A_SHOOT, 1.3f);
      } else if (v.family == FM_BUFF) {
        ++d.uses;
        const int stat = m.d().buff;
        if (stat == BS_REGEN) {
          e.hp += std::fmin(e.max_hp * 0.04f, std::fmax(0.0f, e.max_hp - e.hp));
          g.fx.ring(e.x, e.y, 12, 48, 0x70e9a3, 0.45f, 3);
        } else if (stat == BS_DEF) {
          e.shield = std::fmin(e.max_hp * 0.035f, std::fmax(0.0f, e.rd * 0.30f)); e.shield_t = 4;
          g.fx.ring(e.x, e.y, 12, 48, 0x91dcff, 0.45f, 3);
        } else {
          d.buff_stat = int8_t(stat); d.buff_amount = cl(pos(m.get(MS_AMOUNT), 0.10f), 0.08f, 0.22f);
          d.buff_until = d.clock + std::fmin(6.0f, pos(m.get(MS_DUR), 5));
          g.fx.ring(e.x, e.y, 12, 48, 0xffc668, 0.45f, 3);
        }
      } else e.anim.play(A_ATTACK, 1.2f);
    }
  }
  return ai.ct >= ai.wind + ai.after;
}

float recovery(const Game& g, const Enemy& e, float cd) { return fights(g, e) ? std::fmax(0.85f, cd * g.duel.st.tempo) : cd; }

bool steer(Game& g, Enemy& e, float spd, float dt, float& vx, float& vy) {
  const State& d = g.duel;
  const Player& p = g.players[0];
  if (d.build.style == ST_KEEP_RANGE && e.ai.far && e.ai.cast == BA_NONE && !e.jump.on && spd > 0 &&
      vx * (e.x - p.x) + vy * (e.y - p.y) > 0) {   // walking away from you: never at full speed
    const float speed = std::hypot(vx, vy), cap = spd * 0.70f;
    if (speed > cap) { vx *= cap / speed; vy *= cap / speed; }
  }
  return footwork(g, e, p, spd, dt, vx, vy);
}

bool helper_steer(Game& g, Enemy& e, float spd, float dt, float& vx, float& vy) {
  const int at = helper_of(g, e);
  if (at < 0) return false;
  const State& d = g.duel;
  const Player& p = g.players[0];
  const Enemy* c = g.enemy_by_id(d.rival);
  vx = vy = 0;
  if (!c || !fights(g, *c) || d.help[at].pending || !(spd > 0)) return true;
  const float a = std::atan2(p.y - c->y, p.x - c->x), side = e.dex % 2 ? 1.0f : -1.0f;
  float x, y;
  switch (d.help[at].role) {
    case SP_HEAL: x = c->x + std::cos(a + kPi) * 100; y = c->y + std::sin(a + kPi) * 100; break;
    case SP_PHYSICAL: case SP_SPECIAL: x = c->x + std::cos(a + side * 2.05f) * 78; y = c->y + std::sin(a + side * 2.05f) * 78; break;
    case SP_SLOW: case SP_SLEEP: x = p.x + std::cos(a + side * 1.35f) * 142; y = p.y + std::sin(a + side * 1.35f) * 142; break;
    default: x = p.x + std::cos(a + side * 0.95f) * 20; y = p.y + std::sin(a + side * 0.95f) * 20; break;
  }
  const float dx = x - e.x, dy = y - e.y, dd = std::hypot(dx, dy);
  if (dd < 18) return true;
  const float speed = std::fmin(spd, dd / std::fmax(0.08f, dt)), ang = std::atan2(dy, dx), travel = std::fmin(dd, speed * 0.18f);
  for (float off : {0.0f, side * 0.65f, -side * 0.65f, side * 1.25f, -side * 1.25f}) {
    const float ax = std::cos(ang + off), ay = std::sin(ang + off);
    if (g.world.is_free(e.x + ax * travel * 0.5f, e.y + ay * travel * 0.5f, e.r + 2, e.flying) &&
        g.world.is_free(e.x + ax * travel, e.y + ay * travel, e.r + 2, e.flying)) { vx = ax * speed; vy = ay * speed; return true; }
  }
  return true;
}

void tick(Game& g, float dt) {
  State& d = g.duel;
  if (!d.on || !d.nhelp) return;
  Enemy* c = g.enemy_by_id(d.rival);
  if (!c || !fights(g, *c)) return;
  const Player& p = g.players[0];
  d.team_clock += std::fmax(0.0f, dt);
  bool pending = false;
  for (int i = 0; i < d.nhelp; ++i) {
    Helper& h = d.help[i];
    if (!h.pending) continue;
    const Enemy* e = g.enemy_by_id(h.id);
    if (!e || e->dead || e->stun_t > 0 || e->sleep_t > 0) { h.pending = false; drop_marks(g, h.id); }
    else if (h.until <= d.team_clock) h.pending = false;
    pending = pending || h.pending;
  }
  for (int i = 0; i < d.nhelp; ++i) {
    Helper& h = d.help[i];
    Enemy* e = g.enemy_by_id(h.id);
    if (!e || e->dead || e->hp <= 0) continue;
    h.clock += std::fmax(0.0f, dt);
    if (e->stun_t > 0 || e->sleep_t > 0 || h.ready > h.clock || h.uses >= 2) continue;
    if (h.role == SP_HEAL) {
      if (h.clock < 12 || dist2(e->x, e->y, c->x, c->y) > 170.0f * 170.0f || c->hp >= c->max_hp * 0.80f) continue;
      c->hp = std::fmin(c->max_hp, c->hp + std::fmax(1.0f, float(jsround(c->max_hp * 0.035f))));
      h.ready = h.clock + 12; ++h.uses;
      g.fx.ring(c->x, c->y, 12, 48, 0x70e9a3, 0.45f, 3);
      g.fx.dmg_text(e->x, e->y - e->body_h, "Hồi phục", 0x70e9a3, true);
    } else if (h.role == SP_PHYSICAL || h.role == SP_SPECIAL) {
      if (h.clock < 5 || dist2(e->x, e->y, c->x, c->y) > 155.0f * 155.0f || d.boost_until > d.team_clock) continue;
      d.boost_cat = int8_t(h.role == SP_PHYSICAL ? CAT_PHYSICAL : CAT_SPECIAL);
      d.boost_amount = 0.12f; d.boost_by = e->id; d.boost_until = d.team_clock + 5;
      h.ready = h.clock + 12; ++h.uses;
      g.fx.ring(c->x, c->y, 12, 50, 0xffd080, 0.45f, 3);
      g.fx.dmg_text(e->x, e->y - e->body_h, h.role == SP_PHYSICAL ? "Cường hóa vật lý" : "Cường hóa đặc công", 0xffd080, true);
    } else if (h.role == SP_SLOW || h.role == SP_SLEEP) {
      if (h.clock < 4 || pending || d.control_ready > d.team_clock || dist2(e->x, e->y, p.x, p.y) > 230.0f * 230.0f) continue;
      const bool slow = h.role == SP_SLOW;
      const uint32_t col = slow ? 0x91dcff : 0xd6b4ff;
      Hazard* z = mark(g, *e, 0.85f, std::fmax(1.0f, e->dmg * 0.65f), e->types[0] >= 0 ? e->types[0] : int(T_NORMAL), e->cat, col);
      if (!z) continue;
      z->x = p.x; z->y = p.y; z->r = 40;
      h.pending = pending = true; h.until = d.team_clock + 1.85f; h.slow = slow ? 1.4f : 0.9f;
      h.ready = h.clock + 9; ++h.uses;
      d.control_ready = d.team_clock + 5;
      g.fx.ring(e->x, e->y, 8, 28, col, 0.85f, 2);
      g.fx.dmg_text(e->x, e->y - e->body_h, slow ? "Làm chậm" : "Ru ngủ · Chậm", col, true);
    }
  }
}

void hazard_hit(Game& g, const Hazard& h, Player& p, float hp_before) {
  State& d = g.duel;
  if (!d.on || p.dead || !(p.hp < hp_before)) return;
  for (int i = 0; i < d.nhelp; ++i) {
    Helper& s = d.help[i];
    if (s.id != h.own || !s.pending) continue;
    s.pending = false;
    d.control_until = d.team_clock + 1.4f;
    p.slow_t = std::fmax(p.slow_t, s.slow);
  }
}

}  // namespace duel
}  // namespace ps
