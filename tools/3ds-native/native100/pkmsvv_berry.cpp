#include "core/pkmsvv_berry.h"

#include <algorithm>
#include <cstdio>
#include <cstring>

namespace ps {
namespace {

struct Def { const char* name; const char* desc; int price; int tier; };
const Def kDefs[kBerryTypes] = {
    {"Oran", "HP dưới 30%: hồi 20%", 100, 1},
    {"Sitrus", "HP dưới 25%: hồi 40%", 240, 1},
    {"Liechi", "+30% sát thương đầu trận, giảm trong 90 giây", 290, 1},
    {"Salac", "+30% tốc chạy, giảm trong 90 giây", 290, 1},
    {"Ganlon", "Giảm 30% sát thương, giảm trong 90 giây", 290, 1},
    {"Leppa", "-20% hồi chiêu trong 45 giây", 340, 1},
    {"Lum", "Xóa hiệu ứng xấu, miễn nhiễm 3 giây", 760, 2},
    {"Petaya", "HP dưới 30%: +50% kỹ năng trong 10 giây", 780, 2},
    {"Starf", "Ngẫu nhiên buff 25% trong 60 giây", 0, 3},
    {"Enigma", "8% thoát chết ở 1 HP; bất tử 7 giây", 0, 3},
};
constexpr int kCap = 999;
constexpr const char* kHead = "PKMSVV_BERRY_V1\n";

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/berry-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

}  // namespace

const char* pkmsvv_berry_name(int id) { return id >= 0 && id < kBerryTypes ? kDefs[id].name : ""; }
const char* pkmsvv_berry_desc(int id) { return id >= 0 && id < kBerryTypes ? kDefs[id].desc : ""; }
int pkmsvv_berry_price(int id) { return id >= 0 && id < kBerryTypes ? kDefs[id].price : 0; }
int pkmsvv_berry_tier(int id) { return id >= 0 && id < kBerryTypes ? kDefs[id].tier : 0; }

int pkmsvv_berry_buy(BerryState& st, int64_t& coins, int id) {
  if (id < 0 || id >= kBerryTypes) return BB_BAD;
  if (kDefs[id].price <= 0) return BB_RARE;
  if (st.bag[id] >= kCap) return BB_FULL;
  if (coins < kDefs[id].price) return BB_NO_COINS;
  coins -= kDefs[id].price;
  ++st.bag[id];
  return BB_OK;
}

bool pkmsvv_berry_take(BerryState& st, int id) {
  if (id < 0 || id >= kBerryTypes || st.bag[id] == 0) return false;
  --st.bag[id];
  st.used = uint16_t(st.used | (1u << id));
  return true;
}

int pkmsvv_berry_total(const BerryState& st) {
  int n = 0;
  for (int i = 0; i < kBerryTypes; ++i) n += st.bag[i];
  return n;
}

int pkmsvv_berry_types_used(const BerryState& st) {
  int n = 0;
  for (int i = 0; i < kBerryTypes; ++i) n += (st.used >> i) & 1u;
  return n;
}

float pkmsvv_berry_rescue_chance(float pct, bool easy) {
  if (!(pct > 0)) return 0;
  static const float kNormal[5] = {0.35f, 0.33f, 0.32f, 0.31f, 0.30f}, kEasy[5] = {0.18f, 0.16f, 0.15f, 0.14f, 0.13f};
  const float* r = easy ? kEasy : kNormal;
  return pct >= 99.999f ? r[0] : pct >= 80 ? r[1] : pct >= 60 ? r[2] : pct >= 40 ? r[3] : r[4];
}

int pkmsvv_berry_reward_pick(float roll, float pick) {
  if (roll < 0.015f) return BE_ENIGMA;
  if (roll < 0.045f) return BE_STARF;
  if (roll < 0.12f) return BE_PETAYA;
  if (roll < 0.20f) return BE_LUM;
  int i = int(pick * 6.0f);
  return i < 0 ? 0 : i > 5 ? 5 : i;
}

int pkmsvv_berry_rescue_rewards(const float pct[3], bool easy, uint32_t seed, int out[4]) {
  uint32_t s = seed ? seed : 2463534242u;
  auto next = [&]() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return float(s >> 8) / 16777216.0f; };
  int n = 0;
  for (int i = 0; i < 3; ++i) {
    if (pct[i] > 0 && next() < pkmsvv_berry_rescue_chance(pct[i], easy)) { const float r = next(), p = next(); out[n++] = pkmsvv_berry_reward_pick(r, p); }
  }
  if (pct[0] > 0 && pct[1] > 0 && pct[2] > 0) { const float r = next(), p = next(); out[n++] = pkmsvv_berry_reward_pick(r, p); }
  return n;
}

void pkmsvv_berry_start(BerryRun& run, const int* ids, int n, float starf_roll) {
  run = BerryRun();
  for (int i = 0; i < n && run.n < 2; ++i) {
    const int id = ids[i];
    if (id < 0 || id >= kBerryTypes || run.has(id)) continue;
    run.ids[run.n++] = int8_t(id);
  }
  if (run.has(BE_STARF)) {
    static const int8_t k[4] = {BE_LIECHI, BE_SALAC, BE_GANLON, BE_LEPPA};
    int i = int(starf_roll * 4.0f);
    run.starf = k[std::max(0, std::min(3, i))];
  }
}

BerryTick pkmsvv_berry_tick(BerryRun& run, float dt, bool slowed) {
  run.elapsed += std::max(0.0f, dt);
  const float t = run.elapsed;
  const float pct = std::max(0.0f, 1.0f - t / 90.0f);
  auto running = [&](int id) { return run.has(id) || run.starf == id; };
  float atk = 1, spd = 1, cd = 1;
  if (running(BE_LIECHI)) atk += run.has(BE_LIECHI) ? 0.30f * pct : (t < 60 ? 0.25f : 0.0f);
  if (run.power_until > t) atk += 0.5f;
  if (running(BE_SALAC)) spd += run.has(BE_SALAC) ? 0.30f * pct : (t < 60 ? 0.25f : 0.0f);
  if (running(BE_LEPPA) && t < (run.has(BE_LEPPA) ? 45.0f : 60.0f)) cd -= run.has(BE_LEPPA) ? 0.20f : 0.25f;
  if (run.has(BE_LUM) && !run.once[BE_LUM] && slowed) {
    run.once[BE_LUM] = true;
    run.lum_until = t + 3;
  }
  run.atk_k = atk; run.spd_k = spd; run.cd_k = cd;
  return {atk, spd, cd, run.lum_until > t};
}

float pkmsvv_berry_armor(const BerryRun& run) {
  if (run.has(BE_GANLON)) return 0.30f * std::max(0.0f, 1.0f - run.elapsed / 90.0f);
  if (run.starf == BE_GANLON && run.elapsed < 60) return 0.25f;
  return 0.0f;
}

BerryHurt pkmsvv_berry_after_hurt(BerryRun& run, float hp_frac, bool alive, bool slowed) {
  BerryHurt out{0.0f};
  if (!alive) return out;
  if (!run.once[BE_ORAN] && run.has(BE_ORAN) && hp_frac < 0.30f) { run.once[BE_ORAN] = true; out.heal_frac += 0.20f; }
  if (!run.once[BE_SITRUS] && run.has(BE_SITRUS) && hp_frac < 0.25f) { run.once[BE_SITRUS] = true; out.heal_frac += 0.40f; }
  if (!run.once[BE_PETAYA] && run.has(BE_PETAYA) && hp_frac < 0.30f) { run.once[BE_PETAYA] = true; run.power_until = run.elapsed + 10; }
  if (!run.once[BE_LUM] && run.has(BE_LUM) && slowed) { run.once[BE_LUM] = true; run.lum_until = run.elapsed + 3; }
  return out;
}

float pkmsvv_berry_enigma(BerryRun& run, float roll) {
  if (run.once[BE_ENIGMA] || !run.has(BE_ENIGMA)) return 0.0f;
  run.once[BE_ENIGMA] = true;
  if (!(roll < 0.08f)) return 0.0f;
  run.enigma_until = run.elapsed + 7;
  return 7.0f;
}

BerryState pkmsvv_berry_load(const char* dir) {
  BerryState st;
  char path[240];
  if (!path_of(path, dir)) return st;
  FILE* f = std::fopen(path, "rb");
  if (!f) return st;
  char buf[200] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0 || std::strncmp(buf + head, "B=", 2) != 0) return st;
  BerryState out;
  const char* p = buf + head + 2;
  for (int i = 0; i < kBerryTypes; ++i) {
    if (*p < '0' || *p > '9') return st;
    unsigned v = 0;
    for (; *p >= '0' && *p <= '9'; ++p) v = v * 10 + unsigned(*p - '0');
    out.bag[i] = uint16_t(v > unsigned(kCap) ? kCap : v);
    if (*p == ',') ++p;
  }
  unsigned u = 0, w = 0;
  if (std::sscanf(p, "\nU=%u W=%u", &u, &w) != 2) return st;
  out.used = uint16_t(u & ((1u << kBerryTypes) - 1u));
  out.rescue_wins = uint16_t(w > 65535u ? 65535u : w);
  return out;
}

bool pkmsvv_berry_save(const char* dir, const BerryState& st) {
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fputs(kHead, f) >= 0 && std::fputs("B=", f) >= 0;
  for (int i = 0; ok && i < kBerryTypes; ++i) ok = std::fprintf(f, i ? ",%u" : "%u", unsigned(st.bag[i])) > 0;
  ok = ok && std::fprintf(f, "\nU=%u W=%u\n", unsigned(st.used), unsigned(st.rescue_wins)) > 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
