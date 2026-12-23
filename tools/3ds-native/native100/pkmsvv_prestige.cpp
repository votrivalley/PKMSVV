#include "core/pkmsvv_prestige.h"

#include <cstdio>
#include <cstring>

namespace ps {

bool prestige_tasks(int level, PrestigeGoal out[3]) {
  if (level < 0 || level >= kPrestigeMax) return false;
  const int n = level + 1;
  out[0].task = PT_DEFEATS;       out[0].goal = 500 + 50 * (n - 1);
  out[1].task = PT_ARENA_WIN;     out[1].goal = 1 + (n - 1) / 20;
  switch ((n - 1) % 4) {
    case 0: out[2].task = PT_EXPLORE_CLEAR; out[2].goal = 1 + (n - 1) / 20; break;
    case 1: out[2].task = PT_RIFT_WIN;      out[2].goal = 1 + (n - 1) / 15; break;
    case 2: out[2].task = PT_RAID_WIN;      out[2].goal = 1 + (n - 1) / 25; break;
    default: out[2].task = PT_TOWER_FLOOR; out[2].goal = 10 + ((n - 1) / 10) * 5 > 50 ? 50 : 10 + ((n - 1) / 10) * 5; break;
  }
  return true;
}

bool prestige_valid(const PrestigeRow& r) {
  if (r.level > kPrestigeMax) return false;
  PrestigeGoal g[3];
  if (!prestige_tasks(r.level, g)) { return r.progress[0] == 0 && r.progress[1] == 0 && r.progress[2] == 0; }
  for (int i = 0; i < 3; ++i) if (r.progress[i] > uint32_t(g[i].goal)) return false;
  return true;
}

bool prestige_record(PrestigeRow& r, int task, int amount) {
  PrestigeGoal g[3];
  if (amount <= 0 || !prestige_valid(r) || !prestige_tasks(r.level, g)) return false;
  for (int i = 0; i < 3; ++i) {
    if (g[i].task != task) continue;
    if (r.progress[i] >= uint32_t(g[i].goal)) return false;
    // a Tower task keeps the best floor reached; the others count up
    const uint64_t v = task == PT_TOWER_FLOOR ? (uint64_t(amount) > r.progress[i] ? uint64_t(amount) : r.progress[i]) : uint64_t(r.progress[i]) + uint64_t(amount);
    if (v == r.progress[i]) return false;
    r.progress[i] = v > uint64_t(g[i].goal) ? uint32_t(g[i].goal) : uint32_t(v);
    return true;
  }
  return false;
}

bool prestige_ready(const PrestigeRow& r) {
  PrestigeGoal g[3];
  if (!prestige_valid(r) || !prestige_tasks(r.level, g)) return false;
  for (int i = 0; i < 3; ++i) if (r.progress[i] != uint32_t(g[i].goal)) return false;
  return true;
}

bool prestige_advance(PrestigeRow& r) {
  if (!prestige_ready(r)) return false;
  ++r.level;
  r.progress[0] = r.progress[1] = r.progress[2] = 0;
  return true;
}

int prestige_tower_cost(int level) { return level < 0 || level >= kPrestigeMax ? 0 : 10 + 5 * (level / 10); }
int prestige_bp(int level) { return level < 0 ? 0 : (level > kPrestigeMax ? kPrestigeMax : level) * kPrestigeBpPerLevel; }
float prestige_mult(int level) { return 1.0f + float(prestige_bp(level)) / 10000.0f; }

const char* prestige_task_name(int task) {
  switch (task) {
    case PT_DEFEATS: return "Hạ quái";
    case PT_ARENA_WIN: return "Thắng Arena Solo";
    case PT_EXPLORE_CLEAR: return "Phá đảo Khám phá";
    case PT_RIFT_WIN: return "Thắng huyền thoại ở Khe nứt";
    case PT_RAID_WIN: return "Hạ boss Raid (với AI)";
    case PT_TOWER_FLOOR: return "Leo Tháp Thiên Không tới tầng";
  }
  return "?";
}

static bool pr_path(char* out, size_t n, const char* dir) {
  if (!dir || !*dir) return false;
  return std::snprintf(out, n, "%s/prestige-v1.dat", dir) < int(n);
}

PrestigeLedger* pkmsvv_prestige_load(const char* dir) {
  PrestigeLedger* l = new PrestigeLedger();
  char path[240];
  if (!pr_path(path, sizeof(path), dir)) return l;
  FILE* f = std::fopen(path, "rb");
  if (!f) return l;
  char head[32] = {};
  if (std::fscanf(f, "%31s", head) != 1 || std::strcmp(head, "PKMSVV-PRESTIGE-1") != 0) { std::fclose(f); return l; }
  int dex, lv; unsigned a, b, c;
  while (std::fscanf(f, "%d %d %u %u %u", &dex, &lv, &a, &b, &c) == 5) {
    if (dex < 0 || dex >= kPrestigeSlots || lv < 0 || lv > kPrestigeMax) continue;
    PrestigeRow r; r.level = uint8_t(lv); r.progress[0] = a; r.progress[1] = b; r.progress[2] = c;
    if (prestige_valid(r)) l->row[dex] = r;      // an altered line is dropped, never trusted
  }
  std::fclose(f);
  return l;
}

bool pkmsvv_prestige_save(const char* dir, const PrestigeLedger& l) {
  char path[240], tmp[260];
  if (!pr_path(path, sizeof(path), dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fprintf(f, "PKMSVV-PRESTIGE-1\n") > 0;
  for (int d = 0; d < kPrestigeSlots && ok; ++d) {
    const PrestigeRow& r = l.row[d];
    if (r.level || r.progress[0] || r.progress[1] || r.progress[2])
      ok = std::fprintf(f, "%d %d %u %u %u\n", d, int(r.level), r.progress[0], r.progress[1], r.progress[2]) > 0;
  }
  ok = ok && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
