// Sub-pages of the main menu, laid out like the Web: Pokémon (PokéBox, Pokédex, upgrades), Research Lab (its machines),
// Recruitment (Pokémon or Special Powers), and the Team upgrades, Eggs & Supports and Berry pages.
#include <algorithm>
#include <cstdio>
#include <cstring>

#include "platform/3ds/app.h"
#include "platform/3ds/app_ui.h"
#include "platform/3ds/audio3ds.h"
#include "platform/3ds/hw3ds.h"
#include "core/pkmsvv_csicons.h"
#include "core/gacha.h"
#include "core/orbs.h"
#include "core/game.h"
#include "core/pkmsvv_team.h"

namespace ps {

namespace {
enum { H_POKEMON = 1, H_LAB, H_RECRUIT, H_UPGRADE, H_TEAM, H_SUPPORT, H_BERRY, H_RANK, H_KNOW };
struct Item { const char* name; const char* note; int icon; };
const Item kPokemon[] = {{"PokéBox", "Pokémon đang có", CSI_EGG}, {"Pokédex", "Tra cứu mọi loài", CSI_LAB}, {"Nâng cấp", "Từng con, toàn đội, Chuyển Sinh", CSI_TROPHY}};
const Item kLab[] = {{"Phục nguyên", "Hóa thạch", CSI_FOSSIL}, {"Ấp trứng & hỗ trợ", "Pokémon hỗ trợ", CSI_EGG},
                     {"Sức mạnh đặc biệt", "Đá Mega", CSI_MEGA}, {"Berry", "Cẩm nang", CSI_BERRY},
                     {"Bạn đồng hành", "Pippi · Lulu", CSI_PIPPI}, {"Nâng cấp toàn đội", "Mọi Pokémon", CSI_TROPHY},
                     {"Kiến thức", "Các loại Orb", CSI_LAB}};
const Item kRecruit[] = {{"Chiêu mộ Pokémon", "Vé quay", CSI_EGG}, {"Chiêu mộ Sức mạnh đặc biệt", "Điểm Arena", CSI_MEGA}};
const Item kUpgrade[] = {{"Từng Pokémon", "Bằng xu", CSI_EGG}, {"Toàn đội", "Mọi Pokémon, bằng xu", CSI_TROPHY}, {"Nâng Rank", "Bằng bản trùng trong PokéBox", CSI_EGG}, {"Chuyển Sinh", "Cần Rank 5, sau Chương 10", CSI_LAB}};

const Item* items_of(int hub, int& n) {
  if (hub == H_POKEMON) { n = 3; return kPokemon; }
  if (hub == H_LAB) { n = 7; return kLab; }
  if (hub == H_RECRUIT) { n = 2; return kRecruit; }
  n = 4; return kUpgrade;
}
// the Lab's six machines sit in two columns, the short lists in one
void item_box(int hub, int i, float& x, float& y, float& w, float& h) {
  if (hub == H_LAB) { x = 6 + (i % 2) * 156.0f; y = 40 + (i / 2) * 43.0f; w = 152; h = 40; }
  else if (hub == H_UPGRADE) { x = 20; y = 40 + i * 43.0f; w = 280; h = 39; }
  else { x = 20; y = 50 + i * 52.0f; w = 280; h = 46; }
}
// species with a Rank or with spare copies, in Pokédex order
int rank_list(const rank::Ranks& r, int16_t* out) {
  int n = 0;
  for (int d = 1; d < rank::kSlots; ++d)
    if (r.level[d] || r.copies[d]) out[n++] = int16_t(d);
  return n;
}
int16_t g_rank_rows[rank::kSlots];
}  // namespace

void App::dex_open_load() {
  if (!dexgate::load(dir_, dex_open_)) {
    int owned = 0;
    for (int d = 1; d <= kMaxDex; ++d) owned += s_->owns(d) ? 1 : 0;
    if (owned > 5 || s_->stats.runs > 0)   // a save from before the gate keeps what it has
      for (int d = 1; d <= kMaxDex; ++d) if (s_->owns(d) || s_->owns_shiny(d)) dexgate::add(dex_open_, d);
    dexgate::save(dir_, dex_open_);
  }
  gacha_open_dex = dex_open_.bits;
}

// Collects what the current run has beaten; writes the file between action (not during play).
void App::dex_tick() {
  if (!g_) return;
  dexgate::Set run;
  std::memcpy(run.bits, g_->defeated, dexgate::kBytes);
  const Player& p = g_->players[0];
  if (g_->nplayers == 1 && p.start_dex && p.dex != p.start_dex) dexgate::add(run, p.dex);
  if (dexgate::merge(dex_open_, run)) dex_dirty_ = true;
  if (dex_dirty_ && g_->state != ST_PLAYING) { dexgate::save(dir_, dex_open_); dex_dirty_ = false; }
}

void App::open_hub(int hub) { hub_ = hub; hub_cur_ = 0; }

void App::in_hub(const UiIn& in) {
  if (in.down & KEY_B) {
    audio::play("select");
    if (hub_ == H_TEAM) { hub_ = hub_back_; hub_cur_ = 0; }
    else if (hub_ == H_UPGRADE) open_hub(H_POKEMON);
    else if (hub_ == H_RANK) open_hub(H_UPGRADE);
    else if (hub_ == H_SUPPORT || hub_ == H_BERRY || hub_ == H_KNOW) open_hub(H_LAB);
    else { cur_ = hub_ == H_LAB ? 2 : hub_ == H_RECRUIT ? 5 : 0; hub_ = 0; }
    return;
  }
  if (hub_ == H_SUPPORT || hub_ == H_BERRY || hub_ == H_KNOW) return;
  if (hub_ == H_RANK) {
    const int n = rank_list(ranks_, g_rank_rows);
    if (!n) return;
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + n - 1) % n;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % n;
    if (!(in.down & KEY_A)) return;
    const int dex = g_rank_rows[std::min(hub_cur_, n - 1)];
    if (box_ && box::auto_rank(ranks_, *box_, dex) > 0) { rank_save(); box_save(); audio::play("confirm"); }
    else audio::play("back");
    return;
  }
  if (hub_ == H_TEAM) {
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + team::COUNT - 1) % team::COUNT;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % team::COUNT;
    bool act = (in.down & KEY_A) != 0;
    for (int i = 0; i < team::COUNT; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 40 + i * 17.0f, 308, 16)) { if (hub_cur_ == i) act = true; hub_cur_ = i; }
    if (!act) return;
    int64_t coins = s_->coins;
    if (team::buy(team_, coins, hub_cur_)) {
      s_->coins = decltype(s_->coins)(coins);
      team::save(dir_, team_);
      save_now();
      audio::play("confirm");
    } else audio::play("back");
    return;
  }
  int n = 0;
  items_of(hub_, n);
  const int step = hub_ == H_LAB ? 2 : 1;
  if (in.rep & KEY_DUP) hub_cur_ = hub_cur_ >= step ? hub_cur_ - step : n - 1;
  if (in.rep & KEY_DDOWN) hub_cur_ = hub_cur_ + step < n ? hub_cur_ + step : (hub_cur_ + 1 < n ? n - 1 : 0);
  if (hub_ == H_LAB && (in.rep & (KEY_DLEFT | KEY_DRIGHT)) && (hub_cur_ ^ 1) < n) hub_cur_ ^= 1;
  int pick = -1;
  for (int i = 0; i < n; ++i) {
    float x, y, w, h;
    item_box(hub_, i, x, y, w, h);
    if (in_rect(&in, x, y, w, h)) pick = hub_cur_ = i;
  }
  if (in.down & KEY_A) pick = hub_cur_;
  if (pick < 0) return;
  audio::play("select");
  switch (hub_) {
    case H_POKEMON:
      if (pick == 2) open_hub(H_UPGRADE);
      else { filter_ = pick == 0 ? 1 : 0; go(SC_DEX); }
      break;
    case H_LAB:
      if (pick == 0) go(SC_PKM_LAB);
      else if (pick == 1) open_hub(H_SUPPORT);
      else if (pick == 2) { mega_from_lab_ = true; go(SC_PKM_MEGA); }
      else if (pick == 3) open_hub(H_BERRY);
      else if (pick == 4) { go(SC_PKM_LULU); cur_ = lulu_.pick + 1; }
      else if (pick == 5) { hub_back_ = H_LAB; open_hub(H_TEAM); }
      else open_hub(H_KNOW);
      break;
    case H_RECRUIT:
      if (pick == 1) { mega_from_lab_ = true; go(SC_PKM_MEGA); }
      else {
        if (hw3ds::on() && !spooky_seen_) { spooky_seen_ = true; bgen_ = kGachaSpooky; }
        open_gacha(false);
      }
      break;
    case H_UPGRADE:
      if (pick == 0) go(SC_UPGRADES);
      else if (pick == 1) { hub_back_ = H_UPGRADE; open_hub(H_TEAM); }
      else if (pick == 2) { box_open(); open_hub(H_RANK); }
      else { prestige_build_list(); go(SC_PKM_PRESTIGE); }
      break;
  }
}

void App::bottom_hub() {
  char b[128];
  if (hub_ == H_TEAM) {
    std::snprintf(b, sizeof(b), "Toàn đội · %lld xu", static_cast<long long>(s_->coins));
    r_->text_fit(b, 160, 24, 300, 0.40f, C_GOLD, true, 1);
    for (int i = 0; i < team::COUNT; ++i) {
      const float y = 40 + i * 17.0f;
      const team::Def& d = team::def(i);
      C2D_DrawRectSolid(6, y, 0, 308, 16, i == hub_cur_ ? C_SEL : C_PANEL);
      r_->text_fit(d.name, 10, y + 2, 140, 0.32f, C_TEXT, false, 0);
      std::snprintf(b, sizeof(b), "%d/%d", int(team_.lv[i]), d.max);
      r_->text(b, 186, y + 2, 0.32f, C_MUTED, 1);
      if (team_.lv[i] >= d.max) r_->text("TỐI ĐA", 310, y + 2, 0.32f, rgb(0x5fe08a), 2);
      else { std::snprintf(b, sizeof(b), "%lld xu", static_cast<long long>(team::cost(i, team_.lv[i]))); r_->text(b, 310, y + 2, 0.32f, C_GOLD, 2); }
    }
    std::snprintf(b, sizeof(b), "%s mỗi cấp · A: mua · B: quay lại", team::def(hub_cur_).unit);
    r_->text_fit(b, 160, 214, 308, 0.32f, C_MUTED, false, 1);
    return;
  }
  if (hub_ == H_KNOW) {
    r_->text("Cầu Mystery Orb", 160, 24, 0.42f, C_GOLD, 1);
    for (int i = 0; i < kOrbKinds; ++i) {
      const float y = 40 + i * 24.0f;
      C2D_DrawRectSolid(6, y, 0, 308, 22, C_PANEL);
      r_->draw_orb(i, 17, y + 11, 8);
      r_->text_fit(kOrbs[i].name, 30, y + 1, 280, 0.32f, rgb(kOrbs[i].col), false, 0);
      r_->text_fit(kOrbs[i].desc, 30, y + 11, 282, 0.27f, C_TEXT, false, 0);
    }
    r_->text("Giữ tối đa 10, dùng theo thứ tự nhặt (A), hồi 5 giây", 160, 190, 0.30f, C_MUTED, 1);
    r_->text("Boss chịu khống chế yếu hơn · B: quay lại", 160, 214, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_RANK) {
    r_->text("Nâng Rank PokéBox", 160, 24, 0.42f, C_GOLD, 1);
    const int n = rank_list(ranks_, g_rank_rows), cur = std::max(0, std::min(hub_cur_, n - 1));
    const int first = std::max(0, std::min(cur - 4, n - 9));
    for (int i = first; i < n && i < first + 9; ++i) {
      const int d = g_rank_rows[i];
      const float y = 40 + (i - first) * 18.0f;
      C2D_DrawRectSolid(6, y, 0, 308, 17, i == cur ? C_SEL : C_PANEL);
      r_->text_fit(mon_by_dex(d) ? mon_by_dex(d)->name : "?", 10, y + 2, 120, 0.34f, C_TEXT, false, 0);
      std::snprintf(b, sizeof(b), "Rank %d/%d", int(ranks_.level[d]), rank::kMax);
      r_->text(b, 190, y + 2, 0.32f, C_GOLD, 1);
      if (ranks_.level[d] >= rank::kMax) r_->text("TỐI ĐA", 310, y + 2, 0.32f, rgb(0x5fe08a), 2);
      else { std::snprintf(b, sizeof(b), "bản trùng %d/%d", int(ranks_.copies[d]), int(ranks_.level[d]) + 1); r_->text(b, 310, y + 2, 0.30f, C_MUTED, 2); }
    }
    if (!n) r_->text("Chưa có bản trùng. Chiêu mộ để nhận thêm.", 160, 110, 0.36f, C_MUTED, 1);
    r_->text("Đủ bản trùng thì Rank tự tăng · B: quay lại", 160, 214, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_SUPPORT) {
    r_->text("Ấp trứng & hỗ trợ", 160, 24, 0.42f, C_GOLD, 1);
    for (int i = 0; i < kSupportKinds; ++i) {
      const SupportDef& d = pkmsvv_support_def(i);
      const float y = 40 + i * 17.0f;
      C2D_DrawRectSolid(6, y, 0, 308, 16, C_PANEL);
      r_->text_fit(mon_by_dex(d.dex) ? mon_by_dex(d.dex)->name : "?", 10, y + 2, 90, 0.32f, C_TEXT, false, 0);
      r_->text_fit(d.label, 104, y + 2, 160, 0.30f, C_MUTED, false, 0);
      std::snprintf(b, sizeof(b), "ấp %d", int(support_bond_.hatched[i]));
      r_->text(b, 310, y + 2, 0.32f, C_GOLD, 2);
    }
    r_->text("Tìm tổ trứng khi Khám phá một mình · B: quay lại", 160, 214, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_BERRY) {
    r_->text("Cẩm nang Berry", 160, 24, 0.42f, C_GOLD, 1);
    for (int i = 0; i < kBerryTypes; ++i) {
      const float y = 40 + i * 17.0f;
      C2D_DrawRectSolid(6, y, 0, 308, 16, C_PANEL);
      r_->text_fit(pkmsvv_berry_name(i), 10, y + 2, 76, 0.32f, C_TEXT, false, 0);
      r_->text_fit(pkmsvv_berry_desc(i), 90, y + 2, 188, 0.28f, C_MUTED, false, 0);
      std::snprintf(b, sizeof(b), "x%d", int(berry_.bag[i]));
      r_->text(b, 310, y + 2, 0.32f, C_GOLD, 2);
    }
    r_->text("Chọn Berry trước khi vào Khám phá · B: quay lại", 160, 214, 0.30f, C_MUTED, 1);
    return;
  }
  int n = 0;
  const Item* items = items_of(hub_, n);
  r_->text(hub_ == H_POKEMON ? "Pokémon" : hub_ == H_LAB ? "Phòng nghiên cứu" : hub_ == H_RECRUIT ? "Chiêu mộ" : "Nâng cấp", 160, 24, 0.42f, C_GOLD, 1);
  for (int i = 0; i < n; ++i) {
    float x, y, w, h;
    item_box(hub_, i, x, y, w, h);
    const bool sel = i == hub_cur_;
    C2D_DrawRectSolid(x, y, 0, w, h, sel ? C_SEL : C_PANEL);
    C2D_DrawRectSolid(x, y, 0, 3, h, sel ? C_GOLD : rgb(0x5fc8ff));
    r_->draw_cs_icon(items[i].icon, x + 22, y + h / 2, 1);
    r_->text_fit(items[i].name, x + 42, y + h / 2 - 14, w - 46, 0.40f, C_TEXT, false, 0);
    r_->text_fit(items[i].note, x + 42, y + h / 2 + 3, w - 46, 0.30f, C_MUTED, false, 0);
  }
  r_->text("A: mở · B: quay lại", 160, 214, 0.32f, C_MUTED, 1);
}

}  // namespace ps
