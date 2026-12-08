#include "core/pkmsvv_arena.h"

#include <cstdio>
#include <cstring>

namespace ps {
namespace {

const int16_t kPool[16] = {6, 25, 94, 149, 212, 260, 282, 445, 448, 475, 530, 658, 768, 778, 870, 998};
constexpr const char* kHead = "PKMSVV_ARENA_V1\n";

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/arena-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

float clamp01(float v) { return v < 0 ? 0.0f : v > 1 ? 1.0f : v; }

}  // namespace

float pkmsvv_arena_factor(float roll) { return 0.9f + clamp01(roll) * 0.3f; }

ArenaAi pkmsvv_arena_ai(float factor) {
  const float k = factor < 0.9f ? 0.9f : factor > 1.2f ? 1.2f : factor;
  return {float(int(kArenaHp * k + 0.5f)), float(int(kArenaSpd * k + 0.5f)), float(int(11.0f * k * 10 + 0.5f)) / 10.0f,
          float(int(2.5f / k * 100 + 0.5f)) / 100.0f};
}

int pkmsvv_arena_rival(int mine, float roll) {
  int16_t list[16];
  int n = 0;
  for (int16_t d : kPool) if (d != mine) list[n++] = d;
  int i = int(clamp01(roll) * float(n));
  if (i >= n) i = n - 1;
  return list[i];
}

float pkmsvv_arena_radius(float fight_seconds) {
  if (fight_seconds < kArenaShrinkFrom) return 20;
  const int steps = int((fight_seconds - kArenaShrinkFrom) / 15.0f);
  const int r = 20 - steps;
  return float(r < 9 ? 9 : r);
}

bool pkmsvv_arena_has(const ArenaTeam& t, int dex) {
  if (dex <= 0) return false;
  for (int16_t d : t.dex) if (d == dex) return true;
  return false;
}

int pkmsvv_arena_count(const ArenaTeam& t) {
  int n = 0;
  for (int16_t d : t.dex) n += d > 0;
  return n;
}

bool pkmsvv_arena_toggle(ArenaTeam& t, int dex) {
  if (dex <= 0 || dex > 32000) return false;
  for (int i = 0; i < kArenaTeam; ++i) {
    if (t.dex[i] != dex) continue;
    for (int k = i; k + 1 < kArenaTeam; ++k) t.dex[k] = t.dex[k + 1];   // keep the team packed
    t.dex[kArenaTeam - 1] = 0;
    return true;
  }
  for (int i = 0; i < kArenaTeam; ++i) {
    if (t.dex[i] <= 0) { t.dex[i] = int16_t(dex); return true; }
  }
  return false;   // full
}

ArenaTeam pkmsvv_arena_load(const char* dir) {
  ArenaTeam t;
  char path[240];
  if (!path_of(path, dir)) return t;
  FILE* f = std::fopen(path, "rb");
  if (!f) return t;
  char buf[128] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0) return t;
  unsigned v[kArenaTeam] = {};
  if (std::sscanf(buf + head, "T=%u,%u,%u,%u,%u,%u", &v[0], &v[1], &v[2], &v[3], &v[4], &v[5]) != 6) return t;
  ArenaTeam out;
  for (unsigned d : v) if (d > 0 && d <= 32000 && !pkmsvv_arena_has(out, int(d))) pkmsvv_arena_toggle(out, int(d));
  return out;
}

bool pkmsvv_arena_save(const char* dir, const ArenaTeam& t) {
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  const bool ok = std::fprintf(f, "%sT=%d,%d,%d,%d,%d,%d\n", kHead, t.dex[0], t.dex[1], t.dex[2], t.dex[3], t.dex[4], t.dex[5]) > 0 &&
                  std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
