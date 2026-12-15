#include "core/pkmsvv_pippi.h"

#include <cstdio>
#include <cstring>

namespace ps {
namespace {

constexpr int kXp[kPippiRankMax] = {0, 2, 5, 9, 14, 20, 27, 35, 44, 54};
constexpr int kGate[kPippiTrainKinds] = {1, 2, 3, 7, 4};   // heal, buff, slow, shield, cousin
constexpr const char* kHead = "PKMSVV_PIPPI_V1\n";

float clampf(float v, float lo, float hi) { return v < lo ? lo : v > hi ? hi : v; }
int clampi(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }

const char* const kHeal[] = {"Hồi máu rồi đó! Né thêm vài đòn đi, tui cũng cần thở chứ.",
                             "Ê, máu xuống nữa rồi! Lùi ra chút để tui hồi cho kịp.",
                             "Ổn hơn rồi đó. Lần sau thấy máu đỏ thì chạy trước, cảm ơn tui sau cũng được."};
const char* const kBuff[] = {"Buff xong! Tới lượt bạn đánh cho ra trò nha.",
                             "Tui tăng sức mạnh cho rồi đó. Nhớ tận dụng trước khi hết hiệu ứng!",
                             "Mạnh hơn chút rồi. Đừng xả hết chiêu vào một con quái bé xíu nha!"};
const char* const kSlow[] = {"Tui làm chậm chúng rồi! Bạn tranh thủ đổi vị trí đi.",
                             "Bộ tính dí bạn tui hả? Xếp hàng lấy số đi mấy cha!",
                             "Quái đang bị làm chậm đó. Đừng đứng yên đợi tụi nó hết hiệu ứng!"};
const char* const kShield[] = {"Có khiên rồi! Né tiếp đi, khiên đâu chịu đòn mãi được.",
                               "Khiên của tui đó! Dùng khôn chút, đừng lao thẳng vào boss.",
                               "Ai cho phép đụng vào nhân vật chính của... trợ lý Pippi hả?"};
const char* const kRevive[] = {"Ê, dậy đã! Tui chưa chịu thua trận này đâu.",
                               "Moon Miracle! Dậy mau, tui không khiêng bạn nổi đâu!",
                               "Tỉnh lại rồi hả? Tốt! Lần sau né sớm hơn nha."};
const char* const kSleep[] = {"Dùng hết phép rồi, tui ngủ chút. Bạn trông chừng giùm nha.",
                              "Tui ngủ chút nha. Boss tới thì gọi dậy, đừng bày trò."};
const char* const kBoss[] = {"Boss tới rồi! Xem đòn của nó trước khi lao vào nha.",
                             "Boss gì mà to thế! Đánh từng nhịp thôi, đừng ham.",
                             "Ê ê, nhìn mặt nó dữ quá. Tui núp sau bạn... để bảo vệ phía sau!"};
const char* const kBond[] = {"Thân thiết tăng rồi nè! Ghé góc Bạn đồng hành xem có chiêu nào nâng được chưa.",
                             "Lên trình rồi! Ai nói Pippi chỉ giỏi gây họa bước ra đây!"};
const char* const kCousin[] = {"Ê em họ Pikachu! Tới giúp một tay coi!",
                               "Em họ tới rồi! Tụi quái chuẩn bị ăn điện nha.",
                               "Nhìn cho rõ: đó là dịch vụ điện lực của nhà Pippi!"};
const char* const kEvolve[] = {"Tui đẹp lên thành Clefable hai giây, đừng ghen!",
                               "Thần chú biến hình! Không ai được chụp lúc tui đang đổi đồ!"};
const char* const kTutorial[] = {"Nhắc nhẹ nè: boss phút 15 mở vùng, boss phút 30 mới kết màn.",
                                 "Phút 15 chỉ mở đường thôi nha. Muốn kết thúc trận thì đánh boss phút 30 nữa."};
const char* const kDanger[] = {"Máu đỏ rồi! Rút khỏi giữa bầy đi, để tui hồi cho.",
                               "Còn chút máu thôi! Chạy đi, để tui phụ một tay.",
                               "Bạn định một mình đánh cả bầy à? Tự tin quá mức rồi đó!"};

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/pippi-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

}  // namespace

int pippi_rank(int xp) {
  int lv = 1;
  for (int i = 1; i < kPippiRankMax; ++i)
    if (xp >= kXp[i]) lv = i + 1;
  return lv;
}
int pippi_rank_from(int rank) { return kXp[clampi(rank, 1, kPippiRankMax) - 1]; }
int pippi_rank_to(int rank) { return rank >= kPippiRankMax ? 0 : kXp[clampi(rank, 1, kPippiRankMax)]; }

int pippi_points(const PippiState& s) {
  int used = 0;
  for (int i = 0; i < kPippiTrainKinds; ++i) used += s.train[i];
  const int p = pippi_rank(s.xp) - 1 - used;
  return p > 0 ? p : 0;
}

int pippi_gate(int key) { return key < 0 || key >= kPippiTrainKinds ? 99 : kGate[key]; }

PippiTrainResult pippi_train(PippiState& s, int key) {
  if (key < 0 || key >= kPippiTrainKinds) return PTR_INVALID;
  if (pippi_rank(s.xp) < kGate[key]) return PTR_LOCKED;
  if (s.train[key] >= kPippiTrainMax) return PTR_MAX;
  if (pippi_points(s) < 1) return PTR_POINTS;
  ++s.train[key];
  return PTR_OK;
}

float pippi_heal_gain(float max_hp, int lv, int train) {
  return max_hp * (0.12f + float(lv) * 0.011f + float(clampi(train, 0, kPippiTrainMax)) * 0.02f);
}
float pippi_heal_period(int lv) {
  const float p = 31.0f - float(lv) * 0.6f;
  return p < 23.0f ? 23.0f : p;
}
float pippi_buff_factor(int lv, int train) {
  const float rank_part = float(lv) * 0.01f;
  return 1.08f + (rank_part > 0.09f ? 0.09f : rank_part) + float(clampi(train, 0, kPippiTrainMax)) * 0.015f;
}
float pippi_slow_factor(bool boss, int train) {
  const float t = float(clampi(train, 0, kPippiTrainMax));
  return boss ? 0.72f - t * 0.01f : 0.65f - t * 0.04f;
}
float pippi_haste_mul(int train) { return 1.10f + float(clampi(train, 0, kPippiTrainMax)) * 0.05f; }
float pippi_effect_secs(int lv, int train) {
  return clampf(2.0f + float(lv) * 0.17f + float(clampi(train, 0, kPippiTrainMax)) * 0.35f, 0.0f, 5.0f);
}
float pippi_shield_secs(int train) { return 1.8f + float(clampi(train, 0, kPippiTrainMax)) * 0.35f; }
float pippi_cousin_chance(int train) {
  static const float c[4] = {0.0f, 0.04f, 0.06f, 0.08f};
  return c[clampi(train, 0, 3)];
}
int pippi_cousin_limit(int train) {
  static const int c[4] = {0, 4, 8, 16};
  return c[clampi(train, 0, 3)];
}

int pippi_lines(int event, const char* const** out) {
#define PIPPI_SET(arr) do { *out = arr; return int(sizeof(arr) / sizeof(arr[0])); } while (0)
  switch (event) {
    case PL_HEAL: PIPPI_SET(kHeal);
    case PL_BUFF: PIPPI_SET(kBuff);
    case PL_SLOW: PIPPI_SET(kSlow);
    case PL_SHIELD: PIPPI_SET(kShield);
    case PL_REVIVE: PIPPI_SET(kRevive);
    case PL_SLEEP: PIPPI_SET(kSleep);
    case PL_BOSS: PIPPI_SET(kBoss);
    case PL_BOND: PIPPI_SET(kBond);
    case PL_COUSIN: PIPPI_SET(kCousin);
    case PL_EVOLVE: PIPPI_SET(kEvolve);
    case PL_TUTORIAL: PIPPI_SET(kTutorial);
    case PL_DANGER: PIPPI_SET(kDanger);
    default: break;
  }
#undef PIPPI_SET
  *out = nullptr;
  return 0;
}

PippiState pippi_load(const char* dir) {
  PippiState out;
  char path[240];
  if (!path_of(path, dir)) return out;
  FILE* f = std::fopen(path, "rb");
  if (!f) return out;
  char buf[160] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0) return PippiState();
  unsigned xp = 0, t[kPippiTrainKinds] = {};
  if (std::sscanf(buf + head, "XP=%u\nT=%u,%u,%u,%u,%u", &xp, &t[0], &t[1], &t[2], &t[3], &t[4]) != 6) return PippiState();
  out.xp = int(xp > 100000 ? 100000 : xp);
  for (int i = 0; i < kPippiTrainKinds; ++i) out.train[i] = uint8_t(t[i] > unsigned(kPippiTrainMax) ? kPippiTrainMax : t[i]);
  // A file edited by hand cannot spend more points than the bond allows.
  while (pippi_rank(out.xp) - 1 < [&] { int u = 0; for (int i = 0; i < kPippiTrainKinds; ++i) u += out.train[i]; return u; }()) {
    for (int i = kPippiTrainKinds - 1; i >= 0; --i)
      if (out.train[i]) { --out.train[i]; break; }
  }
  return out;
}

bool pippi_save(const char* dir, const PippiState& s) {
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  const bool ok = std::fprintf(f, "%sXP=%d\nT=%u,%u,%u,%u,%u\n", kHead, s.xp, unsigned(s.train[0]), unsigned(s.train[1]),
                               unsigned(s.train[2]), unsigned(s.train[3]), unsigned(s.train[4])) > 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
