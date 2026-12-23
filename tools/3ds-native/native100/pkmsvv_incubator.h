// Recruitment eggs and their incubator (Web src/pkmsvv-big-update-qa.js): eggs come from the 15-minute region boss, a Rift
// victory and every 100 Recruitment pulls; the chosen eggs hatch by defeating enemies. Baby Pokemon only come this way.
// Header-only and free of the engine, so it is tested on its own. Own file egg-v1.dat, never the game save.
// 3DS adaptations: the upgrade is paid with game coins (10 x the Web price in Co-op Coins, which the 3DS does not have);
// the weekly-mission, Egg Rush prize and Berry-boss eggs of the Web are not ported.
#pragma once
#include <cstdint>
#include <cstdio>
#include <string>

namespace ps {
namespace incubator {

constexpr int kMaxEggs = 15;
constexpr int kLevels = 5;
struct Level { int capacity, slots, cost; };
constexpr Level kLevel[kLevels] = {{6, 1, 0}, {8, 1, 1200}, {10, 2, 2400}, {12, 2, 3600}, {15, 3, 4800}};
constexpr int kGoal = 500;          // kills of an ordinary egg
constexpr int kGachaStep = 100;     // one Baby egg every 100 pulls
constexpr float kLegendRate = 0.016f, kShinyRate = 0.009f;
constexpr float kBossBaby = 0.25f, kRiftBaby = 0.40f;

enum From : uint8_t { EF_BOSS, EF_RIFT, EF_BABY, EF_RIFT_BABY, EF_GACHA, EF_COUNT };

// Baby tiers of the Web: weight of the tier and kills needed.
struct Tier { const char* name; int weight, goal, n; int16_t dex[7]; };
constexpr Tier kTiers[3] = {{"Th\xC6\xB0\xE1\xBB\x9Dng", 55, 500, 6, {172, 173, 174, 298, 360, 406, 0}},
                            {"Hi\xE1\xBA\xBFm", 30, 750, 7, {239, 240, 238, 438, 439, 433, 458}},
                            {"C\xE1\xBB\xB1" "c hi\xE1\xBA\xBFm", 15, 1000, 6, {175, 447, 446, 236, 440, 848, 0}}};
inline int tier_of(int dex) {
  for (int t = 0; t < 3; ++t)
    for (int i = 0; i < kTiers[t].n; ++i)
      if (kTiers[t].dex[i] == dex) return t;
  return -1;
}
inline bool egg_only(int dex) { return tier_of(dex) >= 0; }
inline int goal_for(int dex) { const int t = tier_of(dex); return t < 0 ? kGoal : kTiers[t].goal; }

struct Egg {
  uint16_t dex = 0, kills = 0, goal = kGoal;
  uint8_t shiny = 0, from = EF_BOSS, active = 0;
};

struct Incubator {
  uint8_t level = 1;
  int n = 0;
  Egg egg[kMaxEggs];
  uint32_t hatched = 0, pulls = 0, claimed = 0;   // claimed: 100-pull milestones already turned into eggs
};

inline int capacity(const Incubator& s) { return kLevel[s.level - 1].capacity; }
inline int slots(const Incubator& s) { return kLevel[s.level - 1].slots; }
inline bool ready(const Egg& e) { return e.kills >= e.goal; }
inline int running(const Incubator& s) {
  int c = 0;
  for (int i = 0; i < s.n; ++i) if (s.egg[i].active && !ready(s.egg[i])) ++c;
  return c;
}
inline int ready_count(const Incubator& s) {
  int c = 0;
  for (int i = 0; i < s.n; ++i) if (ready(s.egg[i])) ++c;
  return c;
}
inline bool reserved(const Incubator& s, int dex) {
  for (int i = 0; i < s.n; ++i) if (s.egg[i].dex == dex) return true;
  return false;
}
inline int pending(const Incubator& s) { return int(s.pulls / kGachaStep) - int(s.claimed); }

enum Toggle { TG_ON, TG_OFF, TG_FULL, TG_READY };
// Start or pause incubating an egg. With one slot the new choice replaces the old one.
inline Toggle toggle(Incubator& s, int i) {
  if (i < 0 || i >= s.n || ready(s.egg[i])) return TG_READY;
  if (s.egg[i].active) { s.egg[i].active = 0; return TG_OFF; }
  for (int k = 0; k < s.n; ++k) if (ready(s.egg[k])) s.egg[k].active = 0;   // a ready egg does not occupy a slot
  if (slots(s) == 1) {
    for (int k = 0; k < s.n; ++k) s.egg[k].active = 0;
  } else if (running(s) >= slots(s)) {
    return TG_FULL;
  }
  s.egg[i].active = 1;
  return TG_ON;
}

// Kills of a solo Explore (or Survival) run go to every incubating egg at once. Returns the progress added.
inline int advance(Incubator& s, int kills) {
  int progress = 0;
  if (kills <= 0) return 0;
  for (int i = 0; i < s.n; ++i) {
    Egg& e = s.egg[i];
    if (!e.active || ready(e)) continue;
    const int now = kills >= e.goal - e.kills ? e.goal : e.kills + kills;
    progress += now - e.kills;
    e.kills = uint16_t(now);
  }
  return progress;
}

inline bool add(Incubator& s, int dex, From from, bool shiny) {
  if (dex <= 0 || s.n >= capacity(s)) return false;
  Egg& e = s.egg[s.n++];
  e = Egg();
  e.dex = uint16_t(dex);
  e.goal = uint16_t(goal_for(dex));
  e.from = from;
  e.shiny = shiny ? 1 : 0;
  return true;
}
inline void remove(Incubator& s, int i) {
  if (i < 0 || i >= s.n) return;
  for (int k = i + 1; k < s.n; ++k) s.egg[k - 1] = s.egg[k];
  --s.n;
}
// Hatch a ready egg: it leaves the incubator. False (nothing changes) when it is not ready.
inline bool hatch(Incubator& s, int i, Egg& out) {
  if (i < 0 || i >= s.n || !ready(s.egg[i])) return false;
  out = s.egg[i];
  remove(s, i);
  ++s.hatched;
  return true;
}
inline bool upgrade(Incubator& s, long long& coins) {
  if (s.level >= kLevels) return false;
  const int cost = kLevel[s.level].cost;
  if (coins < cost) return false;
  coins -= cost;
  ++s.level;
  return true;
}

// What the caller knows about a species.
struct Info {
  bool (*eligible)(void* ctx, int dex);   // can hatch: Pokedex open (not needed for Babies) and it has art
  bool (*legend)(void* ctx, int dex);
  bool (*owned)(void* ctx, int dex);
  void* ctx;
};

// A Baby: the tier by weight among the tiers with something left, a missing species first. 0 when there is none.
inline int pick_baby(const Incubator& s, const Info& in, float r_tier, float r_pick) {
  int16_t pool[3][7];
  int cnt[3] = {0, 0, 0}, total = 0;
  for (int t = 0; t < 3; ++t) {
    for (int i = 0; i < kTiers[t].n; ++i) {
      const int d = kTiers[t].dex[i];
      if (!reserved(s, d) && in.eligible(in.ctx, d)) pool[t][cnt[t]++] = int16_t(d);
    }
    if (cnt[t]) total += kTiers[t].weight;
  }
  if (!total) return 0;
  float roll = r_tier * float(total);
  int tier = -1;
  for (int t = 0; t < 3; ++t) {
    if (!cnt[t]) continue;
    tier = t;
    if (roll < float(kTiers[t].weight)) break;
    roll -= float(kTiers[t].weight);
  }
  int16_t miss[7];
  int nm = 0;
  for (int i = 0; i < cnt[tier]; ++i) if (!in.owned(in.ctx, pool[tier][i])) miss[nm++] = pool[tier][i];
  const int16_t* from = nm ? miss : pool[tier];
  const int n = nm ? nm : cnt[tier];
  const int k = int(r_pick * float(n));
  return from[k >= n ? n - 1 : k];
}

// A mystery egg of the region boss or the Rift: Legendary at its own rate, then a Baby with `baby_chance`, else any
// other eligible species. `max_dex` bounds the search.
inline int pick_reward(const Incubator& s, const Info& in, int max_dex, float baby_chance, float r_leg, float r_baby,
                       float r_tier, float r_pick) {
  int legends = 0, ordinary = 0, babies = 0;
  for (int d = 1; d <= max_dex; ++d) {
    if (reserved(s, d) || !in.eligible(in.ctx, d)) continue;
    if (in.legend(in.ctx, d)) ++legends;
    else if (egg_only(d)) ++babies;
    else ++ordinary;
  }
  auto nth = [&](bool leg) {
    int count = leg ? legends : ordinary;
    int k = int(r_pick * float(count));
    if (k >= count) k = count - 1;
    for (int d = 1; d <= max_dex; ++d) {
      if (reserved(s, d) || !in.eligible(in.ctx, d) || in.legend(in.ctx, d) != leg || (!leg && egg_only(d))) continue;
      if (k-- == 0) return d;
    }
    return 0;
  };
  if (legends && (!(ordinary || babies) || r_leg < kLegendRate)) return nth(true);
  if (babies && (!ordinary || r_baby < baby_chance)) return pick_baby(s, in, r_tier, r_pick);
  return ordinary ? nth(false) : 0;
}

// "EGG1 level n hatched pulls claimed" then "dex kills goal shiny from active" per egg.
inline std::string serialize(const Incubator& s) {
  std::string out = "EGG1 " + std::to_string(s.level) + " " + std::to_string(s.n) + " " + std::to_string(s.hatched) + " " +
                    std::to_string(s.pulls) + " " + std::to_string(s.claimed) + "\n";
  for (int i = 0; i < s.n; ++i) {
    const Egg& e = s.egg[i];
    out += std::to_string(e.dex) + " " + std::to_string(e.kills) + " " + std::to_string(e.goal) + " " + std::to_string(e.shiny) +
           " " + std::to_string(e.from) + " " + std::to_string(e.active) + "\n";
  }
  return out;
}
// All or nothing: a damaged file leaves `out` as it was.
inline bool parse(const char* text, Incubator& out) {
  if (!text) return false;
  Incubator t;
  unsigned level = 0, n = 0, hatched = 0, pulls = 0, claimed = 0;
  int off = 0;
  if (std::sscanf(text, "EGG1 %u %u %u %u %u%n", &level, &n, &hatched, &pulls, &claimed, &off) != 5) return false;
  if (level < 1 || level > unsigned(kLevels) || n > unsigned(kLevel[level - 1].capacity) || claimed > pulls / kGachaStep) return false;
  t.level = uint8_t(level);
  t.hatched = hatched;
  t.pulls = pulls;
  t.claimed = claimed;
  const char* p = text + off;
  for (unsigned i = 0; i < n; ++i) {
    unsigned dex = 0, kills = 0, goal = 0, shiny = 0, from = 0, active = 0;
    int used = 0;
    if (std::sscanf(p, " %u %u %u %u %u %u%n", &dex, &kills, &goal, &shiny, &from, &active, &used) != 6) return false;
    if (dex < 1 || dex > 2000 || goal < 1 || goal > 2000 || kills > goal || shiny > 1 || from >= EF_COUNT || active > 1) return false;
    Egg& e = t.egg[t.n++];
    e.dex = uint16_t(dex);
    e.kills = uint16_t(kills);
    e.goal = uint16_t(goal);
    e.shiny = uint8_t(shiny);
    e.from = uint8_t(from);
    e.active = uint8_t(active);
    p += used;
  }
  out = t;
  return true;
}
inline bool load(const char* dir, Incubator& s) {
  s = Incubator();
  FILE* f = std::fopen((std::string(dir) + "/egg-v1.dat").c_str(), "rb");
  if (!f) return false;
  char buf[1024];
  const size_t got = std::fread(buf, 1, sizeof(buf) - 1, f);
  std::fclose(f);
  buf[got] = 0;
  return parse(buf, s);
}
inline bool save(const char* dir, const Incubator& s) {
  const std::string path = std::string(dir) + "/egg-v1.dat", tmp = path + ".tmp";
  FILE* f = std::fopen(tmp.c_str(), "wb");
  if (!f) return false;
  const std::string text = serialize(s);
  bool ok = std::fwrite(text.data(), 1, text.size(), f) == text.size();
  ok = std::fclose(f) == 0 && ok;
  if (!ok) { std::remove(tmp.c_str()); return false; }
  std::remove(path.c_str());
  return std::rename(tmp.c_str(), path.c_str()) == 0;
}

}  // namespace incubator
}  // namespace ps
