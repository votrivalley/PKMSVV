// Alpha10 acceptance on the real portable core (ASan + UBSan on host).
#include <doctest/doctest.h>

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <string>
#include <sys/stat.h>

#include "core/game.h"
#include "core/pkmsvv_badges.h"
#include "core/pkmsvv_starter.h"
#include "core/pkmsvv_web_regions.h"
#include "core/save_io.h"
#include "sim.h"

using namespace ps;

namespace {

std::string fresh_dir() {
  char tmpl[] = "/tmp/pkmsvv-badge-XXXXXX";
  const char* d = mkdtemp(tmpl);
  REQUIRE(d != nullptr);
  return d;
}

void put(const std::string& path, const char* text) {
  FILE* f = std::fopen(path.c_str(), "wb");
  REQUIRE(f != nullptr);
  std::fputs(text, f);
  std::fclose(f);
}

std::string get(const std::string& path) {
  FILE* f = std::fopen(path.c_str(), "rb");
  if (!f) return "<missing>";
  char buf[128] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  std::fclose(f);
  return std::string(buf, n);
}

// Strict filesystem model: rename fails when the destination already exists.
int rename_no_replace(const char* from, const char* to) {
  struct stat st;
  if (stat(to, &st) == 0) return -1;
  return std::rename(from, to);
}

bool native_of(int dex, int gen) {
  const Mon* m = mon_by_dex(dex);
  return m && m->gen == gen && m->reg == 0;
}

}  // namespace

TEST_CASE("PKMSVV100 badge files stay byte-identical to Alpha09 saves") {
  const char* stems[kPKMSVVNativeRegions] = {"region", "johto", "hoenn", "sinnoh", "unova", "kalos", "alola"};
  const char* markers[kPKMSVVNativeRegions] = {
      "PKMSVV_REGION_V1\nKANTO=1\n", "PKMSVV_JOHTO_V1\nJOHTO=1\n", "PKMSVV_HOENN_V1\nHOENN=1\n",
      "PKMSVV_SINNOH_V1\nSINNOH=1\n", "PKMSVV_UNOVA_V1\nUNOVA=1\n", "PKMSVV_KALOS_V1\nKALOS=1\n",
      "PKMSVV_ALOLA_V1\nALOLA=1\n"};
  const std::string dir = fresh_dir();
  for (int r = 0; r < kPKMSVVNativeRegions; ++r) {
    const std::string stem = dir + "/" + stems[r] + "-progress-v1";
    CHECK_FALSE(pkmsvv_badge_load(dir.c_str(), r));
    REQUIRE(pkmsvv_badge_save(dir.c_str(), r, rename_no_replace));
    CHECK(get(stem + ".dat") == markers[r]);
    CHECK(get(stem + ".bak") == markers[r]);
    CHECK(pkmsvv_badge_load(dir.c_str(), r));
    CHECK(get(stem + ".dat.tmp") == "<missing>");
  }
}

TEST_CASE("PKMSVV100 corrupt badge copies are repaired without replace-on-rename") {
  const std::string dir = fresh_dir();
  const std::string dat = dir + "/region-progress-v1.dat", bak = dir + "/region-progress-v1.bak";
  put(dat, "truncated");
  put(bak, "");
  CHECK_FALSE(pkmsvv_badge_load(dir.c_str(), 0));
  REQUIRE(pkmsvv_badge_save(dir.c_str(), 0, rename_no_replace));
  CHECK(pkmsvv_badge_load(dir.c_str(), 0));
  CHECK(get(dat) == "PKMSVV_REGION_V1\nKANTO=1\n");
  CHECK(get(bak) == "PKMSVV_REGION_V1\nKANTO=1\n");
  CHECK(get(dat + ".corrupt") == "truncated");  // kept, never destroyed
  // A second corruption replaces the older quarantine file instead of failing.
  put(dat, "again");
  REQUIRE(pkmsvv_badge_save(dir.c_str(), 0, rename_no_replace));
  CHECK(get(dat) == "PKMSVV_REGION_V1\nKANTO=1\n");
  CHECK(get(dat + ".corrupt") == "again");
}

TEST_CASE("PKMSVV100 regions open strictly in badge order") {
  bool badge[kPKMSVVNativeRegions] = {};
  CHECK(pkmsvv_region_open(0, badge));
  for (int r = 1; r < kPKMSVVNativeRegions; ++r) {
    CHECK_FALSE(pkmsvv_region_open(r, badge));
    badge[r - 1] = true;
    CHECK(pkmsvv_region_open(r, badge));
  }
  badge[kPKMSVVNativeRegions - 1] = true;
  CHECK_FALSE(pkmsvv_region_open(7, badge));  // Galar is still data only
  CHECK_FALSE(pkmsvv_region_open(-1, badge));
}

TEST_CASE("PKMSVV100 a new profile starts as Pikachu and old saves are left alone") {
  auto s = std::make_unique<Save>();
  new_save(*s, "QA_ONLY", 1000);
  s->partner = 0;
  REQUIRE(pkmsvv_grant_starter(*s, 5000));
  CHECK(s->starter == 25);
  CHECK(s->partner == 25);
  CHECK(s->owns(25));
  auto old = std::make_unique<Save>();
  new_save(*old, "QA_ONLY", 1000);
  old->starter = old->partner = 813;  // an Alpha09 profile that got Scorbunny
  CHECK_FALSE(pkmsvv_grant_starter(*old, 5000));
  CHECK(old->partner == 813);
  CHECK_FALSE(old->owns(25));
}

TEST_CASE("PKMSVV100 badge ledger rejects bad regions and unwritable folders") {
  const std::string dir = fresh_dir();
  CHECK_FALSE(pkmsvv_badge_save(dir.c_str(), -1));
  CHECK_FALSE(pkmsvv_badge_save(dir.c_str(), kPKMSVVNativeRegions));
  CHECK_FALSE(pkmsvv_badge_load(nullptr, 0));
  CHECK_FALSE(pkmsvv_badge_save((dir + "/does-not-exist").c_str(), 0));
}

TEST_CASE("PKMSVV100 Alola uses only native Gen7 creatures and its Web boss row") {
  auto game = std::make_unique<Game>();
  const auto& data = pkmsvv_region_data(6);
  CHECK(data.mascot == 800);
  CHECK(data.dex_min == 722);
  CHECK(data.dex_max == 809);
  for (int seed = 0; seed < 12; ++seed) {
    RunConfig cfg;
    cfg.dex = 25; cfg.seed = 100600 + seed; cfg.kanto_only = true;
    cfg.pkmsvv_region_index = 6; cfg.pkmsvv_region_gen = 7;
    game->start_run(cfg);
    REQUIRE(game->nbosses == 2);
    CHECK(native_of(game->bosses[0].dex, 7));
    CHECK(game->bosses[1].dex == 800);
    int cast = 0;
    for (int t = 0; t < game->ncast; ++t)
      for (int i = 0; i < game->cast[t].n; ++i, ++cast)
        CHECK(native_of(game->cast[t].list[i].dex, 7));
    CHECK(cast > 0);
    for (int i = 0; i < 2; ++i) {
      const auto& def = game->bosses[i];
      const auto scale = enemies_boss_scale(*game, float(def.at), def);
      CHECK(def.at == (i ? data.final_at : data.badge_at));
      CHECK(def.hp * scale.hp == doctest::Approx(i ? data.final_hp : data.badge_hp));
      CHECK(def.dmg * scale.dmg == doctest::Approx(i ? data.final_damage : data.badge_damage));
    }
  }
}

TEST_CASE("PKMSVV100 Alola played by the bot never spawns a foreign enemy") {
  auto game = std::make_unique<Game>();
  RunConfig cfg;
  cfg.kanto_only = true;
  cfg.pkmsvv_region_index = 6; cfg.pkmsvv_region_gen = 7;
  int seen = 0, foreign = 0, first_foreign = 0;
  SimHook hook = [&](Game& g) {
    if (g.rift.arena || g.judg.phase) return;
    for (const Enemy& e : g.enemies) {
      if (e.dead) continue;
      ++seen;
      if (!native_of(e.dex, 7)) { ++foreign; if (!first_foreign) first_foreign = e.dex; }
    }
  };
  const SimStats st = sim_run(*game, 100700, 722, 600, true, &hook, &cfg);
  INFO("first foreign dex " << first_foreign);
  CHECK(st.seconds >= 599);
  CHECK_FALSE(st.nan);
  CHECK(seen > 1000);
  CHECK(foreign == 0);
}

TEST_CASE("PKMSVV100 Alola badge needs the 15 minute kill and victory the 30 minute kill") {
  auto game = std::make_unique<Game>();
  RunConfig cfg;
  cfg.dex = 722; cfg.seed = 100800; cfg.kanto_only = true;
  cfg.pkmsvv_region_index = 6; cfg.pkmsvv_region_gen = 7;
  game->start_run(cfg);
  game->time = 1801;
  spawner_update(*game, 0);
  auto first = game->enemy_by_id(game->pkmsvv_badge_boss_id);
  REQUIRE(first != nullptr);
  CHECK(game->pkmsvv_final_boss_id < 0);
  CHECK_FALSE(game->pkmsvv_badge_claimed);
  enemy_die(*game, *first);
  CHECK(game->pkmsvv_badge_claimed);
  spawner_update(*game, 0);
  auto final = game->enemy_by_id(game->pkmsvv_final_boss_id);
  REQUIRE(final != nullptr);
  CHECK(final->dex == 800);
  CHECK_FALSE(game->pkmsvv_region_victory);
  enemy_die(*game, *final);
  CHECK(game->pkmsvv_region_victory);
}
