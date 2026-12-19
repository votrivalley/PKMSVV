#include "core/pkmsvv_raid.h"

#include <cmath>
#include <cstdio>
#include <cstring>

namespace ps {

namespace {
// dex, name, base HP, damage, speed, ranged (Web PROFILES / profile() rows; Mewtwo and Rayquaza have their own explicit values)
struct Base { int dex; const char* name; float hp, dmg, spd; bool ranged; };
const Base kBase[kRaidCount] = {
    {150, "Mewtwo", 4800, 26, 92, true},      {384, "Rayquaza", 6000, 30, 104, false}, {144, "Articuno", 5000, 26, 96, true},
    {145, "Zapdos", 4900, 28, 112, false},    {146, "Moltres", 5100, 29, 102, true},   {249, "Lugia", 6500, 27, 92, true},
    {250, "Ho-Oh", 6300, 31, 98, false},      {382, "Kyogre", 6600, 30, 86, true},     {383, "Groudon", 7000, 32, 80, false},
    {483, "Dialga", 6900, 32, 86, true},      {484, "Palkia", 6400, 33, 100, false},   {487, "Giratina", 7200, 30, 93, false},
    {643, "Reshiram", 6800, 31, 94, true},    {644, "Zekrom", 6900, 32, 108, false},   {646, "Kyurem", 7200, 32, 88, true},
    {716, "Xerneas", 6500, 29, 100, true},    {717, "Yveltal", 6800, 31, 103, true},   {718, "Zygarde", 7400, 31, 88, false},
    {791, "Solgaleo", 7100, 32, 105, false},  {792, "Lunala", 6800, 31, 94, true},     {800, "Necrozma", 7100, 33, 91, true},
    {888, "Zacian", 6800, 32, 117, false},    {889, "Zamazenta", 7300, 30, 104, false}, {890, "Eternatus", 7400, 33, 88, true},
    {1024, "Terapagos", 6700, 31, 92, true},  {1007, "Koraidon", 7200, 32, 110, false}, {1008, "Miraidon", 7000, 33, 110, false}};
constexpr float kHpMul = 2.0f;                 // Web HP_MULTIPLIER
}  // namespace

int raid_dex(int idx) { return idx >= 0 && idx < kRaidCount ? kBase[idx].dex : 0; }

int raid_index(int dex) {
  for (int i = 0; i < kRaidCount; ++i) if (kBase[i].dex == dex) return i;
  return -1;
}

bool raid_profile(int dex, bool shiny, RaidProfile& out) {
  const int i = raid_index(dex);
  if (i < 0) return false;
  const Base& b = kBase[i];
  out.dex = b.dex; out.name = b.name; out.ranged = b.ranged;
  if (!shiny) { out.hp = b.hp * kHpMul; out.dmg = b.dmg; out.spd = b.spd; return true; }
  if (b.dex == 150) { out.hp = 7200 * kHpMul; out.dmg = 34; out.spd = 101; return true; }        // explicit in the Web table
  if (b.dex == 384) { out.hp = 9000 * kHpMul; out.dmg = 39; out.spd = 115; return true; }
  out.hp = std::round(b.hp * 1.5f) * kHpMul; out.dmg = std::round(b.dmg * 1.3f); out.spd = std::round(b.spd * 1.1f);
  return true;
}

int raid_pick(float r01) {
  int i = int(r01 * kRaidCount);
  return i < 0 ? 0 : i >= kRaidCount ? kRaidCount - 1 : i;
}

float raid_hp_scale(int dex, bool shiny) {
  RaidProfile p;
  if (!raid_profile(dex, shiny, p)) return 1.0f;
  return p.hp / kRaidBaseHp * 2.0f;
}

bool raid_encounter_shiny(const RaidLedger& l, int idx, float r01) {
  if (idx >= 0 && idx < kRaidCount && l.row[idx].normal && l.row[idx].clears >= kRaidPityMax) return true;
  return r01 < kRaidShinyRate;
}

RaidAward raid_settle(RaidLedger& l, int idx, bool shiny, bool won) {
  if (!won || idx < 0 || idx >= kRaidCount) return RA_NONE;
  RaidLedger::Row& r = l.row[idx];
  if (!r.normal) { r.normal = true; return RA_NORMAL; }         // a shiny encounter still pays the plain species first
  if (shiny) {
    r.clears = 0;
    if (!r.shiny) { r.shiny = true; return RA_SHINY; }
    return RA_NONE;
  }
  if (r.clears < kRaidPityMax) ++r.clears;
  return RA_NONE;
}

int raid_progress(const RaidLedger& l) {
  int n = 0;
  for (int i = 0; i < kRaidCount; ++i) if (l.row[i].normal) ++n;
  return n;
}

static bool raid_path(char* out, size_t n, const char* dir) {
  if (!dir || !*dir) return false;
  return std::snprintf(out, n, "%s/raid-v1.dat", dir) < int(n);
}

RaidLedger pkmsvv_raid_load(const char* dir) {
  RaidLedger l;
  char path[240];
  if (!raid_path(path, sizeof(path), dir)) return l;
  FILE* f = std::fopen(path, "rb");
  if (!f) return l;
  char head[32] = {};
  if (std::fscanf(f, "%31s", head) != 1 || std::strcmp(head, "PKMSVV-RAID-1") != 0) { std::fclose(f); return RaidLedger(); }
  int idx, n, s, c;
  while (std::fscanf(f, "%d %d %d %d", &idx, &n, &s, &c) == 4) {
    if (idx < 0 || idx >= kRaidCount) continue;
    l.row[idx].normal = n != 0;
    l.row[idx].shiny = s != 0 && n != 0;
    l.row[idx].clears = uint8_t(c < 0 ? 0 : c > kRaidPityMax ? kRaidPityMax : c);
  }
  std::fclose(f);
  return l;
}

bool pkmsvv_raid_save(const char* dir, const RaidLedger& l) {
  char path[240], tmp[260];
  if (!raid_path(path, sizeof(path), dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fprintf(f, "PKMSVV-RAID-1\n") > 0;
  for (int i = 0; i < kRaidCount && ok; ++i) {
    const RaidLedger::Row& r = l.row[i];
    if (r.normal || r.shiny || r.clears) ok = std::fprintf(f, "%d %d %d %d\n", i, r.normal ? 1 : 0, r.shiny ? 1 : 0, int(r.clears)) > 0;
  }
  ok = ok && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
