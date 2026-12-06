#include "core/pkmsvv_fossil.h"

#include <cstdio>
#include <cstring>

namespace ps {
namespace {

const char* const kMaterials[kFossilMaterials] = {
    "Hóa thạch Xoắn ốc", "Hóa thạch Mái vòm", "Hổ phách cổ",   "Hóa thạch Rễ",   "Hóa thạch Móng vuốt",
    "Hóa thạch Hộp sọ",  "Hóa thạch Giáp",    "Hóa thạch Mai",  "Hóa thạch Lông vũ", "Hóa thạch Hàm",
    "Hóa thạch Vây lưng", "Hóa thạch Chim",   "Hóa thạch Cá",   "Hóa thạch Rồng", "Hóa thạch Khủng long"};
constexpr int kDome = 1;

struct Recipe { int16_t dex; const char* name; int8_t mats[2]; int8_t nmats; };
const Recipe kRecipes[kFossilRecipes] = {
    {138, "Omanyte", {0, -1}, 1},   {140, "Kabuto", {1, -1}, 1},     {142, "Aerodactyl", {2, -1}, 1},
    {345, "Lileep", {3, -1}, 1},    {347, "Anorith", {4, -1}, 1},    {408, "Cranidos", {5, -1}, 1},
    {410, "Shieldon", {6, -1}, 1},  {564, "Tirtouga", {7, -1}, 1},   {566, "Archen", {8, -1}, 1},
    {696, "Tyrunt", {9, -1}, 1},    {698, "Amaura", {10, -1}, 1},    {880, "Dracozolt", {11, 13}, 2},
    {881, "Arctozolt", {11, 14}, 2}, {882, "Dracovish", {12, 13}, 2}, {883, "Arctovish", {12, 14}, 2}};

// The 25 species: each recipe plus its evolution (Aerodactyl and the Galar fossils have none).
const int16_t kSpecies[kFossilSpecies] = {138, 139, 140, 141, 142, 345, 346, 347, 348, 408, 409, 410, 411,
                                          564, 565, 566, 567, 696, 697, 698, 699, 880, 881, 882, 883};

// Materials by Explore region index (0 Kanto .. 8 Paldea); Johto, Alola and Paldea have none.
struct Pool { int8_t n; int8_t m[4]; };
const Pool kPools[9] = {{3, {0, 1, 2, -1}}, {0, {}}, {2, {3, 4, -1, -1}}, {2, {5, 6, -1, -1}}, {2, {7, 8, -1, -1}},
                        {2, {9, 10, -1, -1}}, {0, {}}, {4, {11, 12, 13, 14}}, {0, {}}};

constexpr const char* kHead = "PKMSVV_FOSSIL_V1\n";

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/fossil-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

}  // namespace

const char* pkmsvv_fossil_material_name(int m) { return m >= 0 && m < kFossilMaterials ? kMaterials[m] : ""; }
const char* pkmsvv_fossil_recipe_name(int r) { return r >= 0 && r < kFossilRecipes ? kRecipes[r].name : ""; }
int pkmsvv_fossil_recipe_dex(int r) { return r >= 0 && r < kFossilRecipes ? kRecipes[r].dex : 0; }
int pkmsvv_fossil_species_dex(int i) { return i >= 0 && i < kFossilSpecies ? kSpecies[i] : 0; }

int pkmsvv_fossil_recipe_materials(int r, int out[2]) {
  if (r < 0 || r >= kFossilRecipes) return 0;
  for (int i = 0; i < kRecipes[r].nmats; ++i) out[i] = kRecipes[r].mats[i];
  return kRecipes[r].nmats;
}

bool pkmsvv_fossil_is_dex(int dex) {
  for (int i = 0; i < kFossilSpecies; ++i) if (kSpecies[i] == dex) return true;
  return false;
}

float pkmsvv_fossil_rate(int partner_dex, bool partner_is_rock) {
  if (pkmsvv_fossil_is_dex(partner_dex)) return 0.06f;
  return partner_is_rock ? 0.04f : 0.02f;
}

int pkmsvv_fossil_roll(FossilState& st, int region, float rate, float time, float roll, float pick) {
  if (region < 0 || region >= 9) return -1;
  const bool first = time >= 900.0f && !st.kabuto_given;
  const Pool& pool = kPools[region];
  int m;
  if (first) {
    m = kDome;
  } else {
    if (pool.n == 0 || !(roll < rate)) return -1;
    int i = int(pick * float(pool.n));
    if (i < 0) i = 0;
    if (i >= pool.n) i = pool.n - 1;
    m = pool.m[i];
  }
  if (st.inv[m] < 9999) ++st.inv[m];
  if (first) st.kabuto_given = true;
  return m;
}

int pkmsvv_fossil_restore(FossilState& st, int recipe, bool already_owned) {
  if (recipe < 0 || recipe >= kFossilRecipes) return FR_BAD;
  if (already_owned || (st.restored >> recipe & 1u)) return FR_OWNED;
  if (!st.machine) return FR_LOCKED;
  int need[2];
  const int n = pkmsvv_fossil_recipe_materials(recipe, need);
  for (int i = 0; i < n; ++i) if (st.inv[need[i]] < 1) return FR_MISSING;
  for (int i = 0; i < n; ++i) --st.inv[need[i]];
  st.restored |= 1u << recipe;
  return FR_OK;
}

bool pkmsvv_fossil_update_great(FossilState& st, int owned_species) {
  const uint32_t all = (1u << kFossilRecipes) - 1u;
  if (st.great || owned_species < kFossilSpecies || (st.restored & all) != all) return false;
  st.great = true;
  return true;
}

FossilState pkmsvv_fossil_load(const char* dir) {
  FossilState st;
  char path[240];
  if (!path_of(path, dir)) return st;
  FILE* f = std::fopen(path, "rb");
  if (!f) return st;
  char buf[256] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0) return st;
  FossilState out;
  const char* p = buf + head;
  if (std::strncmp(p, "I=", 2) != 0) return st;
  p += 2;
  for (int i = 0; i < kFossilMaterials; ++i) {
    unsigned v = 0;
    if (*p < '0' || *p > '9') return st;
    for (; *p >= '0' && *p <= '9'; ++p) v = v * 10 + unsigned(*p - '0');
    out.inv[i] = uint16_t(v > 9999 ? 9999 : v);
    if (*p == ',') ++p;
  }
  unsigned r = 0, k = 0, m = 0, g = 0;
  if (std::sscanf(p, "\nR=%u F=%u,%u,%u", &r, &k, &m, &g) != 4) return st;
  out.restored = r & ((1u << kFossilRecipes) - 1u);
  out.kabuto_given = k != 0;
  out.machine = m != 0;
  out.great = g != 0;
  return out;
}

bool pkmsvv_fossil_save(const char* dir, const FossilState& st) {
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fputs(kHead, f) >= 0 && std::fputs("I=", f) >= 0;
  for (int i = 0; ok && i < kFossilMaterials; ++i) ok = std::fprintf(f, i ? ",%u" : "%u", unsigned(st.inv[i])) > 0;
  ok = ok && std::fprintf(f, "\nR=%u F=%u,%u,%u\n", st.restored, st.kabuto_given ? 1u : 0u, st.machine ? 1u : 0u,
                          st.great ? 1u : 0u) > 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
