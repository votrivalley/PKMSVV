// PokéBox, the individual's own page (Web src/pkmsvv-box-hub-ui.js): its Nature and Ability, its learned TMs and the
// actions of the Web's Details tab, each item use confirmed first. Mint and Capsules change THIS individual only.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

#include "core/abilities.h"
#include "core/i18n.h"
#include "core/mons.h"
#include "core/progress.h"
#include "core/stats.h"
#include "platform/3ds/app.h"
#include "platform/3ds/app_ui.h"
#include "platform/3ds/audio3ds.h"
#include "platform/3ds/hw3ds.h"

namespace ps {
namespace {

enum { BM_NONE, BM_ACTIONS, BM_MINT, BM_CAPSULE };
enum { BA_FIGHT, BA_NATURE, BA_ABILITY, BA_TM, BA_FAV, BA_TEAM, BA_LOCK, BA_COUNT };
const char* const kShort[NS_COUNT] = {"Atq", "AtE", "Def", "DfE", "Vel"};

void act_box(int i, float& x, float& y, float& w, float& h) {
  x = 8 + (i % 2) * 154.0f; y = 62 + (i / 2) * 36.0f; w = 150; h = 33;
}
void panel(float x, float y, float w, float h, bool on) {
  C2D_DrawRectSolid(x, y, 0, w, h, on ? C_SEL : C_PANEL);
  if (on) {
    C2D_DrawRectSolid(x, y, 0, w, 2, C_GOLD); C2D_DrawRectSolid(x, y + h - 2, 0, w, 2, C_GOLD);
    C2D_DrawRectSolid(x, y, 0, 2, h, C_GOLD); C2D_DrawRectSolid(x + w - 2, y, 0, 2, h, C_GOLD);
  }
}
void nature_effect(int nat, char* out, size_t cap) {
  const NatureDef& n = kNatures[nat];
  if (n.up < 0) std::snprintf(out, cap, "Trung tính: không tăng, không giảm chỉ số.");
  else std::snprintf(out, cap, "Tăng %s, giảm %s.", tr(kShort[n.up]), tr(kShort[n.down]));
}

int l_slot(int dex, int slot) { return abil_slots(dex)[slot] >= 0 ? slot : 0; }

}  // namespace

// The individual that the list cursor is on (0: none).
uint32_t App::box_cursor_id(int dex) const {
  if (!box_) return 0;
  int idx[64];
  const int n = box::list(*box_, dex, idx, 64);
  return n ? box_->it[idx[std::max(0, std::min(fi_cur_, n - 1))]].id : 0;
}

// Web: a Mint or a Capsule rerolls the Nature or Ability of the chosen individual. The engine keeps one value per
// species (the fighter's), so it is borrowed for the roll and put back when another individual is the fighter.
void App::box_reroll(uint32_t id, int item) {
  if (!box_) return;
  const int i = box::find(*box_, id);
  if (i < 0) return;
  box::Item& x = box_->it[i];
  const int dex = x.dex;
  if (!s_->bag[item]) {
    audio::play("error");
    g_notices.push(item == BAG_MINT ? "Chưa có Bạc hà." : item == BAG_CAPH ? "Chưa có Viên nang Đặc tính Ẩn." : "Chưa có Viên nang Đặc tính.",
                   item == BAG_CAPH ? "Chỉ có từ sự kiện" : "Mua ở Cửa hàng Kecleon (R ở menu)", -1);
    return;
  }
  const int keep_nature = nature_of(*s_, dex), keep_slot = abil_of(*s_, dex).slot;
  nature_set(*s_, dex, x.nature, now_ms());
  abil_set(*s_, dex, x.slot, now_ms());
  const int old_nature = x.nature, old_slot = l_slot(dex, x.slot);
  bool used = false;
  if (item == BAG_MINT) used = shop_use_mint(*s_, dex, urng_.next(), now_ms());
  else used = shop_use_capsule(*s_, dex, item, urng_.next(), urng_.next(), now_ms()) >= 0;
  if (used) {
    x.nature = uint8_t(nature_of(*s_, dex));
    x.slot = uint8_t(abil_of(*s_, dex).slot);
  }
  const int sel = box::find(*box_, box_->selected);
  if (sel >= 0 && box_->it[sel].dex == dex) {
    nature_set(*s_, dex, box_->it[sel].nature, now_ms());
    abil_set(*s_, dex, box_->it[sel].slot, now_ms());
  } else {
    nature_set(*s_, dex, keep_nature, now_ms());
    abil_set(*s_, dex, keep_slot, now_ms());
  }
  if (!used) {
    audio::play("error");
    g_notices.push("Không quay được Đặc tính khác", "Vật phẩm vẫn được giữ", -1);
    return;
  }
  box_save();
  save_now();
  char t[128];
  if (item == BAG_MINT) std::snprintf(t, sizeof(t), "Tính cách mới: %s", nature_name(x.nature));
  else {
    const int16_t* l = abil_slots(dex);
    std::snprintf(t, sizeof(t), "Đặc tính mới: %s", abil_name(l[l[x.slot] >= 0 ? x.slot : 0]));
  }
  if (item == BAG_MINT) spin_start(1, dex, old_nature, x.nature, mon_by_dex(dex)->name, t);
  else spin_start(2, dex, old_slot, x.slot, mon_by_dex(dex)->name, t);
}

// The action page of an individual. True while it is open (it takes every button).
bool App::box_menu_in(const UiIn& in, int dex) {
  if (box_ensure_first(dex)) box_save();   // (a species owned since the box was opened: the starter of a new game)
  if (box_menu_ == BM_NONE) return false;
  const uint32_t id = box_cursor_id(dex);
  if (!id) { box_menu_ = BM_NONE; return true; }
  if (in.down & (KEY_B | KEY_SELECT)) {
    box_menu_ = box_menu_ == BM_ACTIONS ? BM_NONE : BM_ACTIONS;
    audio::play("back");
    return true;
  }
  if (box_menu_ == BM_MINT) {
    const bool yes = (in.down & KEY_A) || in_rect(&in, 40, 150, 240, 36);
    if (yes) { box_reroll(id, BAG_MINT); box_menu_ = BM_ACTIONS; }
    return true;
  }
  if (box_menu_ == BM_CAPSULE) {
    if (in.rep & (KEY_DUP | KEY_DDOWN)) box_pick_ ^= 1;
    bool yes = (in.down & KEY_A) != 0;
    for (int i = 0; i < 2; ++i) if (in_rect(&in, 20, 108 + i * 40.0f, 280, 36)) { if (box_pick_ == i) yes = true; else box_pick_ = i; }
    if (yes) { box_reroll(id, box_pick_ ? BAG_CAPH : BAG_CAP); box_menu_ = BM_ACTIONS; }
    return true;
  }
  if (in.rep & KEY_DLEFT) box_act_ = (box_act_ + BA_COUNT - 1) % BA_COUNT;
  if (in.rep & KEY_DRIGHT) box_act_ = (box_act_ + 1) % BA_COUNT;
  if (in.rep & KEY_DUP) box_act_ = std::max(0, box_act_ - 2);
  if (in.rep & KEY_DDOWN) box_act_ = std::min(BA_COUNT - 1, box_act_ + 2);
  bool act = (in.down & KEY_A) != 0;
  for (int i = 0; i < BA_COUNT; ++i) {
    float x, y, w, h;
    act_box(i, x, y, w, h);
    if (in_rect(&in, x, y, w, h)) { box_act_ = i; act = true; }
  }
  if (!act) return true;
  audio::play("select");
  switch (box_act_) {
    case BA_FIGHT: box_select(id); break;
    case BA_NATURE: box_menu_ = BM_MINT; break;
    case BA_ABILITY: box_menu_ = BM_CAPSULE; box_pick_ = 0; break;
    case BA_TM: box_menu_ = BM_NONE; ficha_tab_ = FT_TM; fi_cur_ = 0; fi_scroll_ = 0; fi_arm_ = 0; break;
    case BA_FAV: box::toggle(*box_, id, box::BX_FAV); box_save(); break;
    case BA_TEAM: box_team_toggle(id); break;
    case BA_LOCK: box::toggle(*box_, id, box::BX_LOCK); box_save(); break;
  }
  return true;
}

void App::box_menu_bottom(int dex) {
  const uint32_t id = box_cursor_id(dex);
  const int i = id ? box::find(*box_, id) : -1;
  if (i < 0) return;
  const box::Item& x = box_->it[i];
  const Mon* mon = mon_by_dex(dex);
  char b[128];
  std::snprintf(b, sizeof(b), "#%u %s%s", unsigned(x.id), mon->name, box::shiny(x) ? " · Shiny" : "");
  r_->text_fit(b, 160, 45, 304, 0.4f, C_GOLD, true, 1);
  if (box_menu_ == BM_MINT) {
    std::snprintf(b, sizeof(b), "Dùng 1 Bạc hà để đổi ngẫu nhiên Tính cách? Đang là: %s.", nature_name(x.nature));
    r_->text_wrap(b, 160, 72, 0.42f, C_TEXT, 290, 1);
    std::snprintf(b, sizeof(b), "Bạc hà hiện có: %d", int(s_->bag[BAG_MINT]));
    r_->text(b, 160, 122, 0.42f, s_->bag[BAG_MINT] ? C_GOLD : C_MUTED, 1);
    panel(40, 150, 240, 36, true);
    r_->text("A: xác nhận đổi tính cách", 160, 160, 0.42f, C_TEXT, 1);
    r_->text("B: hủy", 160, 222, 0.32f, C_MUTED, 1);
    return;
  }
  if (box_menu_ == BM_CAPSULE) {
    r_->text_wrap("Đặc tính được quay ngẫu nhiên. Viên thường: 5% ra Đặc tính Ẩn. Viên Ẩn: 15% (gấp 3).", 160, 62, 0.34f, C_TEXT, 290, 1);
    for (int k = 0; k < 2; ++k) {
      const float y = 108 + k * 40.0f;
      panel(20, y, 280, 36, box_pick_ == k);
      std::snprintf(b, sizeof(b), "%s ×%d", k ? "Viên nang Đặc tính Ẩn" : "Viên nang Đặc tính", int(s_->bag[k ? BAG_CAPH : BAG_CAP]));
      r_->text_fit(b, 160, y + 10, 270, 0.42f, s_->bag[k ? BAG_CAPH : BAG_CAP] ? C_TEXT : C_MUTED, false, 1);
    }
    r_->text("A: dùng · B: hủy", 160, 222, 0.32f, C_MUTED, 1);
    return;
  }
  const char* names[BA_COUNT] = {x.id == box_->selected ? "Đang ra trận" : "Chọn ra trận", "Đổi tính cách", "Đổi đặc tính", "Dạy TM",
                                 box::fav(x) ? "Bỏ yêu thích" : "Yêu thích", box::in_team(*box_, x.id) ? "Rời đội" : "Vào đội hình",
                                 box::locked(x) ? "Mở khóa" : "Khóa"};
  for (int k = 0; k < BA_COUNT; ++k) {
    float ax, ay, w, h;
    act_box(k, ax, ay, w, h);
    panel(ax, ay, w, h, k == box_act_);
    r_->text_fit(names[k], ax + w / 2, ay + 9, w - 8, 0.4f, C_TEXT, false, 1);
  }
  r_->text("A: chọn · B: quay lại danh sách", 160, 222, 0.32f, C_MUTED, 1);
}

// The top screen of the individuals tab: the Web's profile, beside the sprite drawn by the card.
void App::box_top(int dex) {
  const uint32_t id = box_cursor_id(dex);
  const int i = id ? box::find(*box_, id) : -1;
  const float x = 178;
  if (i < 0) { r_->text("Chưa có cá thể nào.", x, 20, 0.4f, C_MUTED); return; }
  const box::Item& it = box_->it[i];
  const Mon* mon = mon_by_dex(dex);
  char b[200], e[96];
  std::snprintf(b, sizeof(b), "Cá thể #%u%s", unsigned(it.id), it.id == box_->selected ? " · Ra trận" : "");
  r_->text_fit(b, x, 10, 214, 0.42f, C_GOLD, true);
  std::snprintf(b, sizeof(b), "Tính cách: %s", nature_name(it.nature));
  r_->text_fit(b, x, 32, 214, 0.46f, C_TEXT, false, 0);
  nature_effect(it.nature, e, sizeof(e));
  r_->text_fit(e, x, 50, 214, 0.34f, C_MUTED, false, 0);
  const int16_t* l = abil_slots(dex);
  const int slot = l[it.slot] >= 0 ? it.slot : 0;
  std::snprintf(b, sizeof(b), "Đặc tính: %s%s", abil_name(l[slot]), slot == 2 ? " (Ẩn)" : "");
  r_->text_fit(b, x, 68, 214, 0.46f, slot == 2 ? C_GOLD : C_TEXT, false, 0);
  char d1[200], d2[120];
  abil_desc(l[slot], mon, d1, sizeof(d1), d2, sizeof(d2));
  float y = 86 + r_->text_wrap(d1, x, 86, 0.34f, C_TEXT, 212) + 4;
  if (d2[0]) y += r_->text_wrap(d2, x, y, 0.32f, C_MUTED, 212) + 4;
  std::string tms;
  for (int t = 0; t < kTmCount; ++t) if (tm_taught(*s_, dex, t)) { if (!tms.empty()) tms += ", "; tms += kMoves[kTms[t].move].name; }
  y = std::max(y, 156.0f);
  r_->text("TM đã học:", x, y, 0.36f, C_GOLD);
  r_->text_wrap(tms.empty() ? "Chưa có" : tms.c_str(), x, y + 14, 0.32f, C_TEXT, 212);
}

}  // namespace ps
