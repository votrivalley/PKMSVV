#include "core/pkmsvv_gmax.h"

#include <algorithm>
#include <cmath>

#include "core/game.h"
#include "core/pkmsvv_gmax_data.h"

namespace ps {

static_assert(sizeof(kGmaxForms) / sizeof(kGmaxForms[0]) == kGmaxCount, "32 Gigantamax forms");

const GmaxForm& gmax_form(int i) { return kGmaxForms[i < 0 ? 0 : i >= kGmaxCount ? kGmaxCount - 1 : i]; }
int gmax_index(int dex) {
  for (int i = 0; i < kGmaxCount; ++i) if (kGmaxForms[i].dex == dex) return i;
  return -1;
}
const SpriteMeta* gmax_sprite_meta(int sprite) { return gmax_is_sprite(sprite) ? &kGmaxForms[sprite - kGmaxSpriteBase].sprite : nullptr; }
const AnimMeta* gmax_shiny_meta(int sprite, int anim) {
  const SpriteMeta* m = gmax_sprite_meta(sprite);
  if (!m || m->shiny_alt < 0) return nullptr;
  const AnimMeta& a = kGmaxShinyAlt[m->shiny_alt].a[anim];
  return a.n > 0 ? &a : nullptr;
}
uint8_t anim_dur(int i) { return i >= kGmaxDurBase ? kGmaxAnimDur[i - kGmaxDurBase] : kAnimDur[i]; }

void gmax_begin(Player& p) {
  p.gmax_t = 0;
  p.gmax_next = 3;
  p.gmax_shield = p.gmax_shield_until = 0;
}
void gmax_end(Player& p) { p.gmax_next = 99; p.gmax_shield = 0; }

static void pulse(Game& g, Player& p, const GmaxForm& f) {
  const uint32_t col = kTypeColor[f.type];
  g.fx.ring(p.x, p.y, 10, f.radius, col, 0.55f, 6);
  g.fx.burst(p.x, p.y - p.body_h * 0.5f, col, 18, 145);
  // the six nearest enemies whose centre is inside the radius
  Enemy* list[kMaxEnemies];
  const int n = g.query_circle(p.x, p.y, f.radius, list, kMaxEnemies);
  struct Near { float d; int32_t id; };
  static Near near[kMaxEnemies];
  int m = 0;
  for (int i = 0; i < n; ++i) {
    const Enemy& e = *list[i];
    if (e.dead || e.arceus || e.judge) continue;
    const float d = std::hypot(e.x - p.x, e.y - p.y);
    if (d <= f.radius) near[m++] = Near{d, e.id};
  }
  std::sort(near, near + m, [](const Near& a, const Near& b) { return a.d != b.d ? a.d < b.d : a.id < b.id; });
  const float power = 60 * player_atk(p) * f.damage * (1 + clamp(float(p.level), 0.0f, 100.0f) * 0.04f);
  int chain = 0;
  for (int i = 0; i < m && i < 6; ++i) {
    Enemy* e = g.enemy_by_id(near[i].id);
    if (!e || e->dead) continue;
    const bool heavy = e->boss || e->legend || e->eterna || e->ecore;
    const float mult = type_mult(f.type, e->types);
    if (!(mult > 0)) continue;
    const float dmg = power * mult * (heavy ? 0.5f : 1.0f) * (f.effect == GX_CHAIN ? std::fmax(0.45f, 1 - 0.12f * float(chain++)) : 1.0f);
    const float before = e->hp;
    enemy_hurt(g, *e, dmg, col, e->x - p.x, e->y - p.y, 0, type_label(mult));
    p.dmg_dealt += clamp(before - e->hp, 0.0f, before);
    if (e->dead) continue;
    switch (f.effect) {
      case GX_BURN: enemy_apply_burn(*e, heavy ? 1 : f.param); break;
      case GX_POISON: enemy_apply_poison(*e, heavy ? 1 : f.param); break;
      case GX_SLOW: enemy_apply_slow(*e, heavy ? std::fmin(0.15f, f.param) : f.param, heavy ? 0.45f : 1.35f); break;
      case GX_STUN: enemy_apply_stun(*e, heavy ? std::fmin(0.12f, f.param) : f.param); break;
      case GX_PULL:
        if (!heavy) {
          const float dx = p.x - e->x, dy = p.y - e->y, dist = std::fmax(1.0f, std::hypot(dx, dy));
          e->kx = clamp(e->kx + dx / dist * f.param, -350.0f, 350.0f);
          e->ky = clamp(e->ky + dy / dist * f.param, -350.0f, 350.0f);
        }
        break;
      case GX_CHAIN: g.fx.ring(e->x, e->y, 5, 30, col, 0.25f, 3); break;
      case GX_COIN: g.fx.burst(e->x, e->y, 0xffd23f, 6, 80); break;   // (the Web pays no coins for Gold Rush either)
      default: break;
    }
  }
  if (f.effect == GX_HEAL) player_heal(g, p, p.max_hp * f.param);
  if (f.effect == GX_SHIELD) { p.gmax_shield = f.param; p.gmax_shield_until = std::fmin(12.0f, p.gmax_t + 2); }
}

void gmax_tick(Game& g, Player& p, float dt) {
  const int i = gmax_index(p.dex);
  if (i < 0 || p.dead || (g.rift.arena && !g.cfg.raid)) { gmax_end(p); return; }   // (no waves inside a rift, as in the Web)
  p.gmax_t = std::fmin(12.0f, p.gmax_t + dt);
  if (p.gmax_t >= p.gmax_shield_until) p.gmax_shield = 0;
  if (p.gmax_t + 1e-3f < p.gmax_next || p.gmax_next > 12) return;
  p.gmax_next += 3;
  pulse(g, p, kGmaxForms[i]);
}

}  // namespace ps
