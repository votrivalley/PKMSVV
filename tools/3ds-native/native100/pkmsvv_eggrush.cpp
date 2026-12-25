#include "core/pkmsvv_eggrush.h"

#include <cmath>

namespace ps {

float pkmsvv_egg_rand(uint32_t seed, int k) {
  uint32_t x = seed + uint32_t(k + 1) * 2654435761u;
  x ^= x >> 16;
  x *= 2246822507u;
  x ^= x >> 13;
  return float(double(x) / 4294967296.0);
}

void pkmsvv_egg_start(uint32_t seed, int i, float& x, float& y) {
  static const float C[4][2] = {{-300, -225}, {300, 225}, {-300, 225}, {300, -225}};
  const int rot = int(seed % 4u);
  const int k = ((i < 0 ? 0 : i) + rot) % 4;
  x = C[k][0];
  y = C[k][1];
}

int pkmsvv_egg_value(int dex) { return (dex == 151 || dex == 385) ? 20 : dex == 132 ? 10 : 5; }

float pkmsvv_egg_shiny_chance(int dex) { return (dex == 151 || dex == 132 || dex == 385) ? 0.10f : 0.03f; }

int pkmsvv_egg_kind(float roll) {
  if (roll < 0.04f) return 9;    // Mew
  if (roll < 0.12f) return 8;    // Ditto
  if (roll < 0.16f) return 16;   // Jirachi
  int i = int((roll - 0.16f) / 0.84f * 14.0f);
  i = i < 0 ? 0 : i > 13 ? 13 : i;
  return i < 8 ? i : i + 2;
}

void pkmsvv_egg_try(uint32_t seed, int n, int tries, float screen, float& dx, float& dy) {
  const float a = 6.2831853f * pkmsvv_egg_rand(seed, n * 73 + tries * 11);
  const float d = (screen + 80.0f) + pkmsvv_egg_rand(seed, n * 57 + tries * 7) * screen * 0.7f + float(tries / 24) * screen * 0.35f;
  dx = std::round(std::cos(a) * d);
  dy = std::round(std::sin(a) * d);
}

int pkmsvv_egg_rank(int n, const int* points, const int* eggs, const float* at, int* order) {
  if (n > kEggPlayers) n = kEggPlayers;
  for (int i = 0; i < n; ++i) order[i] = i;
  auto before = [&](int a, int b) {   // does a come before b?
    if (points[a] != points[b]) return points[a] > points[b];
    if (eggs[a] != eggs[b]) return eggs[a] > eggs[b];
    const float ta = at[a] > 0 ? at[a] : 1e30f, tb = at[b] > 0 ? at[b] : 1e30f;
    if (ta != tb) return ta < tb;
    return a < b;
  };
  for (int i = 1; i < n; ++i) {   // (insertion sort: at most four)
    const int v = order[i];
    int j = i - 1;
    while (j >= 0 && before(v, order[j])) { order[j + 1] = order[j]; --j; }
    order[j + 1] = v;
  }
  return n;
}

int pkmsvv_egg_coins(int rank) {
  static const int C[4] = {120, 90, 60, 40};
  return rank >= 1 && rank <= 4 ? C[rank - 1] : 0;
}

}  // namespace ps
