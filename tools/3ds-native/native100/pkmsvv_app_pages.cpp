// Sub-pages of the main menu, laid out like the Web: Pokémon (PokéBox, Pokédex, upgrades), the Research Lab (its room and
// machines), Recruitment (Pokémon or Special Powers). Both screens are used: the top one shows what is picked, the bottom
// one holds the list to pick from.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

#include "platform/3ds/app.h"
#include "platform/3ds/app_ui.h"
#include "platform/3ds/audio3ds.h"
#include "platform/3ds/cloud3ds.h"
#include "platform/3ds/gfx.h"
#include "platform/3ds/hw3ds.h"
#include "core/gacha.h"
#include "core/game.h"
#include "core/orbs.h"
#include "core/progress.h"
#include "core/i18n.h"
#include "core/power.h"
#include "core/anim.h"
#include "core/pkmsvv_csicons.h"
#include "core/pkmsvv_poweritems.h"
#include "core/pkmsvv_labart.h"
#include "core/pkmsvv_skinart.h"
#include "core/pkmsvv_labthemeart.h"
#include "core/pkmsvv_luluart.h"      // face names only
#include "core/pkmsvv_pippiart.h"
#include "core/pkmsvv_powers.h"
#include "core/pkmsvv_gmax.h"
#include "core/pkmsvv_team.h"

namespace ps {

namespace {
enum { H_POKEMON = 1, H_LAB, H_RECRUIT, H_UPGRADE, H_TEAM, H_SUPPORT, H_BERRY, H_RANK, H_KNOW, H_POWERS, H_POWCAT, H_BUILD, H_MACHINE, H_STATUE, H_THEME };
struct Item { const char* name; const char* note; int icon; };
constexpr int kMewIcon = -1;   // drawn with Mew's own sprite
const Item kPokemon[] = {{"PokéBox", "Pokémon đang có", kMewIcon}, {"Pokédex", "Tra cứu mọi loài", CSI_LAB}, {"Nâng cấp", "Từng con, toàn đội, Chuyển Sinh", CSI_TROPHY}};
const Item kLab[] = {{"Phục nguyên", "Hóa thạch", CSI_FOSSIL}, {"Ấp trứng & hỗ trợ", "Máy ấp · Trợ thủ", CSI_EGG},
                     {"Sức mạnh đặc biệt", "Mega · Z · Tera…", CSI_MEGA}, {"Berry", "Cẩm nang 10 loại", CSI_BERRY},
                     {"Bạn đồng hành", "Pippi · Lulu", CSI_PIPPI}, {"Xây dựng", "Máy · Ngoại hình · Tượng", CSI_TROPHY},
                     {"Kiến thức", "Các loại Orb", CSI_LAB}};
constexpr int kLabItems = 7;
// station of the room picture for each Lab entry (-1: none): support 0, fossil 1, mega 2, berry 3, companion 4
const int kLabStationOf[kLabItems] = {1, 0, 2, 3, 4, -1, -1};
// Web card descriptions (src/pkmsvv-wiki.js)
const char* const kLabDesc[kLabItems] = {"Sưu tầm hóa thạch · Phục nguyên Pokémon cổ đại.", "Ấp trứng thu phục và xem Pokémon hỗ trợ.",
                                         "Mega · Dynamax · Gigantamax · Z-Power · Terastal", "Tra cứu công dụng 10 loại Berry.",
                                         "Chọn Pippi hoặc Lulu đi cùng bạn.", "Nâng cấp vĩnh viễn cho mọi Pokémon.",
                                         "Sáu loại Mystery Orb và cách dùng."};
const char* const kLabTip[kLabItems] = {
    "Máy giữa phòng phục nguyên hóa thạch. Đừng ai đem nó đi nấu canh nha!",
    "Muốn ấp trứng hay tìm trợ lý Pokémon? Bấm vô đây nha!",
    "Tra cứu cả năm sức mạnh ở đây. Muốn trang bị thì vô PokéBox nha!",
    "Berry thì ăn được. Còn mẫu cây tiền sử kia? Đừng có hái!",
    "Chỗ này để chăm sóc bạn đồng hành. Tui không giành cái bệ đâu nghen!",
    "Tui phụ trách hướng dẫn, bạn phụ trách trả xu. Công bằng quá mà!",
    "Đọc trước khi bấm lung tung. Ai làm hư máy tự sửa nha!"};
const Item kRecruit[] = {{"Chiêu mộ Pokémon", "Vé quay", CSI_EGG}, {"Chiêu mộ Sức mạnh đặc biệt", "Điểm Arena", CSI_MEGA}};
const Item kUpgrade[] = {{"Từng Pokémon", "Bằng xu", CSI_EGG}, {"Toàn đội", "Mọi Pokémon, bằng xu", CSI_TROPHY}, {"Nâng Rank", "Bằng bản trùng trong PokéBox", CSI_EGG}, {"Chuyển Sinh", "Cần Rank 5, sau Chương 10", CSI_LAB}};

const Item* items_of(int hub, int& n) {
  if (hub == H_POKEMON) { n = 3; return kPokemon; }
  if (hub == H_LAB) { n = kLabItems; return kLab; }
  if (hub == H_RECRUIT) { n = 2; return kRecruit; }
  n = 4; return kUpgrade;
}
// one column everywhere; the Lab's seven machines sit under Pippi
void item_box(int hub, int i, float& x, float& y, float& w, float& h) {
  if (hub == H_LAB) { x = 6; y = 66 + i * 22.0f; w = 308; h = 21; }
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

// ---- art from the owner's Web game (core/pkmsvv_labart.h), uploaded once ----
u32 morton(u32 x, u32 y) {
  u32 m = 0;
  for (u32 b = 0; b < 3; ++b) m |= ((x >> b) & 1u) << (2 * b) | ((y >> b) & 1u) << (2 * b + 1);
  return m;
}
template <class T>
bool upload(C3D_Tex& tex, GPU_TEXCOLOR fmt, const T* src) {
  if (!C3D_TexInit(&tex, 512, 256, fmt)) return false;
  T* dst = static_cast<T*>(tex.data);
  for (u32 y = 0; y < 256; ++y)
    for (u32 x = 0; x < 512; ++x) dst[((y >> 3) * 64 + (x >> 3)) * 64 + morton(x, y)] = src[y * 512 + x];
  C3D_TexFlush(&tex);
  C3D_TexSetFilter(&tex, GPU_NEAREST, GPU_NEAREST);
  return true;
}
// How the lab looks now (App::lab_theme_apply): the theme, the season and the machines researched so far.
int g_lab_theme = labtheme::CLASSIC;
bool g_lab_winter = false;
const coopwallet::Wallet* g_lab_wallet = nullptr;
void draw_basic_room() {
  static C3D_Tex tex;
  static bool ready = false, tried = false;
  if (!tried) { tried = true; ready = upload(tex, GPU_RGB565, kLabRoomPixels); }
  if (!ready) { C2D_DrawRectSolid(0, 0, 0, 400, 240, C2D_Color32(20, 44, 56, 255)); return; }
  static const Tex3DS_SubTexture sub = {400, 240, 0.0f, 1.0f, 400 / 512.0f, 1.0f - 240 / 256.0f};
  const C2D_Image img = {&tex, &sub};
  C2D_DrawImageAt(img, 0, 0, 0, nullptr, 1, 1);
}
// the finished rooms of the other themes (one texture, filled again when the picture changes)
bool draw_theme_room(int theme, bool winter) {
  const int want = theme == labtheme::WINTER ? LR_WINTER : theme == labtheme::FULL ? (winter ? LR_FULL_SNOW : LR_FULL) : winter ? LR_CLASSIC_SNOW : -1;
  if (want < 0) return false;
  static C3D_Tex tex;
  static bool ready = false, tried = false;
  static int shown = -1;
  if (!tried) { tried = true; ready = C3D_TexInit(&tex, 512, 256, GPU_RGB565); if (ready) C3D_TexSetFilter(&tex, GPU_NEAREST, GPU_NEAREST); }
  if (!ready) return false;
  if (shown != want) {
    u16* dst = static_cast<u16*>(tex.data);
    for (u32 y = 0; y < 240; ++y)
      for (u32 x = 0; x < 400; ++x) dst[((y >> 3) * 64 + (x >> 3)) * 64 + morton(x, y)] = kLabThemePalette[want][kLabThemePixels[want][y * 400 + x]];
    C3D_TexFlush(&tex);
    shown = want;
  }
  static const Tex3DS_SubTexture sub = {400, 240, 0.0f, 1.0f, 400 / 512.0f, 1.0f - 240 / 256.0f};
  const C2D_Image img = {&tex, &sub};
  C2D_DrawImageAt(img, 0, 0, 0, nullptr, 1, 1);
  return true;
}
void draw_art(int id, float x, float y, float scale, const C2D_ImageTint* tint = nullptr) {
  static C3D_Tex tex;
  static bool ready = false, tried = false;
  if (!tried) { tried = true; ready = upload(tex, GPU_RGBA8, kLabAtlasPixels); }
  if (!ready || id < 0 || id >= LA_COUNT) return;
  const LabSprite& s = kLabSprites[id];
  const Tex3DS_SubTexture sub = {u16(s.w), u16(s.h), s.x / 512.0f, 1.0f - s.y / 256.0f, (s.x + s.w) / 512.0f, 1.0f - (s.y + s.h) / 256.0f};
  const C2D_Image img = {&tex, &sub};
  C2D_DrawImageAt(img, std::floor(x), std::floor(y), 0, tint, scale, scale);
}
// royal machine skins and the golden statues (build_skin_art.py)
void draw_skin(int id, float x, float y, float scale) {
  static C3D_Tex tex;
  static bool ready = false, tried = false;
  if (!tried) { tried = true; ready = upload(tex, GPU_RGBA8, kSkinAtlasPixels); }
  if (!ready || id < 0 || id >= SA_COUNT) return;
  const SkinSprite& s = kSkinSprites[id];
  const Tex3DS_SubTexture sub = {u16(s.w), u16(s.h), s.x / 512.0f, 1.0f - s.y / 256.0f, (s.x + s.w) / 512.0f, 1.0f - (s.y + s.h) / 256.0f};
  const C2D_Image img = {&tex, &sub};
  C2D_DrawImageAt(img, std::floor(x), std::floor(y), 0, nullptr, scale, scale);
}
// the lab as it stands: researched machines in their royal skin, the statues you display
void draw_built_room(const coopwallet::Wallet& w, int preview = -1, int theme = -1) {
  // (a royal preview is shown on the plain room, whatever the theme)
  if (preview >= 0 || !draw_theme_room(theme < 0 ? g_lab_theme : theme, g_lab_winter)) {
  draw_basic_room();
  for (int st = 0; st < coopwallet::ST_COUNT; ++st)
    if (coopwallet::upgraded(w, st) != (st == preview)) draw_skin(SA_STATION0 + st, kLabStation[st].x, kLabStation[st].y, 1);
  }
  if ((w.flags & coopwallet::GOLD_PIPPI) && !(w.flags & coopwallet::HIDE_PIPPI)) draw_skin(SA_GOLD_PIPPI, 148, 168, 1);
  if ((w.flags & coopwallet::GOLD_LULU) && !(w.flags & coopwallet::HIDE_LULU)) draw_skin(SA_GOLD_LULU, 204, 168, 1);
}
// the room, darkened, as the backdrop of a machine's page
void room_backdrop(int shade = 205) {
  if (g_lab_wallet) draw_built_room(*g_lab_wallet); else draw_basic_room();
  C2D_DrawRectSolid(0, 0, 0, 400, 240, C2D_Color32(9, 18, 30, shade));
}
void card(float x, float y, float w, float h, u32 edge) {
  C2D_DrawRectSolid(x, y, 0, w, h, C2D_Color32(14, 26, 42, 232));
  rframe(x, y, w, h, edge);
}
void bar(float x, float y, float w, float h, float k, u32 col) {
  C2D_DrawRectSolid(x, y, 0, w, h, C2D_Color32(8, 14, 24, 255));
  if (k > 0) C2D_DrawRectSolid(x + 1, y + 1, 0, (w - 2) * std::min(1.0f, k), h - 2, col);
}
void key_box(float x, float y, float w, float h, bool on) {
  C2D_DrawRectSolid(x, y, 0, w, h, on ? C_SEL : C_PANEL);
  if (on) rframe(x, y, w, h, C_GOLD);
}

// ---- the five special powers of the Web (src/pkmsvv-special-power-qa.js) ----
struct Power { const char* name; const char* device; int dur, cd; const char* summary; const char* how; const char* on3ds; };
const Power kLabPowers[5] = {
    {"Mega Evolution", "Mega Stone", 0, 0, "Đá và hình thái Mega của từng loài.", "Cần Pokémon tương thích, Mega Stone hoặc điều kiện cốt truyện.",
     "3DS: 90 dạng dùng được trong trận. Quay đá ở Chiêu mộ."},
    {"Dynamax", "Dynamax Band", 12, 80, "HP x2, công +40%, giẫm quái và sát thương lan.", "Dùng chung cho mọi Pokémon đã sở hữu.",
     "3DS: quay Band ở Chiêu mộ rồi trang bị cho Pokémon."},
    {"Gigantamax", "Max Soup", 12, 80, "Dạng G-Max riêng và tuyệt kỹ theo Pokémon.", "Cần Dynamax Band và Max Soup đúng loài.",
     "3DS: quay Max Soup ở Chiêu mộ rồi trang bị. Có 32 dạng."},
    {"Z-Power", "Z-Crystal", 15, 60, "Sóng mở đầu, chữ Z xuyên quái, tuyệt chiêu kết thúc.", "Cần Z-Crystal phù hợp hệ Pokémon.",
     "3DS: quay Z-Crystal ở Chiêu mộ rồi trang bị cho Pokémon."},
    {"Terastal", "Tera Crystal", 30, 75, "Chiêu cùng hệ Tera mạnh hơn.", "Cần Tera Crystal của hệ muốn chọn.",
     "3DS: quay Tera Crystal ở Chiêu mộ rồi trang bị cho Pokémon."}};

int catalog_size(int kind) { return kind == 0 ? kMegaForms : kind == 1 ? 1 : kind == 2 ? kGmaxCount : (kind == 3 || kind == 4) ? 18 : 0; }
int power_item(int kind) { return PIT_MEGA + kind; }                 // 0 Mega, 1 Dynamax, 2 G-Max, 3 Z, 4 Tera
int catalog_item(int kind, int i) { return kind == 0 ? i : kind == 3 ? PIT_Z_TYPE + i : kind == 4 ? PIT_TERA_TYPE + i : power_item(kind); }
bool catalog_owned(int kind, int i, const MegaLedger& mega, const powers::Items& items, bool sky) {
  return kind == 0 ? mega_have(mega, i, sky) : kind == 1 ? items.band : ((kind == 2 ? items.gmax : kind == 3 ? items.z : items.tera) >> i) & 1u;
}
// The catalog is a grid of twelve cells a page, as on the Web.
constexpr int kCatCols = 4, kCatPage = 12;
constexpr float kCatX = 5, kCatY = 38, kCatW = 78, kCatH = 59;

// ---- support Pokémon texts (Web src/pkmsvv-support-catalog.js), in the order of the ten kinds ----
const char* const kRoleTitle[kSupportKinds] = {"Tê liệt", "Tăng công vật lý", "Làm chậm", "Tăng công đặc biệt", "Hồi phục",
                                               "Bảo vệ", "Thu hút", "Gây ngủ", "Biến hình", "Sức mạnh tâm linh",
                                               "Tăng tốc", "Giải trạng thái", "Gây độc", "Gây bỏng", "Đẩy lùi", "Tăng phòng thủ", "Điều ước"};
const char* const kRoleDesc[kSupportKinds] = {
    "Pichu gây tê liệt tối đa 4 quái ở gần. Boss chỉ bị choáng ngắn.",
    "Riolu tăng sát thương chiêu Vật lý trong 8 giây.",
    "Cleffa làm chậm nhiều kẻ địch xung quanh.",
    "Wynaut tăng sát thương chiêu Đặc biệt trong 8 giây.",
    "Hồi máu cho Pokémon chính và các đồng hành còn sống của bạn.",
    "Tạo khiên cho Pokémon chính và đồng hành của bạn.",
    "Thu hút vật phẩm trong tầm.",
    "Igglybuff khiến kẻ địch xung quanh ngủ một lúc.",
    "Biến thành Pokémon chính, sao chép kỹ năng rồi trở lại hồi sức.",
    "Liên tục dùng đòn đánh diện rộng ngẫu nhiên.",
    "Azurill giúp Pokémon chính chạy nhanh hơn trong 4 giây.",
    "Chingling giải hiệu ứng làm chậm trên Pokémon chính.",
    "Budew gây độc tối đa 6 quái gần bạn nhất.",
    "Magby gây bỏng tối đa 6 quái gần bạn nhất.",
    "Tyrogue đẩy lùi quái đang áp sát. Không đẩy được boss.",
    "Munchlax giảm sát thương Pokémon chính nhận trong 5 giây.",
    "Jirachi ban ngẫu nhiên một tăng ích: công, công đặc biệt, tốc độ hoặc thủ."};

const char* egg_name(const incubator::Egg& e, char* buf, size_t cap) {
  const int t = incubator::tier_of(e.dex);
  if (t < 0) std::snprintf(buf, cap, "Trứng bí ẩn");
  else std::snprintf(buf, cap, "Trứng Baby %s", incubator::kTiers[t].name);
  return buf;
}
u32 egg_colour(const incubator::Egg& e) {
  const int t = incubator::tier_of(e.dex);
  return t == 0 ? rgb(0xa7c39a) : t == 1 ? rgb(0x86bfff) : t == 2 ? rgb(0xd6a6ff) : rgb(0xf8e8ac);
}
}  // namespace

void App::dex_open_load() {
  bool old = false;
  if (!dexgate::load(dir_, dex_open_, &old)) {
    old = true;
    int owned = 0;
    for (int d = 1; d <= kMaxDex; ++d) owned += s_->owns(d) ? 1 : 0;
    if (owned > 5 || s_->stats.runs > 0)   // a save from before the gate keeps what it has
      for (int d = 1; d <= kMaxDex; ++d) if (s_->owns(d) || s_->owns_shiny(d)) dexgate::add(dex_open_, d);
  }
  if (old) {   // once: close what could not have been met (the Pokémon you own stay yours, with their Rank)
    for (int d = 1; d <= kMaxDex; ++d) {
      const Mon* m = mon_by_dex(d);
      if (!m || !dexgate::has(dex_open_, d)) continue;
      const int ix = raid_index(d);
      const bool given = (s_->owns(d) && s_->owned_from[d] == FROM_OTHER) || (ix >= 0 && raid_.row[ix].normal);
      if (!dexgate::can_be_real(m->gen, m->reg > 0, m->leg, given, pkmsvv_badge_saved_)) dexgate::remove(dex_open_, d);
    }
    dexgate::save(dir_, dex_open_);
  }
  dex_open_parents();
  gacha_open_dex = dex_open_.bits;
}

void App::dex_open_parents() {
  for (int d = 1; d <= kMaxDex; ++d) if (dexgate::baby_evolution(d) && s_->owns(d)) dexgate::add(dex_open_, d);
}

// Regional forms beaten in this run (Web ownership): a new one joins, a repeated ordinary one is Rank material, a repeated Shiny nothing.
void App::forms_tick() {
  for (int i = 0; i < g_->nform; ++i) {
    const int dex = g_->form_dex[i];
    if (g_->form_shiny[i]) save_grant_shiny_dex(*s_, dex, FROM_WILD, now_ms());
    else if (!save_grant_dex(*s_, dex, FROM_WILD, now_ms()) && rank::add_copy(ranks_, dex)) {
      if (rank::auto_rank(ranks_, dex) > 0) {
        char b[96];
        std::snprintf(b, sizeof(b), "%s lên Rank %d", mon_by_dex(dex)->name, int(ranks_.level[dex]));
        g_notices.push("PokéBox", b, -1);
      }
      forms_dirty_ = true;
    }
    g_->dirty = true;
  }
  g_->nform = 0;
  if (forms_dirty_ && g_->state != ST_PLAYING) { rank_save(); forms_dirty_ = false; }
}

// Collects what the current run has beaten; writes the file between action (not during play).
// ---------------- skill and Mystery Orb achievements ----------------
void App::orbach_open() {
  if (orbach::load(dir_, orbach_)) return;
  // First start with this feature: what the Memories already prove (their own Orb mask, and Chapter 3 for eight moves).
  orbach_.mask = uint8_t(story_.orbs & 63u);
  orbach_.picked = orbach_.used = uint32_t(orbach::bits(orbach_.mask));
  orbach_.eight = (story_.unlocked & 4u) ? 1 : 0;
}
void App::orbach_tick() {
  const Game& g = *g_;
  if (g.orb_picked_n < orbach_p_) orbach_p_ = 0;   // a new run
  if (g.orb_used_n < orbach_u_) orbach_u_ = 0;
  const orbach::Stats was = orbach_;
  orbach_.picked = orbach::add(orbach_.picked, uint32_t(g.orb_picked_n - orbach_p_)); orbach_p_ = g.orb_picked_n;
  orbach_.used = orbach::add(orbach_.used, uint32_t(g.orb_used_n - orbach_u_)); orbach_u_ = g.orb_used_n;
  orbach_.mask |= uint8_t(g.orb_used_mine & 63u);
  if (g.players[g.local].nmoves >= 8) orbach_.eight = 1;
  if (was.picked != orbach_.picked || was.used != orbach_.used || was.mask != orbach_.mask || was.eight != orbach_.eight) { orbach_dirty_ = true; orbach_pay(); }
  if (orbach_dirty_ && !orbach_stop_ && g.state != ST_PLAYING) { orbach_stop_ = !orbach::save(dir_, orbach_); orbach_dirty_ = false; }
}
void App::orbach_pay() {
  const uint8_t m = orbach::pending(orbach_, skill_slots());
  if (!m || orbach_stop_) return;
  orbach_.done |= m;
  if (!orbach::save(dir_, orbach_)) { orbach_.done &= uint8_t(~m); orbach_stop_ = true; return; }   // not written: nothing is paid (tried again next start)
  orbach_dirty_ = false;
  for (int i = 0; i < orbach::COUNT; ++i) {
    if (!(m & (1u << i))) continue;
    const orbach::Def& d = orbach::kDefs[i];
    s_->coins += d.coins; s_->t1 += d.t1; s_->t10 += d.t10;
    char t[96], sub[96];
    std::snprintf(t, sizeof(t), "Thành tựu: %s!", d.name);
    if (d.coins) std::snprintf(sub, sizeof(sub), "+%d xu", d.coins);
    else std::snprintf(sub, sizeof(sub), "+%d vé %s%s%s", d.t10 ? d.t10 : d.t1, d.t10 ? "×10" : "×1", d.title ? " · Danh hiệu mới: " : "", d.title ? d.title : "");
    g_notices.push(t, sub, -1);
  }
  if (scene == SC_RUN && g_->state == ST_PLAYING) g_->dirty = true;
  else save_now();
}
void App::orbach_qa100(FILE* log) {
  auto say = [&](const char* name, bool ok, int v) { if (log) std::fprintf(log, "PKMSVV_ORBACH100_%s_%s %d\n", name, ok ? "PASS" : "FAIL", v); };
  const orbach::Stats keep = orbach_;
  const auto coins = s_->coins; const auto t1 = s_->t1; const auto t10 = s_->t10;
  orbach_ = orbach::Stats();
  orbach_pay();
  const auto base = s_->coins;   // (the slots of this profile may already be eight)
  orbach_.picked = 9; orbach_.used = 9; orbach_.mask = 31;
  orbach_pay();
  say("FIRST", s_->coins == base + 150 && s_->t1 == t1 && s_->t10 == t10, int(s_->coins - base));
  orbach_.picked = 10; orbach_.used = 10; orbach_.mask = 63; orbach_.eight = 1;
  orbach_pay(); orbach_pay();
  say("PAY", s_->coins == base + 550 && s_->t1 == t1 + 4 && s_->t10 == t10 + 1, int(orbach_.done));
  orbach::Stats back;
  say("FILE", orbach::load(dir_, back) && back.done == orbach_.done && back.picked == 10 && back.mask == 63, int(back.done));
  orbach_ = keep; s_->coins = coins; s_->t1 = t1; s_->t10 = t10;   // leave the QA profile as it was
  orbach::save(dir_, orbach_);
  save_now();
}
void App::dex_tick() {
  if (!g_) return;
  forms_tick();
  if (g_->lab_mint || g_->lab_cap) {   // Bạc Hà / Viên Nang dropped by wild Pokemon
    auto put = [&](int item, int n) { const int32_t was = s_->bag[item]; s_->bag[item] = std::max<int32_t>(was, std::min<int32_t>(999, was + n)); return s_->bag[item] > was; };
    const bool mint = g_->lab_mint && put(BAG_MINT, g_->lab_mint), cap = g_->lab_cap && put(BAG_CAP, g_->lab_cap);
    g_->lab_mint = g_->lab_cap = 0;
    if (mint || cap) {
      g_->dirty = true;
      if (g_->state == ST_PLAYING) g_->say(mint && cap ? "Nhặt được: Bạc Hà, Viên Nang Đặc Tính" : mint ? "Nhặt được: Bạc Hà" : "Nhặt được: Viên Nang Đặc Tính", 2.6f);
    }
  }
  if (g_->evo_coins > 0) {   // an evolution that costs Pokecoins
    s_->coins = std::max(0, int(s_->coins) - g_->evo_coins);
    g_->evo_coins = 0;
    g_->dirty = true;
  }
  dexgate::Set run;
  std::memcpy(run.bits, g_->defeated, dexgate::kBytes);
  for (int d = 1; d <= kMaxDex; ++d) if (dexgate::baby_evolution(d) || incubator::egg_only(d)) dexgate::remove(run, d);
  const Player& p = g_->players[0];
  if (g_->nplayers == 1 && p.start_dex && p.dex != p.start_dex) dexgate::add(run, p.dex);
  if (dexgate::merge(dex_open_, run)) dex_dirty_ = true;
  if (dex_dirty_ && g_->state != ST_PLAYING) { dexgate::save(dir_, dex_open_); dex_dirty_ = false; }
}

void App::open_hub(int hub) {
  lab_theme_apply();
  hub_ = hub;
  hub_cur_ = 0;
  egg_confirm_ = false;
  hatch_dex_ = 0;
  if (hub == H_SUPPORT) page_tab_ = 0;
  build_preview_ = false;
  statue_arm_ = -1;
}

void App::in_hub(const UiIn& in) {
  if (hatch_dex_) {   // the hatched Pokemon is on the top screen: any button goes back to the eggs
    if (in.down & (KEY_A | KEY_B | KEY_TOUCH)) { hatch_dex_ = 0; audio::play("select"); }
    return;
  }
  if (in.down & KEY_B) {
    audio::play("select");
    if (hub_ == H_TEAM) { open_hub(H_UPGRADE); hub_cur_ = 1; }
    else if (hub_ == H_BUILD) { open_hub(H_LAB); hub_cur_ = 5; }
    else if (hub_ == H_MACHINE) { open_hub(H_BUILD); hub_cur_ = build_station_; }
    else if (hub_ == H_STATUE) { open_hub(H_BUILD); hub_cur_ = coopwallet::ST_COUNT; }
    else if (hub_ == H_THEME) { open_hub(H_LAB); }
    else if (hub_ == H_UPGRADE) { open_hub(H_POKEMON); hub_cur_ = 2; }
    else if (hub_ == H_RANK) { open_hub(H_UPGRADE); hub_cur_ = 2; }
    else if (hub_ == H_POWCAT) { open_hub(H_POWERS); hub_cur_ = pow_kind_; }
    else if (hub_ == H_SUPPORT) { open_hub(H_LAB); hub_cur_ = 1; }
    else if (hub_ == H_POWERS) { open_hub(H_LAB); hub_cur_ = 2; }
    else if (hub_ == H_BERRY) { open_hub(H_LAB); hub_cur_ = 3; }
    else if (hub_ == H_KNOW) { open_hub(H_LAB); hub_cur_ = 6; }
    else { cur_ = hub_ == H_LAB ? 2 : hub_ == H_RECRUIT ? 5 : 0; hub_ = 0; }
    return;
  }
  if (hub_ == H_SUPPORT) { in_support(in); return; }
  if (hub_ == H_LAB && ((in.down & KEY_Y) || ((in.down & KEY_TOUCH) && in_rect(&in, 196, 222, 118, 18)))) {
    audio::play("select");
    open_hub(H_THEME);
    hub_cur_ = labtheme::resolve(lab_theme_, labtheme::maxed(team_, wallet_), lab_winter());
    return;
  }
  if (hub_ == H_THEME) {
    const int n = labtheme::kListed;
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + n - 1) % n;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % n;
    bool act = (in.down & KEY_A) != 0;
    for (int i = 0; i < n; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 62 + i * 48.0f, 308, 44)) { if (hub_cur_ == i) act = true; hub_cur_ = i; }
    if (!act) return;
    if (!labtheme::open(hub_cur_, labtheme::maxed(team_, wallet_), lab_winter())) { audio::play("back"); return; }
    if (!labtheme::save(dir_, hub_cur_)) { audio::play("back"); g_notices.push("Không lưu được.", "", -1); return; }
    lab_theme_ = hub_cur_;
    lab_theme_apply();
    audio::play("confirm");
    return;
  }
  if (hub_ == H_BERRY) {
    if (in.rep & KEY_DLEFT) hub_cur_ = (hub_cur_ + kBerryTypes - 1) % kBerryTypes;
    if (in.rep & KEY_DRIGHT) hub_cur_ = (hub_cur_ + 1) % kBerryTypes;
    if (in.rep & (KEY_DUP | KEY_DDOWN)) hub_cur_ = (hub_cur_ + 5) % kBerryTypes;
    for (int i = 0; i < kBerryTypes; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6 + (i % 5) * 62.0f, 44 + (i / 5) * 80.0f, 60, 76)) hub_cur_ = i;
    return;
  }
  if (hub_ == H_KNOW) {
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + kOrbKinds - 1) % kOrbKinds;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % kOrbKinds;
    for (int i = 0; i < kOrbKinds; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 40 + i * 28.0f, 308, 26)) hub_cur_ = i;
    return;
  }
  if (hub_ == H_POWERS) {
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + 4) % 5;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % 5;
    bool open = (in.down & KEY_A) != 0;
    for (int i = 0; i < 5; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 40 + i * 30.0f, 308, 28)) { if (hub_cur_ == i) open = true; hub_cur_ = i; }
    if ((in.down & KEY_Y) || ((in.down & KEY_TOUCH) && in_rect(&in, 60, 194, 200, 20))) {
      audio::play("select"); mega_from_lab_ = true; pow_tab_ = hub_cur_; go(SC_PKM_MEGA); return;
    }
    if (!open) return;
    if (!catalog_size(hub_cur_)) { audio::play("back"); return; }
    audio::play("select");
    pow_kind_ = hub_cur_;
    open_hub(H_POWCAT);
    return;
  }
  if (hub_ == H_POWCAT) {
    const int n = catalog_size(pow_kind_);
    const int first = hub_cur_ / kCatPage * kCatPage;
    int to = hub_cur_;
    if (in.rep & KEY_DUP) to -= kCatCols;
    if (in.rep & KEY_DDOWN) to = to + kCatCols < n ? to + kCatCols : to / kCatCols < (n - 1) / kCatCols ? n - 1 : to;
    if (in.rep & KEY_DLEFT) --to;
    if (in.rep & KEY_DRIGHT) ++to;
    if (in.rep & KEY_L) to = std::max(0, to - kCatPage);
    if (in.rep & KEY_R) to = std::min(n - 1, to + kCatPage);
    for (int i = 0; i < kCatPage && first + i < n; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, kCatX + (i % kCatCols) * kCatW, kCatY + (i / kCatCols) * kCatH, kCatW - 2, kCatH - 2)) to = first + i;
    if (to >= 0 && to < n && to != hub_cur_) { hub_cur_ = to; audio::play("select"); }
    if (pow_kind_ == 0 && (in.down & KEY_A)) {   // a species with two forms: use this one from now on
      const int dex = mega_form(hub_cur_).dex, pair = mega_pair(dex);
      const bool can = pair >= 0 && mega_playable(hub_cur_) && mega_have(mega_, hub_cur_, champ_.sky) && mega_run(dex) >= 0;
      if (can) { mega_picks_.slot[pair] = uint8_t(kMegas[mega_form_engine(hub_cur_)].slot); mega_picks_save(dir_, mega_picks_); }
      audio::play(can ? "confirm" : "back");
    }
    return;
  }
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
  if (hub_ == H_BUILD) {
    const int n = coopwallet::ST_COUNT + 1;
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + n - 1) % n;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % n;
    bool open = (in.down & KEY_A) != 0;
    for (int i = 0; i < n; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 40 + i * 28.0f, 308, 26)) { hub_cur_ = i; open = true; }
    if (!open) return;
    audio::play("select");
    if (hub_cur_ == coopwallet::ST_COUNT) open_hub(H_STATUE);
    else { build_station_ = hub_cur_; open_hub(H_MACHINE); }
    return;
  }
  if (hub_ == H_MACHINE) {
    int stats[coopwallet::kStationStats];
    const int n = coopwallet::station_stats(build_station_, stats);
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + n - 1) % n;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % n;
    if ((in.down & KEY_Y) || ((in.down & KEY_TOUCH) && in_rect(&in, 6, 176, 308, 22))) { build_preview_ = !build_preview_; audio::play("select"); return; }
    bool act = (in.down & KEY_A) != 0;
    for (int i = 0; i < n; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 44 + i * 42.0f, 308, 38)) { if (hub_cur_ == i) act = true; hub_cur_ = i; }
    if (!act) return;
    const coopwallet::Wallet before = wallet_;
    const coopwallet::Result r = coopwallet::research(wallet_, team_, stats[std::min(hub_cur_, n - 1)], fossil_.machine);
    if (r == coopwallet::CW_OK && coopwallet::save(dir_, wallet_)) { audio::play("confirm"); return; }
    wallet_ = before;
    audio::play("back");
    g_notices.push(r == coopwallet::CW_LOCKED ? "Cần mở máy phục nguyên trước (thắng Co-op một lần)."
                   : r == coopwallet::CW_MAX ? "Đã đạt cấp tối đa." : r == coopwallet::CW_COINS ? "Không đủ Xu Đồng Đội." : "Không lưu được.", "", -1);
    return;
  }
  if (hub_ == H_STATUE) {
    if (in.rep & (KEY_DUP | KEY_DDOWN)) { hub_cur_ ^= 1; statue_arm_ = -1; }
    bool act = (in.down & KEY_A) != 0;
    for (int i = 0; i < 2; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 44 + i * 74.0f, 308, 70)) { if (hub_cur_ == i) act = true; else statue_arm_ = -1; hub_cur_ = i; }
    if (!act) return;
    const uint8_t flag = hub_cur_ ? coopwallet::GOLD_LULU : coopwallet::GOLD_PIPPI;
    const coopwallet::Wallet before = wallet_;
    if (wallet_.flags & flag) {   // owned: show or put away
      wallet_.flags ^= hub_cur_ ? coopwallet::HIDE_LULU : coopwallet::HIDE_PIPPI;
    } else {
      const bool allowed = hub_cur_ ? raid_open() : fossil_.machine;
      if (allowed && wallet_.coins >= coopwallet::kStatuePrice && statue_arm_ != hub_cur_) {   // 9,999 Coins: press twice
        statue_arm_ = hub_cur_; audio::play("select"); return;
      }
      const coopwallet::Result r = coopwallet::buy_statue(wallet_, flag, allowed);
      if (r != coopwallet::CW_OK) {
        audio::play("back");
        g_notices.push(r == coopwallet::CW_COINS ? "Cần 9999 Xu Đồng Đội." : hub_cur_ ? "Cần gặp Lulu (xong Ký Ức chương 10)." : "Cần mở máy phục nguyên trước.", "", -1);
        return;
      }
    }
    statue_arm_ = -1;
    if (coopwallet::save(dir_, wallet_)) audio::play("confirm");
    else { wallet_ = before; audio::play("back"); }
    return;
  }
  if (hub_ == H_TEAM) {
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + team::COUNT - 1) % team::COUNT;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % team::COUNT;
    bool act = (in.down & KEY_A) != 0;
    for (int i = 0; i < team::COUNT; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 38 + i * 14.0f, 308, 14)) { if (hub_cur_ == i) act = true; hub_cur_ = i; }
    if (!act) return;
    int64_t coins = s_->coins;
    team::Levels now = team_;   // a researched rank counts: the next coin level comes after it, never stacked on it
    now.lv[hub_cur_] = uint8_t(coopwallet::level(team_, wallet_, hub_cur_));
    if (team::buy(now, coins, hub_cur_)) {
      s_->coins = decltype(s_->coins)(coins);
      team_.lv[hub_cur_] = now.lv[hub_cur_];
      team::save(dir_, team_);
      save_now();
      audio::play("confirm");
    } else audio::play("back");
    return;
  }
  int n = 0;
  items_of(hub_, n);
  if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + n - 1) % n;
  if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % n;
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
      else {
        filter_ = pick == 0 ? 1 : 0;
        go(SC_DEX);
        if (pick == 0) {   // the PokéBox shows every region at once, with the cursor on your partner
          gen_ = kGenAll;
          static int16_t list[kMaxDex + 1];
          const int n = dex_list(*s_, gen_, filter_, list);
          for (int j = 0; j < n; ++j) if (list[j] == s_->partner) cur_ = j;
          scroll_ = std::max(0, cur_ / 6 - 3);
        }
      }
      break;
    case H_LAB:
      if (pick == 0) go(SC_PKM_LAB);
      else if (pick == 1) open_hub(H_SUPPORT);
      else if (pick == 2) open_hub(H_POWERS);
      else if (pick == 3) open_hub(H_BERRY);
      else if (pick == 4) { lulu_forms_ = false; go(SC_PKM_LULU); cur_ = lulu_.pick < 0 ? 0 : 1; }
      else if (pick == 5) open_hub(H_BUILD);
      else open_hub(H_KNOW);
      break;
    case H_RECRUIT:
      if (pick == 1) { mega_from_lab_ = true; pow_tab_ = 0; go(SC_PKM_MEGA); }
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

// ---------------- egg & support station ----------------
void App::in_support(const UiIn& in) {
  int tab = page_tab_;
  if (in.down & KEY_L) tab = 0;
  if (in.down & KEY_R) tab = 1;
  for (int i = 0; i < 2; ++i)
    if ((in.down & KEY_TOUCH) && in_rect(&in, 6 + i * 156.0f, 22, 152, 18)) tab = i;
  if (tab != page_tab_) { page_tab_ = tab; hub_cur_ = 0; egg_confirm_ = false; audio::play("select"); return; }
  if (page_tab_ == 1) {
    if (in.rep & KEY_DLEFT) hub_cur_ = (hub_cur_ + kSupportKinds - 1) % kSupportKinds;
    if (in.rep & KEY_DRIGHT) hub_cur_ = (hub_cur_ + 1) % kSupportKinds;
    if (in.rep & KEY_DUP) hub_cur_ = hub_cur_ >= 6 ? hub_cur_ - 6 : std::min(hub_cur_ + 12, kSupportKinds - 1);
    if (in.rep & KEY_DDOWN) hub_cur_ = hub_cur_ + 6 < kSupportKinds ? hub_cur_ + 6 : hub_cur_ % 6;
    for (int i = 0; i < kSupportKinds; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 4 + (i % 6) * 52.5f, 44 + (i / 6) * 57.0f, 50, 55)) hub_cur_ = i;
    return;
  }
  const int n = egg_.n;
  if (n) {
    if (in.rep & KEY_DUP) hub_cur_ = (hub_cur_ + n - 1) % n;
    if (in.rep & KEY_DDOWN) hub_cur_ = (hub_cur_ + 1) % n;
    hub_cur_ = std::min(hub_cur_, n - 1);
  }
  bool act = n && (in.down & KEY_A);
  const int first = std::max(0, std::min(hub_cur_ - 2, n - 5));
  for (int i = 0; i < 5 && first + i < n; ++i)
    if ((in.down & KEY_TOUCH) && in_rect(&in, 6, 44 + i * 27.0f, 308, 26)) { if (hub_cur_ == first + i) act = true; hub_cur_ = first + i; }
  const bool all = (in.down & KEY_X) || ((in.down & KEY_TOUCH) && in_rect(&in, 6, 184, 152, 22));
  const bool up = (in.down & KEY_Y) || ((in.down & KEY_TOUCH) && in_rect(&in, 162, 184, 152, 22));
  if (up) {   // two presses, so coins are never spent by accident
    if (egg_.level >= incubator::kLevels) { audio::play("back"); return; }
    if (!egg_confirm_) { egg_confirm_ = true; audio::play("select"); return; }
    egg_confirm_ = false;
    long long coins = s_->coins;
    if (!incubator::upgrade(egg_, coins)) { audio::play("error"); g_notices.push("Máy ấp trứng", "Không đủ xu để nâng cấp", -1); return; }
    s_->coins = decltype(s_->coins)(coins);
    save_now();
    egg_save();
    audio::play("confirm");
    return;
  }
  if (in.down || in.rep) egg_confirm_ = false;
  if (all) {
    int got = 0;
    for (int i = egg_.n - 1; i >= 0; --i)
      if (incubator::ready(egg_.egg[i])) { egg_hatch(i); ++got; }
    if (!got) { audio::play("back"); return; }
    hub_cur_ = 0;
    audio::play("confirm");
    if (got > 1) {
      char b[64];
      std::snprintf(b, sizeof(b), "Đã nở %d quả trứng", got);
      g_notices.push("Máy ấp trứng", b, -1);
    }
    return;
  }
  if (!act) return;
  if (incubator::ready(egg_.egg[hub_cur_])) {
    egg_hatch(hub_cur_);
    hub_cur_ = std::max(0, std::min(hub_cur_, egg_.n - 1));
    audio::play("confirm");
    return;
  }
  if (incubator::toggle(egg_, hub_cur_) == incubator::TG_FULL) {
    audio::play("error");
    g_notices.push("Máy ấp trứng", "Hãy tạm dừng một trứng đang ấp", -1);
    return;
  }
  egg_save();
  audio::play("select");
}

void App::egg_open() { incubator::load(dir_, egg_); }
void App::egg_save() { incubator::save(dir_, egg_); }

namespace {
struct EggCtx { const Save* s; const dexgate::Set* open; };
bool egg_eligible(void* c, int dex) {
  const EggCtx& x = *static_cast<const EggCtx*>(c);
  if (!mon_by_dex(dex) || pkmsvv_fossil_is_dex(dex)) return false;
  return incubator::egg_only(dex) || dexgate::has(*x.open, dex);   // Babies only come from eggs; the rest need their Pokedex entry
}
bool egg_legend(void*, int dex) { const Mon* m = mon_by_dex(dex); return m && m->rarity == 5; }
bool egg_owned(void* c, int dex) { return static_cast<const EggCtx*>(c)->s->owns(dex); }
}  // namespace

// A new egg from a region boss or a Rift (false: the incubator is full or nothing is eligible).
bool App::egg_reward(float baby_chance, int from) {
  if (egg_.n >= incubator::capacity(egg_)) return false;
  EggCtx ctx{s_, &dex_open_};
  const incubator::Info info{egg_eligible, egg_legend, egg_owned, &ctx};
  const float r1 = urng_.next(), r2 = urng_.next(), r3 = urng_.next(), r4 = urng_.next();
  const int dex = incubator::pick_reward(egg_, info, kNationalDex, baby_chance, r1, r2, r3, r4);
  if (!dex) return false;
  const auto f = incubator::From(incubator::egg_only(dex) && from == incubator::EF_BOSS ? incubator::EF_BABY
                                 : incubator::egg_only(dex) && from == incubator::EF_RIFT ? incubator::EF_RIFT_BABY : from);
  const bool shiny = has_shiny(dex) && urng_.next() < incubator::kShinyRate;
  return incubator::add(egg_, dex, f, shiny);
}

// Every 100 pulls bring a Baby egg; one waiting for room comes with the next pull.
void App::egg_pulls(int n) {
  if (n <= 0) return;
  egg_.pulls += uint32_t(n);
  EggCtx ctx{s_, &dex_open_};
  const incubator::Info info{egg_eligible, egg_legend, egg_owned, &ctx};
  int got = 0;
  while (incubator::pending(egg_) > 0 && egg_.n < incubator::capacity(egg_)) {
    const float r1 = urng_.next(), r2 = urng_.next();
    const int dex = incubator::pick_baby(egg_, info, r1, r2);
    if (!dex || !incubator::add(egg_, dex, incubator::EF_GACHA, has_shiny(dex) && urng_.next() < incubator::kShinyRate)) break;
    ++egg_.claimed;
    ++got;
  }
  egg_save();
  if (got) g_notices.push("Trứng Baby mới!", "Phòng nghiên cứu → Ấp trứng & hỗ trợ", -1);
}

// End of a run: kills incubate the chosen eggs; a region boss or a Rift may leave a new one.
void App::egg_tick() {
  const Game& g = *g_;
  if (inc_claimed_ || g.state != ST_OVER) return;
  inc_claimed_ = true;
  if (g.cfg.weekly || g.cfg.champion || g.cfg.rescue || g.cfg.eggrush || g.cfg.fossil || g.cfg.raid || g.cfg.arena || g.cfg.tower >= 0) return;
  const bool solo = g.nplayers == 1;
  if (!solo && !g.cfg.royale) return;   // the Web: solo Explore or Survival
  const int ready_before = incubator::ready_count(egg_);
  bool changed = incubator::advance(egg_, g.summary.kills) > 0;
  int found = 0;
  if (solo) {
    if (g.pkmsvv_badge_claimed && egg_reward(incubator::kBossBaby, incubator::EF_BOSS)) ++found;
    if (g.rifts_won > 0 && egg_reward(incubator::kRiftBaby, incubator::EF_RIFT)) ++found;
  }
  if (found || changed) egg_save();
  if (found) g_notices.push("Nhận được trứng!", "Phòng nghiên cứu → Ấp trứng & hỗ trợ", -1);
  if (incubator::ready_count(egg_) > ready_before) g_notices.push("Trứng sắp nở!", "Vào máy ấp để nở", -1);
}

// Hatch: the Pokemon joins the collection (a species already owned becomes one more individual in the PokéBox).
void App::egg_hatch(int i) {
  incubator::Egg e;
  if (!incubator::hatch(egg_, i, e)) return;
  const int dex = e.dex;
  box_open();
  if (!s_->owns(dex)) {
    s_->owned_at[dex] = now_ms();
    s_->owned_from[dex] = FROM_OTHER;
    box_ensure_first(dex);
  } else {
    box_add_rolled(dex, false);
  }
  if (e.shiny) {
    if (!s_->shiny_at[dex]) { s_->shiny_at[dex] = now_ms(); s_->shiny_from[dex] = FROM_OTHER; }
    box_add_rolled(dex, true);
  }
  if (box_ && box::auto_rank(ranks_, *box_, dex) > 0) rank_save();
  if (dexgate::add(dex_open_, dex)) dexgate::save(dir_, dex_open_);
  save_now();
  box_save();
  egg_save();
  hatch_dex_ = dex;
  hatch_shiny_ = e.shiny != 0;
}

// ---------------- top screen of the sub-pages ----------------
void App::top_hub() {
  char b[192];
  if (hub_ == H_THEME) {   // the room of the theme under the cursor, open or not
    const int t = std::max(0, std::min(hub_cur_, int(labtheme::COUNT) - 1));
    draw_built_room(wallet_, -1, t);
    C2D_DrawRectSolid(0, 214, 0, 400, 26, C2D_Color32(8, 16, 28, 225));
    r_->text_fit(labtheme::name(t), 200, 217, 390, 0.50f, C_GOLD, true, 1);
    return;
  }
  if (hub_ == H_LAB) {
    draw_built_room(wallet_);
    const int st = kLabStationOf[std::max(0, std::min(hub_cur_, kLabItems - 1))];
    if (st >= 0) {
      const LabSprite& r = kLabStation[st];
      const u32 glow = std::fmod(t_, 0.8f) < 0.4f ? C_GOLD : C2D_Color32(255, 250, 210, 255);
      for (int k = 0; k < 3; ++k) rframe(r.x - k, r.y - k, r.w + 2 * k, r.h + 2 * k, glow);
    }
    C2D_DrawRectSolid(0, 202, 0, 400, 38, C2D_Color32(8, 16, 28, 225));
    r_->text_fit(kLab[hub_cur_].name, 200, 204, 390, 0.52f, C_GOLD, true, 1);
    r_->text_fit(kLabDesc[hub_cur_], 200, 222, 392, 0.38f, C_TEXT, false, 1);
    return;
  }
  if (hub_ == H_SUPPORT) { top_support(); return; }
  if (hub_ == H_BERRY) {
    room_backdrop();
    const int i = std::max(0, std::min(hub_cur_, kBerryTypes - 1));
    r_->text("Cẩm nang Berry", 200, 8, 0.56f, C_GOLD, 1);
    card(14, 40, 120, 130, C_GOLD);
    draw_art(LA_BERRY0 + i, 29, 58, 3);
    card(146, 40, 240, 130, rgb(0x5fc8ff));
    std::snprintf(b, sizeof(b), "%s Berry", pkmsvv_berry_name(i));
    r_->text(b, 156, 46, 0.55f, C_TEXT, 0);
    const int tier = pkmsvv_berry_tier(i);
    r_->text(tier == 3 ? "Siêu hiếm" : tier == 2 ? "Hiếm" : "Thường", 156, 68, 0.36f, tier == 3 ? rgb(0xd6a6ff) : tier == 2 ? rgb(0x86bfff) : rgb(0xa7c39a), 0);
    r_->text_wrap(pkmsvv_berry_desc(i), 156, 86, 0.44f, C_TEXT, 222, 0);
    if (pkmsvv_berry_price(i)) std::snprintf(b, sizeof(b), "Mua ở Kecleon Shop: %d xu", pkmsvv_berry_price(i));
    else std::snprintf(b, sizeof(b), "Chỉ nhận từ Giải Cứu Berry");
    r_->text_fit(b, 156, 132, 222, 0.38f, C_GOLD, false, 0);
    std::snprintf(b, sizeof(b), "Trong túi: %d", int(berry_.bag[i]));
    r_->text(b, 156, 150, 0.40f, rgb(0x5fe08a), 0);
    card(14, 180, 372, 52, rgb(0x3d6b78));
    r_->text_wrap("Dùng một lần, tối đa 2 quả mỗi trận; chọn trước trận.", 200, 188, 0.38f, C_MUTED, 356, 1);
    return;
  }
  if (hub_ == H_KNOW) {
    room_backdrop();
    const int i = std::max(0, std::min(hub_cur_, kOrbKinds - 1));
    r_->text("Cầu Mystery Orb", 200, 8, 0.56f, C_GOLD, 1);
    card(14, 40, 120, 130, rgb(kOrbs[i].col));
    r_->draw_orb(i, 74, 105, 36);
    card(146, 40, 240, 130, rgb(0x5fc8ff));
    r_->text_fit(kOrbs[i].name, 156, 48, 222, 0.55f, rgb(kOrbs[i].col), false, 0);
    r_->text(kOrbs[i].foe ? "Tác động lên quái xung quanh" : "Cường hóa cho bạn", 156, 74, 0.36f, C_MUTED, 0);
    r_->text_wrap(kOrbs[i].desc, 156, 96, 0.46f, C_TEXT, 222, 0);
    card(14, 180, 372, 52, rgb(0x3d6b78));
    r_->text_wrap("Giữ tối đa 10, dùng theo thứ tự nhặt bằng A, hồi 5 giây. Boss chịu khống chế yếu hơn.", 200, 188, 0.38f, C_MUTED, 356, 1);
    return;
  }
  if (hub_ == H_POWERS) {
    room_backdrop();
    const int i = std::max(0, std::min(hub_cur_, 4));
    const Power& p = kLabPowers[i];
    r_->text("Sức mạnh đặc biệt", 200, 6, 0.54f, C_GOLD, 1);
    card(14, 32, 372, 200, C_GOLD);
    r_->text(p.name, 200, 40, 0.72f, C_TEXT, 1);
    r_->draw_power_item(power_item(i), 46, 62, 1);
    r_->draw_power_item(power_item(i), 354, 62, 1);
    if (p.dur) std::snprintf(b, sizeof(b), "%s · %d giây · hồi %d giây", p.device, p.dur, p.cd);
    else std::snprintf(b, sizeof(b), "%s · %d/%d đá đã có", p.device, mega_stones_owned(mega_), mega_pool_size(false) + mega_pool_size(true));
    r_->text_fit(b, 200, 70, 356, 0.42f, rgb(0x7fe8ff), false, 1);
    r_->text_wrap(p.summary, 200, 94, 0.46f, C_TEXT, 344, 1);
    r_->text("Điều kiện", 26, 136, 0.36f, C_GOLD, 0);
    r_->text_wrap(p.how, 26, 150, 0.40f, C_MUTED, 348, 0);
    r_->text_wrap(p.on3ds, 26, 188, 0.40f, i == 2 ? rgb(0xff9a8a) : rgb(0x5fe08a), 348, 0);
    return;
  }
  if (hub_ == H_POWCAT) {
    room_backdrop();
    const int n = catalog_size(pow_kind_), i = std::max(0, std::min(hub_cur_, n - 1));
    std::snprintf(b, sizeof(b), "%s · %d/%d", kLabPowers[pow_kind_].name, i + 1, n);
    r_->text(b, 200, 6, 0.52f, C_GOLD, 1);
    if (pow_kind_ == 0) {
      const MegaFormInfo& f = mega_form(i);
      const bool owned = mega_have(mega_, i, champ_.sky);
      card(14, 32, 180, 200, owned ? C_GOLD : rgb(0x3d6b78));
      C2D_DrawEllipseSolid(54, 188, 0, 100, 22, C2D_Color32(127, 232, 255, 60));
      if (!owned) C2D_DrawRectSolid(18, 36, 0, 172, 192, C2D_Color32(72, 104, 118, 255));   // (a black shape needs a lighter card)
      const int spr = mega_form_sprite(i);
      const AnimMeta* am = anim_meta(spr, A_IDLE);
      const float big = am ? std::fmin(3.0f, std::fmin(160.0f / float(am->w), 150.0f / float(am->h))) : 2.4f;
      draw_mon(spr, false, 104, 204, big, owned ? 0 : 3);   // like the Web: a black shape until the stone is yours
      card(204, 32, 182, 200, rgb(0x5fc8ff));
      r_->text_wrap(f.name, 214, 42, 0.52f, C_TEXT, 164, 0);
      r_->draw_power_item(f.stone[0] ? i : int(PIT_MEGA), 234, 108, f.stone[0] ? 2 : 1);
      r_->text(f.stone[0] ? "Đá Mega" : "Cách mở", 257, 90, 0.36f, C_GOLD, 0);
      r_->text_fit(f.stone[0] ? f.stone : "Hạ Rayquaza", 257, 104, 127, 0.40f, C_TEXT, false, 0);
      r_->text(owned ? "Đã sở hữu" : "Chưa sở hữu", 214, 142, 0.46f, owned ? rgb(0x5fe08a) : C_MUTED, 0);
      const int run = mega_run(f.dex);
      const bool used = run >= 0 && mega_playable(i) && mega_form_engine(run) == mega_form_engine(i);
      r_->text_wrap(!mega_playable(i) ? "Sưu tầm (chưa có hình để vào trận)" : used && mega_pair(f.dex) >= 0 ? "Đang dùng dạng này" : used ? "Dùng được trong trận"
                    : !owned ? (f.stone[0] ? "Quay đá để dùng trong trận" : "Hạ Rayquaza ở Vùng Trời để dùng") : !s_->owns(f.dex) ? "Cần có Pokémon này để dùng"
                    : !(story_.seen & 4u) || !(story_.seen & 64u) ? "Cần đọc Chương 3 và 7" : "Bấm A để dùng dạng này", 214, 168, 0.38f, used ? rgb(0x5fe08a) : C_MUTED, 164, 0);
      if (spr == f.dex) r_->text_wrap("Dạng Mega này chưa có hình", 214, 204, 0.30f, C_MUTED, 164, 0);
      else if (f.dex == 978 && !f.art) r_->text_wrap("Dùng chung hình với dạng Curly", 214, 204, 0.30f, C_MUTED, 164, 0);
      return;
    }
    const bool owned = catalog_owned(pow_kind_, i, mega_, items_, champ_.sky);
    if (pow_kind_ == 1) {
      card(60, 40, 280, 180, C_GOLD);
      r_->draw_power_item(PIT_DYNAMAX, 200, 92, 2);
      r_->text("Dynamax Band", 200, 132, 0.56f, C_TEXT, 1);
      r_->text_wrap("Mở khóa Dynamax cho mọi Pokémon đã có.", 200, 154, 0.40f, C_MUTED, 256, 1);
      r_->text(owned ? "Đã sở hữu" : "Chưa sở hữu", 200, 198, 0.42f, owned ? rgb(0x5fe08a) : C_MUTED, 1);
      return;
    }
    if (pow_kind_ == 2) {
      const GmaxForm& f = gmax_form(i);
      card(14, 32, 180, 200, owned ? C_GOLD : rgb(0x3d6b78));
      C2D_DrawEllipseSolid(54, 188, 0, 100, 22, C2D_Color32(127, 232, 255, 60));
      if (!owned) C2D_DrawRectSolid(18, 36, 0, 172, 192, C2D_Color32(72, 104, 118, 255));
      const AnimMeta* am = anim_meta(kGmaxSpriteBase + i, A_IDLE);
      const float big = am ? std::fmin(3.0f, std::fmin(160.0f / float(am->w), 150.0f / float(am->h))) : 2.0f;
      draw_mon(kGmaxSpriteBase + i, false, 104, 204, big, owned ? 0 : 3);
      card(204, 32, 182, 200, rgb(kTypeColor[f.type]));
      r_->text_fit(mon_by_dex(f.dex)->name, 214, 42, 164, 0.52f, C_TEXT, false, 0);
      r_->draw_power_item(PIT_GMAX, 234, 86, 1);
      r_->text("Max Soup", 258, 70, 0.42f, C_TEXT, 0);
      r_->text(owned ? "Đã sở hữu" : "Chưa sở hữu", 258, 88, 0.38f, owned ? rgb(0x5fe08a) : C_MUTED, 0);
      r_->text_fit(f.move, 214, 118, 164, 0.44f, C_GOLD, false, 0);
      std::snprintf(b, sizeof(b), "Hệ %s", tr(kTypeName[f.type]));
      r_->text(b, 214, 138, 0.40f, rgb(kTypeColor[f.type]), 0);
      r_->text_wrap("Cần Dynamax Band. Bản Normal và Shiny dùng chung.", 214, 164, 0.36f, C_MUTED, 164, 0);
      return;
    }
    card(60, 40, 280, 180, rgb(kTypeColor[i]));
    r_->draw_power_item(catalog_item(pow_kind_, i), 200, 82, 2);
    r_->text(kTypeName[i], 200, 118, 0.52f, C_TEXT, 1);
    r_->text(owned ? "Đã sở hữu" : "Chưa sở hữu", 200, 198, 0.40f, owned ? rgb(0x5fe08a) : C_MUTED, 1);
    if (pow_kind_ == 3) {
      r_->text("Tuyệt chiêu Z", 200, 142, 0.38f, C_MUTED, 1);
      r_->text_fit(kZMoveName[i], 200, 158, 264, 0.56f, C_GOLD, true, 1);
    } else {
      r_->text_wrap("Terastal hệ này: chiêu cùng hệ mạnh hơn trong 30 giây.", 200, 146, 0.42f, C_TEXT, 256, 1);
    }
    return;
  }
  if (hub_ == H_BUILD || hub_ == H_MACHINE) {
    const int st = hub_ == H_MACHINE ? build_station_ : hub_cur_;
    draw_built_room(wallet_, hub_ == H_MACHINE && build_preview_ ? build_station_ : -1);
    if (st < coopwallet::ST_COUNT) rframe(kLabStation[st].x, kLabStation[st].y, kLabStation[st].w, kLabStation[st].h, C_GOLD);
    C2D_DrawRectSolid(0, 0, 0, 400, 24, C2D_Color32(9, 18, 30, 215));
    std::snprintf(b, sizeof(b), "%s · %lu Xu Đồng Đội", st < coopwallet::ST_COUNT ? coopwallet::station_name(st) : "Tượng vàng", static_cast<unsigned long>(wallet_.coins));
    r_->text_fit(b, 200, 5, 380, 0.44f, C_GOLD, true, 1);
    return;
  }
  if (hub_ == H_STATUE) {
    const bool lulu = hub_cur_ == 1;
    room_backdrop();
    r_->text("Tượng vàng", 200, 8, 0.56f, C_GOLD, 1);
    card(20, 38, 360, 190, C_GOLD);
    draw_skin(lulu ? SA_GOLD_LULU : SA_GOLD_PIPPI, 30, 56, 2);
    r_->text_fit(lulu ? "Lulu huyền thoại" : "Tượng Vàng Giáo sư Pippi", 136, 50, 234, 0.50f, C_GOLD, true, 0);
    r_->text_wrap(lulu ? "Lulu tự đổi dạng tiến hóa theo tình huống trong Tháp Thiên Không. Không cần trưng bày."
                       : "Mọi kỹ năng Pippi hoạt động trong Khám phá, gọi em họ 18%, hiệu quả +20%, hồi chiêu -10%, hồi sinh không cần Thân thiết 10. Không cần trưng bày.",
                  136, 76, 0.40f, C_TEXT, 232, 0);
    const uint8_t own = lulu ? coopwallet::GOLD_LULU : coopwallet::GOLD_PIPPI;
    if (wallet_.flags & own) std::snprintf(b, sizeof(b), "Đã sở hữu");
    else std::snprintf(b, sizeof(b), "Giá 9999 Xu Đồng Đội · đang có %lu", static_cast<unsigned long>(wallet_.coins));
    r_->text_fit(b, 200, 200, 340, 0.44f, C_MUTED, false, 1);
    return;
  }
  if (hub_ == H_TEAM) {
    room_backdrop();
    const int i = std::max(0, std::min(hub_cur_, int(team::COUNT) - 1));
    const team::Def& d = team::def(i);
    r_->text("Nâng cấp toàn đội", 200, 8, 0.56f, C_GOLD, 1);
    card(30, 40, 340, 180, C_GOLD);
    r_->draw_cs_icon(CSI_TROPHY, 64, 78, 1.6f);
    r_->text_fit(d.name, 96, 56, 262, 0.60f, C_TEXT, false, 0);
    const int lv = coopwallet::level(team_, wallet_, i);
    std::snprintf(b, sizeof(b), "Cấp %d/%d", lv, d.max);
    r_->text(b, 96, 82, 0.44f, C_MUTED, 0);
    bar(48, 112, 304, 14, float(lv) / float(d.max), rgb(0x5fe08a));
    std::snprintf(b, sizeof(b), "%s mỗi cấp", d.unit);
    r_->text_fit(b, 200, 134, 320, 0.50f, rgb(0x7fe8ff), false, 1);
    if (lv >= d.max) std::snprintf(b, sizeof(b), "Đã đạt cấp tối đa");
    else std::snprintf(b, sizeof(b), "Cấp tiếp theo: %lld xu", static_cast<long long>(team::cost(i, lv)));
    r_->text(b, 200, 164, 0.46f, C_GOLD, 1);
    r_->text("Có tác dụng khi Khám phá một mình", 200, 196, 0.36f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_RANK) {
    room_backdrop();
    r_->text("Nâng Rank", 200, 8, 0.56f, C_GOLD, 1);
    const int n = rank_list(ranks_, g_rank_rows);
    if (!n) { r_->text_wrap("Chiêu mộ ra Pokémon đã có để nhận bản trùng.", 200, 100, 0.46f, C_TEXT, 340, 1); return; }
    const int d = g_rank_rows[std::max(0, std::min(hub_cur_, n - 1))];
    card(14, 40, 180, 190, C_GOLD);
    draw_mon(d, false, 104, 196, 2.6f);
    card(204, 40, 182, 190, rgb(0x5fc8ff));
    r_->text_fit(mon_by_dex(d) ? mon_by_dex(d)->name : "?", 214, 50, 164, 0.56f, C_TEXT, false, 0);
    std::snprintf(b, sizeof(b), "Rank %d/%d", int(ranks_.level[d]), rank::kMax);
    r_->text(b, 214, 78, 0.50f, C_GOLD, 0);
    bar(214, 100, 160, 12, float(ranks_.level[d]) / float(rank::kMax), C_GOLD);
    std::snprintf(b, sizeof(b), "Bản trùng: %d", int(ranks_.copies[d]));
    r_->text(b, 214, 122, 0.42f, C_MUTED, 0);
    r_->text_wrap("Mỗi Rank: +6% HP và sát thương; Rank 4 trở lên giảm 5% hồi chiêu.", 214, 146, 0.38f, C_TEXT, 164, 0);
    return;
  }
  // Pokémon, Recruitment and Upgrades: the picked entry, big
  room_backdrop(190);
  int n = 0;
  const Item* items = items_of(hub_, n);
  const Item& it = items[std::max(0, std::min(hub_cur_, n - 1))];
  r_->text(hub_ == H_POKEMON ? "Pokémon" : hub_ == H_RECRUIT ? "Chiêu mộ" : "Nâng cấp", 200, 8, 0.56f, C_GOLD, 1);
  card(40, 40, 320, 182, C_GOLD);
  if (it.icon == kMewIcon) draw_mon(151, false, 200, 108, 2);
  else r_->draw_cs_icon(it.icon, 200, 84, 2);
  r_->text_fit(it.name, 200, 122, 304, 0.66f, C_TEXT, true, 1);
  r_->text_fit(it.note, 200, 150, 304, 0.42f, C_MUTED, false, 1);
  if (hub_ == H_RECRUIT) {
    if (hub_cur_ == 0) std::snprintf(b, sizeof(b), "Vé: %d · Vé x10: %d", int(s_->t1), int(s_->t10));
    else std::snprintf(b, sizeof(b), "Điểm Arena: %d", int(mega_.points));
  } else {
    std::snprintf(b, sizeof(b), "Xu: %lld", static_cast<long long>(s_->coins));
  }
  r_->text(b, 200, 186, 0.46f, rgb(0x5fe08a), 1);
}

void App::top_support() {
  char b[192], nm[48];
  room_backdrop();
  if (hatch_dex_) {
    const Mon* m = mon_by_dex(hatch_dex_);
    r_->text("Trứng đã nở!", 200, 10, 0.66f, C_GOLD, 1);
    C2D_DrawCircleSolid(200, 130, 0, 70, C2D_Color32(255, 232, 150, 50));
    C2D_DrawCircleSolid(200, 130, 0, 46, C2D_Color32(255, 240, 190, 70));
    draw_mon(hatch_dex_, hatch_shiny_ && s_->owns_shiny(hatch_dex_), 200, 184, 3);
    std::snprintf(b, sizeof(b), "%s%s", m ? m->name : "?", hatch_shiny_ ? " · Shiny" : "");
    r_->text(b, 200, 204, 0.60f, C_TEXT, 1);
    return;
  }
  if (page_tab_ == 0) {
    std::snprintf(b, sizeof(b), "Máy ấp trứng · Cấp %d/%d", int(egg_.level), incubator::kLevels);
    r_->text(b, 200, 6, 0.50f, C_GOLD, 1);
    draw_art(LA_INC1 + egg_.level - 1, 6, 34, 1.5f);
    card(204, 34, 190, 132, rgb(0x5fc8ff));
    std::snprintf(b, sizeof(b), "Kho trứng %d/%d", egg_.n, incubator::capacity(egg_));
    r_->text(b, 214, 40, 0.44f, C_TEXT, 0);
    bar(214, 60, 170, 10, float(egg_.n) / float(incubator::capacity(egg_)), rgb(0xe9bf54));
    std::snprintf(b, sizeof(b), "Đang ấp %d/%d", incubator::running(egg_), incubator::slots(egg_));
    r_->text(b, 214, 76, 0.44f, C_TEXT, 0);
    int slot = 0;
    for (int i = 0; i < egg_.n && slot < incubator::slots(egg_); ++i) {
      if (!egg_.egg[i].active) continue;
      draw_art(incubator::ready(egg_.egg[i]) ? LA_EGG_CRACK : LA_EGG, 214 + slot * 44.0f, 98, 2);
      std::snprintf(b, sizeof(b), "%d%%", int(egg_.egg[i].kills) * 100 / std::max(1, int(egg_.egg[i].goal)));
      r_->text(b, 230 + slot * 44.0f, 136, 0.32f, C_MUTED, 1);
      ++slot;
    }
    for (; slot < incubator::slots(egg_); ++slot) {
      C2D_ImageTint tint;
      C2D_PlainImageTint(&tint, C2D_Color32(0, 0, 0, 255), 0.85f);
      draw_art(LA_EGG, 214 + slot * 44.0f, 98, 2, &tint);
      r_->text("Trống", 230 + slot * 44.0f, 136, 0.30f, C_MUTED, 1);
    }
    std::snprintf(b, sizeof(b), "Đã nở: %u · Đã quay: %u", unsigned(egg_.hatched), unsigned(egg_.pulls));
    r_->text(b, 214, 150, 0.30f, C_MUTED, 0);
    card(6, 172, 388, 62, C_GOLD);
    if (egg_.n) {
      const incubator::Egg& e = egg_.egg[std::max(0, std::min(hub_cur_, egg_.n - 1))];
      draw_art(incubator::ready(e) ? LA_EGG_CRACK : LA_EGG, 16, 182, 2.4f);
      r_->text(egg_name(e, nm, sizeof(nm)), 66, 176, 0.46f, egg_colour(e), 0);
      bar(66, 198, 316, 12, float(e.kills) / float(std::max(1, int(e.goal))), rgb(0xe9bf54));
      std::snprintf(b, sizeof(b), "Hạ %d/%d quái · %s", int(e.kills), int(e.goal), incubator::ready(e) ? "Sẵn sàng nở" : e.active ? "Đang ấp" : "Chờ ấp");
      r_->text(b, 66, 214, 0.38f, C_TEXT, 0);
    } else {
      r_->text_wrap("Chưa có trứng. Trứng đến từ boss vùng (phút 15), thắng Rift và mỗi 100 lượt Chiêu mộ. Hạ quái trong Khám phá để ấp.", 200, 178, 0.38f, C_TEXT, 372, 1);
    }
    return;
  }
  const int k = std::max(0, std::min(hub_cur_, kSupportKinds - 1));
  const SupportDef& d = pkmsvv_support_def(k);
  const Mon* m = mon_by_dex(d.dex);
  const bool known = support_bond_.hatched[k] > 0;
  r_->text("Pokémon hỗ trợ", 200, 6, 0.52f, C_GOLD, 1);
  card(6, 32, 150, 202, known ? C_GOLD : rgb(0x3d6b78));
  C2D_DrawCircleSolid(81, 140, 0, 62, C2D_Color32(190, 226, 240, known ? 30 : 90));
  C2D_DrawEllipseSolid(30, 178, 0, 102, 22, C2D_Color32(127, 232, 255, 55));
  draw_mon(d.dex, false, 81, 190, 3, known ? 0 : 3);
  card(162, 32, 232, 202, rgb(0x5fc8ff));
  r_->text_fit(known && m ? m->name : "???", 172, 38, 140, 0.56f, C_TEXT, false, 0);
  const bool super = d.dex == 151 || d.dex == 385, rare = d.dex == 132 || d.dex == 446;
  r_->text(super ? "Siêu hiếm" : rare ? "Hiếm" : "Thường", 384, 42, 0.36f,
           super ? rgb(0xd6a6ff) : rare ? rgb(0x86bfff) : rgb(0xa7c39a), 2);
  r_->text(kRoleTitle[k], 172, 64, 0.46f, C_GOLD, 0);
  const float after = 82 + r_->text_wrap(kRoleDesc[k], 172, 82, 0.38f, C_TEXT, 214, 0);
  if (!known) {
    r_->text_wrap("Chưa mở: nhặt tổ trứng khi Khám phá một mình và ấp nở loài này.", 172, std::max(146.0f, after + 8), 0.38f, C_MUTED, 214, 0);
    return;
  }
  (void)after;
  const float a = pkmsvv_support_affinity(support_bond_, k);
  std::snprintf(b, sizeof(b), "Thân thiết %d%%%s", int(a * 100), a >= 1 ? " · tối đa" : "");
  r_->text(b, 172, 138, 0.38f, C_TEXT, 0);
  bar(172, 156, 212, 10, a, rgb(0xff8ad8));
  std::snprintf(b, sizeof(b), "Hiệu quả x%.2f · hồi %.1f giây", pkmsvv_support_multiplier(support_bond_, k), pkmsvv_support_cooldown(support_bond_, k, false));
  r_->text_fit(b, 172, 172, 214, 0.38f, rgb(0x5fe08a), false, 0);
  std::snprintf(b, sizeof(b), "Shiny hồi chiêu nhanh: %.1f giây", pkmsvv_support_cooldown(support_bond_, k, true));
  r_->text_fit(b, 172, 188, 214, 0.34f, C_GOLD, false, 0);
  r_->text_wrap("Càng thân thiết, hiệu quả càng cao và hồi chiêu càng ngắn.", 172, 204, 0.30f, C_MUTED, 214, 0);
}

// ---------------- bottom screen of the sub-pages ----------------
void App::bottom_hub() {
  char b[128], nm[48];
  if (hub_ == H_THEME) {
    const int maxed = labtheme::maxed(team_, wallet_);
    const bool winter = lab_winter();
    const int now = labtheme::resolve(lab_theme_, maxed, winter);
    r_->text("Đổi nền phòng", 160, 22, 0.42f, C_GOLD, 1);
    r_->text_fit("Chỉ đổi nền tổng, không đổi cấp máy hay skin đang dùng.", 160, 42, 308, 0.32f, C_MUTED, false, 1);
    for (int i = 0; i < labtheme::kListed; ++i) {
      const float y = 62 + i * 48.0f;
      const bool open = labtheme::open(i, maxed, winter);
      key_box(6, y, 308, 44, i == hub_cur_);
      r_->text_fit(labtheme::name(i), 14, y + 5, 210, 0.42f, open ? C_TEXT : C_MUTED, false, 0);
      if (i == labtheme::FULL) std::snprintf(b, sizeof(b), "Máy đạt MAX: %d/%d", maxed, int(coopwallet::ST_COUNT));
      else std::snprintf(b, sizeof(b), "%s", i == labtheme::CLASSIC ? "Luôn mở" : winter ? "Đang diễn ra" : "Chỉ mở khi có sự kiện");
      r_->text_fit(b, 14, y + 25, 210, 0.32f, C_MUTED, false, 0);
      r_->text(i == now ? "Đang dùng" : open ? "Chọn" : "Chưa mở", 306, y + 14, 0.36f, i == now ? C_GOLD : open ? rgb(0x5fe08a) : C_MUTED, 2);
    }
    r_->text("A: dùng nền này · B: quay lại", 160, 222, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_BUILD) {
    std::snprintf(b, sizeof(b), "Xây dựng · %lu Xu Đồng Đội", static_cast<unsigned long>(wallet_.coins));
    r_->text_fit(b, 160, 22, 300, 0.40f, C_GOLD, true, 1);
    for (int i = 0; i <= coopwallet::ST_COUNT; ++i) {
      const float y = 40 + i * 28.0f;
      key_box(6, y, 308, 26, i == hub_cur_);
      if (i == coopwallet::ST_COUNT) {
        draw_skin(SA_GOLD_PIPPI, 10, y + 1, 0.45f);
        r_->text_fit("Tượng vàng", 40, y + 5, 180, 0.42f, C_GOLD, true, 0);
        r_->text("9999", 308, y + 7, 0.34f, C_MUTED, 2);
        continue;
      }
      r_->text_fit(coopwallet::station_name(i), 16, y + 5, 170, 0.42f, C_TEXT, false, 0);
      r_->text(coopwallet::upgraded(wallet_, i) ? "Bản hoàng gia" : "Cơ bản", 308, y + 7, 0.32f, coopwallet::upgraded(wallet_, i) ? C_GOLD : C_MUTED, 2);
    }
    r_->text("A: mở · B: quay lại", 160, 222, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_MACHINE) {
    std::snprintf(b, sizeof(b), "%s · %lu Xu Đồng Đội", coopwallet::station_name(build_station_), static_cast<unsigned long>(wallet_.coins));
    r_->text_fit(b, 160, 22, 300, 0.40f, C_GOLD, true, 1);
    int stats[coopwallet::kStationStats];
    const int n = coopwallet::station_stats(build_station_, stats);
    for (int i = 0; i < n; ++i) {
      const float y = 44 + i * 42.0f;
      const team::Def& d = team::def(stats[i]);
      const int lv = coopwallet::level(team_, wallet_, stats[i]);
      key_box(6, y, 308, 38, i == hub_cur_);
      r_->text_fit(d.name, 14, y + 4, 190, 0.40f, C_TEXT, false, 0);
      std::snprintf(b, sizeof(b), "%s mỗi cấp · cấp %d/%d", d.unit, lv, d.max);
      r_->text_fit(b, 14, y + 21, 220, 0.32f, C_MUTED, false, 0);
      if (lv >= d.max) r_->text("Tối đa", 308, y + 12, 0.36f, rgb(0x5fe08a), 2);
      else { std::snprintf(b, sizeof(b), "%lu Xu", static_cast<unsigned long>(coopwallet::price(stats[i], lv))); r_->text(b, 308, y + 12, 0.38f, C_GOLD, 2); }
    }
    key_box(6, 176, 308, 22, build_preview_);
    r_->text(build_preview_ ? "Y: bỏ xem thử" : "Y: xem thử ngoại hình (miễn phí)", 160, 180, 0.36f, C_TEXT, 1);
    r_->text(fossil_.machine ? "A: nâng cấp · B: quay lại" : "Thắng Co-op một lần để mở máy", 160, 222, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_STATUE) {
    std::snprintf(b, sizeof(b), "Tượng vàng · %lu Xu Đồng Đội", static_cast<unsigned long>(wallet_.coins));
    r_->text_fit(b, 160, 22, 300, 0.40f, C_GOLD, true, 1);
    for (int i = 0; i < 2; ++i) {
      const float y = 44 + i * 74.0f;
      const uint8_t own = i ? coopwallet::GOLD_LULU : coopwallet::GOLD_PIPPI, hide = i ? coopwallet::HIDE_LULU : coopwallet::HIDE_PIPPI;
      key_box(6, y, 308, 70, i == hub_cur_);
      draw_skin(i ? SA_GOLD_LULU : SA_GOLD_PIPPI, 12, y + 8, 1);
      r_->text_fit(i ? "Lulu huyền thoại" : "Tượng Vàng Pippi", 70, y + 10, 236, 0.44f, C_TEXT, false, 0);
      const char* state = !(wallet_.flags & own) ? (statue_arm_ == i ? "Bấm A lần nữa để mua" : "Mua · 9999 Xu Đồng Đội")
                          : (wallet_.flags & hide) ? "Đang cất · A: trưng bày" : "Đang trưng bày · A: cất";
      r_->text_fit(state, 70, y + 40, 236, 0.38f, statue_arm_ == i ? C_GOLD : C_MUTED, false, 0);
    }
    r_->text("B: quay lại", 160, 222, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_TEAM) {
    std::snprintf(b, sizeof(b), "Toàn đội · %lld xu", static_cast<long long>(s_->coins));
    r_->text_fit(b, 160, 24, 300, 0.40f, C_GOLD, true, 1);
    for (int i = 0; i < team::COUNT; ++i) {
      const float y = 38 + i * 14.0f;
      const team::Def& d = team::def(i);
      const int lv = coopwallet::level(team_, wallet_, i);
      C2D_DrawRectSolid(6, y, 0, 308, 13, i == hub_cur_ ? C_SEL : C_PANEL);
      r_->text_fit(d.name, 10, y + 1, 140, 0.30f, C_TEXT, false, 0);
      std::snprintf(b, sizeof(b), "%d/%d", lv, d.max);
      r_->text(b, 186, y + 1, 0.30f, C_MUTED, 1);
      if (lv >= d.max) r_->text("Tối đa", 310, y + 1, 0.30f, rgb(0x5fe08a), 2);
      else { std::snprintf(b, sizeof(b), "%lld xu", static_cast<long long>(team::cost(i, lv))); r_->text(b, 310, y + 1, 0.30f, C_GOLD, 2); }
    }
    r_->text("A: mua · B: quay lại", 160, 214, 0.32f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_KNOW) {
    r_->text("Chọn một loại Orb", 160, 22, 0.42f, C_GOLD, 1);
    for (int i = 0; i < kOrbKinds; ++i) {
      const float y = 40 + i * 28.0f;
      key_box(6, y, 308, 26, i == hub_cur_);
      r_->draw_orb(i, 20, y + 13, 9);
      r_->text_fit(kOrbs[i].name, 36, y + 5, 270, 0.44f, rgb(kOrbs[i].col), false, 0);
    }
    r_->text("B: quay lại", 160, 214, 0.32f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_POWERS) {
    r_->text("Tra cứu năm sức mạnh", 160, 22, 0.42f, C_GOLD, 1);
    for (int i = 0; i < 5; ++i) {
      const float y = 40 + i * 30.0f;
      key_box(6, y, 308, 28, i == hub_cur_);
      r_->draw_power_item(power_item(i), 22, y + 14, 0.75f);
      r_->text(kLabPowers[i].name, 40, y + 5, 0.46f, C_TEXT, 0);
      r_->text(catalog_size(i) ? "Danh mục >" : "", 308, y + 7, 0.34f, C_MUTED, 2);
    }
    key_box(60, 194, 200, 20, false);
    r_->text("Y: Chiêu mộ sức mạnh này", 160, 197, 0.36f, C_GOLD, 1);
    r_->text("A: mở danh mục · B: quay lại", 160, 218, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_POWCAT) {
    const int n = catalog_size(pow_kind_), cur = std::max(0, std::min(hub_cur_, n - 1)), first = cur / kCatPage * kCatPage;
    int have = 0;
    for (int i = 0; i < n; ++i) have += catalog_owned(pow_kind_, i, mega_, items_, champ_.sky);
    std::snprintf(b, sizeof(b), "%s · đã có %d/%d · trang %d/%d", kLabPowers[pow_kind_].name, have, n, first / kCatPage + 1, (n + kCatPage - 1) / kCatPage);
    r_->text_fit(b, 160, 22, 308, 0.38f, C_GOLD, true, 1);
    for (int i = 0; i < kCatPage && first + i < n; ++i) {
      const int k = first + i;
      const float x = kCatX + (i % kCatCols) * kCatW, y = kCatY + (i / kCatCols) * kCatH, mid = x + (kCatW - 2) / 2;
      const bool own = catalog_owned(pow_kind_, k, mega_, items_, champ_.sky);
      const bool bare = pow_kind_ == 0 && !mega_form(k).stone[0];   // (Mega Rayquaza has no stone: its own shape instead)
      rrect(x, y, kCatW - 2, kCatH - 2, own ? C2D_Color32(46, 58, 62, 255) : pow_kind_ == 2 || bare ? C2D_Color32(72, 104, 118, 255) : C2D_Color32(20, 34, 46, 255));   // (silhouettes need a lighter cell)
      rframe(x, y, kCatW - 2, kCatH - 2, k == cur ? C_TEXT : own ? C_GOLD : rgb(0x3d6b78));
      if (k == cur) rframe(x + 1, y + 1, kCatW - 4, kCatH - 4, C_TEXT);
      if (pow_kind_ == 2 || bare) {
        const int spr = bare ? mega_form_sprite(k) : kGmaxSpriteBase + k;
        const AnimMeta* am = anim_meta(spr, A_IDLE);
        draw_mon(spr, false, mid, y + 34, am ? std::fmin(1.0f, std::fmin(60.0f / float(am->w), 34.0f / float(am->h))) : 0.5f, own ? 0 : 3);
      } else r_->draw_power_item(catalog_item(pow_kind_, k), mid, y + 17, pow_kind_ == 0 ? 2.0f : 1.0f);
      r_->text_fit(pow_kind_ == 0 ? mega_form(k).name : pow_kind_ == 1 ? "Dynamax Band" : pow_kind_ == 2 ? mon_by_dex(gmax_form(k).dex)->name : kTypeName[k], mid, y + 33, kCatW - 8, 0.32f, C_TEXT, false, 1);
      r_->text(own ? "Đã có" : "Chưa có", mid, y + 43, 0.28f, own ? rgb(0x5fe08a) : pow_kind_ == 2 || bare ? rgb(0xc4d4dc) : C_MUTED, 1);
    }
    r_->text(pow_kind_ == 0 && mega_pair(mega_form(cur).dex) >= 0 ? "A: dùng dạng này · L / R: đổi trang · B: quay lại" : "L / R: đổi trang · B: quay lại", 160, 220, 0.30f, C_MUTED, 1);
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
      if (ranks_.level[d] >= rank::kMax) r_->text("Tối đa", 310, y + 2, 0.32f, rgb(0x5fe08a), 2);
      else { std::snprintf(b, sizeof(b), "bản trùng %d/%d", int(ranks_.copies[d]), int(ranks_.level[d]) + 1); r_->text(b, 310, y + 2, 0.30f, C_MUTED, 2); }
    }
    if (!n) r_->text("Chưa có bản trùng. Chiêu mộ để nhận thêm.", 160, 110, 0.36f, C_MUTED, 1);
    r_->text("Đủ bản trùng thì Rank tự tăng · B: quay lại", 160, 214, 0.30f, C_MUTED, 1);
    return;
  }
  if (hub_ == H_SUPPORT) {
    if (hatch_dex_) { r_->text("A: tiếp tục", 160, 112, 0.56f, C_GOLD, 1); return; }
    for (int i = 0; i < 2; ++i) {
      key_box(6 + i * 156.0f, 22, 152, 18, page_tab_ == i);
      r_->text(i == 0 ? "L · Trứng thu phục" : "R · Pokémon hỗ trợ", 82 + i * 156.0f, 24, 0.36f, page_tab_ == i ? C_GOLD : C_MUTED, 1);
    }
    if (page_tab_ == 1) {
      for (int i = 0; i < kSupportKinds; ++i) {
        const float x = 4 + (i % 6) * 52.5f, y = 44 + (i / 6) * 57.0f;
        const SupportDef& d = pkmsvv_support_def(i);
        const bool known = support_bond_.hatched[i] > 0;
        key_box(x, y, 50, 55, i == hub_cur_);
        if (!known) C2D_DrawCircleSolid(x + 25, y + 25, 0, 18, C2D_Color32(190, 226, 240, 70));
        draw_mon(d.dex, false, x + 25, y + 40, 1.0f, known ? 0 : 3);
        r_->text_fit(known && mon_by_dex(d.dex) ? mon_by_dex(d.dex)->name : "???", x + 25, y + 43, 48, 0.28f, known ? C_TEXT : C_MUTED, false, 1);
      }
      r_->text("Chạm hoặc Trái/Phải để xem · B: quay lại", 160, 218, 0.30f, C_MUTED, 1);
      return;
    }
    const int n = egg_.n, cur = std::max(0, std::min(hub_cur_, n - 1)), first = std::max(0, std::min(cur - 2, n - 5));
    for (int i = 0; i < 5 && first + i < n; ++i) {
      const incubator::Egg& e = egg_.egg[first + i];
      const float y = 44 + i * 27.0f;
      key_box(6, y, 308, 26, first + i == cur);
      draw_art(incubator::ready(e) ? LA_EGG_CRACK : LA_EGG, 12, y + 4, 1);
      r_->text_fit(egg_name(e, nm, sizeof(nm)), 36, y + 2, 160, 0.36f, egg_colour(e), false, 0);
      bar(36, y + 16, 180, 7, float(e.kills) / float(std::max(1, int(e.goal))), rgb(0xe9bf54));
      r_->text(incubator::ready(e) ? "A: Nở" : e.active ? "Đang ấp" : "A: Ấp", 308, y + 7, 0.36f, incubator::ready(e) ? rgb(0x5fe08a) : e.active ? C_GOLD : C_MUTED, 2);
    }
    if (!n) r_->text("Chưa có trứng thu phục", 160, 100, 0.44f, C_MUTED, 1);
    key_box(6, 184, 152, 22, false);
    std::snprintf(b, sizeof(b), "X: Nở tất cả (%d)", incubator::ready_count(egg_));
    r_->text_fit(b, 82, 188, 146, 0.36f, incubator::ready_count(egg_) ? C_TEXT : C_MUTED, false, 1);
    key_box(162, 184, 152, 22, egg_confirm_);
    if (egg_.level >= incubator::kLevels) std::snprintf(b, sizeof(b), "Máy đã tối đa");
    else std::snprintf(b, sizeof(b), egg_confirm_ ? "Y lần nữa: %d xu" : "Y: Nâng máy %d xu", incubator::kLevel[egg_.level].cost);
    r_->text_fit(b, 238, 188, 146, 0.36f, C_GOLD, false, 1);
    std::snprintf(b, sizeof(b), "Xu: %lld · A: chọn ấp · B: quay lại", static_cast<long long>(s_->coins));
    r_->text_fit(b, 160, 216, 310, 0.30f, C_MUTED, false, 1);
    return;
  }
  if (hub_ == H_BERRY) {
    r_->text("Chọn một loại Berry", 160, 24, 0.42f, C_GOLD, 1);
    for (int i = 0; i < kBerryTypes; ++i) {
      const float x = 6 + (i % 5) * 62.0f, y = 44 + (i / 5) * 80.0f;
      key_box(x, y, 60, 76, i == hub_cur_);
      draw_art(LA_BERRY0 + i, x + 15, y + 6, 1);
      r_->text_fit(pkmsvv_berry_name(i), x + 30, y + 40, 56, 0.32f, C_TEXT, false, 1);
      std::snprintf(b, sizeof(b), "x%d", int(berry_.bag[i]));
      r_->text(b, x + 30, y + 56, 0.36f, berry_.bag[i] ? C_GOLD : C_MUTED, 1);
    }
    r_->text("B: quay lại", 160, 216, 0.32f, C_MUTED, 1);
    return;
  }
  int n = 0;
  const Item* items = items_of(hub_, n);
  if (hub_ == H_LAB) {
    C2D_DrawRectSolid(6, 22, 0, 308, 42, C2D_Color32(32, 58, 70, 255));
    rframe(6, 22, 308, 42, rgb(0xf5a9c8));
    r_->draw_pippi_face(PF_HAPPY, 9, 23, 1);
    r_->text("Giáo sư Pippi", 54, 24, 0.34f, C_GOLD, 0);
    r_->text_wrap(kLabTip[std::max(0, std::min(hub_cur_, kLabItems - 1))], 54, 36, 0.32f, C_TEXT, 254, 0);
  } else {
    r_->text(hub_ == H_POKEMON ? "Pokémon" : hub_ == H_RECRUIT ? "Chiêu mộ" : "Nâng cấp", 160, 24, 0.42f, C_GOLD, 1);
  }
  for (int i = 0; i < n; ++i) {
    float x, y, w, h;
    item_box(hub_, i, x, y, w, h);
    const bool sel = i == hub_cur_;
    C2D_DrawRectSolid(x, y, 0, w, h, sel ? C_SEL : C_PANEL);
    C2D_DrawRectSolid(x, y, 0, 3, h, sel ? C_GOLD : rgb(0x5fc8ff));
    if (hub_ == H_LAB) {
      r_->draw_cs_icon(items[i].icon, x + 18, y + h / 2, 0.65f);
      r_->text_fit(items[i].name, x + 34, y + 3, 170, 0.40f, C_TEXT, false, 0);
      r_->text_fit(items[i].note, x + w - 6, y + 5, 100, 0.30f, C_MUTED, false, 2);
      continue;
    }
    if (items[i].icon == kMewIcon) draw_mon(151, false, x + 22, y + h / 2 + 15, 1);
    else r_->draw_cs_icon(items[i].icon, x + 22, y + h / 2, 1);
    r_->text_fit(items[i].name, x + 42, y + h / 2 - 14, w - 46, 0.40f, C_TEXT, false, 0);
    r_->text_fit(items[i].note, x + 42, y + h / 2 + 3, w - 46, 0.30f, C_MUTED, false, 0);
  }
  if (hub_ == H_LAB) {
    r_->text("A: mở · B: quay lại", 100, 225, 0.30f, C_MUTED, 1);
    key_box(196, 222, 118, 17, false);
    r_->text("Y: Đổi nền", 255, 224, 0.34f, C_GOLD, 1);
    return;
  }
  r_->text("A: mở · B: quay lại", 160, 222, 0.30f, C_MUTED, 1);
}

// ---------------- companion: Pippi or Lulu first, then Lulu's forms (as in the Web Lab) ----------------
void App::in_pkm_lulu(const UiIn& in) {
  if (in.down & KEY_B) {
    audio::play("select");
    if (lulu_forms_) { lulu_forms_ = false; cur_ = 1; return; }
    go(hub_ ? SC_MENU : SC_PKM_LAB);
    return;
  }
  if (!lulu_forms_) {
    if (in.rep & (KEY_DLEFT | KEY_DRIGHT | KEY_DUP | KEY_DDOWN)) cur_ ^= 1;
    int pick = -1;
    for (int i = 0; i < 2; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 8 + i * 156.0f, 40, 148, 160)) pick = cur_ = i;
    if (in.down & KEY_A) pick = cur_;
    if (pick < 0) return;
    audio::play("select");
    if (pick == 0) {
      lulu_.pick = -1;
      lulu_save(dir_, lulu_);
      cur_ = 0;
      go(SC_PKM_PIPPI);
    } else {
      lulu_forms_ = true;
      cur_ = lulu_.pick < 0 ? 0 : lulu_.pick;
    }
    return;
  }
  cur_ = std::max(0, std::min(cur_, kLuluForms - 1));
  if (in.rep & KEY_DLEFT) cur_ = (cur_ + kLuluForms - 1) % kLuluForms;
  if (in.rep & KEY_DRIGHT) cur_ = (cur_ + 1) % kLuluForms;
  if (in.rep & KEY_DUP) cur_ = (cur_ + kLuluForms - 3) % kLuluForms;
  if (in.rep & KEY_DDOWN) cur_ = (cur_ + 3) % kLuluForms;
  int pick = -1;
  for (int i = 0; i < kLuluForms; ++i)
    if ((in.down & KEY_TOUCH) && in_rect(&in, 8 + (i % 3) * 103.0f, 40 + (i / 3) * 56.0f, 99, 54)) { if (cur_ == i) pick = i; cur_ = i; }
  if (in.down & KEY_A) pick = cur_;
  if (pick < 0) return;
  if (!raid_open()) { audio::play("error"); g_notices.push("Lulu", "Mở sau Chương 10", -1); return; }
  lulu_.pick = int8_t(pick);
  lulu_save(dir_, lulu_);
  audio::play("confirm");
}

void App::top_pkm_lulu() {
  char b[96];
  room_backdrop();
  r_->text("Bạn đồng hành", 200, 8, 0.56f, C_GOLD, 1);
  card(14, 36, 180, 196, C_GOLD);
  card(204, 36, 182, 196, rgb(0x5fc8ff));
  C2D_DrawEllipseSolid(46, 184, 0, 116, 24, C2D_Color32(245, 169, 200, 60));
  if (!lulu_forms_) {
    const bool pippi = cur_ == 0;
    draw_mon(pippi ? 35 : 133, false, 104, 196, 3);
    if (pippi) r_->draw_pippi_face(PF_HAPPY, 214, 46, 1.4f);
    else r_->draw_lulu_face(LF_HAPPY, 214, 46, 1.4f);
    r_->text(pippi ? "Pippi" : "Lulu", 282, 52, 0.62f, C_TEXT, 0);
    r_->text_wrap(pippi ? "Thân thiết và huấn luyện: hồi máu, cổ vũ, làm chậm, khiên trăng, gọi Em Họ."
                        : "Eevee hoặc một trong tám dạng tiến hóa, ra chiêu giúp bạn mỗi vài giây.",
                  214, 112, 0.40f, C_TEXT, 164, 0);
    r_->text(pippi == (lulu_.pick < 0) ? "Đang đi cùng bạn" : "", 214, 206, 0.40f, rgb(0x5fe08a), 0);
    return;
  }
  const int i = std::max(0, std::min(cur_, kLuluForms - 1));
  const LuluForm& f = lulu_form(i);
  draw_mon(f.dex, false, 104, 196, 3);
  r_->draw_lulu_face(raid_open() ? LF_HAPPY : LF_PLAIN, 214, 46, 1.4f);
  std::snprintf(b, sizeof(b), "Lulu · %s", f.name);
  r_->text_fit(b, 214, 108, 164, 0.50f, C_TEXT, false, 0);
  const float below = 132 + r_->text_wrap(f.help, 214, 132, 0.38f, rgb(0x7fd1b9), 164, 0);
  if (i) r_->text_wrap("Bắt đầu là Eevee, rồi biến hình sau vài giây.", 214, std::max(178.0f, below + 2), 0.30f, C_MUTED, 164, 0);
  if (!raid_open()) r_->text("Mở sau Chương 10", 214, 210, 0.40f, C_GOLD, 0);
  else if (lulu_.pick == i) r_->text("Đang đi cùng bạn", 214, 210, 0.40f, rgb(0x5fe08a), 0);
}

void App::bottom_pkm_lulu() {
  if (!lulu_forms_) {
    header("Bạn đồng hành");
    for (int i = 0; i < 2; ++i) {
      const float x = 8 + i * 156.0f;
      key_box(x, 40, 148, 160, cur_ == i);
      if (i == 0) r_->draw_pippi_face(PF_NORMAL, x + 34, 52, 2);
      else r_->draw_lulu_face(LF_PLAIN, x + 34, 52, 2);
      r_->text(i == 0 ? "Pippi" : "Lulu", x + 74, 140, 0.56f, C_TEXT, 1);
      r_->text_fit(i == 0 ? "Thân thiết, huấn luyện" : "Chọn dạng tiến hóa", x + 74, 162, 140, 0.34f, C_MUTED, false, 1);
      r_->text((i == 0) == (lulu_.pick < 0) ? "Đang chọn" : "", x + 74, 180, 0.34f, rgb(0x5fe08a), 1);
    }
    r_->text("A: chọn · B: quay lại", 160, 218, 0.34f, C_MUTED, 1);
    return;
  }
  header("Lulu · Chọn dạng tiến hóa");
  for (int i = 0; i < kLuluForms; ++i) {
    const float x = 8 + (i % 3) * 103.0f, y = 40 + (i / 3) * 56.0f;
    key_box(x, y, 99, 54, cur_ == i);
    draw_mon(lulu_form(i).dex, false, x + 28, y + 46, 1.1f);
    r_->text_fit(lulu_form(i).name, x + 74, y + 14, 46, 0.34f, C_TEXT, false, 1);
    if (lulu_.pick == i) r_->text("Chọn", x + 74, y + 32, 0.34f, rgb(0x5fe08a), 1);
  }
  r_->text("A: chọn · B: quay lại", 160, 218, 0.34f, C_MUTED, 1);
}

// ---------------- the Pokémon badge of the main menu (left), twin of the Kecleon Shop one (right) ----------------
void App::draw_berry_art(int id, float x, float y, float scale) {
  if (id >= 0 && id < 10) draw_art(LA_BERRY0 + id, x, y, scale);
}

void App::top_pk_badge() {
  const float w = 144, h = 46, x0 = 4, y0 = cloud3ds::account().on ? 54.0f : 4.0f;
  C2D_DrawRectSolid(x0, y0, 0, w, h, C2D_Color32(12, 18, 32, 200));
  C2D_DrawRectSolid(x0 + w - 2, y0, 0, 2, h, C2D_Color32(95, 200, 255, 255));
  const float bx = x0 + 14, by = y0 + h / 2 + 2 * std::sin(t_ * 3);
  C2D_DrawRectSolid(bx - 10, by - 9, 0, 20, 17, C2D_Color32(188, 196, 214, 255));
  C2D_DrawRectSolid(bx - 10, by + 8, 0, 20, 2, C2D_Color32(110, 118, 140, 255));
  r_->text("L", bx, by - 8, 0.42f, C2D_Color32(20, 26, 40, 255), 1, false);
  draw_mon(151, false, x0 + 46, y0 + h - 2, 1.3f);
  r_->text_fit("Pokémon", x0 + 68, y0 + 6, 72, 0.38f, C_TEXT);
  r_->text_fit("PokéBox", x0 + 68, y0 + 22, 72, 0.38f, C_TEXT);
}

// ---------------- special power recruitment: one tab per power, as in the Web ----------------
namespace {
const char* const kPowTab[5] = {"Mega", "Dynamax", "G-Max", "Z-Power", "Terastal"};
powers::Kind tab_kind(int tab) { return tab == 1 ? powers::DYNA : tab == 2 ? powers::GMAX : tab == 3 ? powers::ZMOVE : tab == 4 ? powers::TERA : powers::NONE; }
// what each signature wave does, in the order of GmaxEffect
const char* const kGmaxEffect[9] = {"hồi máu cho bạn", "gây bỏng", "làm chậm", "làm choáng", "lan truyền", "ánh vàng", "tạo khiên 2 giây", "gây độc", "hút quái lại"};
}  // namespace

void App::power_tabs() {
  for (int i = 0; i < 5; ++i) {
    const float x = 2 + i * 63.6f;
    key_box(x, 218, 62, 20, pow_tab_ == i);
    r_->text_fit(kPowTab[i], x + 31, 221, 58, 0.34f, pow_tab_ == i ? C_GOLD : C_MUTED, false, 1);
  }
}

// true when the tab bar or a power tab consumed the input (the Mega tab is left to in_pkm_mega)
bool App::in_power(const UiIn& in) {
  int tab = pow_tab_;
  if (in.down & KEY_L) tab = (tab + 4) % 5;
  if (in.down & KEY_R) tab = (tab + 1) % 5;
  for (int i = 0; i < 5; ++i)
    if ((in.down & KEY_TOUCH) && in_rect(&in, 2 + i * 63.6f, 218, 62, 20)) tab = i;
  if (tab != pow_tab_) { pow_tab_ = tab; pow_msg_[0] = 0; gmax_sel_ = -1; audio::play("select"); return true; }
  if (pow_tab_ == 0) return false;
  if (in.down & KEY_B) { audio::play("select"); go(mega_from_lab_ ? SC_MENU : SC_PKM_CHAMP); mega_from_lab_ = false; return true; }
  const powers::Kind k = tab_kind(pow_tab_);
  if (k == powers::GMAX && gmax_sel_ < 0) gmax_sel_ = std::max(0, powers::gmax_slot(s_->partner));
  if (k == powers::GMAX && ((in.rep & (KEY_DLEFT | KEY_DRIGHT)) || ((in.down & KEY_TOUCH) && in_rect(&in, 11, 122, 298, 50)))) {
    const bool back = (in.rep & KEY_DLEFT) || ((in.down & KEY_TOUCH) && in.tx < 160);
    gmax_sel_ = (gmax_sel_ + (back ? powers::kGmax - 1 : 1)) % powers::kGmax;
    audio::play("select");
    return true;
  }
  const int who = k == powers::GMAX ? int(powers::kGmaxDex[gmax_sel_]) : int(s_->partner);   // Max Soup is equipped on its own species
  const Mon* m = mon_by_dex(who);
  if (!m) return true;
  const uint32_t usable = powers::usable_types(items_, k, m->types[0], m->types[1]);
  int type = powers::chosen_type(items_, s_->partner, k, m->types[0], m->types[1]);
  if (usable && (in.down & (KEY_DLEFT | KEY_DRIGHT))) {
    const int step = (in.down & KEY_DRIGHT) ? 1 : powers::kTypes - 1;
    for (int i = 0; i < powers::kTypes; ++i) {
      type = (type + step) % powers::kTypes;
      if ((usable >> type) & 1u) break;
    }
    if (items_.load[s_->partner] == k) { powers::equip(items_, s_->partner, k, type, m->types[0], m->types[1]); powers::save(dir_, items_); }
    else if (s_->partner < powers::kDex) items_.type[s_->partner] = uint8_t(type);
    audio::play("select");
    return true;
  }
  if ((in.down & KEY_A) || ((in.down & KEY_TOUCH) && in_rect(&in, 11, 62, 298, 34))) {
    if (!(story_.seen & 64u)) { audio::play("error"); std::snprintf(pow_msg_, sizeof(pow_msg_), "Đọc Chương 7 trong Ký Ức trước"); return true; }
    long long points = mega_.points;
    const int got = powers::buy(items_, k, points, urng_.next());
    if (got < 0) { audio::play("error"); std::snprintf(pow_msg_, sizeof(pow_msg_), "%s", powers::owned(items_, k) >= powers::total(k) ? "Đã sưu tầm đủ" : k == powers::GMAX && !items_.band ? "Cần Dynamax Band trước" : "Chưa đủ 100 điểm Arena"); return true; }
    mega_.points = decltype(mega_.points)(points);
    powers::save(dir_, items_);
    mega_save(dir_, mega_);
    audio::play("confirm");
    if (k == powers::DYNA) std::snprintf(pow_msg_, sizeof(pow_msg_), "Nhận được Dynamax Band!");
    else if (k == powers::GMAX) {
      gmax_sel_ = got;
      std::snprintf(pow_msg_, sizeof(pow_msg_), "Nhận được Max Soup của %s!", mon_by_dex(powers::kGmaxDex[got])->name);
    }
    else std::snprintf(pow_msg_, sizeof(pow_msg_), "Nhận được %s hệ %s!", k == powers::ZMOVE ? "Z-Crystal" : "Tera Crystal", tr(kTypeName[got]));
    return true;
  }
  if ((in.down & KEY_X) || ((in.down & KEY_TOUCH) && in_rect(&in, 11, 176, 298, 30))) {
    const bool on = items_.load[who] == k;
    const bool mine = who == s_->partner || s_->owns(who);
    if (mine && powers::equip(items_, who, on ? powers::NONE : k, type, m->types[0], m->types[1])) {
      powers::save(dir_, items_);
      audio::play("confirm");
    } else audio::play("error");
    return true;
  }
  return true;
}

bool App::bottom_power() {
  if (pow_tab_ == 0) return false;
  header("Sức mạnh đặc biệt");
  char b[160];
  const powers::Kind k = tab_kind(pow_tab_);
  std::snprintf(b, sizeof(b), "Điểm Arena: %d", int(mega_.points));
  r_->text(b, 12, 28, 0.42f, C_GOLD, 0);
  std::snprintf(b, sizeof(b), "Đã có %d/%d", powers::owned(items_, k), powers::total(k));
  r_->text(b, 308, 28, 0.42f, C_TEXT, 2);
  const bool full = powers::owned(items_, k) >= powers::total(k), ok = powers::can_buy(items_, k, mega_.points) && (story_.seen & 64u);
  rrect(11, 62, 298, 34, ok ? C2D_Color32(60, 40, 110, 255) : C2D_Color32(30, 30, 40, 255));
  rframe(11, 62, 298, 34, ok ? C_GOLD : C_MUTED);
  std::snprintf(b, sizeof(b), "%s", full ? "Đã sưu tầm đủ" : !(story_.seen & 64u) ? "Cần đọc Chương 7" : k == powers::GMAX && !items_.band ? "Cần Dynamax Band trước" : ok ? "A: Quay (100 điểm)" : "Chưa đủ 100 điểm");
  r_->text(b, 160, 71, 0.46f, ok ? C_GOLD : C_MUTED, 1);
  r_->draw_power_item(power_item(pow_tab_), 32, 79, 0.75f);
  if (pow_msg_[0]) r_->text_fit(pow_msg_, 160, 102, 300, 0.42f, rgb(0x5fe08a), false, 1);

  const int sel = gmax_sel_ >= 0 ? gmax_sel_ : std::max(0, powers::gmax_slot(s_->partner));
  const int who = k == powers::GMAX ? int(powers::kGmaxDex[sel]) : int(s_->partner);
  const Mon* m = mon_by_dex(who);
  if (!m) { power_tabs(); return true; }
  const bool mine = who == s_->partner || s_->owns(who);
  const bool soup = powers::unlocked(items_, k, who, m->types[0], m->types[1]);
  const bool can = soup && mine;
  const bool on = items_.load[who] == k && can;
  const int type = powers::chosen_type(items_, s_->partner, k, m->types[0], m->types[1]);
  card(11, 122, 298, 50, rgb(0x3d6b78));
  draw_mon(who, false, 36, 168, 1.2f);
  r_->text_fit(m->name, 64, 128, 130, 0.46f, C_TEXT, false, 0);
  if (k == powers::GMAX) {
    std::snprintf(b, sizeof(b), "< %d/%d >", sel + 1, powers::kGmax);
    r_->text(b, 300, 128, 0.42f, C_GOLD, 2);
    const bool have = (items_.gmax >> sel) & 1u;
    r_->text_fit(!mine ? "Chưa có Pokémon này" : have && soup ? "Đã có Max Soup" : have ? "Có Max Soup, thiếu Band" : "Chưa có Max Soup", 64, 150, 236, 0.38f, can ? rgb(0x7fd1b9) : C_MUTED, false, 0);
  } else if (k == powers::DYNA) r_->text(can ? "Dùng được Dynamax Band" : "Chưa có Dynamax Band", 64, 150, 0.36f, C_MUTED, 0);
  else if (type >= 0) {
    std::snprintf(b, sizeof(b), "< Hệ %s >", tr(kTypeName[type]));
    r_->text(b, 64, 150, 0.42f, rgb(kTypeColor[type]), 0);
    r_->draw_power_item((k == powers::ZMOVE ? PIT_Z_TYPE : PIT_TERA_TYPE) + type, 284, 147, 1);
  } else r_->text(k == powers::ZMOVE ? "Chưa có Z-Crystal cùng hệ" : "Chưa có Tera Crystal", 64, 150, 0.36f, C_MUTED, 0);
  rrect(11, 176, 298, 30, can ? C2D_Color32(32, 76, 62, 255) : C2D_Color32(30, 30, 40, 255));
  rframe(11, 176, 298, 30, on ? C_GOLD : C_MUTED);
  r_->text(!can ? "Chưa trang bị được" : on ? "Đang trang bị · X: bỏ" : k == powers::GMAX ? "X: Trang bị cho loài này" : "X: Trang bị cho đồng hành", 160, 184, 0.42f, can ? C_TEXT : C_MUTED, 1);
  power_tabs();
  return true;
}

bool App::top_power() {
  room_backdrop(215);
  if (pow_tab_ == 0) return false;   // the Mega tab draws its own panel over the room
  const int info = pow_tab_ == 1 ? 1 : pow_tab_ == 2 ? 2 : pow_tab_ == 3 ? 3 : 4;
  const Power& p = kLabPowers[info];
  char b[160];
  r_->text(p.name, 200, 6, 0.60f, C_GOLD, 1);
  std::snprintf(b, sizeof(b), "%s · %d giây · hồi %d giây", p.device, p.dur, p.cd);
  r_->text(b, 200, 30, 0.40f, rgb(0x7fe8ff), 1);
  const powers::Kind k = tab_kind(pow_tab_);
  if (k == powers::ZMOVE || k == powers::TERA) {
    const uint32_t have = k == powers::ZMOVE ? items_.z : items_.tera;
    const Mon* m = mon_by_dex(s_->partner);
    const int chosen = powers::chosen_type(items_, s_->partner, k, m->types[0], m->types[1]);
    for (int i = 0; i < powers::kTypes; ++i) {
      const float x = 14 + (i % 6) * 63.0f, y = 52 + (i / 6) * 40.0f;
      const bool got = (have >> i) & 1u;
      C2D_DrawRectSolid(x, y, 0, 57, 34, got ? rgbf(kTypeColor[i], 0.45f) : C2D_Color32(24, 32, 48, 235));
      if (i == chosen) rframe(x - 2, y - 2, 61, 38, C_GOLD);
      else rframe(x, y, 57, 34, rgb(kTypeColor[i]));
      r_->draw_power_item((k == powers::ZMOVE ? PIT_Z_TYPE : PIT_TERA_TYPE) + i, x + 28, y + 13, 0.75f, got ? 1.0f : 0.6f);
      r_->text_fit(kTypeName[i], x + 28, y + 23, 53, 0.30f, got ? C_TEXT : C_MUTED, false, 1);
    }
    if (k == powers::ZMOVE && chosen >= 0) {
      std::snprintf(b, sizeof(b), "Tuyệt chiêu Z: %s", tr(kZMoveName[chosen]));
      r_->text_fit(b, 200, 176, 384, 0.44f, C_GOLD, false, 1);
    }
    r_->text_wrap(p.summary, 200, 200, 0.38f, C_TEXT, 370, 1);
  } else {
    if (k == powers::GMAX) {
      const int sel = gmax_sel_ >= 0 ? gmax_sel_ : std::max(0, powers::gmax_slot(s_->partner));
      const GmaxForm& f = gmax_form(sel);
      const bool have = (items_.gmax >> sel) & 1u;
      C2D_DrawCircleSolid(120, 122, 0, 64, rgbf(kTypeColor[f.type], have ? 0.40f : 0.18f));
      const AnimMeta* am = anim_meta(kGmaxSpriteBase + sel, A_IDLE);
      const float big = am ? std::fmin(3.0f, std::fmin(150.0f / float(am->w), 116.0f / float(am->h))) : 2.0f;
      draw_mon(kGmaxSpriteBase + sel, s_->owns_shiny(f.dex) && s_->partner == f.dex && s_->partner_shiny, 120, 178, big);
      r_->text_fit(mon_by_dex(f.dex)->name, 300, 54, 190, 0.56f, C_TEXT, false, 1);
      r_->text_fit(f.move, 300, 80, 190, 0.48f, C_GOLD, false, 1);
      std::snprintf(b, sizeof(b), "Hệ %s", tr(kTypeName[f.type]));
      r_->text(b, 300, 102, 0.42f, rgb(kTypeColor[f.type]), 1);
      std::snprintf(b, sizeof(b), "Mỗi 3 giây: %s", kGmaxEffect[f.effect]);
      r_->text_wrap(b, 300, 124, 0.40f, C_TEXT, 186, 1);
      r_->draw_power_item(PIT_GMAX, 232, 164, 1, have ? 1.0f : 0.6f);
      r_->text(have ? "Đã có Max Soup" : "Chưa có Max Soup", 312, 158, 0.38f, have ? rgb(0x7fd1b9) : C_MUTED, 1);
      r_->text_wrap("G-Max gồm mọi thứ của Dynamax, thêm hình dạng riêng và tuyệt kỹ theo loài.", 200, 190, 0.38f, C_TEXT, 370, 1);
      r_->text_fit(p.how, 200, 226, 390, 0.34f, C_MUTED, false, 1);
      return true;
    }
    C2D_DrawCircleSolid(200, 122, 0, 70, C2D_Color32(255, 60, 90, items_.band ? 90 : 35));
    draw_mon(s_->partner, false, 200, 182, 3.2f, 0, 0);
    r_->draw_power_item(PIT_DYNAMAX, 336, 104, 2, items_.band ? 1.0f : 0.6f);
    r_->text(items_.band ? "Đã có" : "Chưa có", 336, 142, 0.36f, items_.band ? rgb(0x5fe08a) : C_MUTED, 1);
    r_->text_wrap(p.summary, 200, 186, 0.38f, C_TEXT, 370, 1);
    r_->text_fit(p.how, 200, 226, 390, 0.30f, C_MUTED, false, 1);
  }
  return true;
}

// ---------------- co-op with AI: the lobby, where every teammate's Pokémon is chosen (Web: add AI, pick its species) ----------------
namespace {
int16_t g_pick_list[1100];
// co-op modes by coop_mode_ number (the engine's list is in row order)
const char* const kModeTitle[6] = {"Co-op · Sống Sót", "Co-op · Sống Còn", "Co-op · Giải Cứu Berry", "Co-op · Tranh Trứng", "Co-op · Khai quật", "Co-op · Boss Huyền thoại"};
}

int App::ai_random_dex() {
  for (int i = 0; i < 40; ++i) {
    const int d = 1 + int(urng_.next() * float(kNationalDex));
    if (d >= 1 && d <= kNationalDex && mon_by_dex(d)) return d;
  }
  return 25;
}

// ---- the rules of each mode, with the Web's representative Pokemon (src/v4/coop-unified.js, pkmsvv-pippi-guide.js) ----
namespace {
struct ModeRule { int dex; const char* who; const char* about; const char* rules[3]; };
const ModeRule kModeRules[6] = {   // by coop_mode_ number
    {25, "Pikachu", "Cùng đồng đội đánh quái, cứu nhau khi gặp nguy hiểm và cố gắng sống sót lâu nhất có thể!",
     {"Đội 2–4 người. Chơi một mình có thể ghép với đồng đội do máy điều khiển.",
      "Ai bị hạ thì đồng đội chạy lại cứu.", "Giữ khoảng cách vừa đủ để còn cứu được nhau."}},
    {6, "Charizard", "Chiến đấu với quái vật trong vòng an toàn ngày càng thu nhỏ. Người sống sót cuối cùng sẽ chiến thắng!",
     {"Vòng bo thu hẹp dần: nhìn vòng đỏ và chạy vào vùng an toàn trước.",
      "Không hồi sinh. Ai trụ cuối cùng thì thắng.", "Giữ chiêu thoát thân, đừng ham đuổi ra khỏi vùng an toàn."}},
    {420, "Cherubi", "Cherubi cần bạn bảo vệ 3 cây Berry. Chọn Nhẹ Nhàng hoặc Nườm Nượp.",
     {"8 phút. Quái đánh cây, đừng đuổi quái đi quá xa.", "Giữ cả ba cây sống sót.", "Cứu được cả ba còn được thưởng Berry."}},
    {175, "Togepi", "Tranh nhau thu thập 10 quả trứng! Cuối trận trứng mới nở để tính điểm. Ai nhiều điểm nhất sẽ thắng!",
     {"Đủ 10 quả là kết thúc.", "Mew hoặc Jirachi 20 điểm, Ditto 10, còn lại 5. Shiny nhân đôi.", "Nhắm quả có giá trị rồi chạy, đừng quên né đòn."}},
    {479, "Rotom", "Đào 9 mảnh ở 3 bãi xa nhau, cứu Rotom trước 4:00, hộ tống về máy rồi phòng thủ đến 8:00.",
     {"Đào mỗi mỏ ba lần, đủ 9 mảnh. Hạ Golurk rồi cứu Rotom.",
      "Dắt Rotom về khởi động máy cũ, giữ máy tới phút 8.", "EXP trong trận ×3. Cả đội cùng gục vẫn tự hồi sinh sau 3 giây."}},
    {150, "Mewtwo", "Cùng đồng đội đấu Boss Huyền thoại ngẫu nhiên, có cơ hội gặp Shiny.",
     {"2–4 người, 8 phút. Boss ngẫu nhiên, Shiny 5%.", "Thắng thì nhận được loài mới.", "Mở sau Chương 10."}}};
}  // namespace

void App::top_coop_rules() {
  const int m = std::max(0, std::min(coop_mode_, 5));
  const ModeRule& r = kModeRules[m];
  C2D_DrawRectSolid(0, 0, 0, 400, 240, C2D_Color32(10, 24, 36, 255));
  r_->text_fit(kModeTitle[m], 200, 10, 384, 0.62f, C_GOLD, true, 1);
  C2D_DrawEllipseSolid(22, 168, 0, 116, 26, C2D_Color32(32, 76, 62, 255));
  draw_mon(r.dex, false, 80, 184, 2.4f);
  r_->text(r.who, 80, 202, 0.5f, C_TEXT, 1);
  r_->text_wrap(r.about, 156, 62, 0.46f, C_TEXT, 232, 0);
  r_->text("Y / B: quay lại · L/R: chế độ khác", 200, 224, 0.34f, C_MUTED, 1);
}

void App::bottom_coop_rules() {
  const int m = std::max(0, std::min(coop_mode_, 5));
  header("Luật chơi");
  float y = 30;
  for (int i = 0; i < 3; ++i) {
    C2D_DrawRectSolid(8, y, 0, 304, 56, C_PANEL);
    C2D_DrawRectSolid(8, y, 0, 3, 56, rgb(0x5fe08a));
    r_->text_wrap(kModeRules[m].rules[i], 18, y + 8, 0.4f, C_TEXT, 286, 0);
    y += 60;
  }
  r_->text("◀ L     Y: đóng     R ▶", 160, 222, 0.36f, C_GOLD, 1);
}

void App::ai_lobby_open(int total) {
  ai_lobby_ = coop_mode_ == 3 ? 4 : total;
  for (int i = 0; i < 3; ++i) ai_dex_[i] = int16_t(ai_random_dex());
  lobby_cur_ = 0;
  lobby_pick_ = -1;
}

int App::pick_list_build() {
  int n = 0;
  for (int d = 1; d <= kNationalDex && n < 1100; ++d) {
    if (!mon_by_dex(d)) continue;
    if (lobby_pick_ == 0 && !s_->owns(d)) continue;   // your own Pokémon: only what you have
    g_pick_list[n++] = int16_t(d);
  }
  return n;
}

void App::pick_set(int dex) {
  if (lobby_pick_ == 0) {
    s_->partner = decltype(s_->partner)(dex);
    s_->partner_shiny = s_->partner_shiny && s_->owns_shiny(dex);
    save_now();
  } else if (lobby_pick_ > 0) {
    ai_dex_[lobby_pick_ - 1] = int16_t(dex);
  }
  lobby_pick_ = -1;
}

void App::in_ai_lobby(const UiIn& in) {
  if (lobby_pick_ >= 0) {
    const int n = pick_list_build();
    if (in.down & KEY_B) { lobby_pick_ = -1; audio::play("select"); return; }
    if (!n) return;
    if (in.rep & KEY_DLEFT) pick_cur_ = (pick_cur_ + n - 1) % n;
    if (in.rep & KEY_DRIGHT) pick_cur_ = (pick_cur_ + 1) % n;
    if (in.rep & KEY_DUP) pick_cur_ = std::max(0, pick_cur_ - 5);
    if (in.rep & KEY_DDOWN) pick_cur_ = std::min(n - 1, pick_cur_ + 5);
    int page = 0;
    if ((in.rep & KEY_L) || ((in.down & KEY_TOUCH) && in_rect(&in, 4, 202, 66, 22))) page = -1;
    if ((in.rep & KEY_R) || ((in.down & KEY_TOUCH) && in_rect(&in, 250, 202, 66, 22))) page = 1;
    if (in.rep & KEY_Y) page = 5;   // jump ahead
    if (page) pick_cur_ = (pick_cur_ + page * 20 + n * 5) % n;
    pick_cur_ = std::max(0, std::min(pick_cur_, n - 1));
    const int first = pick_cur_ / 20 * 20;
    bool take = (in.down & KEY_A) != 0;
    for (int i = 0; i < 20 && first + i < n; ++i)
      if ((in.down & KEY_TOUCH) && in_rect(&in, 5 + (i % 5) * 62.0f, 40 + (i / 5) * 40.0f, 60, 38)) {
        if (pick_cur_ == first + i) take = true;
        pick_cur_ = first + i;
      }
    if (in.down & KEY_X) {
      pick_set(lobby_pick_ == 0 ? g_pick_list[int(urng_.next() * float(n)) % n] : ai_random_dex());
      audio::play("confirm");
      return;
    }
    if (take) { pick_set(g_pick_list[pick_cur_]); audio::play("confirm"); }
    return;
  }
  const int total = ai_lobby_;
  if (in.down & KEY_B) { ai_lobby_ = 0; audio::play("select"); return; }
  if (in.rep & KEY_DUP) lobby_cur_ = (lobby_cur_ + total - 1) % total;
  if (in.rep & KEY_DDOWN) lobby_cur_ = (lobby_cur_ + 1) % total;
  int open = -1;
  for (int i = 0; i < total; ++i)
    if ((in.down & KEY_TOUCH) && in_rect(&in, 8, 40 + i * 34.0f, 304, 32)) { lobby_cur_ = i; open = i; }
  if (in.down & KEY_A) open = lobby_cur_;
  const bool fixed = coop_mode_ == 3;   // the egg race is always four
  if (!fixed && ((in.down & KEY_Y) || ((in.down & KEY_TOUCH) && in_rect(&in, 8, 178, 98, 22))) && ai_lobby_ < kMaxPlayers) {
    ++ai_lobby_; audio::play("select"); return;
  }
  if (!fixed && ((in.down & KEY_SELECT) || ((in.down & KEY_TOUCH) && in_rect(&in, 111, 178, 98, 22))) && ai_lobby_ > 2) {
    --ai_lobby_; lobby_cur_ = std::min(lobby_cur_, ai_lobby_ - 1); audio::play("select"); return;
  }
  if ((in.down & KEY_X) || ((in.down & KEY_TOUCH) && in_rect(&in, 214, 178, 98, 22))) {
    for (int i = 0; i < 3; ++i) ai_dex_[i] = int16_t(ai_random_dex());
    audio::play("select"); return;
  }
  if ((in.down & KEY_START) || ((in.down & KEY_TOUCH) && in_rect(&in, 8, 204, 304, 30))) {
    audio::play("confirm");
    ai_lobby_ = 0;
    start_ai_coop(total, coop_mode_);
    return;
  }
  if (open >= 0) {
    lobby_pick_ = open;
    const int cur = open == 0 ? int(s_->partner) : int(ai_dex_[open - 1]);
    const int n = pick_list_build();
    pick_cur_ = 0;
    for (int i = 0; i < n; ++i)
      if (g_pick_list[i] == cur) pick_cur_ = i;
    audio::play("select");
  }
}

void App::top_ai_lobby() {
  room_backdrop(225);
  char b[96];
  if (lobby_pick_ >= 0) {
    const int n = pick_list_build();
    if (!n) return;
    const int d = g_pick_list[std::max(0, std::min(pick_cur_, n - 1))];
    const Mon* m = mon_by_dex(d);
    std::snprintf(b, sizeof(b), "Chọn Pokémon cho %s", lobby_pick_ == 0 ? "bạn" : lobby_pick_ == 1 ? "AI 1" : lobby_pick_ == 2 ? "AI 2" : "AI 3");
    r_->text(b, 200, 6, 0.52f, C_GOLD, 1);
    card(90, 32, 220, 200, rgb(kTypeColor[m->types[0]]));
    C2D_DrawEllipseSolid(130, 164, 0, 140, 28, rgbf(kTypeColor[m->types[0]], 0.35f));
    draw_mon(d, false, 200, 178, 3);
    std::snprintf(b, sizeof(b), "#%d %s", d, m->name);
    r_->text_fit(b, 200, 186, 212, 0.56f, C_TEXT, false, 1);
    for (int k = 0; k < 2; ++k) {
      if (m->types[k] < 0) continue;
      const float x = 200 + (m->types[1] >= 0 ? -58 + k * 60 : -28);
      C2D_DrawRectSolid(x, 210, 0, 56, 16, rgb(kTypeColor[m->types[k]]));
      r_->text(kTypeName[m->types[k]], x + 28, 211, 0.34f, C_TEXT, 1);
    }
    return;
  }
  r_->text_fit(kModeTitle[std::max(0, std::min(coop_mode_, 5))], 200, 8, 390, 0.60f, C_GOLD, true, 1);
  r_->text("Sảnh chờ · đội của bạn", 200, 34, 0.40f, C_MUTED, 1);
  const int total = ai_lobby_;
  const float w = 92, gap = 6, x0 = 200 - (total * w + (total - 1) * gap) / 2;
  for (int i = 0; i < total; ++i) {
    const float x = x0 + i * (w + gap);
    const int d = i == 0 ? int(s_->partner) : int(ai_dex_[i - 1]);
    const Mon* m = mon_by_dex(d);
    card(x, 60, w, 160, i == lobby_cur_ ? C_GOLD : rgb(0x3d6b78));
    if (i == lobby_cur_) rframe(x - 2, 58, w + 4, 164, C_GOLD);
    r_->text(i == 0 ? "Bạn" : i == 1 ? "AI 1" : i == 2 ? "AI 2" : "AI 3", x + w / 2, 66, 0.44f, i == 0 ? rgb(0x5fe08a) : rgb(0x7fe8ff), 1);
    C2D_DrawEllipseSolid(x + 14, 160, 0, w - 28, 16, rgbf(kTypeColor[m->types[0]], 0.4f));
    draw_mon(d, false, x + w / 2, 170, 1.9f);
    r_->text_fit(m->name, x + w / 2, 180, w - 6, 0.40f, C_TEXT, false, 1);
    r_->text_fit(kTypeName[m->types[0]], x + w / 2, 200, w - 6, 0.34f, rgb(kTypeColor[m->types[0]]), false, 1);
  }
}

void App::bottom_ai_lobby() {
  char b[96];
  if (lobby_pick_ >= 0) {
    const int n = pick_list_build();
    header(lobby_pick_ == 0 ? "Pokémon của bạn" : "Pokémon của AI");
    const int cur = std::max(0, std::min(pick_cur_, n - 1)), first = cur / 20 * 20;
    for (int i = 0; i < 20 && first + i < n; ++i) {
      const float x = 5 + (i % 5) * 62.0f, y = 40 + (i / 5) * 40.0f;
      key_box(x, y, 60, 38, first + i == cur);
      draw_mon(g_pick_list[first + i], false, x + 30, y + 37, 1.15f);
    }
    key_box(4, 202, 66, 22, false);
    r_->text("L  Trước", 37, 207, 0.34f, C_TEXT, 1);
    key_box(250, 202, 66, 22, false);
    r_->text("Sau  R", 283, 207, 0.34f, C_TEXT, 1);
    std::snprintf(b, sizeof(b), "Trang %d/%d", first / 20 + 1, (n + 19) / 20);
    r_->text(b, 160, 207, 0.36f, C_GOLD, 1);
    r_->text("A: chọn · X: ngẫu nhiên · Y: nhảy 5 trang · B", 160, 228, 0.28f, C_MUTED, 1);
    return;
  }
  header("Chọn đội hình");
  const int total = ai_lobby_;
  for (int i = 0; i < total; ++i) {
    const float y = 40 + i * 34.0f;
    const int d = i == 0 ? int(s_->partner) : int(ai_dex_[i - 1]);
    key_box(8, y, 304, 32, i == lobby_cur_);
    draw_mon(d, false, 30, y + 30, 0.8f);
    r_->text(i == 0 ? "Bạn" : i == 1 ? "AI 1" : i == 2 ? "AI 2" : "AI 3", 52, y + 8, 0.40f, i == 0 ? rgb(0x5fe08a) : rgb(0x7fe8ff), 0);
    r_->text_fit(mon_by_dex(d)->name, 96, y + 8, 130, 0.42f, C_TEXT, false, 0);
    r_->text("Đổi >", 304, y + 9, 0.34f, C_MUTED, 2);
  }
  const bool fixed = coop_mode_ == 3;
  key_box(8, 178, 98, 22, false);
  r_->text("Y: Thêm AI", 57, 183, 0.34f, fixed || total >= kMaxPlayers ? C_MUTED : C_TEXT, 1);
  key_box(111, 178, 98, 22, false);
  r_->text("SELECT: Bớt", 160, 183, 0.34f, fixed || total <= 2 ? C_MUTED : C_TEXT, 1);
  key_box(214, 178, 98, 22, false);
  r_->text("X: Trộn AI", 263, 183, 0.34f, C_TEXT, 1);
  rrect(8, 204, 304, 30, C2D_Color32(32, 110, 80, 255));
  rframe(8, 204, 304, 30, C_GOLD);
  r_->text("START: Bắt đầu trận", 160, 211, 0.48f, C_TEXT, 1);
}

// ---------------- fossil restorer: the machine's room, the chosen species big ----------------
void App::lab_backdrop() { room_backdrop(210); }

void App::top_pkm_lab() {
  char b[160];
  room_backdrop(210);
  int owned = 0, revived = 0;
  for (int i = 0; i < kFossilSpecies; ++i) owned += s_->owns(pkmsvv_fossil_species_dex(i));
  for (int i = 0; i < kFossilRecipes; ++i) revived += (fossil_.restored >> i) & 1u;
  r_->text("Phục nguyên hóa thạch", 200, 6, 0.56f, C_GOLD, 1);
  const int r = std::max(0, std::min(kFossilRecipes - 1, cur_));
  const int dex = pkmsvv_fossil_recipe_dex(r);
  card(14, 34, 170, 198, s_->owns(dex) ? C_GOLD : rgb(0x3d6b78));
  C2D_DrawCircleSolid(99, 120, 0, 66, C2D_Color32(190, 226, 240, s_->owns(dex) ? 35 : 80));
  C2D_DrawEllipseSolid(44, 168, 0, 110, 22, C2D_Color32(127, 232, 255, 60));
  draw_mon(dex, false, 99, 180, 2.6f, 0, s_->owns(dex) ? 0 : 3);
  std::snprintf(b, sizeof(b), "#%d %s", dex, pkmsvv_fossil_recipe_name(r));
  r_->text_fit(b, 99, 194, 162, 0.50f, C_TEXT, false, 1);
  r_->text(s_->owns(dex) ? "Đã có" : "Chưa có", 99, 214, 0.32f, s_->owns(dex) ? rgb(0x5fe08a) : C_MUTED, 1);
  card(194, 34, 192, 198, rgb(0x5fc8ff));
  r_->text_fit(fossil_.machine ? "Máy phục nguyên: đã mở" : "Máy phục nguyên: khóa", 204, 42, 174, 0.40f, fossil_.machine ? rgb(0x7fd1b9) : C_MUTED, false, 0);
  if (!fossil_.machine) r_->text_wrap("Hoàn thành một trận Co-op cùng AI để mở máy.", 204, 60, 0.36f, C_MUTED, 174, 0);
  std::snprintf(b, sizeof(b), "Sưu tầm %d/%d · Hồi sinh %d/%d", owned, kFossilSpecies, revived, kFossilRecipes);
  r_->text_fit(b, 204, 100, 174, 0.40f, C_TEXT, false, 0);
  r_->text("Nguyên liệu cần", 204, 124, 0.36f, C_GOLD, 0);
  int need[2];
  const int n = pkmsvv_fossil_recipe_materials(r, need);
  for (int j = 0; j < n; ++j) {
    std::snprintf(b, sizeof(b), "%s: có %d", pkmsvv_fossil_material_name(need[j]), int(fossil_.inv[need[j]]));
    r_->text_fit(b, 204, 144 + j * 20, 174, 0.40f, fossil_.inv[need[j]] > 0 ? rgb(0x5fe08a) : C_MUTED, false, 0);
  }
  r_->text_wrap("Đập đá khi Khám phá để tìm hóa thạch.", 204, 192, 0.34f, C_MUTED, 174, 0);
}

}  // namespace ps

// ---------------- Gift Code (Web src/pkmsvv-giftcode.js), opened with X beside "Có gì mới" ----------------
namespace ps {
giftcode::Result App::gift_redeem(const char* code) {
  giftcode::Claims next = gifts_;
  giftcode::Reward r;
  const giftcode::Result res = giftcode::redeem(next, code, now_ms(), r);
  if (res != giftcode::GC_OK) return res;
  if (!giftcode::save(dir_, next)) return giftcode::GC_SAVE;   // the claim is on the card before anything is paid
  gifts_ = next;
  gift_got_ = r;
  s_->coins += r.coins;
  s_->t10 += r.t10;
  save_now();
  if (r.arena) { mega_.points += r.arena; mega_save(dir_, mega_); }
  if (r.coop) { coopwallet::earn(wallet_, r.coop); coopwallet::save(dir_, wallet_); }
  return res;
}

bool App::gift_qa() {
  const long long c = s_->coins, t = s_->t10, a = mega_.points, w = wallet_.coins;
  if (gift_redeem("khong-co-ma-nay") != giftcode::GC_UNKNOWN) return false;
  if (gift_redeem(" chuyensinh716250 ") != giftcode::GC_OK) return false;
  if (s_->coins - c != 15000 || s_->t10 - t != 3 || mega_.points - a != 300 || wallet_.coins - w != 300) return false;
  if (gift_redeem(giftcode::kNoticeCode) != giftcode::GC_CLAIMED || s_->coins - c != 15000) return false;
  giftcode::Claims back;
  return giftcode::load(dir_, back) && giftcode::claimed(back, giftcode::kNoticeGroup);
}

// ---------------- the lab's room theme ----------------
bool App::lab_winter() const { return labtheme::winter_active(int64_t(time(nullptr))); }
void App::lab_theme_apply() {
  g_lab_wallet = &wallet_;
  g_lab_winter = lab_winter();
  g_lab_theme = labtheme::resolve(lab_theme_, labtheme::maxed(team_, wallet_), g_lab_winter);
}

// ---------------- Gán nút: the Web's controller page ----------------
void App::pad_labels() {
  r_->key_orb = pad_.name(pad::USE);
  r_->key_power = pad_.name(pad::MEGA);
  r_->key_reroll = pad_.name(pad::REROLL);
  r_->key_pause = pad_.name(pad::PAUSE);
}
void App::pad_open() { pad_edit_ = pad_; pad_wait_ = -1; pad_msg_ = nullptr; go(SC_PKM_PAD); cur_ = 0; }

namespace {
constexpr float kPadY = 22, kPadStep = 17;
constexpr int kPadRows = pad::ACTIONS + 3;   // the three last ones share a line: save, defaults, cancel
const char* const kPadCmd[3] = {"Lưu", "Mặc định", "Hủy"};
}  // namespace

void App::in_pkm_pad(const UiIn& in) {
  if (pad_wait_ >= 0) {   // the next button pressed is the new one
    if (in.down & KEY_TOUCH) { pad_wait_ = -1; pad_msg_ = nullptr; return; }
    for (int b = 0; b < pad::BUTTONS; ++b) {
      if (!(pad_raw_ & pad::bit(b))) continue;
      if (!pad::allowed(pad_wait_, b)) { pad_msg_ = "Nút này không dùng được cho mục này. Bấm nút khác."; audio::play("back"); return; }
      pad_edit_.b[pad_wait_] = uint8_t(b);
      pad_wait_ = -1;
      pad_msg_ = pad::valid(pad_edit_) ? nullptr : "Các nút trùng nhau trong cùng chế độ. Hãy chọn lại.";
      audio::play("confirm");
      return;
    }
    return;
  }
  int act = -1;
  if (in.rep & KEY_DUP) cur_ = cur_ >= pad::ACTIONS ? pad::ACTIONS - 1 : cur_ > 0 ? cur_ - 1 : int(pad::ACTIONS);
  if (in.rep & KEY_DDOWN) cur_ = cur_ >= pad::ACTIONS ? 0 : cur_ + 1;
  if (cur_ >= pad::ACTIONS) {
    if (in.rep & KEY_DLEFT) cur_ = std::max(int(pad::ACTIONS), cur_ - 1);
    if (in.rep & KEY_DRIGHT) cur_ = std::min(kPadRows - 1, cur_ + 1);
  }
  if (in.down & KEY_A) act = cur_;
  for (int i = 0; i < pad::ACTIONS; ++i) if (in_rect(&in, 6, kPadY + i * kPadStep, 308, kPadStep - 1)) act = cur_ = i;
  for (int i = 0; i < 3; ++i) if (in_rect(&in, 6 + i * 104.0f, 196, 100, 20)) act = cur_ = pad::ACTIONS + i;
  if (in.down & KEY_B) act = pad::ACTIONS + 2;
  if (act < 0) return;
  if (act < pad::ACTIONS) { pad_wait_ = act; pad_msg_ = nullptr; audio::play("select"); return; }
  if (act == pad::ACTIONS + 1) { pad_edit_ = pad::Map(); pad_msg_ = nullptr; audio::play("select"); return; }
  if (act == pad::ACTIONS) {
    if (!pad::valid(pad_edit_)) { pad_msg_ = "Các nút trùng nhau trong cùng chế độ. Hãy chọn lại."; audio::play("back"); return; }
    if (!pad::save(dir_, pad_edit_)) { pad_msg_ = "Không lưu được. Kiểm tra thẻ SD."; audio::play("back"); return; }
    pad_ = pad_edit_;
    pad_labels();
    audio::play("confirm");
  }
  go(SC_SETTINGS);
  cur_ = 8;
}

void App::top_pkm_pad() {
  C2D_DrawRectSolid(0, 0, 0, 400, 240, C2D_Color32(10, 18, 32, 215));
  r_->text("Gán nút", 200, 10, 0.60f, C_GOLD, 1);
  if (pad_wait_ >= 0) {
    r_->text_fit(pad::action_name(pad_wait_), 200, 86, 380, 0.60f, C_TEXT, true, 1);
    r_->text("Bấm nút mới…", 200, 120, 0.52f, C_GOLD, 1);
    r_->text("Chạm màn dưới để thôi", 200, 150, 0.36f, C_MUTED, 1);
  } else {
    static const uint8_t show[] = {pad::DASH, pad::USE, pad::MEGA, pad::SPEED, pad::REROLL, pad::RANKING, pad::PAUSE};
    r_->text("Trong trận", 200, 38, 0.40f, C_MUTED, 1);
    for (int i = 0; i < 7; ++i) {
      const float y = 58 + i * 21.0f;
      card(60, y, 70, 19, rgb(0x5fc8ff));
      r_->text(pad_edit_.name(show[i]), 95, y + 2, 0.42f, C_GOLD, 1);
      r_->text_fit(show[i] == pad::DASH ? "Chiêu chủ động (giữ 2s: AUTO)" : pad::action_name(show[i]), 142, y + 3, 240, 0.40f, C_TEXT, false, 0);
    }
  }
  if (pad_msg_) r_->text_fit(pad_msg_, 200, 216, 390, 0.38f, rgb(0xff8a8a), false, 1);
}

void App::bottom_pkm_pad() {
  header("Gán nút");
  for (int i = 0; i < pad::ACTIONS; ++i) {
    const float y = kPadY + i * kPadStep;
    const bool wait = i == pad_wait_;
    C2D_DrawRectSolid(6, y, 0, 308, kPadStep - 1, i == cur_ ? C_SEL : C_PANEL);
    r_->text_fit(pad::action_name(i), 12, y + 1, 220, 0.38f, C_TEXT, false, 0);
    r_->text(wait ? "Bấm nút mới…" : pad_edit_.name(i), 308, y + 1, 0.38f, C_GOLD, 2);
  }
  for (int i = 0; i < 3; ++i) {
    key_box(6 + i * 104.0f, 196, 100, 20, cur_ == pad::ACTIONS + i);
    r_->text(kPadCmd[i], 56 + i * 104.0f, 199, 0.38f, C_TEXT, 1);
  }
  r_->text("A: đổi nút · B: hủy · ZL/ZR chỉ có trên New 3DS", 160, 222, 0.30f, C_MUTED, 1);
}

// ---------------- the Web's co-op ranking board ----------------
bool App::ranking_allowed() const {
  return g_ && g_->nplayers > 1 && !g_->cfg.arena && !g_->cfg.royale && !g_->cfg.eggrush && g_->state != ST_OVER;
}
void App::ranking_panel() {
  const Game& g = *g_;
  int ord[kMaxPlayers], n = 0;
  for (int i = 0; i < g.nplayers; ++i) ord[n++] = i;
  std::sort(ord, ord + n, [&](int a, int b) {
    const Player &p = g.players[a], &q = g.players[b];
    if (p.kills != q.kills) return p.kills > q.kills;
    if (p.bosses != q.bosses) return p.bosses > q.bosses;
    return p.level != q.level ? p.level > q.level : a < b;
  });
  C2D_DrawRectSolid(6, 42, 0, 114, 130, C2D_Color32(12, 39, 56, 245));
  C2D_DrawRectSolid(6, 42, 0, 114, 16, C2D_Color32(20, 58, 80, 255));
  r_->text_fit("Bảng hạng Co-op", 63, 44, 108, 0.36f, C_GOLD, false, 1);
  const float step = n > 4 ? 13.0f : 27.0f;
  for (int k = 0; k < n; ++k) {
    const Player& p = g.players[ord[k]];
    const float y = 61 + k * step;
    char b[64];
    const char* who = g.cfg.members[ord[k]].name[0] ? g.cfg.members[ord[k]].name : mon_by_dex(p.dex) ? mon_by_dex(p.dex)->name : "Trainer";
    std::snprintf(b, sizeof(b), "%d. %s", k + 1, who);
    r_->text_fit(b, 11, y, n > 4 ? 62 : 104, 0.34f, ord[k] == g.local ? C_GOLD : C_TEXT, false, 0);
    std::snprintf(b, sizeof(b), "%d hạ · Lv.%d", int(p.kills), int(p.level));
    if (n > 4) r_->text_fit(b, 117, y, 42, 0.26f, C_MUTED, false, 2);
    else r_->text_fit(b, 20, y + 12, 96, 0.32f, C_MUTED, false, 0);
  }
}

void App::in_pkm_giftcode(const UiIn& in) {
  if (in.down & (KEY_B | KEY_X)) { audio::play("back"); gift_code_[0] = 0; gift_state_ = -1; go(SC_MENU); return; }
  if (in.rep & KEY_DUP) cur_ = (cur_ + 2) % 3;
  if (in.rep & KEY_DDOWN) cur_ = (cur_ + 1) % 3;
  int pick = (in.down & KEY_A) ? cur_ : -1;
  if (in_rect(&in, 16, 46, 288, 32)) pick = 0;
  if (in_rect(&in, 16, 86, 288, 28)) pick = 1;
  if (in_rect(&in, 16, 120, 288, 24)) pick = 2;
  if (pick < 0) return;
  cur_ = pick;
  if (pick == 0) {   // the system keyboard
    if (autotest) return;
    SwkbdState kb;
    char txt[giftcode::kCodeMax * 4 + 1] = {};
    swkbdInit(&kb, SWKBD_TYPE_QWERTY, 2, giftcode::kCodeMax);
    swkbdSetHintText(&kb, "Giftcode");
    swkbdSetInitialText(&kb, gift_code_);
    swkbdSetValidation(&kb, SWKBD_NOTEMPTY_NOTBLANK, 0, 0);
    if (swkbdInputText(&kb, txt, sizeof(txt)) != SWKBD_BUTTON_CONFIRM) return;
    if (!giftcode::normalize(txt, gift_code_)) { gift_state_ = giftcode::GC_UNKNOWN; audio::play("error"); return; }
    gift_state_ = -1;
    cur_ = 1;
    audio::play("select");
  } else if (pick == 1) {
    if (!gift_code_[0]) { cur_ = 0; audio::play("error"); return; }
    gift_state_ = gift_redeem(gift_code_);
    if (gift_state_ == giftcode::GC_OK) { gift_code_[0] = 0; cur_ = 0; audio::play("buy"); }
    else audio::play("error");
  } else {   // the update gift the Web announces: fills in its public code
    std::snprintf(gift_code_, sizeof(gift_code_), "%s", giftcode::kNoticeCode);
    gift_state_ = -2;
    cur_ = 1;
    audio::play("select");
  }
}

void App::top_pkm_giftcode() {
  C2D_DrawRectSolid(0, 0, 0, 400, 240, C2D_Color32(10, 14, 28, 150));
  const bool got = gift_state_ == giftcode::GC_OK, look = gift_state_ == -2;
  r_->text(got ? "Đã nhận quà!" : look ? "Quà cập nhật 3.0" : "Gift Code", 200, 12, 0.72f, got ? rgb(0x8ff0a4) : C_GOLD, 1);
  // the parcel
  const float cx = got || look ? 84 : 200, y = 176 + std::sin(t_ * 3) * 3;
  const u32 red = rgb(0xe8394a), dark = rgb(0xa8202f), rib = rgb(0xffd23f);
  C2D_DrawEllipseSolid(cx - 54, 180, 0, 108, 13, C2D_Color32(0, 0, 0, 80));
  C2D_DrawRectSolid(cx - 44, y - 58, 0, 88, 58, red);
  C2D_DrawRectSolid(cx - 44, y - 58, 0, 88, 5, dark);
  const float lid = got ? 16 : 0;
  C2D_DrawRectSolid(cx - 50, y - 74 - lid, 0, 100, 17, red);
  C2D_DrawRectSolid(cx - 7, y - 58, 0, 14, 58, rib);
  C2D_DrawRectSolid(cx - 7, y - 74 - lid, 0, 14, 17, rib);
  C2D_DrawRectSolid(cx - 44, y - 34, 0, 88, 10, rib);
  C2D_DrawEllipseSolid(cx - 26, y - 90 - lid, 0, 25, 17, rib);
  C2D_DrawEllipseSolid(cx + 1, y - 90 - lid, 0, 25, 17, rib);
  if (!got && !look) {
    r_->text_wrap("Nhập mã quà tặng miễn phí. Mỗi mã hoặc nhóm quà chỉ nhận một lần trên save.", 200, 40, 0.4f, C_TEXT, 340, 1);
    return;
  }
  giftcode::Reward rw = gift_got_;
  if (look) if (const giftcode::Entry* e = giftcode::find(giftcode::kNoticeCode)) rw = e->r;
  float ry = 62;
  auto row = [&](int amount, const char* what, int ui, int cs) {
    if (!amount) return;
    char b[96];
    rrect(168, ry, 216, 28, C2D_Color32(24, 34, 60, 240));
    rframe(168, ry, 216, 28, rgbf(got ? 0x8ff0a4 : 0xffd23f, 0.5f));
    if (cs >= 0) r_->draw_cs_icon(cs, 184, ry + 14, 0.8f);
    else if (r_->ui_icon[ui] >= 0) C2D_DrawImageAt(r_->icons.image(r_->ui_icon[ui]), 176, ry + 6, 0);
    std::snprintf(b, sizeof(b), "%s%d %s", got ? "+" : "", amount, what);
    r_->text_fit(b, 204, ry + 6, 172, 0.42f, got ? rgb(0x8ff0a4) : C_TEXT);
    ry += 33;
  };
  row(rw.coins, "PokéCoins", 1, -1);
  row(rw.t10, "vé tím ×10", 3, -1);
  row(rw.arena, "Điểm Arena", 0, CSI_TROPHY);
  row(rw.coop, "Xu Đồng Đội", 0, CSI_COOP);
  if (look && giftcode::claimed(gifts_, giftcode::kNoticeGroup)) r_->text("Save này đã nhận quà này rồi", 200, 210, 0.38f, C_MUTED, 1);
}

void App::bottom_pkm_giftcode() {
  header("Gift Code");
  r_->text("Chạm ô hoặc bấm A để gõ mã", 160, 28, 0.32f, C_MUTED, 1);
  rrect(16, 46, 288, 32, C2D_Color32(8, 14, 28, 255));
  rframe(16, 46, 288, 32, cur_ == 0 ? C_GOLD : rgbf(0x7f93c0, 0.6f));
  r_->text_fit(gift_code_[0] ? gift_code_ : "Nhập Giftcode", 160, 54, 272, 0.46f, gift_code_[0] ? C_TEXT : C_MUTED, false, 1);
  key_box(16, 86, 288, 28, cur_ == 1);
  r_->text("Nhận quà", 160, 91, 0.46f, gift_code_[0] ? C_GOLD : C_MUTED, 1);
  key_box(16, 120, 288, 24, cur_ == 2);
  r_->text("Xem quà cập nhật", 160, 124, 0.38f, C_TEXT, 1);
  if (gift_state_ >= 0) {
    const bool ok = gift_state_ == giftcode::GC_OK;
    r_->text_wrap(ok ? "Đã nhận quà. Xem phần thưởng ở màn trên." : giftcode::message(giftcode::Result(gift_state_)),
                  160, 156, 0.42f, ok ? rgb(0x8ff0a4) : rgb(0xff8a8a), 280, 1);
  }
  r_->text("Lên/xuống: chọn · A: bấm · B: quay lại", 160, 226, 0.32f, C_MUTED, 1);
}

// ---------------- collection goals (core/pkmsvv_collect.h) ----------------
// The ledger is written first: if the card refuses, nothing is paid and it is tried again later.
bool App::collect_pay(const collect::State& before, const collect::Gift& g, const char* title) {
  if (!collect::save(dir_, collect_)) { collect_ = before; return false; }
  if (!g.any()) return true;
  s_->coins += g.coins; s_->t1 += g.t1; s_->t10 += g.t10;
  char sub[96];
  int n = 0;
  sub[0] = 0;
  if (g.coins) n += std::snprintf(sub + n, sizeof(sub) - n, "+%d xu", g.coins);
  if (g.t1) n += std::snprintf(sub + n, sizeof(sub) - n, "%s+%d vé", n ? " · " : "", g.t1);
  if (g.t10) std::snprintf(sub + n, sizeof(sub) - n, "%s+%d vé ×10", n ? " · " : "", g.t10);
  g_notices.push(title, sub, -1);
  if (scene == SC_RUN && g_->state == ST_PLAYING) g_->dirty = true;
  else save_now();
  return true;
}
void App::collect_check() {
  const collect::State before = collect_;
  const bool fresh = collect::ensure(collect_, *s_, now_ms());
  const collect::Gift g = collect::check(collect_, *s_);
  if (fresh || g.any()) collect_pay(before, g, "Thưởng bộ sưu tập");
}
void App::collect_over() {
  const Player& p = g_->players[g_->local];
  const Mon* m = mon_by_dex(p.dex);
  if (!m || m->reg) return;
  const collect::State before = collect_;
  const bool had = collect::stamped(collect_, p.dex), day = collect_.daily_done;
  const int week = collect::weekly_got(collect_);
  collect::Gift g;
  if (!collect::run_end(collect_, *s_, p.dex, g_->time, now_ms(), g)) return;
  char t[96];
  std::snprintf(t, sizeof(t), had ? "Thưởng bộ sưu tập" : "Dấu ấn Pokédex: %s", m->name);
  if (!collect_pay(before, g, t)) return;
  if (!day && collect_.daily_done) g_notices.push("Xong Pokémon hôm nay!", "Nhiệm vụ → Bộ sưu tập để nhận", -1);
  if (collect::weekly_got(collect_) > week) {
    std::snprintf(t, sizeof(t), "Thử thách tuần %d/%d", collect::weekly_got(collect_), collect::weekly_count(collect_));
    g_notices.push(t, "Nhiệm vụ → Bộ sưu tập", -1);
  }
}
void App::collect_chapters() {
  const collect::State before = collect_;
  collect::Gift g;
  g.t10 = collect::chapter_tickets(collect_, story_);
  if (!g.t10) return;
  char t[96];
  if (g.t10 == 1) std::snprintf(t, sizeof(t), "Hoàn thành chương");
  else std::snprintf(t, sizeof(t), "Thưởng %d chương đã hoàn thành", g.t10);
  collect_pay(before, g, t);
}
// Rows: 0 today's Pokemon, 1..3 the three of the week, 4 the weekly prize.
void App::in_collect(const UiIn& in) {
  if (in.rep & KEY_DUP) cur_ = (cur_ + 4) % 5;
  if (in.rep & KEY_DDOWN) cur_ = (cur_ + 1) % 5;
  bool press = (in.down & KEY_A) != 0;
  static const int Y[5] = {42, 106, 132, 158, 184};
  for (int i = 0; i < 5; ++i) if (in_rect(&in, 6, Y[i], 308, i ? 24 : 44)) { press = press || cur_ == i; cur_ = i; }
  if (!press) return;
  const collect::State before = collect_;
  const int dex = cur_ == 0 ? collect_.daily : cur_ <= 3 ? collect_.weekly[cur_ - 1] : 0;
  if ((cur_ == 0 && collect::daily_ready(collect_)) || cur_ == 4) {
    const collect::Gift g = collect::claim(collect_, cur_ == 4);
    if (!g.any()) { audio::play("back"); return; }
    if (collect_pay(before, g, cur_ == 4 ? "Thử thách tuần" : "Pokémon hôm nay")) audio::play("select");
    return;
  }
  if (!dex || !s_->owns(dex)) { audio::play("back"); return; }
  s_->partner = int16_t(dex); s_->partner_shiny = false;   // Web choose(): plays with it from now on
  save_now();
  char t[96];
  std::snprintf(t, sizeof(t), "Đã chọn %s", mon_by_dex(dex)->name);
  audio::play("select");
  go(SC_MENU);
  g_notices.push(t, "", -1);
}
void App::bottom_collect() {
  char b[128];
  const collect::State& c = collect_;
  auto nm = [](int dex) { const Mon* m = mon_by_dex(dex); return m ? m->name : "—"; };
  r_->text("POKÉMON HÔM NAY · sống sót 3 phút", 8, 27, 0.32f, C_MUTED);
  C2D_DrawRectSolid(6, 42, 0, 308, 44, cur_ == 0 ? C_SEL : C_PANEL);
  if (c.daily) draw_mon(c.daily, false, 30, 82, 1);
  r_->text_fit(c.daily ? nm(c.daily) : "Hãy mở khóa Pokémon đầu tiên", 56, 46, 150, 0.44f, C_TEXT, false, 0);
  r_->text("500 xu + 2 vé", 56, 66, 0.32f, C_GOLD);
  r_->text(c.daily_claimed ? "Đã nhận" : c.daily_done ? "A: Nhận thưởng" : c.daily ? "A: Chọn" : "", 308, 56, 0.36f, c.daily_claimed ? C_MUTED : c.daily_done ? rgb(0x8ff0a4) : C_TEXT, 2);
  r_->text("THỬ THÁCH TUẦN · 3 phút với từng Pokémon", 8, 91, 0.32f, C_MUTED);
  for (int i = 0; i < 3; ++i) {
    const float y = 106 + i * 26;
    const bool done = c.weekly_done >> i & 1;
    C2D_DrawRectSolid(6, y, 0, 308, 24, cur_ == i + 1 ? C_SEL : C_PANEL);
    if (!c.weekly[i]) continue;
    r_->text_fit(nm(c.weekly[i]), 14, y + 4, 190, 0.40f, done ? C_MUTED : C_TEXT, false, 0);
    r_->text(done ? "Xong" : "A: Chọn", 308, y + 5, 0.34f, done ? rgb(0x8ff0a4) : C_TEXT, 2);
  }
  C2D_DrawRectSolid(6, 184, 0, 308, 24, cur_ == 4 ? C_SEL : C_PANEL);
  std::snprintf(b, sizeof(b), "%d/%d · 2500 xu + 1 vé ×10", collect::weekly_got(c), collect::weekly_count(c));
  r_->text(b, 14, 188, 0.38f, C_GOLD);
  r_->text(c.weekly_claimed ? "Đã nhận" : collect::weekly_ready(c) ? "A: Nhận thưởng" : "Chưa đủ", 308, 189, 0.34f, collect::weekly_ready(c) ? rgb(0x8ff0a4) : C_MUTED, 2);
  r_->text("Lên/xuống: chọn · A: bấm · L/R: đổi thẻ · B", 160, 226, 0.32f, C_MUTED, 1);
}
void App::top_collect() {
  static const char* const kRegion[collect::kGens] = {"Kanto", "Johto", "Hoenn", "Sinnoh", "Unova", "Kalos", "Alola", "Galar", "Paldea"};
  static int total = 0;
  if (!total) total = collect::species();
  char b[128];
  C2D_DrawRectSolid(8, 6, 0, 384, 228, C2D_Color32(10, 16, 32, 225));
  r_->text("DẤU ẤN POKÉDEX", 200, 10, 0.50f, C_GOLD, 1);
  std::snprintf(b, sizeof(b), "%d / %d dấu ấn · chơi 3 phút với một Pokémon lần đầu: +150 xu", collect::stamps(collect_), total);
  r_->text_fit(b, 200, 32, 368, 0.36f, C_TEXT, false, 1);
  for (int i = 0; i < collect::kGoals; ++i) {
    const float x = 16 + i * 53;
    const bool got = collect_.goals >> i & 1;
    C2D_DrawRectSolid(x, 50, 0, 50, 34, got ? C2D_Color32(70, 58, 20, 255) : C_PANEL);
    std::snprintf(b, sizeof(b), "%d", collect::goal(i, total));
    r_->text(b, x + 25, 53, 0.42f, got ? C_GOLD : C_MUTED, 1);
    std::snprintf(b, sizeof(b), "%d xu", collect::kGoalCoins[i]);
    r_->text(b, x + 25, 70, 0.27f, got ? C_GOLD : C_MUTED, 1);
  }
  r_->text("BÙA SHINY THEO VÙNG", 200, 90, 0.42f, rgb(0x9ae6ff), 1);
  int own[collect::kGens] = {}, all[collect::kGens] = {}, sh[collect::kGens] = {}, shall[collect::kGens] = {};
  for (int i = 0; i < kDexCount; ++i) {
    const Mon& m = kDex[i];
    if (!collect::counts(m) || m.gen < 1 || m.gen > collect::kGens) continue;
    ++all[m.gen - 1]; own[m.gen - 1] += s_->owns(m.dex);
    if (has_shiny(m.dex)) { ++shall[m.gen - 1]; sh[m.gen - 1] += s_->owns_shiny(m.dex); }
  }
  for (int i = 0; i < collect::kGens; ++i) {
    const float x = 16 + (i % 3) * 124, y = 108 + (i / 3) * 32;
    const bool full = all[i] && own[i] == all[i];
    C2D_DrawRectSolid(x, y, 0, 120, 29, full ? C2D_Color32(24, 60, 74, 255) : C_PANEL);
    r_->text(kRegion[i], x + 6, y + 2, 0.36f, full ? rgb(0x9ae6ff) : C_TEXT);
    std::snprintf(b, sizeof(b), "%d/%d", own[i], all[i]);
    r_->text(b, x + 114, y + 2, 0.34f, full ? rgb(0x9ae6ff) : C_TEXT, 2);
    std::snprintf(b, sizeof(b), "Shiny %d/%d", sh[i], shall[i]);
    r_->text(b, x + 6, y + 16, 0.28f, C_MUTED);
  }
  r_->text_fit("Đủ một vùng: tỉ lệ Shiny ×2 khi Chiêu mộ vùng đó, +5000 xu, +1 vé ×10", 200, 206, 368, 0.32f, C_MUTED, false, 1);
  r_->text_fit("Đủ Shiny của một vùng: +10000 xu", 200, 219, 368, 0.32f, C_MUTED, false, 1);
}
void App::collect_qa100(FILE* log) {
  auto say = [&](const char* name, bool ok, int v) { if (log) std::fprintf(log, "PKMSVV_COLLECT100_%s_%s %d\n", name, ok ? "PASS" : "FAIL", v); };
  const collect::State keep = collect_;
  const auto coins = s_->coins; const auto t1 = s_->t1; const auto t10 = s_->t10;
  const bool lend = s_->owned_count() == 0;   // an empty QA profile: Pikachu is lent for the check
  if (lend) s_->owned_at[25] = now_ms();
  collect_ = collect::State();
  collect_check();
  const auto base = s_->coins; const auto b10 = s_->t10;   // (whatever this profile already owns)
  const int dex = collect_.daily;
  say("DAILY", dex > 0 && s_->owns(dex), dex);
  collect::Gift g;
  collect::State was = collect_;
  const bool ran = collect::run_end(collect_, *s_, dex, 181, now_ms(), g) && collect_pay(was, g, "QA");
  say("STAMP", ran && s_->coins == base + 150 && collect_.daily_done, int(s_->coins - base));
  was = collect_; g = collect::claim(collect_, false);
  const bool paid = collect_pay(was, g, "QA");
  say("CLAIM", paid && s_->coins == base + 650 && s_->t1 == t1 + 2 && !collect::claim(collect_, false).any(), int(s_->t1 - t1));
  const StoryState story = story_;
  story_.seen = 0x1Fu; story_.mp = MP_COOP;
  collect_chapters(); collect_chapters();
  const bool four = s_->t10 == b10 + 4;
  story_.mp = MP_COOP | MP_ROYALE;
  collect_chapters();
  say("CHAPTERS", four && s_->t10 == b10 + 5, int(s_->t10 - b10));
  story_ = story;
  collect::State back;
  say("FILE", collect::load(dir_, back) && std::memcmp(back.stamp, collect_.stamp, sizeof(back.stamp)) == 0 && back.chapters == collect_.chapters && back.daily_claimed, int(back.chapters));
  if (lend) s_->owned_at[25] = 0;
  collect_ = keep; s_->coins = coins; s_->t1 = t1; s_->t10 = t10;   // leave the QA profile as it was
  collect::save(dir_, collect_);
  save_now();
}
}  // namespace ps
