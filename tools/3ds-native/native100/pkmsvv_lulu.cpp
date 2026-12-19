#include "core/pkmsvv_lulu.h"

#include <cstdio>
#include <cstring>

namespace ps {

static const LuluForm kForms[kLuluForms] = {
  {133, "Eevee", "Giữ nguyên · Húc, bảo vệ 0,18 giây và làm chậm"},
  {134, "Vaporeon", "Suối hồi máu, làm chậm"},
  {135, "Jolteon", "Sét chuyền, làm choáng ngắn"},
  {136, "Flareon", "Tích lửa, nổ sau 3 đòn"},
  {196, "Espeon", "Đánh dấu, tăng sát thương nhận"},
  {197, "Umbreon", "Chắn đòn, hãm đối thủ"},
  {470, "Leafeon", "Hồi máu khi hạ mục tiêu"},
  {471, "Glaceon", "Đóng băng diện rộng"},
  {700, "Sylveon", "Giải chậm, bảo vệ ngắn"},
};

const LuluForm& lulu_form(int i) { return kForms[i < 0 ? 0 : (i >= kLuluForms ? kLuluForms - 1 : i)]; }

int lulu_index_of(int dex) {
  for (int i = 0; i < kLuluForms; ++i) if (kForms[i].dex == dex) return i;
  return -1;
}

float lulu_base_damage(int level) { return 10.0f + 3.0f * float(level < 0 ? 0 : level); }

bool lulu_area(int dex, LuluArea& o) {
  switch (dex) {
    case 134: o = {115.0f, 0.30f, 1.40f, 0.55f}; return true;
    case 197: o = {100.0f, 0.50f, 1.00f, 0.65f}; return true;
    case 471: o = {160.0f, 0.95f, 1.25f, 0.75f}; return true;
    case 700: o = {120.0f, 0.25f, 1.00f, 0.80f}; return true;
  }
  return false;
}

static bool lu_path(char* out, size_t n, const char* dir) {
  if (!dir || !*dir) return false;
  return std::snprintf(out, n, "%s/lulu-v1.dat", dir) < int(n);
}

LuluState lulu_load(const char* dir) {
  LuluState s;
  char path[240];
  if (!lu_path(path, sizeof(path), dir)) return s;
  FILE* f = std::fopen(path, "rb");
  if (!f) return s;
  char head[32] = {};
  int pick = -1;
  if (std::fscanf(f, "%31s %d", head, &pick) == 2 && std::strcmp(head, "PKMSVV-LULU-1") == 0 && pick >= -1 && pick < kLuluForms)
    s.pick = int8_t(pick);
  std::fclose(f);
  return s;
}

bool lulu_save(const char* dir, const LuluState& s) {
  char path[240], tmp[260];
  if (!lu_path(path, sizeof(path), dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fprintf(f, "PKMSVV-LULU-1 %d\n", int(s.pick)) > 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
