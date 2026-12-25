#include "core/pkmsvv_support.h"

#include <cstdio>
#include <cstring>

namespace ps {
namespace {

const SupportDef kDefs[kSupportKinds] = {
    {172, SU_PARALYZE, 10, 1.1f, "Tê liệt"},      {447, SU_PHYSICAL, 13, 0.12f, "Tăng công vật lý"},
    {173, SU_SLOW, 10, 0.35f, "Làm chậm"},         {360, SU_SPECIAL, 13, 0.12f, "Tăng công đặc biệt"},
    {440, SU_HEAL, 12, 0.035f, "Hồi phục"},        {438, SU_SHIELD, 15, 0.05f, "Tạo khiên"},
    {175, SU_MAGNET, 12, 18, "Hút vật phẩm"},      {174, SU_SLEEP, 12, 1.6f, "Gây ngủ"},
    {132, SU_DITTO, 1, 1, "Ditto"},                {151, SU_MEW, 1, 1, "Mew"},
    {298, SU_SPEED, 14, 0.15f, "Tăng tốc"},       {433, SU_CLEANSE, 18, 1, "Giải trạng thái"},
    {406, SU_POISON, 12, 1, "Gây độc"},           {240, SU_BURN, 12, 1, "Gây bỏng"},
    {236, SU_REPEL, 13, 140, "Đẩy lùi"},          {446, SU_GUARD, 20, 0.15f, "Phòng thủ"},
    {385, SU_WISH, 1, 1, "Điều ước"}};
constexpr int kDitto = 8, kMew = 9, kWish = 16;
constexpr int kOldKinds = 10;   // files written before the seven added species
constexpr const char* kHead = "PKMSVV_SUPPORT_V1\n";

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/support-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

bool super_rare(int kind) { return kind == kMew || kind == kWish; }
int goal(int kind) { return super_rare(kind) ? 25 : kind == kDitto ? 50 : 100; }
bool maxed(const SupportBond& b, int kind) { return b.hatched[kind] >= goal(kind); }
float species_chance(const SupportBond& b, int kind) {
  const float base = kind == kDitto ? 0.08f : super_rare(kind) ? 0.04f : 0.0f;
  return base * (maxed(b, kind) ? 2.0f : 1.0f);
}

}  // namespace

const SupportDef& pkmsvv_support_def(int kind) { return kDefs[kind < 0 || kind >= kSupportKinds ? 0 : kind]; }

float pkmsvv_support_affinity(const SupportBond& b, int kind) {
  if (kind < 0 || kind >= kSupportKinds) return 0;
  const float p = float(b.hatched[kind]) / float(goal(kind));
  return p > 1 ? 1.0f : p;
}

float pkmsvv_support_multiplier(const SupportBond& b, int kind) { return 1.0f + 0.6f * pkmsvv_support_affinity(b, kind); }

float pkmsvv_support_cooldown(const SupportBond& b, int kind, bool shiny) {
  return pkmsvv_support_def(kind).period * (shiny ? 2.0f / 3.0f : 1.0f) * (1.0f - 0.45f * pkmsvv_support_affinity(b, kind));
}

float pkmsvv_support_shiny_chance(const SupportBond& b, int kind) {
  if (kind < 0 || kind >= kSupportKinds) return 0;
  const float base = kind == kDitto || super_rare(kind) ? 0.05f : 0.015f;
  return base * (maxed(b, kind) ? 2.0f : 1.0f);
}

int pkmsvv_support_roll(const SupportBond& b, float roll) {
  const float d = species_chance(b, kDitto), m = species_chance(b, kMew), w = species_chance(b, kWish);
  if (roll < d) return kDitto;
  if (roll < d + m) return kMew;
  if (roll < d + m + w) return kWish;
  int i = int((roll - d - m - w) / (1.0f - d - m - w) * 14.0f);   // the 14 ordinary species
  i = i < 0 ? 0 : i > 13 ? 13 : i;
  return i < 8 ? i : i + 2;
}

float pkmsvv_support_hatch_left(float age, float boost, float penalty) {
  const float a = kHatchMin + penalty - age, b = kHatchBase + penalty - age - boost;
  const float m = a > b ? a : b;
  return m > 0 ? m : 0.0f;
}

SupportBond pkmsvv_support_load(const char* dir) {
  SupportBond out;
  char path[240];
  if (!path_of(path, dir)) return out;
  FILE* f = std::fopen(path, "rb");
  if (!f) return out;
  char buf[160] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0 || std::strncmp(buf + head, "H=", 2) != 0) return SupportBond();
  const char* p = buf + head + 2;
  for (int i = 0; i < kSupportKinds; ++i) {
    if (i >= kOldKinds && (*p < '0' || *p > '9')) break;
    if (*p < '0' || *p > '9') return SupportBond();
    unsigned v = 0;
    for (; *p >= '0' && *p <= '9'; ++p) v = v * 10 + unsigned(*p - '0');
    out.hatched[i] = uint16_t(v > 999 ? 999 : v);
    if (*p == ',') ++p;
  }
  return out;
}

bool pkmsvv_support_save(const char* dir, const SupportBond& b) {
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fputs(kHead, f) >= 0 && std::fputs("H=", f) >= 0;
  for (int i = 0; ok && i < kSupportKinds; ++i) ok = std::fprintf(f, i ? ",%u" : "%u", unsigned(b.hatched[i])) > 0;
  ok = ok && std::fputs("\n", f) >= 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
