#include "core/pkmsvv_incubator.h"
#include "core/pkmsvv_powers.h"
#include "core/pkmsvv_gmax.h"
#include "core/power.h"
// Alpha10 acceptance on the real portable core (ASan + UBSan on host).
#include <filesystem>
#include <doctest/doctest.h>

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <set>
#include <string>
#include <sys/stat.h>

#include "core/bot.h"
#include "core/game.h"
#include "core/pkmsvv_badges.h"
#include "core/pkmsvv_forms.h"
#include "core/pkmsvv_region.h"
#include "core/gacha.h"
#include "core/game.h"
#include <memory>
#include "core/pkmsvv_guide.h"
#include "core/pkmsvv_story.h"
#include "core/pkmsvv_fossil.h"
#include "core/pkmsvv_berry.h"
#include "core/pkmsvv_arena.h"
#include "core/pkmsvv_support.h"
#include "core/pkmsvv_pippi.h"
#include "core/pkmsvv_champion.h"
#include "core/pkmsvv_mega.h"
#include "core/pkmsvv_eggrush.h"
#include "core/pkmsvv_expedition.h"
#include "core/pkmsvv_raid.h"
#include "core/pkmsvv_minis.h"
#include "core/pkmsvv_prestige.h"
#include "core/pkmsvv_team.h"
#include "core/pkmsvv_coopwallet.h"
#include "core/pkmsvv_collect.h"
#include "core/pkmsvv_dexgate.h"
#include "core/pkmsvv_giftcode.h"
#include "core/pkmsvv_labtheme.h"
#include "core/pkmsvv_pad.h"
#include "core/pkmsvv_resonance.h"
#include "core/pkmsvv_orbach.h"
#include "core/pkmsvv_poweritems.h"
#include "core/orbs.h"
#include "core/pkmsvv_lulu.h"
#include "core/pkmsvv_fossilai.h"
#include "core/pkmsvv_tower.h"
#include "core/pkmsvv_rank.h"
#include "core/pkmsvv_explore.h"
#include "core/pkmsvv_box.h"
#include "core/pkmsvv_webimport.h"
#include "core/websave.h"
#include "core/lockstep.h"
#include "core/pkmsvv_update.h"
#include "core/gacha.h"
#include "core/game.h"
#include <memory>
#include "core/i18n.h"
#include "core/pkmsvv_vi.h"
#include "core/mons.h"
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
  const char* stems[kPKMSVVNativeRegions] = {"region", "johto", "hoenn", "sinnoh", "unova", "kalos", "alola",
                                              "galar", "paldea", "sky"};
  const char* markers[kPKMSVVNativeRegions] = {
      "PKMSVV_REGION_V1\nKANTO=1\n", "PKMSVV_JOHTO_V1\nJOHTO=1\n", "PKMSVV_HOENN_V1\nHOENN=1\n",
      "PKMSVV_SINNOH_V1\nSINNOH=1\n", "PKMSVV_UNOVA_V1\nUNOVA=1\n", "PKMSVV_KALOS_V1\nKALOS=1\n",
      "PKMSVV_ALOLA_V1\nALOLA=1\n", "PKMSVV_GALAR_V1\nGALAR=1\n", "PKMSVV_PALDEA_V1\nPALDEA=1\n",
      "PKMSVV_SKY_V1\nSKY=1\n"};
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
  CHECK_FALSE(pkmsvv_region_open(-1, badge));
  CHECK_FALSE(pkmsvv_region_open(kPKMSVVNativeRegions, badge));
}

TEST_CASE("PKMSVV100 the Sky Pillar needs all nine earlier badges") {
  bool badge[kPKMSVVNativeRegions] = {};
  for (int i = 0; i < 9; ++i) badge[i] = true;
  CHECK(pkmsvv_region_open(9, badge));
  for (int missing = 0; missing < 9; ++missing) {
    bool b[kPKMSVVNativeRegions];
    std::memcpy(b, badge, sizeof(b));
    b[missing] = false;
    CHECK_FALSE(pkmsvv_region_open(9, b));
  }
  CHECK(pkmsvv_gen_ok(kPKMSVVSkyGen, *mon_by_dex(25)));   // any generation...
  CHECK(pkmsvv_gen_ok(kPKMSVVSkyGen, *mon_by_dex(1000)));
  for (int d = 1; d <= kMaxDex; ++d) {
    const Mon* m = mon_by_dex(d);
    if (m && m->reg > 0) CHECK_FALSE(pkmsvv_gen_ok(kPKMSVVSkyGen, *m));   // ...but never a regional form
  }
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
      double bh = 0, bd = 0;
      explore::boss_stats(int(cfg.pkmsvv_region_index), i != 0, double(i ? data.final_damage : data.badge_damage), bh, bd);
      CHECK(def.hp * scale.hp == doctest::Approx(bh).epsilon(0.001));
      CHECK(def.dmg * scale.dmg == doctest::Approx(bd).epsilon(0.001));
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
      if (e.dead || e.guard_of) continue;   // (boss guards are the same six species in every region, as in the Web)
      ++seen;
      if (e.form ? !(mon_by_dex(e.dex) && mon_by_dex(e.dex)->reg == 1) : !native_of(e.dex, 7)) {   // (the Alolan forms belong here)
        ++foreign; if (!first_foreign) first_foreign = e.dex; }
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

TEST_CASE("PKMSVV100 shop follows the Web rules: random Mint and Capsule, no Hidden Capsule sale") {
  auto s = std::make_unique<Save>();
  new_save(*s, "QA_ONLY", 1000);
  s->coins = 40000;
  // Not on sale: the Hidden Capsule keeps being usable but is never bought.
  CHECK(shop_on_sale(BAG_MINT));
  CHECK(shop_on_sale(BAG_CAP));
  CHECK_FALSE(shop_on_sale(BAG_CAPH));
  CHECK(shop_buy_item(*s, BAG_CAPH) == BUY_GONE);
  CHECK(s->coins == 40000);
  // Mint: any nature but the current one, for every roll, and one Mint spent.
  s->bag[BAG_MINT] = 100;
  for (int i = 0; i < 100; ++i) {
    const int before = nature_of(*s, 25);
    REQUIRE(shop_use_mint(*s, 25, float(i) / 100.0f, 2000 + i));
    CHECK(nature_of(*s, 25) != before);
  }
  CHECK(s->bag[BAG_MINT] == 0);
  CHECK_FALSE(shop_use_mint(*s, 25, 0.5f, 3000));  // none left: nothing changes
  // Capsule on a species with two normal slots and a hidden one.
  s->bag[BAG_CAP] = 50;
  int two = -1, one = -1;
  for (int d = 1; d <= kMaxDex && (two < 0 || one < 0); ++d) {
    const int16_t* a = abil_slots(d);
    if (a[0] < 0) continue;
    if (a[1] >= 0 && a[1] != a[0] && a[2] >= 0 && two < 0) two = d;
    if ((a[1] < 0 || a[1] == a[0]) && a[2] >= 0 && one < 0) one = d;
  }
  REQUIRE(two > 0);
  REQUIRE(one > 0);
  int hidden_hits = 0;
  for (int i = 0; i < 40; ++i) {
    const int cur = abil_of(*s, two).slot;
    const int slot = shop_use_capsule(*s, two, BAG_CAP, float(i % 20) / 20.0f, 0.5f, 4000 + i);
    REQUIRE(slot >= 0);
    CHECK(slot != cur);
    CHECK(abil_of(*s, two).slot == slot);
    hidden_hits += slot == 2;
  }
  CHECK(hidden_hits > 0);                      // low rolls reach the hidden slot
  CHECK(s->bag[BAG_CAP] == 10);                // one Capsule per success
  CHECK(shop_use_capsule(*s, two, BAG_CAP, 0.99f, 0.5f, 5000) != 2);
  // One normal slot plus a hidden one: a roll above the chance changes nothing, nothing is spent.
  s->bag[BAG_CAP] = 3;
  CHECK(shop_use_capsule(*s, one, BAG_CAP, 0.99f, 0.5f, 5100) == -1);
  CHECK(s->bag[BAG_CAP] == 3);
  CHECK(shop_use_capsule(*s, one, BAG_CAP, 0.0f, 0.5f, 5200) == 2);
  CHECK(s->bag[BAG_CAP] == 2);
  s->bag[BAG_CAP] = 0;
  CHECK(shop_use_capsule(*s, two, BAG_CAP, 0.0f, 0.0f, 6000) == -1);
}

TEST_CASE("PKMSVV100 selling returns half the price and cannot go below zero stock") {
  auto s = std::make_unique<Save>();
  new_save(*s, "QA_ONLY", 1000);
  s->coins = 0;
  s->bag[BAG_MINT] = 1;
  CHECK(shop_sell_item(*s, BAG_MINT) == 750);
  CHECK(s->coins == 750);
  CHECK(s->bag[BAG_MINT] == 0);
  CHECK(shop_sell_item(*s, BAG_MINT) == 0);
  CHECK(s->coins == 750);
  s->bag[BAG_CAPH] = 1;
  CHECK(shop_sell_item(*s, BAG_CAPH) == 5000);
  s->tms[0] = 1;
  const int price = tm_price(0);
  CHECK(shop_sell_tm(*s, 0) == price / 2);
  CHECK(s->tms[0] == 0);
  CHECK(shop_sell_tm(*s, 0) == 0);
}

namespace {

void check_region(int idx, int mascot) {
  auto game = std::make_unique<Game>();
  const auto& data = pkmsvv_region_data(idx);
  const int rg = idx + 1;
  CHECK(data.mascot == mascot);
  for (int seed = 0; seed < 8; ++seed) {
    RunConfig cfg;
    cfg.dex = 25; cfg.seed = 101000 + idx * 100 + seed; cfg.kanto_only = true;
    cfg.pkmsvv_region_index = uint8_t(idx); cfg.pkmsvv_region_gen = uint8_t(rg);
    game->start_run(cfg);
    REQUIRE(game->nbosses == 2);
    const Mon* first = mon_by_dex(game->bosses[0].dex);
    REQUIRE(first != nullptr);
    CHECK(pkmsvv_gen_ok(rg, *first));
    CHECK(game->bosses[1].dex == mascot);
    int cast = 0;
    for (int t = 0; t < game->ncast; ++t)
      for (int i = 0; i < game->cast[t].n; ++i, ++cast) {
        const Mon* m = mon_by_dex(game->cast[t].list[i].dex);
        REQUIRE(m != nullptr);
        CHECK(pkmsvv_gen_ok(rg, *m));
      }
    CHECK(cast > 0);
    for (int i = 0; i < 2; ++i) {
      const auto& def = game->bosses[i];
      const auto scale = enemies_boss_scale(*game, float(def.at), def);
      CHECK(def.at == (i ? data.final_at : data.badge_at));
      double bh = 0, bd = 0;
      explore::boss_stats(int(cfg.pkmsvv_region_index), i != 0, double(i ? data.final_damage : data.badge_damage), bh, bd);
      CHECK(def.hp * scale.hp == doctest::Approx(bh).epsilon(0.001));
      CHECK(def.dmg * scale.dmg == doctest::Approx(bd).epsilon(0.001));
    }
  }
  // Ten minutes of the bot: nothing foreign ever spawns.
  RunConfig cfg;
  cfg.kanto_only = true;
  cfg.pkmsvv_region_index = uint8_t(idx); cfg.pkmsvv_region_gen = uint8_t(rg);
  int seen = 0, foreign = 0;
  std::set<int> gens;
  SimHook hook = [&](Game& g) {
    if (g.rift.arena || g.judg.phase) return;
    for (const Enemy& e : g.enemies) {
      if (e.dead || e.guard_of) continue;   // (boss guards are the same six species in every region, as in the Web)
      ++seen;
      const Mon* m = mon_by_dex(e.dex);
      if (e.form) { foreign += !m || forms::region_of(m->reg) != idx; continue; }   // a regional form of this very region
      if (!m || !pkmsvv_gen_ok(rg, *m)) ++foreign; else gens.insert(m->gen);
    }
  };
  const SimStats st = sim_run(*game, 101700 + idx, 25, 600, true, &hook, &cfg);
  CHECK(st.seconds >= 599);
  CHECK_FALSE(st.nan);
  CHECK(seen > 1000);
  CHECK(foreign == 0);
  if (idx == 9) CHECK(gens.size() >= 3);   // Sky Pillar: a mix of generations
  else CHECK(gens.size() == 1);
  // The real 15 / 30 minute kill gate.
  RunConfig gate;
  gate.dex = 25; gate.seed = 101800 + idx; gate.kanto_only = true;
  gate.pkmsvv_region_index = uint8_t(idx); gate.pkmsvv_region_gen = uint8_t(rg);
  game->start_run(gate);
  game->time = 1801;
  spawner_update(*game, 0);
  auto badge = game->enemy_by_id(game->pkmsvv_badge_boss_id);
  REQUIRE(badge != nullptr);
  CHECK(game->pkmsvv_final_boss_id < 0);
  CHECK_FALSE(game->pkmsvv_badge_claimed);
  enemy_die(*game, *badge);
  CHECK(game->pkmsvv_badge_claimed);
  spawner_update(*game, 0);
  auto last = game->enemy_by_id(game->pkmsvv_final_boss_id);
  REQUIRE(last != nullptr);
  CHECK(last->dex == mascot);
  CHECK_FALSE(game->pkmsvv_region_victory);
  enemy_die(*game, *last);
  if (idx == 7) {   // Galar: Eternatus becomes Eternamax first
    CHECK_FALSE(last->dead); CHECK(last->emx == 2); CHECK_FALSE(game->pkmsvv_region_victory);
    last->emx_lock = 0; last->hp = 0;
    enemy_die(*game, *last);
  }
  CHECK(game->pkmsvv_region_victory);
}

}  // namespace

TEST_CASE("PKMSVV100 Galar plays only native Gen8, with its boss rows and kill gate") { check_region(7, 890); }
TEST_CASE("PKMSVV100 Paldea plays only native Gen9, with its boss rows and kill gate") { check_region(8, 1024); }
TEST_CASE("PKMSVV100 the Sky Pillar mixes generations but never regional forms") { check_region(9, 384); }

TEST_CASE("PKMSVV100 every region has its own terrain slot") {
  std::set<int> biomes;
  for (int i = 0; i < 10; ++i) biomes.insert(pkmsvv_region_biome(i));
  CHECK(biomes.size() == 10);
  for (int i = 0; i < 7; ++i) CHECK(pkmsvv_region_biome(i) == i);   // Kanto..Alola unchanged
  for (int i = 0; i < 10; ++i) CHECK(pkmsvv_region_biome(i) < kBiomeHw);
}

TEST_CASE("PKMSVV100 Chieu mo uses the Web odds: Legendary 0.8%, Common 45.7%") {
  float saved[5];
  std::memcpy(saved, kGachaRates, sizeof(saved));
  pkmsvv_apply_web_gacha_rates();
  CHECK(kGachaRates[4] == doctest::Approx(0.8f));
  CHECK(kGachaRates[0] == doctest::Approx(45.7f));
  float total = 0;
  for (int i = 0; i < 5; ++i) total += kGachaRates[i];
  CHECK(total == doctest::Approx(100.0f));
  std::memcpy(kGachaRates, saved, sizeof(saved));
}

TEST_CASE("PKMSVV100 two AI teammates fight beside the player for three minutes") {
  auto game = std::make_unique<Game>();
  RunConfig cfg;
  cfg.nplayers = 3; cfg.seed = 103000; cfg.judged = 1; cfg.dex = 25;
  static const int dex[3] = {25, 4, 7};
  for (int i = 0; i < 3; ++i) { cfg.members[i].dex = dex[i]; cfg.members[i].immortal = true; cfg.members[i].four_up = true; }
  game->start_run(cfg);
  REQUIRE(game->nplayers == 3);
  Bot bots[3];
  for (int i = 0; i < 3; ++i) bots[i].init(103000u + uint32_t(i) * 101u);
  int guard = 0;
  while (game->state != ST_OVER && game->time < 180 && guard++ < 180 * 60 * 3) {
    Input ins[kMaxPlayers];
    for (int i = 0; i < 3; ++i) bots[i].decide(*game, ins[i], i);   // same call the 3DS app makes
    game->step(ins);
  }
  CHECK(game->time >= 179);
  for (int i = 0; i < 3; ++i) {
    INFO("player " << i);
    CHECK(game->players[i].active);
    CHECK(game->players[i].kills > 0);
  }
}

TEST_CASE("PKMSVV100 Vietnamese layer translates the engine's English and leaves Vietnamese alone") {
  i18n_set(LANG_EN);
  CHECK(std::string(tr("A: cerrar")) == "A: close");
  i18n_set_vi(true);
  CHECK(std::string(tr("A: cerrar")) == "A: đóng");
  CHECK(std::string(tr("Resumen de la ×100")) == "Tổng kết ×100");
  CHECK(std::string(tr("Cửa hàng Kecleon")) == "Cửa hàng Kecleon");   // already Vietnamese: untouched
  CHECK(pkmsvv_vi_lookup("A: close") != nullptr);
  CHECK(pkmsvv_vi_lookup("not an engine string at all") == nullptr);
  i18n_set_vi(false);
  CHECK(std::string(tr("A: cerrar")) == "A: close");
  i18n_set(LANG_ES);
}

TEST_CASE("PKMSVV100 Vietnamese templates carry the numbers over") {
  CHECK(std::string(pkmsvv_vi_tr("Reach level 12 in a run")) == "Đạt cấp 12 trong một trận");
  CHECK(std::string(pkmsvv_vi_tr("Defeat 1,000 Pokémon.")) == "Hạ 1,000 Pokémon.");
  CHECK(std::string(pkmsvv_vi_tr("Survive 3 minutes to win a ×10 ticket (once a week).")) == "Sống 3 phút để nhận vé ×10 (mỗi tuần một lần).");
  CHECK(pkmsvv_vi_tr("Reach level in a run") == nullptr);          // no number, no exact entry
  CHECK(pkmsvv_vi_tr("Nothing like it 7") == nullptr);
  CHECK(std::string(pkmsvv_vi_tr("Legendary")) == "Huyền thoại");
}

TEST_CASE("PKMSVV100 Pippi tips: every scene has Vietnamese lines and remembers it was shown") {
  for (int sc = 0; sc < GS_COUNT; ++sc) {
    const char* const* lines = nullptr;
    const int n = pkmsvv_guide_lines(sc, &lines);
    REQUIRE(n > 0);
    for (int i = 0; i < n; ++i) {
      const std::string l = lines[i];
      CHECK(l.size() > 30);
      CHECK(l.size() < 220);
    }
  }
  CHECK(pkmsvv_guide_lines(GS_COUNT, nullptr) == 0);
  const std::string dir = fresh_dir();
  CHECK(pkmsvv_guide_load(dir.c_str()) == 0u);
  REQUIRE(pkmsvv_guide_mark(dir.c_str(), GS_STARTER));
  CHECK(pkmsvv_guide_load(dir.c_str()) == 1u);
  REQUIRE(pkmsvv_guide_mark(dir.c_str(), GS_COOP));
  CHECK(pkmsvv_guide_load(dir.c_str()) == ((1u << GS_STARTER) | (1u << GS_COOP)));
  put(dir + "/pippi-guide-v1.dat", "garbage");               // damaged file: tips just show again
  CHECK(pkmsvv_guide_load(dir.c_str()) == 0u);
  REQUIRE(pkmsvv_guide_mark(dir.c_str(), GS_REGION));
  CHECK(pkmsvv_guide_load(dir.c_str()) == (1u << GS_REGION));
  CHECK_FALSE(pkmsvv_guide_mark(dir.c_str(), -1));
  CHECK_FALSE(pkmsvv_guide_mark((dir + "/nowhere").c_str(), GS_STARTER));
}

TEST_CASE("PKMSVV100 Memories: chapters 2-4 unlock in order and are saved apart from the game save") {
  StoryState st;
  CHECK(st.unlocked == 1u);
  CHECK(std::string(pkmsvv_story_title(2)) == "Chương 2 · Những Mảnh Ký Ức");
  CHECK(std::string(pkmsvv_story_title(11)) == "");
  CHECK(pkmsvv_story_native(4));
  CHECK(pkmsvv_story_native(7));
  CHECK(pkmsvv_story_native(8));
  CHECK(pkmsvv_story_native(9));
  CHECK(pkmsvv_story_native(10));
  for (int ch = 2; ch <= kStoryNativeChapters; ++ch) {
    const char* const* sp = nullptr; const char* const* ln = nullptr;
    const int n = pkmsvv_story_lines(ch, &sp, &ln);
    REQUIRE(n >= 4);
    for (int i = 0; i < n; ++i) { CHECK(std::string(sp[i]).size() > 1); CHECK(std::string(ln[i]).size() > 20); }
  }
  CHECK(pkmsvv_story_lines(1, nullptr, nullptr) == 0);
  CHECK(pkmsvv_story_lines(11, nullptr, nullptr) == 0);
  // Order matters: eight moves before any finished run opens nothing.
  CHECK_FALSE(pkmsvv_story_moves(st, 8));
  CHECK_FALSE(pkmsvv_story_orbs(st, 0x03));   // the Orbs are remembered even while the chapter is still locked
  CHECK(st.unlocked == 1u);
  CHECK(pkmsvv_story_run_finished(st));
  CHECK_FALSE(pkmsvv_story_run_finished(st));
  CHECK_FALSE(pkmsvv_story_moves(st, 7));
  CHECK(pkmsvv_story_moves(st, 8));
  CHECK(pkmsvv_story_orbs(st, 0x1F) == false);              // five types: not yet
  CHECK(pkmsvv_story_orb_types(st) == 5);
  CHECK(pkmsvv_story_orbs(st, 0x40));                        // sixth type (any of the 7)
  CHECK(st.unlocked == 0xFu);
  CHECK(pkmsvv_story_mark_seen(st, 2));
  CHECK_FALSE(pkmsvv_story_mark_seen(st, 2));
  CHECK_FALSE(pkmsvv_story_mark_seen(st, 7));
  const std::string dir = fresh_dir();
  CHECK(pkmsvv_story_load(dir.c_str()).unlocked == 1u);       // missing file
  REQUIRE(pkmsvv_story_save(dir.c_str(), st));
  const StoryState back = pkmsvv_story_load(dir.c_str());
  CHECK(back.unlocked == st.unlocked);
  CHECK(back.seen == 2u);
  CHECK(back.orbs == st.orbs);
  put(dir + "/story-progress-v1.dat", "PKMSVV_STORY_V1\nU=4294967295 S=4294967295 O=4294967295\n");   // out-of-range bits are clipped
  const StoryState wild = pkmsvv_story_load(dir.c_str());
  CHECK(wild.unlocked == 0x3FFu);   // chapters 1..10
  CHECK(wild.seen == 0x3FFu);
  put(dir + "/story-progress-v1.dat", "garbage");
  CHECK(pkmsvv_story_load(dir.c_str()).unlocked == 1u);
  CHECK_FALSE(pkmsvv_story_save((dir + "/nowhere").c_str(), st));
}

TEST_CASE("PKMSVV100 Research Lab: fossil rolls, the guaranteed Dome Fossil and revival rules") {
  FossilState st;
  CHECK(pkmsvv_fossil_rate(25, false) == doctest::Approx(0.02f));
  CHECK(pkmsvv_fossil_rate(74, true) == doctest::Approx(0.04f));
  CHECK(pkmsvv_fossil_rate(138, false) == doctest::Approx(0.06f));
  int species = 0;
  for (int i = 0; i < kFossilSpecies; ++i) { CHECK(pkmsvv_fossil_is_dex(pkmsvv_fossil_species_dex(i))); ++species; }
  CHECK(species == 25);
  CHECK_FALSE(pkmsvv_fossil_is_dex(25));
  // Regions without fossils give nothing; a failed roll gives nothing.
  CHECK(pkmsvv_fossil_roll(st, 1, 0.02f, 100, 0.0f, 0.0f) == -1);   // Johto
  CHECK(pkmsvv_fossil_roll(st, 6, 0.02f, 100, 0.0f, 0.0f) == -1);   // Alola
  CHECK(pkmsvv_fossil_roll(st, 9, 0.02f, 100, 0.0f, 0.0f) == -1);   // Sky Pillar never digs
  CHECK(pkmsvv_fossil_roll(st, 0, 0.02f, 100, 0.5f, 0.0f) == -1);   // roll above the rate
  // Kanto: three materials, picked by the second roll.
  CHECK(pkmsvv_fossil_roll(st, 0, 0.02f, 100, 0.01f, 0.0f) == 0);
  CHECK(pkmsvv_fossil_roll(st, 0, 0.02f, 100, 0.01f, 0.5f) == 1);
  CHECK(pkmsvv_fossil_roll(st, 0, 0.02f, 100, 0.01f, 0.999f) == 2);
  CHECK(st.inv[0] == 1);
  // Galar has four, and the pick never runs off the end.
  CHECK(pkmsvv_fossil_roll(st, 7, 0.02f, 100, 0.0f, 1.0f) == 14);
  // The first rock after minute 15 always holds a Dome Fossil, once, in any digging region.
  FossilState g;
  CHECK(pkmsvv_fossil_roll(g, 1, 0.02f, 899, 0.9f, 0.0f) == -1);
  CHECK(pkmsvv_fossil_roll(g, 1, 0.02f, 900, 0.9f, 0.0f) == 1);
  CHECK(g.kabuto_given);
  CHECK(pkmsvv_fossil_roll(g, 1, 0.02f, 901, 0.9f, 0.0f) == -1);
  // Reviving: the machine must be unlocked, materials are spent, a species is revived once.
  FossilState r;
  r.inv[1] = 1; r.inv[11] = 1; r.inv[13] = 1;
  CHECK(pkmsvv_fossil_restore(r, 1, false) == FR_LOCKED);
  r.machine = true;
  CHECK(pkmsvv_fossil_restore(r, 99, false) == FR_BAD);
  CHECK(pkmsvv_fossil_restore(r, 0, false) == FR_MISSING);
  CHECK(pkmsvv_fossil_restore(r, 1, true) == FR_OWNED);
  CHECK(pkmsvv_fossil_restore(r, 1, false) == FR_OK);
  CHECK(r.inv[1] == 0);
  CHECK(pkmsvv_fossil_restore(r, 1, false) == FR_OWNED);
  CHECK(pkmsvv_fossil_recipe_dex(11) == 880);
  CHECK(pkmsvv_fossil_restore(r, 11, false) == FR_OK);          // Dracozolt: bird + drake
  CHECK(r.inv[11] == 0);
  CHECK(r.inv[13] == 0);
  CHECK_FALSE(pkmsvv_fossil_update_great(r, 25));              // not every recipe revived
  r.restored = (1u << kFossilRecipes) - 1u;
  CHECK_FALSE(pkmsvv_fossil_update_great(r, 24));
  CHECK(pkmsvv_fossil_update_great(r, 25));
  CHECK_FALSE(pkmsvv_fossil_update_great(r, 25));
  // The file keeps everything and shrugs off damage.
  const std::string dir = fresh_dir();
  CHECK_FALSE(pkmsvv_fossil_load(dir.c_str()).machine);
  r.inv[3] = 7;
  REQUIRE(pkmsvv_fossil_save(dir.c_str(), r));
  const FossilState b = pkmsvv_fossil_load(dir.c_str());
  CHECK(b.inv[3] == 7);
  CHECK(b.restored == r.restored);
  CHECK(b.machine);
  CHECK(b.great);
  CHECK(b.kabuto_given == r.kabuto_given);
  put(dir + "/fossil-v1.dat", "PKMSVV_FOSSIL_V1\nI=1,2,3\n");
  CHECK_FALSE(pkmsvv_fossil_load(dir.c_str()).machine);
  put(dir + "/fossil-v1.dat", "garbage");
  CHECK(pkmsvv_fossil_load(dir.c_str()).inv[0] == 0);
  CHECK_FALSE(pkmsvv_fossil_save((dir + "/nowhere").c_str(), r));
}

TEST_CASE("PKMSVV100 Research Lab: fossil Pokemon are never in a gacha pool") {
  int16_t out[1100];
  int checked = 0;
  for (int gen = 1; gen <= 9; ++gen)
    for (int rarity = 1; rarity <= 5; ++rarity) {
      const int n = gacha_pool(rarity, gen, out);
      for (int i = 0; i < n; ++i) { CHECK_FALSE(pkmsvv_fossil_is_dex(out[i])); ++checked; }
    }
  CHECK(checked > 100);
}

TEST_CASE("PKMSVV100 Vietnamese: Orbs, plates and in-run texts are translated") {
  for (const char* n : {"Brave", "Calm", "Quirky"}) CHECK(pkmsvv_vi_tr(n) == nullptr);   // nature names stay English, all 25 alike
  CHECK(std::string(pkmsvv_vi_tr("Slumber Orb")) == "Orb Ngủ Say");
  // The Web's own Vietnamese overrides (src/vi-overrides.json) for types and menus.
  CHECK(std::string(pkmsvv_vi_tr("Fairy")) == "Tiên");
  CHECK(std::string(pkmsvv_vi_tr("Evolution")) == "Tiến hóa");
  CHECK(std::string(pkmsvv_vi_tr("Flame Plate")) == "Tấm Lửa");
  CHECK(std::string(pkmsvv_vi_tr("Lv. 12")) == "Cấp 12");
  CHECK(std::string(pkmsvv_vi_tr("30 tickets")) == "30 vé");
  CHECK(std::string(pkmsvv_vi_tr("Press Y to Mega Evolve")) == "Bấm nút sức mạnh để Mega Tiến Hóa");
  CHECK(pkmsvv_vi_tr("A sentence nobody translated") == nullptr);
}

TEST_CASE("PKMSVV100 Berry: buying, taking, effects over a run and the file") {
  BerryState st;
  int64_t coins = 1000;
  CHECK(pkmsvv_berry_buy(st, coins, BE_ORAN) == BB_OK);
  CHECK(coins == 900);
  CHECK(st.bag[BE_ORAN] == 1);
  CHECK(pkmsvv_berry_buy(st, coins, BE_STARF) == BB_RARE);    // Rescue Berry reward only
  CHECK(pkmsvv_berry_buy(st, coins, BE_ENIGMA) == BB_RARE);
  CHECK(pkmsvv_berry_buy(st, coins, 99) == BB_BAD);
  CHECK(pkmsvv_berry_buy(st, coins, BE_PETAYA) == BB_OK);     // 780
  CHECK(pkmsvv_berry_buy(st, coins, BE_PETAYA) == BB_NO_COINS);
  CHECK(coins == 120);
  st.bag[BE_SALAC] = 999;
  CHECK(pkmsvv_berry_buy(st, coins, BE_SALAC) == BB_FULL);
  CHECK(coins == 120);
  CHECK(pkmsvv_berry_total(st) == 1 + 1 + 999);
  CHECK(pkmsvv_berry_take(st, BE_ORAN));
  CHECK_FALSE(pkmsvv_berry_take(st, BE_ORAN));
  CHECK(pkmsvv_berry_types_used(st) == 1);

  // Liechi: +30% attack at the start, fading to nothing at 90 s.
  BerryRun r;
  const int li[1] = {BE_LIECHI};
  pkmsvv_berry_start(r, li, 1, 0.0f);
  BerryTick t = pkmsvv_berry_tick(r, 0.0f, false);
  CHECK(t.atk_k == doctest::Approx(1.30f));
  t = pkmsvv_berry_tick(r, 45.0f, false);
  CHECK(t.atk_k == doctest::Approx(1.15f));
  t = pkmsvv_berry_tick(r, 60.0f, false);
  CHECK(t.atk_k == doctest::Approx(1.0f));
  // Leppa: -20% cooldown for 45 s only.
  const int le[1] = {BE_LEPPA};
  pkmsvv_berry_start(r, le, 1, 0.0f);
  CHECK(pkmsvv_berry_tick(r, 10.0f, false).cd_k == doctest::Approx(0.8f));
  CHECK(pkmsvv_berry_tick(r, 36.0f, false).cd_k == doctest::Approx(1.0f));
  // Ganlon armour fades.
  const int ga[1] = {BE_GANLON};
  pkmsvv_berry_start(r, ga, 1, 0.0f);
  CHECK(pkmsvv_berry_armor(r) == doctest::Approx(0.30f));
  pkmsvv_berry_tick(r, 45.0f, false);
  CHECK(pkmsvv_berry_armor(r) == doctest::Approx(0.15f));
  // Starf borrows one of four effects for 60 s.
  const int sf[1] = {BE_STARF};
  pkmsvv_berry_start(r, sf, 1, 0.0f);
  CHECK(r.starf == BE_LIECHI);
  pkmsvv_berry_start(r, sf, 1, 0.99f);
  CHECK(r.starf == BE_LEPPA);
  CHECK(pkmsvv_berry_tick(r, 10.0f, false).cd_k == doctest::Approx(0.75f));
  CHECK(pkmsvv_berry_tick(r, 55.0f, false).cd_k == doctest::Approx(1.0f));
  // Oran and Sitrus heal once each; Petaya gives +50% attack for 10 s.
  const int os[2] = {BE_ORAN, BE_SITRUS};
  pkmsvv_berry_start(r, os, 2, 0.0f);
  CHECK(pkmsvv_berry_after_hurt(r, 0.5f, true, false).heal_frac == 0.0f);
  CHECK(pkmsvv_berry_after_hurt(r, 0.2f, true, false).heal_frac == doctest::Approx(0.60f));   // both thresholds crossed
  CHECK(pkmsvv_berry_after_hurt(r, 0.1f, true, false).heal_frac == 0.0f);                      // once per run
  const int pe[1] = {BE_PETAYA};
  pkmsvv_berry_start(r, pe, 1, 0.0f);
  pkmsvv_berry_after_hurt(r, 0.2f, true, false);
  CHECK(pkmsvv_berry_tick(r, 1.0f, false).atk_k == doctest::Approx(1.5f));
  CHECK(pkmsvv_berry_tick(r, 10.0f, false).atk_k == doctest::Approx(1.0f));
  // Lum: first bad status is cleansed and ignored for 3 s, once.
  const int lu[1] = {BE_LUM};
  pkmsvv_berry_start(r, lu, 1, 0.0f);
  CHECK_FALSE(pkmsvv_berry_tick(r, 1.0f, false).cleanse);
  CHECK(pkmsvv_berry_tick(r, 1.0f, true).cleanse);
  CHECK(pkmsvv_berry_tick(r, 1.0f, true).cleanse);
  CHECK_FALSE(pkmsvv_berry_tick(r, 2.0f, true).cleanse);
  // Enigma: one 8% chance per run.
  const int en[1] = {BE_ENIGMA};
  pkmsvv_berry_start(r, en, 1, 0.0f);
  CHECK(pkmsvv_berry_enigma(r, 0.5f) == 0.0f);
  CHECK(pkmsvv_berry_enigma(r, 0.0f) == 0.0f);        // already spent
  pkmsvv_berry_start(r, en, 1, 0.0f);
  CHECK(pkmsvv_berry_enigma(r, 0.05f) == doctest::Approx(7.0f));
  // At most two different Berries.
  const int three[4] = {BE_ORAN, BE_ORAN, BE_LUM, BE_LEPPA};
  pkmsvv_berry_start(r, three, 4, 0.0f);
  CHECK(r.n == 2);
  CHECK(r.has(BE_ORAN));
  CHECK(r.has(BE_LUM));
  CHECK_FALSE(r.has(BE_LEPPA));

  // The file.
  const std::string dir = fresh_dir();
  CHECK(pkmsvv_berry_total(pkmsvv_berry_load(dir.c_str())) == 0);
  REQUIRE(pkmsvv_berry_save(dir.c_str(), st));
  const BerryState b = pkmsvv_berry_load(dir.c_str());
  CHECK(b.bag[BE_SALAC] == 999);
  CHECK(b.bag[BE_PETAYA] == 1);
  CHECK(b.used == st.used);
  put(dir + "/berry-v1.dat", "PKMSVV_BERRY_V1\nB=1,2,3\n");
  CHECK(pkmsvv_berry_total(pkmsvv_berry_load(dir.c_str())) == 0);
  put(dir + "/berry-v1.dat", "garbage");
  CHECK(pkmsvv_berry_total(pkmsvv_berry_load(dir.c_str())) == 0);
  CHECK_FALSE(pkmsvv_berry_save((dir + "/nowhere").c_str(), st));
}

TEST_CASE("PKMSVV100 Berry in the engine: Leppa cooldown, Ganlon armour, Oran heal, Enigma") {
  auto mk = [] {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 3; c.judged = 1;
    g->start_run(c);
    g->enemies.clear();
    return g;
  };
  {  // Leppa: -20% cooldown for 45 s, then it ends.
    auto g = mk();
    g->debug_immortal = true;
    Player& p = g->players[0];
    const float base = p.cd_mul;
    g->pkmsvv_berry_on = true;
    const int ids[1] = {BE_LEPPA};
    pkmsvv_berry_start(g->pkmsvv_berry, ids, 1, 0.0f);
    Input in{};
    g->step(&in);
    CHECK(p.cd_mul == doctest::Approx(base * 0.8f).epsilon(0.01));
    for (int i = 0; i < 60 * 46; ++i) g->step(&in);
    CHECK(p.cd_mul == doctest::Approx(base).epsilon(0.01));
  }
  {  // Ganlon removes 30% of the damage at the start.
    auto a = mk();
    auto b = mk();
    b->pkmsvv_berry_on = true;
    const int ids[1] = {BE_GANLON};
    pkmsvv_berry_start(b->pkmsvv_berry, ids, 1, 0.0f);
    const float ha = a->players[0].hp, hb = b->players[0].hp;
    player_hurt(*a, a->players[0], 20.0f);
    player_hurt(*b, b->players[0], 20.0f);
    const float la = ha - a->players[0].hp, lb = hb - b->players[0].hp;
    REQUIRE(la > 0.5f);
    CHECK(lb == doctest::Approx(la * 0.7f).epsilon(0.02));
  }
  {  // Oran heals 20% once, when a hit leaves you under 30%.
    auto a = mk();
    auto b = mk();
    b->pkmsvv_berry_on = true;
    const int ids[1] = {BE_ORAN};
    pkmsvv_berry_start(b->pkmsvv_berry, ids, 1, 0.0f);
    for (Game* g : {a.get(), b.get()}) g->players[0].hp = g->players[0].max_hp * 0.31f;
    player_hurt(*a, a->players[0], 30.0f);
    player_hurt(*b, b->players[0], 30.0f);
    CHECK(b->players[0].hp > a->players[0].hp + b->players[0].max_hp * 0.1f);
    CHECK(b->pkmsvv_berry.once[BE_ORAN]);
  }
  {  // Enigma: some fatal blows are survived with 1 HP and 7 s of invulnerability, once per run.
    auto g = mk();
    Player& p = g->players[0];
    int saved = 0;
    for (int i = 0; i < 400 && !saved; ++i) {
      g->pkmsvv_berry_on = true;
      const int ids[1] = {BE_ENIGMA};
      pkmsvv_berry_start(g->pkmsvv_berry, ids, 1, 0.0f);
      p.dead = false; p.hp = 1; p.invuln = 0;
      player_hurt(*g, p, 500.0f);
      if (!p.dead) {
        saved = 1;
        CHECK(p.hp == doctest::Approx(1.0f));
        CHECK(p.invuln > 6.0f);
        p.invuln = 0;
        player_hurt(*g, p, 500.0f);      // the Berry is spent
        CHECK(p.dead);
      }
    }
    CHECK(saved == 1);
  }
}

TEST_CASE("PKMSVV100 Memories chain: chapter 5 after 4, chapter 6 after both modes, chapter 7 after 5 Berries") {
  StoryState st;
  st.unlocked = 0xFu;                                   // chapters 1..4 open
  CHECK_FALSE(pkmsvv_story_refresh(st, 9));              // nothing read yet
  CHECK(pkmsvv_story_mark_seen(st, 4));
  CHECK(pkmsvv_story_refresh(st, 0));                    // chapter 5 opens by reading chapter 4
  CHECK((st.unlocked & 16u) != 0);
  CHECK_FALSE((st.unlocked & 32u) != 0);
  // Modes first, chapter 5 read second: both orders work.
  CHECK(pkmsvv_story_mp(st, MP_ROYALE));
  CHECK_FALSE(pkmsvv_story_mp(st, MP_ROYALE));           // once
  CHECK_FALSE(pkmsvv_story_mp(st, 3));                   // one mode at a time
  CHECK(pkmsvv_story_mp_required(st) == 1);
  CHECK(pkmsvv_story_mp(st, MP_EGGRUSH));                // optional: does not count
  CHECK(pkmsvv_story_mp_required(st) == 1);
  CHECK_FALSE(pkmsvv_story_refresh(st, 9));
  CHECK(pkmsvv_story_mp(st, MP_COOP));
  CHECK_FALSE(pkmsvv_story_refresh(st, 9));              // chapter 5 not read yet
  CHECK(pkmsvv_story_mark_seen(st, 5));
  CHECK(pkmsvv_story_refresh(st, 4));                    // chapter 6 opens, 7 needs 5 Berries
  CHECK((st.unlocked & 32u) != 0);
  CHECK_FALSE((st.unlocked & 64u) != 0);
  CHECK(pkmsvv_story_refresh(st, 5));
  CHECK((st.unlocked & 64u) != 0);
  CHECK(std::string(pkmsvv_story_title(7)) == "Chương 7 · Đấu Trường Vương Miện");
  for (int ch = 5; ch <= 7; ++ch) {
    const char* const* sp = nullptr; const char* const* ln = nullptr;
    CHECK(pkmsvv_story_lines(ch, &sp, &ln) >= 8);
  }
  // The matches survive a save, and an old file (no M=) loads with none.
  const std::string dir = fresh_dir();
  REQUIRE(pkmsvv_story_save(dir.c_str(), st));
  const StoryState back = pkmsvv_story_load(dir.c_str());
  CHECK(back.mp == (MP_ROYALE | MP_EGGRUSH | MP_COOP));
  CHECK(back.unlocked == st.unlocked);
  put(dir + "/story-progress-v1.dat", "PKMSVV_STORY_V1\nU=7 S=1 O=0\n");
  CHECK(pkmsvv_story_load(dir.c_str()).mp == 0u);
}

TEST_CASE("PKMSVV100 Sống Còn: no revive, the zone shrinks, ranks by elimination, last one alive wins") {
  // Web radiusAt: 1900 px for four minutes, then in steps down to 450 at minute 20.
  CHECK(royale_zone_radius(0) == doctest::Approx(1900.0f));
  CHECK(royale_zone_radius(240) == doctest::Approx(1900.0f));
  CHECK(royale_zone_radius(360) == doctest::Approx(1625.0f));
  CHECK(royale_zone_radius(720) == doctest::Approx(900.0f));
  CHECK(royale_zone_radius(1500) == doctest::Approx(450.0f));
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 5; c.judged = 1;
  c.nplayers = 3; c.royale = true;
  for (int i = 0; i < 3; ++i) { c.members[i].dex = 25; std::snprintf(c.members[i].name, sizeof(c.members[i].name), "P%d", i); }
  g->start_run(c);
  for (int i = 0; i < 3; ++i) CHECK(std::hypot(g->players[i].x, g->players[i].y) == doctest::Approx(600.0f).epsilon(0.4));   // spread on a circle
  g->enemies.clear();
  Input in[kMaxPlayers] = {};
  for (int i = 0; i < 60; ++i) g->step(in);
  CHECK(g->royale_zone > 600.0f);
  // Outside the circle you lose HP; inside you do not.
  Player& p0 = g->players[0];
  const float hp0 = p0.hp;
  auto outside = [&](float secs) { for (int i = 0; i < int(secs * 60); ++i) { p0.x = 2500; p0.y = 0; g->enemies.clear(); g->step(in); } };
  p0.regen_flat = 0; p0.hp = hp0;
  outside(9.5f);
  CHECK(p0.hp == doctest::Approx(hp0));                          // ten seconds of grace...
  outside(3.6f);
  CHECK(p0.hp == doctest::Approx(hp0 - p0.max_hp * 0.03f));      // ...then 1% a second
  p0.x = 0; p0.y = 0; p0.hp = p0.max_hp; p0.invuln = 3;
  // Player 1 goes down: out for good, even with a teammate right next to them.
  Player& p1 = g->players[1];
  p1.x = 10; p1.y = 0; p1.hp = 0; p1.dead = true;
  for (int i = 0; i < 300; ++i) g->step(in);
  CHECK(g->royale_rank[1] == 3);          // first out of three
  CHECK(p1.dead);                          // nobody lifts them in Sống Còn
  CHECK(g->state != ST_OVER);
  // Player 2 goes down: the match ends and player 0 wins.
  Player& p2 = g->players[2];
  p2.hp = 0; p2.dead = true;
  for (int i = 0; i < 300; ++i) g->step(in);
  CHECK(g->royale_rank[2] == 2);
  CHECK(g->royale_rank[0] == 1);
  CHECK(g->royale_finished);
  CHECK(g->state == ST_OVER);
}

TEST_CASE("PKMSVV100 Giải Cứu Berry: reward odds, the guaranteed Berry, trees and the finish") {
  CHECK(pkmsvv_berry_rescue_chance(100, false) == doctest::Approx(0.35f));
  CHECK(pkmsvv_berry_rescue_chance(85, false) == doctest::Approx(0.33f));
  CHECK(pkmsvv_berry_rescue_chance(65, false) == doctest::Approx(0.32f));
  CHECK(pkmsvv_berry_rescue_chance(45, false) == doctest::Approx(0.31f));
  CHECK(pkmsvv_berry_rescue_chance(5, false) == doctest::Approx(0.30f));
  CHECK(pkmsvv_berry_rescue_chance(0, false) == 0.0f);
  CHECK(pkmsvv_berry_rescue_chance(100, true) == doctest::Approx(0.18f));
  CHECK(pkmsvv_berry_reward_pick(0.01f, 0.0f) == BE_ENIGMA);
  CHECK(pkmsvv_berry_reward_pick(0.03f, 0.0f) == BE_STARF);
  CHECK(pkmsvv_berry_reward_pick(0.10f, 0.0f) == BE_PETAYA);
  CHECK(pkmsvv_berry_reward_pick(0.15f, 0.0f) == BE_LUM);
  CHECK(pkmsvv_berry_reward_pick(0.5f, 0.0f) == BE_ORAN);
  CHECK(pkmsvv_berry_reward_pick(0.5f, 0.99f) == BE_LEPPA);
  // All three trees standing: at least one Berry, always. A lost tree gives no roll of its own.
  const float all[3] = {100, 100, 100}, one_lost[3] = {100, 100, 0}, none[3] = {0, 0, 0};
  int out[4];
  for (uint32_t seed = 1; seed <= 200; ++seed) {
    CHECK(pkmsvv_berry_rescue_rewards(all, false, seed, out) >= 1);
    CHECK(pkmsvv_berry_rescue_rewards(one_lost, false, seed, out) <= 2);
    CHECK(pkmsvv_berry_rescue_rewards(none, false, seed, out) == 0);
  }
  int total = 0;
  for (uint32_t seed = 1; seed <= 2000; ++seed) total += pkmsvv_berry_rescue_rewards(all, false, seed * 7919u, out);
  CHECK(total > 2000 * 1.0);          // 1 guaranteed + 3 x 35%
  CHECK(total < 2000 * 3.0);
  CHECK(rescue_speed_factor(0) == doctest::Approx(1.0f));
  CHECK(rescue_speed_factor(3) == doctest::Approx(1.4f));
  CHECK(rescue_speed_factor(9) == doctest::Approx(1.4f));

  auto mk = [](int players) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 11; c.judged = 1; c.rescue = true; c.nplayers = players;
    for (int i = 0; i < players; ++i) { c.members[i].dex = 25; std::snprintf(c.members[i].name, sizeof(c.members[i].name), "P%d", i); }
    g->start_run(c);
    g->enemies.clear();
    g->debug_immortal = true;
    return g;
  };
  {  // Enemies near a tree eat it (0.11 HP/s each, capped at 3/s); the trunk pushes a player out.
    auto g = mk(2);
    CHECK(g->rescue_hp[0] == doctest::Approx(180.0f));
    for (int i = 0; i < 10; ++i) {
      EnemyDef d; d.dex = 19; d.hp = 99999; d.spd = 0; d.dmg = 1; d.xp = 1; d.behavior = BH_CHASE;
      Enemy* e = enemy_spawn(*g, d, kRescuePos[0][0] + float(i) * 4 - 18, kRescuePos[0][1] + 20, Scale3(), false);
      REQUIRE(e);
    }
    g->players[0].x = kRescuePos[1][0]; g->players[0].y = kRescuePos[1][1] + 3;   // standing on tree 1
    Input in[kMaxPlayers] = {};
    for (int i = 0; i < 60 * 6; ++i) g->step(in);
    CHECK(g->rescue_hp[0] < 180.0f - 4.0f);
    CHECK(g->rescue_hp[0] > 180.0f - 30.0f);
    const float dx = g->players[0].x - kRescuePos[1][0], dy = g->players[0].y - kRescuePos[1][1];
    CHECK(std::sqrt(dx * dx + dy * dy) >= 55.0f);
    float tx = 0, ty = 0;
    CHECK(rescue_target(*g, 0, 0, tx, ty));
  }
  {  // The match: two boss waves, then it ends one way or the other, with percentages recorded.
    auto g = mk(2);
    g->rescue_scale = 0.02f;                        // 480 s become 9.6 s
    Input in[kMaxPlayers] = {};
    for (int i = 0; i < 60 * 30 && g->state != ST_OVER; ++i) g->step(in);
    CHECK(g->rescue_boss == 2);
    CHECK(g->state == ST_OVER);
    CHECK(g->rescue_done);
    int alive = 0;
    for (int i = 0; i < 3; ++i) alive += g->rescue_pct[i] > 0;
    CHECK(g->rescue_success == (alive > 0));
  }
}

TEST_CASE("PKMSVV100 Memories: every story line has one of the 19 illustrations") {
  CHECK(pkmsvv_story_art_count() == 19);
  int lines = 0;
  for (int ch = 2; ch <= kStoryNativeChapters; ++ch) {
    const char* const* sp = nullptr; const char* const* ln = nullptr;
    const int n = pkmsvv_story_lines(ch, &sp, &ln);
    for (int i = 0; i < n; ++i) {
      const std::string a = pkmsvv_story_art(ch, i);
      bool known = false;
      for (int k = 0; k < pkmsvv_story_art_count(); ++k) known = known || a == pkmsvv_story_art_name(k);
      CHECK(known);
      ++lines;
    }
  }
  CHECK(lines > 70);
  CHECK(std::string(pkmsvv_story_art(2, 0)) == "chapter1-echo");
  CHECK(std::string(pkmsvv_story_art(7, 8)) == "chapter6-champion");
  CHECK(std::string(pkmsvv_story_art(8, 0)) == "chapter6-arena");
  CHECK(std::string(pkmsvv_story_art(10, 0)) == "chapter10-darkening");
  CHECK(std::string(pkmsvv_story_art(11, 0)) == "");
  CHECK(std::string(pkmsvv_story_art(2, 99)) == "");
}

TEST_CASE("PKMSVV100 Memories 8-10: the Arena opens Chapter 8, Mega keeps 9 shut, Rayquaza opens Chapter 10") {
  StoryState a;
  a.unlocked = 0x7Fu; a.seen = 0x3Fu; a.mp = MP_COOP | MP_ROYALE;      // Chapter 7 not read yet: the Arena is still shut
  CHECK_FALSE(pkmsvv_story_refresh(a, 5));
  CHECK((a.unlocked & 0x80u) == 0);
  StoryState st;
  st.unlocked = 0x7Fu; st.seen = 0x7Fu; st.mp = MP_COOP | MP_ROYALE;
  CHECK(pkmsvv_story_refresh(st, 5));
  CHECK((st.unlocked & 0x80u) != 0);                                   // Chapter 8 follows the Arena
  CHECK_FALSE(pkmsvv_story_refresh(st, 5));
  CHECK((st.unlocked & 0x100u) == 0);                            // Chapter 9 needs a playable Mega
  CHECK(pkmsvv_story_native(8));
  CHECK(pkmsvv_story_native(9));
  CHECK_FALSE(pkmsvv_story_mega(st, false));
  CHECK(pkmsvv_story_mega(st, true));
  CHECK_FALSE(pkmsvv_story_mega(st, true));
  CHECK((st.unlocked & 0x100u) != 0);
  CHECK(pkmsvv_story_mark_seen(st, 9));
  CHECK(pkmsvv_story_native(10));
  CHECK(pkmsvv_story_mark_seen(st, 8));
  CHECK_FALSE(pkmsvv_story_mark_seen(st, 9));
  CHECK_FALSE(pkmsvv_story_sky(st, 9, true));                          // nine seals are not enough
  CHECK_FALSE(pkmsvv_story_sky(st, 10, false));                        // nor ten seals without Rayquaza
  CHECK(pkmsvv_story_sky(st, 10, true));
  CHECK_FALSE(pkmsvv_story_sky(st, 10, true));
  CHECK((st.unlocked & 0x200u) != 0);
  CHECK(pkmsvv_story_mark_seen(st, 10));
  const char* const* sp = nullptr; const char* const* ln = nullptr;
  CHECK(pkmsvv_story_lines(8, &sp, &ln) == 4);
  CHECK(pkmsvv_story_lines(9, &sp, &ln) == 9);
  CHECK(pkmsvv_story_lines(10, &sp, &ln) == 6);
  CHECK(std::string(pkmsvv_story_title(10)) == "Chương 10 · Bầu Trời Hắc Hóa");
  ChampLedger l;
  CHECK_FALSE(champ_sky_open(l));
  for (int i = 0; i < kChampRegions; ++i) l.seal[i] = 1;
  CHECK(champ_sky_open(l));
  l.sky = 1;
  CHECK_FALSE(champ_sky_open(l));
}

TEST_CASE("PKMSVV100 Mega in the engine: energy, 30 s, 200 s, no stones in the run") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 6; c.seed = 21; c.pkmsvv_mega = true; c.mega_forms = 1; c.mega_up = 5;
  g->start_run(c);
  g->debug_immortal = true;
  Player& p = g->players[0];
  CHECK(p.mega_pk);
  CHECK(p.mega_pk_slot == 0);
  CHECK(p.mega_up == 0);                       // the engine's stone upgrade is off
  CHECK(p.mega_energy == doctest::Approx(0.0f));
  CHECK_FALSE(mega_ready(p));
  for (int i = 0; i < 200; ++i) CHECK(roll_item(*g) < IT_MEGA_A);   // (no stone ever drops)
  // energy: a hit +1, a kill +2, a boss kill +3 more
  EnemyDef def; def.dex = 19; def.hp = 5000; def.spd = 10; def.dmg = 1; def.xp = 1;
  Enemy* e = enemy_spawn(*g, def, p.x + 120, p.y, Scale3(), false);
  REQUIRE(e);
  e->hp = e->max_hp = 5000;
  enemy_hurt(*g, *e, 10, 0xffffff);
  CHECK(p.mega_energy == doctest::Approx(kPkMegaHit));
  g->dot_hit = true; enemy_hurt(*g, *e, 10, 0xffffff); g->dot_hit = false;   // a burn tick does not charge it
  CHECK(p.mega_energy == doctest::Approx(kPkMegaHit));
  p.mega_energy = 0;
  e->hp = 1; enemy_hurt(*g, *e, 50, 0xffffff);
  CHECK(e->dead);
  CHECK(p.mega_energy == doctest::Approx(kPkMegaHit + kPkMegaKill));
  // at 100% it is ready; Y starts it: 30 s, the energy resets, HP is not changed, the cooldown is 0.7
  p.mega_energy = kPkMegaEnergyMax;
  CHECK(mega_ready(p));
  const float hp0 = p.max_hp;
  Input in{}; in.cmd = CMD_MEGA;
  g->step(&in);
  CHECK(p.mega >= 0);
  CHECK(p.mega_t > kPkMegaDuration - 0.5f);
  CHECK(p.mega_energy == doctest::Approx(0.0f));
  CHECK(p.max_hp == doctest::Approx(hp0));
  // it does not charge during Mega
  mega_energy_add(*g, 10);
  CHECK(p.mega_energy == doctest::Approx(0.0f));
  for (int i = 0; i < 60 * 31 && p.mega >= 0 && g->state != ST_OVER; ++i) { Input k{}; g->step(&k); if (g->state == ST_LEVELUP) { Input q{}; q.cmd = CMD_CARD; g->step(&q); } }
  CHECK(p.mega < 0);
  CHECK(p.mega_cd > kPkMegaReuse - 3.0f);
  CHECK(p.max_hp == doctest::Approx(hp0));
  // it recharges during the cooldown, but cannot be used until the 200 s are over
  mega_energy_add(*g, 100);
  CHECK(p.mega_energy == doctest::Approx(kPkMegaEnergyMax));
  CHECK_FALSE(mega_ready(p));
  p.mega_cd = 0;
  CHECK(mega_ready(p));
  // a species with no playable Mega never gets one
  std::unique_ptr<Game> h(new Game());
  RunConfig d; d.dex = 25; d.seed = 22; d.pkmsvv_mega = true; d.mega_forms = 7;
  h->start_run(d);
  h->players[0].mega_energy = 100;
  CHECK(h->players[0].mega_pk_slot == -1);
  CHECK_FALSE(mega_ready(h->players[0]));
  // a form that is not unlocked is not playable either
  std::unique_ptr<Game> k(new Game());
  RunConfig f; f.dex = 6; f.seed = 23; f.pkmsvv_mega = true; f.mega_forms = 0;
  k->start_run(f);
  CHECK(k->players[0].mega_pk_slot == -1);
}

TEST_CASE("PKMSVV100 real Co-op: the room carries the Pokemon CS rules and two consoles stay in step") {
  // 1. the room protocol carries what the host decides, and each player's Mega forms
  RunConfig c;
  c.seed = 77; c.judged = 1; c.nplayers = 3;
  c.pkmsvv_mega = true; c.royale = true; c.pkmsvv_region_index = 4; c.pkmsvv_region_gen = 5; c.pkmsvv_total_kills = 1234; c.pkmsvv_upgrade_total = 21;
  c.members[0].dex = 6; c.members[0].mega_forms = 1;
  c.members[1].dex = 530; c.members[1].mega_forms = 1;
  c.members[2].dex = 26; c.members[2].mega_forms = 2;    // (Raichu Y: the second slot)
  uint8_t buf[1024];
  const int n = net::write_config(c, buf, sizeof(buf));
  REQUIRE(n > 0);
  RunConfig d;
  REQUIRE(net::read_config(buf, n, d));
  CHECK(d.pkmsvv_mega);
  CHECK(d.royale);
  CHECK_FALSE(d.rescue);
  CHECK(d.pkmsvv_region_index == 4);
  CHECK(d.pkmsvv_region_gen == 5);
  CHECK(d.pkmsvv_total_kills == 1234);
  CHECK(d.pkmsvv_upgrade_total == 21);
  CHECK(d.members[0].mega_forms == 1);
  CHECK(d.members[1].mega_forms == 1);
  CHECK(d.members[2].mega_forms == 2);
  // a hostile packet cannot ask for royale and rescue together, or for them with one player
  c.rescue = true;
  REQUIRE(net::write_config(c, buf, sizeof(buf)) > 0);
  RunConfig e;
  REQUIRE(net::read_config(buf, net::write_config(c, buf, sizeof(buf)), e));
  CHECK((e.royale ? 1 : 0) + (e.rescue ? 1 : 0) == 1);
  RunConfig solo; solo.nplayers = 1; solo.royale = true;
  RunConfig f;
  const int ns = net::write_config(solo, buf, sizeof(buf));
  REQUIRE(ns > 0);
  REQUIRE(net::read_config(buf, ns, f));
  CHECK_FALSE(f.royale);
  CHECK(net::wire_magic() != (0x50535347u ^ kDataHash));   // not the original game's protocol
  // Tranh Trứng travels in the same trailer; royale / rescue win over it, and a lone player cannot ask for it
  RunConfig eg; eg.seed = 9; eg.judged = 1; eg.nplayers = 4; eg.eggrush = true;
  for (int i = 0; i < 4; ++i) eg.members[i].dex = 25;
  int we = net::write_config(eg, buf, sizeof(buf));
  REQUIRE(we > 0);
  RunConfig er;
  REQUIRE(net::read_config(buf, we, er));
  CHECK(er.eggrush); CHECK_FALSE(er.royale); CHECK_FALSE(er.rescue); CHECK(er.nplayers == 4);
  RunConfig fo = eg; fo.eggrush = false; fo.fossil = true; fo.nplayers = 3;
  we = net::write_config(fo, buf, sizeof(buf));
  REQUIRE(we > 0);
  RunConfig fr;
  REQUIRE(net::read_config(buf, we, fr));
  CHECK(fr.fossil); CHECK_FALSE(fr.eggrush); CHECK_FALSE(fr.royale); CHECK_FALSE(fr.rescue);
  eg.royale = true;
  we = net::write_config(eg, buf, sizeof(buf));
  REQUIRE(we > 0);
  RunConfig er2;
  REQUIRE(net::read_config(buf, we, er2));
  CHECK(er2.royale); CHECK_FALSE(er2.eggrush);
  eg.royale = false; eg.nplayers = 1;
  we = net::write_config(eg, buf, sizeof(buf));
  REQUIRE(we > 0);
  RunConfig er3;
  REQUIRE(net::read_config(buf, we, er3));
  CHECK_FALSE(er3.eggrush);

  // 2. two consoles built from the same room bytes simulate the same match (all four modes, with a Mega in it)
  for (int mode = 0; mode < 6; ++mode) {
    RunConfig h;
    h.seed = 4242u + unsigned(mode); h.judged = 1; h.nplayers = 2; h.pkmsvv_mega = true;
    h.royale = mode == 1; h.rescue = mode == 2; h.eggrush = mode == 3; h.fossil = mode == 4; h.raid = mode == 5;
    h.members[0].dex = 6; h.members[0].mega_forms = 1; h.members[0].immortal = true;
    h.members[1].dex = 25; h.members[1].immortal = true;
    h.dex = 6;
    const int w = net::write_config(h, buf, sizeof(buf));
    REQUIRE(w > 0);
    RunConfig a, b;
    REQUIRE(net::read_config(buf, w, a));
    REQUIRE(net::read_config(buf, w, b));
    std::unique_ptr<Game> g1(new Game()), g2(new Game());
    g1->local = 0; g2->local = 1;
    g1->start_run(a); g2->start_run(b);
    CHECK(g1->players[0].mega_pk_slot == 0);
    CHECK(g2->players[0].mega_pk_slot == 0);
    CHECK(g1->players[1].mega_pk_slot == -1);   // Pikachu has no playable Mega
    bool mega_seen = false;
    for (int i = 0; i < 60 * 40 && g1->state != ST_OVER; ++i) {
      Input in[2];
      const float ang = float(i) * 0.013f;
      in[0].ax = std::cos(ang); in[0].ay = std::sin(ang);
      in[1].ax = std::sin(ang * 0.7f); in[1].ay = -std::cos(ang * 0.7f);
      if (g1->state == ST_LEVELUP) { in[0].cmd = CMD_CARD; in[1].cmd = CMD_CARD; }
      else if (i == 600) { g1->players[0].mega_energy = 100; g2->players[0].mega_energy = 100; }
      else if (i == 660) in[0].cmd = CMD_MEGA;
      g1->step(in); g2->step(in);
      if (g1->players[0].mega >= 0) mega_seen = true;
      if (i % 60 == 59) REQUIRE(g1->state_hash() == g2->state_hash());
    }
    CHECK(g1->state_hash() == g2->state_hash());
    CHECK(mega_seen);
    CHECK(g2->players[0].mega_cd >= 0);
  }
}

TEST_CASE("PKMSVV100 Sky Pillar in the engine: Rayquaza, its Mega and the win") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 9; c.judged = 1; c.arena = true; c.champion = kChampSky; c.champion_qa = true;
  g->start_run(c);
  g->debug_immortal = true;
  auto run = [&](float secs) { for (int i = 0; i < int(secs * 60) && g->state != ST_OVER; ++i) { Input in{}; g->step(&in); if (g->state == ST_LEVELUP) { Input k{}; k.cmd = CMD_CARD; g->step(&k); } } };
  run(0.5f);
  Enemy* e = g->enemy_by_id(g->champ_target);
  REQUIRE(e);
  CHECK(e->dex == 384);
  CHECK(e->max_hp == doctest::Approx(400.0f));
  CHECK(g->champ_stage == CS_FIGHT);
  const float full = e->max_hp;
  e->hp = full * 0.4f;
  run(0.1f);
  CHECK(g->champ_stage == CS_MEGA);
  run(1.3f);
  CHECK(g->champ_mega);
  e = g->enemy_by_id(g->champ_target);
  REQUIRE(e);
  CHECK(e->max_hp == doctest::Approx(full * 2));
  e->hp = 0; e->dead = true;
  run(0.5f);
  CHECK(g->state == ST_OVER);
  CHECK(g->champ_finished);
  CHECK(g->champ_rank == 1);
  std::unique_ptr<Game> h(new Game());
  h->start_run(c);
  h->players[0].dead = true;
  for (int i = 0; i < 120 && h->state != ST_OVER; ++i) { Input in{}; h->step(&in); }
  CHECK(h->state == ST_OVER);
  CHECK(h->champ_rank == 9);
  CHECK_FALSE(h->champ_cup);
}

TEST_CASE("PKMSVV100 Champion Arena: a fall loses the round, a fall in the final ends the cup") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 4; c.judged = 1; c.arena = true; c.champion = 1; c.champion_qa = true;
  g->start_run(c);
  for (int i = 0; i < 30; ++i) { Input in{}; g->step(&in); }
  g->players[0].dead = true;
  for (int i = 0; i < 240 && g->state != ST_OVER; ++i) { Input in{}; g->step(&in); }
  CHECK(g->state == ST_OVER);
  CHECK(g->champ_finished);                  // out in the first round: not a plain "run over"
  CHECK(g->champ_rank >= 5);
}

TEST_CASE("PKMSVV100 Mega: catalog, Arena Points banner, unlock rule and file") {
  CHECK(kMegaForms == 96);
  // every form with its own art can be drawn and used
  int playable = 0;
  std::set<std::string> ord, leg;
  for (int i = 0; i < kMegaForms; ++i) {
    const MegaFormInfo& f = mega_form(i);
    if (!mega_playable(i)) { CHECK_FALSE(f.art); continue; }
    ++playable;
    if (f.stone[0]) (f.story ? leg : ord).insert(f.stone);
  }
  CHECK(playable == 90);
  CHECK(mega_pool_size(false) == int(ord.size()));
  CHECK(mega_pool_size(true) == int(leg.size()));
  CHECK(leg.size() == 9);                                 // (Mega Rayquaza has no stone)
  CHECK(leg.count("Darkranite") == 1);
  CHECK(mega_form_by_key("rayquazamega") >= 0);
  CHECK(mega_form_by_key("nobody") == -1);
  // the rival of a species wears that species' form
  CHECK(kMegas[mega_rival_engine(6)].base == 6);
  CHECK(kMegas[mega_rival_engine(448)].base == 448);
  CHECK(mega_rival_engine(25) == -1);

  // the banner: needs Chapter 7 and 100 points
  MegaLedger l;
  MegaRng rng; rng.s = 12345;
  l.points = 99;
  CHECK_FALSE(mega_can_pull(l, true));
  l.points = 100;
  CHECK_FALSE(mega_can_pull(l, false));                   // Chapter 7 not read
  CHECK_FALSE(mega_pull(l, false, rng).ok);
  CHECK(l.points == 100);
  const MegaPull p1 = mega_pull(l, true, rng);
  REQUIRE(p1.ok);
  CHECK_FALSE(p1.duplicate);
  CHECK(p1.refund == 0);
  CHECK(l.points == 0);
  CHECK(l.pulls == 1);
  CHECK(l.pity == 1);
  CHECK(mega_owns_stone(l, p1.form));
  CHECK(mega_stones_owned(l) == 1);
  // a duplicate refunds 50 points (200 for a legendary stone)
  for (int i = 0; i < kMegaForms; ++i) if (mega_form(i).stone[0] && !mega_form(i).story) l.stone[i] = 1;
  l.points = 100; l.pity = 0;
  const MegaPull p2 = mega_pull(l, true, rng);
  REQUIRE(p2.ok);
  CHECK(p2.duplicate);
  CHECK(p2.refund == 50);
  CHECK(l.points == 50);
  // pity: the 30th roll is a legendary stone
  l.points = 100; l.pity = kMegaLegendPity - 1;
  const MegaPull p3 = mega_pull(l, true, rng);
  REQUIRE(p3.ok);
  CHECK(p3.legendary);
  CHECK(mega_form(p3.form).story);
  CHECK(l.pity == 0);
  // the legendary rate is 1.5%: over many pulls it stays close
  MegaLedger m; MegaRng r2; r2.s = 777;
  int legend = 0;
  for (int i = 0; i < 4000; ++i) { m.points = 100; m.pity = 0; const MegaPull q = mega_pull(m, true, r2); if (q.legendary) ++legend; }
  CHECK(legend > 30);
  CHECK(legend < 100);

  // Arena Points
  MegaLedger a;
  CHECK(mega_grant_tournament(a, 0, 1) == 60);
  CHECK(mega_grant_tournament(a, 0, 1) == 50);
  CHECK(mega_grant_tournament(a, 0, 2) == 30);
  CHECK(mega_grant_tournament(a, 1, 3) == 15);
  CHECK(mega_grant_tournament(a, 2, 1, true) == 50);      // a sealed region: 50 / 25 / 10, and it is not its first title
  CHECK(mega_grant_tournament(a, 2, 2, true) == 25);
  CHECK(mega_grant_tournament(a, 2, 3, true) == 10);
  CHECK(a.trophy_paid[2] == 0);
  CHECK(mega_grant_tournament(a, 1, 4) == 0);
  CHECK(mega_grant_tournament(a, 11, 1) == 0);
  CHECK(mega_grant_champion(a, 0) == 140);
  CHECK(mega_grant_champion(a, 0) == 0);
  CHECK(a.points == 60 + 50 + 30 + 15 + 50 + 25 + 10 + 140);

  // unlock: base owned + stone + Chapters 3 and 7
  MegaLedger u;
  const MegaPicks none;
  const int cx = mega_form_by_key("charizardmegax"), cy = mega_form_by_key("charizardmegay"), aero = mega_form_by_key("aerodactylmega"), ray = mega_form_by_key("rayquazamega");
  CHECK(mega_run_slots(u, 6, true, true, true, false, none) == 0u);
  u.stone[cx] = 1;
  CHECK(mega_run_slots(u, 6, true, true, true, false, none) == 1u);
  CHECK(mega_run_slots(u, 6, true, false, true, false, none) == 0u);     // Chapter 3 not read
  CHECK(mega_run_slots(u, 6, true, true, false, false, none) == 0u);     // Chapter 7 not read
  CHECK(mega_run_slots(u, 6, false, true, true, false, none) == 0u);     // the base Pokemon is not owned
  CHECK(mega_run_slots(u, 142, true, true, true, false, none) == 0u);    // no Aerodactylite
  u.stone[aero] = 1;
  CHECK(mega_run_form(u, 142, true, true, true, false, none) == aero);
  // two forms: the picked one, or the only one that is owned
  MegaPicks y; y.slot[mega_pair(6)] = 1;
  CHECK(mega_run_form(u, 6, true, true, true, false, y) == cx);
  u.stone[cy] = 1;
  CHECK(mega_run_form(u, 6, true, true, true, false, y) == cy);
  CHECK(mega_run_slots(u, 6, true, true, true, false, y) == 2u);
  CHECK(mega_run_form(u, 6, true, true, true, false, none) == cx);
  for (int i = 0; i < kMegaCount; ++i) if (kMegas[i].slot > 0) CHECK(mega_pair(kMegas[i].base) >= 0);
  // Mega Rayquaza has no stone: the victory in Vung Troi stands for it
  CHECK(mega_run_form(u, 384, true, true, true, false, none) == -1);
  CHECK(mega_run_form(u, 384, true, true, true, true, none) == ray);
  // forms with no art stay out
  u.stone[mega_form_by_key("falinksmega")] = 1;
  CHECK(mega_run_form(u, 870, true, true, true, false, none) == -1);
  {
    const std::string pd = fresh_dir();
    CHECK(mega_picks_load(pd.c_str()).slot[0] == 0);
    REQUIRE(mega_picks_save(pd.c_str(), y));
    CHECK(mega_picks_load(pd.c_str()).slot[0] == 1);
    CHECK(mega_picks_load(pd.c_str()).slot[1] == 0);
  }
  // stones that were drawn before their form was playable: counted once each for the 200-point compensation
  MegaLedger w;
  CHECK(mega_legacy_stones(w) == 0);
  w.stone[mega_form_by_key("charizardmegax")] = 1;                       // Charizardite X always worked
  CHECK(mega_legacy_stones(w) == 0);
  w.stone[mega_form_by_key("steelixmega")] = 1;                       // Steelixite did not
  w.stone[0] = 1;                                         // Venusaurite still does not
  CHECK(mega_legacy_stones(w) == 2);

  // file
  const std::string dir = fresh_dir();
  CHECK(mega_load(dir.c_str()).points == 0);
  l.points = 321; l.pity = 7; l.pulls = 9; l.champion_paid[3] = 1; l.trophy_paid[4] = 1; l.seed = 99;
  REQUIRE(mega_save(dir.c_str(), l));
  const MegaLedger back = mega_load(dir.c_str());
  CHECK(back.points == 321);
  CHECK(back.pity == 7);
  CHECK(back.pulls == 9);
  CHECK(back.champion_paid[3] == 1);
  CHECK(back.trophy_paid[4] == 1);
  CHECK(back.seed == 99u);
  for (int i = 0; i < kMegaForms; ++i) CHECK(back.stone[i] == l.stone[i]);
  put(dir + "/mega-v1.dat", "garbage");
  CHECK(mega_load(dir.c_str()).points == 0);
  CHECK_FALSE(mega_save((dir + "/nowhere").c_str(), l));
}

TEST_CASE("PKMSVV100 Arena Solo: AI numbers, shrinking arena, ready team and the unlock rule") {
  CHECK(pkmsvv_arena_factor(0.0f) == doctest::Approx(0.9f));
  CHECK(pkmsvv_arena_factor(1.0f) == doctest::Approx(1.2f));
  for (int i = 0; i <= 20; ++i) CHECK(pkmsvv_arena_rival(25, float(i) / 20.0f) != 25);
  CHECK(pkmsvv_arena_radius(0) == 20.0f);
  CHECK(pkmsvv_arena_radius(149) == 20.0f);
  CHECK(pkmsvv_arena_radius(165) == 19.0f);
  CHECK(pkmsvv_arena_radius(600) == 9.0f);
  ArenaTeam t;
  for (int d = 1; d <= 6; ++d) CHECK(pkmsvv_arena_toggle(t, d));
  CHECK_FALSE(pkmsvv_arena_toggle(t, 7));                    // six at most
  CHECK(pkmsvv_arena_toggle(t, 3));                          // remove: the rest stays packed
  CHECK(pkmsvv_arena_count(t) == 5);
  CHECK(t.dex[2] == 4);
  CHECK(pkmsvv_arena_has(t, 6));
  const std::string dir = fresh_dir();
  CHECK(pkmsvv_arena_count(pkmsvv_arena_load(dir.c_str())) == 0);
  REQUIRE(pkmsvv_arena_save(dir.c_str(), t));
  CHECK(pkmsvv_arena_count(pkmsvv_arena_load(dir.c_str())) == 5);
  put(dir + "/arena-v1.dat", "garbage");
  CHECK(pkmsvv_arena_count(pkmsvv_arena_load(dir.c_str())) == 0);
  StoryState st;
  st.unlocked = 0x7Fu;
  CHECK_FALSE(pkmsvv_story_arena_open(st));
  CHECK(pkmsvv_story_mark_seen(st, 7));
  CHECK_FALSE(pkmsvv_story_arena_open(st));                  // modes still missing
  pkmsvv_story_mp(st, MP_COOP);
  pkmsvv_story_mp(st, MP_ROYALE);
  CHECK(pkmsvv_story_arena_open(st));
}

TEST_CASE("PKMSVV100 Arena Solo in the engine: farm, choose, swap species, duel and finish") {
  auto mk = [](float prep) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 21; c.judged = 1; c.arena = true; c.arena_prep = prep;
    g->start_run(c);
    g->debug_immortal = true;
    return g;
  };
  auto run = [](Game& g, float secs) { for (int i = 0; i < int(secs * 60) && g.state != ST_OVER; ++i) { Input in{}; g.step(&in); if (g.state == ST_LEVELUP) { Input c{}; c.cmd = CMD_CARD; g.step(&c); } } };
  auto g = mk(35);
  Player& p = g->players[0];
  const float xp0 = p.xp_mul;
  run(*g, 1);
  CHECK(p.xp_mul == doctest::Approx(xp0 * 2));
  run(*g, 6);
  CHECK(g->arena_stage == AR_WARN);
  run(*g, 20);                                              // 27 s: 35 - 10 passed
  CHECK(g->arena_stage == AR_SELECT);
  CHECK(p.xp_mul == doctest::Approx(xp0));
  CHECK(g->enemies.n == 0);
  p.max_hp += 200; p.base_atk *= 1.5f;                      // what the farm gave you
  const float hp0 = p.max_hp, mon0 = p.mon->hp;
  arena_choose(*g, 6, false);                               // Charizard for the duel
  run(*g, 10.5f);
  CHECK(g->arena_stage == AR_INTRO);
  CHECK(p.dex == 6);
  CHECK(p.max_hp == doctest::Approx(p.mon->hp + hp0 - mon0));   // the new species plus everything you trained
  CHECK(p.hp == p.max_hp);
  run(*g, 3.2f);
  CHECK(g->arena_stage == AR_FIGHT);
  CHECK(g->arena_rival != 6);
  Enemy* e = g->enemy_by_id(g->arena_target);
  REQUIRE(e);
  CHECK(e->max_hp >= std::floor(p.max_hp * 0.9f));            // never weaker than 90% of you, at most 32 times your HP
  CHECK(e->max_hp <= p.max_hp * 32 + 1);
  CHECK(g->duel.on);
  CHECK(g->duel.nkit >= 3);
  e->hp = 0; e->dead = true;                                // the rival falls
  run(*g, 1);
  CHECK(g->state == ST_OVER);
  CHECK(g->arena_stage == AR_DONE);
  CHECK(g->arena_won);
  auto h = mk(35);                                          // time limit: the higher HP fraction wins
  run(*h, 38.4f);                                           // 25 s farm, 10 s choosing, 3 s intro
  REQUIRE(h->arena_stage == AR_FIGHT);
  Enemy* r = h->enemy_by_id(h->arena_target);
  REQUIRE(r);
  r->max_hp = 100000; r->hp = 20000;                        // alive at the limit, with 20% left
  h->arena_t = kArenaDuel - 0.1f;
  run(*h, 1);
  CHECK(h->state == ST_OVER);
  CHECK(h->arena_won);
}

TEST_CASE("PKMSVV100 Champion Arena in the engine: farm, duel, rounds, third place, Mega and the finish") {
  auto mk = []() {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 21; c.judged = 1; c.arena = true; c.champion = 1; c.champion_qa = true;   // Kanto, short clocks
    g->start_run(c);
    g->debug_immortal = true;
    return g;
  };
  auto run = [](Game& g, float secs) { for (int i = 0; i < int(secs * 60) && g.state != ST_OVER; ++i) { Input in{}; g.step(&in); if (g.state == ST_LEVELUP) { Input c{}; c.cmd = CMD_CARD; g.step(&c); } if (g.state == ST_CHOICE) { g.players[0].choice = CH_NONE; g.state = ST_PLAYING; } } };
  auto to_fight = [&](Game& g) { for (int i = 0; i < 60 * 60 && g.champ_stage != CS_FIGHT && g.state != ST_OVER; ++i) { Input in{}; g.step(&in); if (g.state == ST_LEVELUP) { Input c{}; c.cmd = CMD_CARD; g.step(&c); } if (g.state == ST_CHOICE) { g.players[0].choice = CH_NONE; g.state = ST_PLAYING; } } };   // (a choice, an evolution say, waits for you)
  auto fell = [&](Game& g) { Enemy* e = g.enemy_by_id(g.champ_target); REQUIRE(e); e->hp = 0; e->dead = true; run(g, 0.5f); };
  auto g = mk();
  Player& p = g->players[0];
  const float xp0 = p.xp_mul, hp0 = p.max_hp;
  run(*g, 1);
  CHECK(g->champ_stage == CS_PREP);
  CHECK(g->champ_len == doctest::Approx(8.0f));
  CHECK(p.xp_mul == doctest::Approx(xp0 * 2));                // farm: EXP x2
  CHECK(g->champ_b.n == 16);
  run(*g, 7.4f);
  CHECK(g->champ_stage == CS_COUNT);
  CHECK(p.max_hp == doctest::Approx(hp0));                    // Web: the build you trained goes into the duel
  CHECK(p.xp_mul == doctest::Approx(xp0));
  run(*g, 3.2f);
  CHECK(g->champ_stage == CS_FIGHT);
  Enemy* e = g->enemy_by_id(g->champ_target);
  REQUIRE(e);
  CHECK(e->max_hp >= std::floor(hp0 * 0.9f));
  CHECK(e->max_hp <= hp0 * 42 + 1);
  CHECK((g->duel.nhelp == 1 || g->duel.nhelp == 2));          // the opener brings one or two support Pokemon
  fell(*g);
  CHECK(g->champ_stage == CS_PREP);
  CHECK(g->champ_b.round == 1);
  CHECK(g->champ_b.n == 8);
  CHECK(p.max_hp == doctest::Approx(hp0));                    // your own stats are back for the farm
  CHECK(p.xp_mul == doctest::Approx(xp0 * 2));
  CHECK(g->state != ST_OVER);
  to_fight(*g); fell(*g);
  CHECK(g->champ_b.round == 2);
  to_fight(*g); fell(*g);
  CHECK(g->champ_b.round == 3);                               // the final
  to_fight(*g);
  e = g->enemy_by_id(g->champ_target);
  REQUIRE(e);
  CHECK(e->dex == 6);                                         // Kanto's Champion
  const float full = e->max_hp;
  e->hp = full * 0.4f;                                        // below half: the transition starts
  run(*g, 0.1f);
  CHECK(g->champ_stage == CS_MEGA);
  CHECK(p.invuln > 0);
  for (int k = 0; k < 80 && g->champ_stage != CS_FIGHT; ++k) run(*g, 1.0f / 60);   // (up to the first instant of the new fight, before anybody strikes)
  CHECK(g->champ_stage == CS_FIGHT);
  CHECK(g->champ_mega);
  e = g->enemy_by_id(g->champ_target);
  REQUIRE(e);
  CHECK(e->max_hp == doctest::Approx(full * 2));
  CHECK(e->hp == doctest::Approx(full * 2));
  fell(*g);
  CHECK(g->state == ST_OVER);
  CHECK(g->champ_finished);
  CHECK(g->champ_rank == 1);
  CHECK(g->champ_cup);

  auto h = mk();                                              // out in the first round: the time limit goes to the higher HP
  to_fight(*h);
  Enemy* r = h->enemy_by_id(h->champ_target);
  REQUIRE(r);
  r->hp = r->max_hp;
  h->players[0].hp = h->players[0].max_hp * 0.5f;
  h->champ_t = h->champ_len - 0.05f;
  run(*h, 0.5f);
  CHECK(h->state == ST_OVER);
  CHECK(h->champ_rank == 9);
  CHECK_FALSE(h->champ_cup);

  auto k = mk();                                              // a semi final loss plays for third place
  to_fight(*k); fell(*k);
  to_fight(*k); fell(*k);
  REQUIRE(k->champ_b.round == 2);
  to_fight(*k);
  r = k->enemy_by_id(k->champ_target);
  REQUIRE(r);
  r->hp = r->max_hp;
  k->players[0].hp = k->players[0].max_hp * 0.5f;
  k->champ_t = k->champ_len - 0.05f;
  run(*k, 0.5f);
  CHECK(k->state != ST_OVER);
  CHECK(k->champ_b.round == 4);
  CHECK(k->champ_stage == CS_PREP);
  to_fight(*k); fell(*k);
  CHECK(k->state == ST_OVER);
  CHECK(k->champ_rank == 3);
}

TEST_CASE("PKMSVV100 support eggs: odds, bond, hatch clock and the bond file") {
  SupportBond b;
  CHECK(pkmsvv_support_roll(b, 0.0f) == 8);            // Ditto 8%
  CHECK(pkmsvv_support_roll(b, 0.079f) == 8);
  CHECK(pkmsvv_support_roll(b, 0.09f) == 9);           // Mew 4%
  CHECK(pkmsvv_support_roll(b, 0.13f) == 16);          // Jirachi 4%
  CHECK(pkmsvv_support_roll(b, 0.17f) == 0);
  CHECK(pkmsvv_support_roll(b, 0.9999f) == 15);        // Munchlax, the last ordinary one
  CHECK(pkmsvv_support_def(10).dex == 298);
  CHECK(pkmsvv_support_def(16).dex == 385);
  CHECK(pkmsvv_support_def(0).dex == 172);
  CHECK(pkmsvv_support_def(9).dex == 151);
  CHECK(pkmsvv_support_multiplier(b, 0) == doctest::Approx(1.0f));
  CHECK(pkmsvv_support_cooldown(b, 0, false) == doctest::Approx(10.0f));
  CHECK(pkmsvv_support_cooldown(b, 0, true) == doctest::Approx(10.0f * 2 / 3));
  b.hatched[0] = 100;
  CHECK(pkmsvv_support_multiplier(b, 0) == doctest::Approx(1.6f));
  CHECK(pkmsvv_support_cooldown(b, 0, false) == doctest::Approx(5.5f));
  CHECK(pkmsvv_support_shiny_chance(b, 0) == doctest::Approx(0.03f));
  CHECK(pkmsvv_support_hatch_left(0, 0, 0) == doctest::Approx(24.0f));
  CHECK(pkmsvv_support_hatch_left(5, 100, 0) == doctest::Approx(32.0f / 3.0f - 5));   // the floor
  CHECK(pkmsvv_support_hatch_left(30, 0, 3) == 0.0f);
  const std::string dir = fresh_dir();
  CHECK(pkmsvv_support_load(dir.c_str()).hatched[0] == 0);
  REQUIRE(pkmsvv_support_save(dir.c_str(), b));
  CHECK(pkmsvv_support_load(dir.c_str()).hatched[0] == 100);
  put(dir + "/support-v1.dat", "garbage");
  CHECK(pkmsvv_support_load(dir.c_str()).hatched[0] == 0);
}

TEST_CASE("PKMSVV100 support eggs in the engine: nest, egg, hatch, help and fainting") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 9; c.judged = 1; c.support = true;
  g->start_run(c);
  g->debug_immortal = true;
  Player& p = g->players[0];
  auto run = [&](float secs) {
    for (int i = 0; i < int(secs * 60) && g->state != ST_OVER; ++i) {
      Input in{}; g->step(&in);
      if (g->state == ST_LEVELUP) { Input card{}; card.cmd = CMD_CARD; g->step(&card); }
    }
  };
  run(50);
  CHECK_FALSE(g->nest_on);
  run(7);
  REQUIRE(g->nest_on);
  const float dx = g->nest_x - p.x, dy = g->nest_y - p.y;
  CHECK(std::sqrt(dx * dx + dy * dy) > 900.0f);          // off screen
  g->nest_x = p.x; g->nest_y = p.y;                      // walk onto it
  run(2.5f);
  CHECK_FALSE(g->nest_on);
  REQUIRE(g->sup[0].used);
  CHECK_FALSE(g->sup[0].hatched);
  run(35);
  REQUIRE(g->sup[0].hatched);
  CHECK(g->sup[0].max_hp > 0);
  CHECK(g->sup[0].scale >= 0.5f);
  CHECK(g->sup_new[g->sup[0].kind] == 1);
  // Heal helper: tops you up.
  g->sup[0].kind = 4; g->sup[0].cd = 0; g->sup[0].hp = g->sup[0].max_hp;
  p.hp = p.max_hp * 0.5f; p.invuln = 5;
  const float before = p.hp;
  run(0.1f);
  CHECK(p.hp > before);
  // Shield soaks damage before HP.
  p.sup_shield = 1000; p.invuln = 0;
  const float hp0 = p.hp;
  player_hurt(*g, p, 20.0f);
  CHECK(p.hp == doctest::Approx(hp0));
  CHECK(p.sup_shield < 1000.0f);
  // A fainted helper frees the slot and a new nest is scheduled later.
  g->sup[0].hp = 0; g->sup[0].hit_cd = 0;
  run(0.1f);
  CHECK_FALSE(g->sup[0].used);
  CHECK(g->nest_at > float(g->time) + 15.0f);
  // Off by default: tests, QA and group runs never see nests.
  std::unique_ptr<Game> off(new Game());
  RunConfig c2; c2.dex = 25; c2.seed = 9; c2.judged = 1;
  off->start_run(c2);
  off->debug_immortal = true;
  for (int i = 0; i < 60 * 60; ++i) { Input in{}; off->step(&in); if (off->state == ST_LEVELUP) { Input card{}; card.cmd = CMD_CARD; off->step(&card); } }
  CHECK_FALSE(off->nest_on);
}

TEST_CASE("PKMSVV100 update notice: tags, only releases with a 3DS file, and bad answers") {
  CHECK(pkmsvv_release_serial("pkmsvv-beta-3000023-15d5824d25a4") == 3000023L);
  CHECK(pkmsvv_release_serial("v3.0.1") == 3000001L);
  CHECK(pkmsvv_release_serial("v2.10.4") == 2010004L);
  CHECK(pkmsvv_release_serial("pkmsvv-beta-x") == 0L);
  CHECK(pkmsvv_release_serial("pkmsvv-pippi-follow-coop-qa-20261115") == 0L);
  CHECK(pkmsvv_release_serial("v3.0") == 0L);
  char b[48];
  pkmsvv_release_label(3000023L, b, sizeof(b));
  CHECK(std::string(b) == "3.0.0 (build 23)");
  pkmsvv_release_label(4002003L, b, sizeof(b));
  CHECK(std::string(b) == "4.2.3");
  const std::string json =
      R"([{"tag_name":"pkmsvv-beta-3000099-a","assets":[{"name":"PKMSVV-3.0.0-Android.apk"}]},)"
      R"({"tag_name":"pkmsvv-beta-3000050-b","draft":true,"assets":[{"name":"PKMSVV-3DS.cia"}]},)"
      R"({"tag_name":"pkmsvv-beta-3000023-c","assets":[{"name":"PKMSVV-3DS-3.0.0.CIA"}]},)"
      R"({"tag_name":"pkmsvv-beta-3000010-d","assets":[{"name":"PKMSVV-3DS-3.0.0.3dsx"}]}])";
  PkUpdateInfo i;
  REQUIRE(pkmsvv_release_pick(json.data(), json.size(), 3000000L, i));
  CHECK(i.newer);
  CHECK(i.serial == 3000023L);          // the PC-only and the draft releases do not count
  CHECK(std::string(i.url) == "https://github.com/votrivalley/PKMSVV/releases/tag/pkmsvv-beta-3000023-c");
  REQUIRE(pkmsvv_release_pick(json.data(), json.size(), 3000023L, i));
  CHECK_FALSE(i.newer);                  // same build: nothing to say
  const std::string none = R"([{"tag_name":"pkmsvv-beta-3000099-a","assets":[]}])";
  REQUIRE(pkmsvv_release_pick(none.data(), none.size(), 3000000L, i));
  CHECK_FALSE(i.newer);
  const std::string error = R"({"message":"API rate limit exceeded"})";
  CHECK_FALSE(pkmsvv_release_pick(error.data(), error.size(), 3000000L, i));
  CHECK_FALSE(pkmsvv_release_pick("<html>", 6, 3000000L, i));
  CHECK_FALSE(pkmsvv_release_pick(nullptr, 0, 3000000L, i));
}

TEST_CASE("PKMSVV100 self-update: only this repository's file with a published SHA-256, and title versions") {
  const std::string hash = "sha256:" + std::string(62, 'a') + "0f";
  const std::string good = "https://github.com/votrivalley/PKMSVV/releases/download/t/PKMSVV-3DS.cia";
  auto rel = [&](const std::string& url, const std::string& digest) {
    return std::string(R"([{"tag_name":"pkmsvv-beta-3000023-c","assets":[{"name":"PKMSVV-3DS.cia","size":5000000,"browser_download_url":")") +
           url + R"(","digest":")" + digest + R"("}]}])";
  };
  PkUpdateInfo i;
  std::string j = rel(good, hash);
  REQUIRE(pkmsvv_release_pick(j.data(), j.size(), 3000000L, i));
  CHECK(i.newer);
  REQUIRE(i.cia.ok);
  CHECK(std::string(i.cia.url) == good);
  CHECK(i.cia.size == 5000000u);
  CHECK(i.cia.sha256[0] == 0xaa);
  CHECK(i.cia.sha256[31] == 0x0f);
  CHECK_FALSE(i.x3dsx.ok);
  j = rel(good, "");                                    // no hash published
  REQUIRE(pkmsvv_release_pick(j.data(), j.size(), 3000000L, i));
  CHECK(i.newer);
  CHECK_FALSE(i.cia.ok);
  j = rel("https://evil.example/PKMSVV-3DS.cia", hash);  // not this repository
  REQUIRE(pkmsvv_release_pick(j.data(), j.size(), 3000000L, i));
  CHECK_FALSE(i.cia.ok);
  j = rel(good, "sha256:" + std::string(64, 'z'));
  REQUIRE(pkmsvv_release_pick(j.data(), j.size(), 3000000L, i));
  CHECK_FALSE(i.cia.ok);
  CHECK(pkmsvv_title_version(3000000L) == 1024u);
  CHECK(pkmsvv_title_version(3000023L) == 1047u);
  CHECK(pkmsvv_title_version(4002003L) == 9475u);        // release_serial.py says the same (test_port_pack.py)
  // Every release number that fits, in order: always a higher version than the one before.
  unsigned last = 0;
  bool rising = true;
  for (long x = 3; x <= 9; ++x) for (long y = 0; y <= 63; ++y) for (long z = 0; z <= 127; ++z) {
    const unsigned v = pkmsvv_title_version(x * 1000000 + y * 1000 + z);
    rising = rising && v > last && v <= 65535u;
    last = v;
  }
  CHECK(rising);
  CHECK(pkmsvv_title_version(2999999L) == 0u);
  CHECK(pkmsvv_title_version(3064000L) == 0u);
  CHECK(pkmsvv_title_version(4002128L) == 0u);
  // The real tag of a 4.x beta reaches a console that runs a hand build.
  const std::string four = R"([{"tag_name":"pkmsvv-beta-4002003-df9369a47ecb","assets":[{"name":"PKMSVV-3DS-pkmsvv-beta-4002003-df9369a47ecb.cia","size":52356032,"browser_download_url":")" + good + R"(","digest":")" + hash + R"("}]}])";
  REQUIRE(pkmsvv_release_pick(four.data(), four.size(), 3000000L, i));
  CHECK(i.newer);
  CHECK(i.cia.ok);
  CHECK(i.serial == 4002003L);
}

TEST_CASE("PKMSVV100 self-update: the 4.3.0 release reaches a console on 4.2.3, and not one that already has it") {
  const std::string url = "https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-4003000-0123456789ab/PKMSVV-3DS-pkmsvv-beta-4003000-0123456789ab.cia";
  const std::string json = R"([{"tag_name":"pkmsvv-beta-4003000-0123456789ab","assets":[{"name":"PKMSVV-3DS-pkmsvv-beta-4003000-0123456789ab.cia","size":52356032,"browser_download_url":")" +
      url + R"(","digest":"sha256:)" + std::string(64, 'a') + R"("}]}])";
  PkUpdateInfo i;
  REQUIRE(pkmsvv_release_pick(json.data(), json.size(), 4002003L, i));
  CHECK(i.newer);
  CHECK(i.cia.ok);
  CHECK(i.serial == 4003000L);
  CHECK(pkmsvv_title_version(4003000L) == 9600u);
  CHECK(pkmsvv_title_version(4003000L) > pkmsvv_title_version(4002003L));
  PkUpdateInfo same;
  pkmsvv_release_pick(json.data(), json.size(), 4003000L, same);
  CHECK_FALSE(same.newer);
  CHECK(PKMSVV_RELEASE_SERIAL == 4003000L);
}

TEST_CASE("PKMSVV100 self-update: SHA-256 matches the published test vectors, in any chunking") {
  auto hex = [](PkSha256& h) {
    uint8_t d[32];
    h.done(d);
    std::string s;
    static const char* const H = "0123456789abcdef";
    for (uint8_t b : d) { s += H[b >> 4]; s += H[b & 15]; }
    return s;
  };
  PkSha256 e;
  CHECK(hex(e) == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  PkSha256 a;
  a.add("abc", 3);
  CHECK(hex(a) == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const std::string msg = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
  PkSha256 b;
  for (char c : msg) b.add(&c, 1);
  CHECK(hex(b) == "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  PkSha256 m;
  const std::string chunk(1000, 'a');
  for (int i = 0; i < 1000; ++i) m.add(chunk.data(), chunk.size());
  CHECK(hex(m) == "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0");
}

TEST_CASE("PKMSVV100 Pippi: bond steps, training points and gates, cast numbers, and the file") {
  CHECK(pippi_rank(0) == 1);
  CHECK(pippi_rank(1) == 1);
  CHECK(pippi_rank(2) == 2);
  CHECK(pippi_rank(53) == 9);
  CHECK(pippi_rank(54) == 10);
  CHECK(pippi_rank(99999) == 10);
  CHECK(pippi_rank_to(1) == 2);
  CHECK(pippi_rank_to(10) == 0);
  PippiState s;
  CHECK(pippi_points(s) == 0);
  CHECK(pippi_train(s, PT_HEAL) == PTR_POINTS);          // rank 1 has no point yet
  s.xp = 2;                                              // rank 2: one point; heal gate 1, buff gate 2
  CHECK(pippi_points(s) == 1);
  CHECK(pippi_train(s, PT_SLOW) == PTR_LOCKED);          // slow needs bond 3
  CHECK(pippi_train(s, PT_SHIELD) == PTR_LOCKED);        // shield needs bond 7
  CHECK(pippi_train(s, PT_COUSIN) == PTR_LOCKED);        // cousin needs bond 4
  CHECK(pippi_train(s, 9) == PTR_INVALID);
  CHECK(pippi_train(s, PT_BUFF) == PTR_OK);
  CHECK(pippi_points(s) == 0);
  CHECK(pippi_train(s, PT_HEAL) == PTR_POINTS);
  s.xp = 54;                                             // rank 10: nine points in all
  CHECK(pippi_points(s) == 8);
  for (int i = 0; i < 3; ++i) CHECK(pippi_train(s, PT_HEAL) == PTR_OK);
  CHECK(pippi_train(s, PT_HEAL) == PTR_MAX);             // three levels at most
  // Web numbers.
  CHECK(pippi_heal_gain(100, 1, 0) == doctest::Approx(13.1f));
  CHECK(pippi_heal_gain(100, 10, 3) == doctest::Approx(29.0f));
  CHECK(pippi_heal_period(1) == doctest::Approx(30.4f));
  CHECK(pippi_heal_period(10) == doctest::Approx(25.0f));
  CHECK(pippi_buff_factor(2, 0) == doctest::Approx(1.10f));
  CHECK(pippi_buff_factor(10, 3) == doctest::Approx(1.08f + 0.09f + 0.045f));
  CHECK(pippi_slow_factor(false, 0) == doctest::Approx(0.65f));
  CHECK(pippi_slow_factor(false, 3) == doctest::Approx(0.53f));
  CHECK(pippi_slow_factor(true, 3) == doctest::Approx(0.69f));
  CHECK(pippi_haste_mul(3) == doctest::Approx(1.25f));
  CHECK(pippi_effect_secs(10, 3) == doctest::Approx(4.75f));
  CHECK(pippi_effect_secs(10, 3) <= 5.0f);
  CHECK(pippi_shield_secs(3) == doctest::Approx(2.85f));
  CHECK(pippi_cousin_chance(0) == 0.0f);
  CHECK(pippi_cousin_chance(2) == doctest::Approx(0.06f));
  CHECK(pippi_cousin_limit(3) == 16);
  for (int ev = 0; ev < PL_COUNT; ++ev) {
    const char* const* ln = nullptr;
    CHECK(pippi_lines(ev, &ln) >= 2);
    CHECK(ln != nullptr);
  }
  // The file.
  const std::string dir = fresh_dir();
  CHECK(pippi_load(dir.c_str()).xp == 0);
  REQUIRE(pippi_save(dir.c_str(), s));
  const PippiState b = pippi_load(dir.c_str());
  CHECK(b.xp == 54);
  CHECK(b.train[PT_HEAL] == 3);
  put(dir + "/pippi-v1.dat", "garbage");
  CHECK(pippi_load(dir.c_str()).xp == 0);
  // A file edited by hand cannot spend more points than the bond gives.
  put(dir + "/pippi-v1.dat", "PKMSVV_PIPPI_V1\nXP=2\nT=3,3,3,3,3\n");
  const PippiState c = pippi_load(dir.c_str());
  CHECK(c.xp == 2);
  int spent = 0;
  for (int i = 0; i < kPippiTrainKinds; ++i) spent += c.train[i];
  CHECK(spent <= 1);
}

TEST_CASE("PKMSVV100 Pippi in the engine: heal, buff, slow, XP marks and the one revive") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 11; c.judged = 1; c.pippi = true;
  c.pippi_state.xp = 54;
  g->start_run(c);
  Player& p = g->players[0];
  auto run = [&](float secs) {
    for (int i = 0; i < int(secs * 60) && g->state != ST_OVER; ++i) {
      Input in{}; g->step(&in);
      if (g->state == ST_LEVELUP) { Input card{}; card.cmd = CMD_CARD; g->step(&card); }
    }
  };
  p.invuln = 1000;
  run(2);
  p.hp = p.max_hp * 0.3f;
  const float low = p.hp;
  run(7);                                                // her first heal is at 8 s
  CHECK(p.hp > low + 1.0f);
  CHECK(g->pip.n_moments >= 1);
  run(6);                                                // buff at 12 s: your damage is up for 8 s
  CHECK(p.sup_atk_t[0] > 0);
  CHECK(p.sup_atk[0] == doctest::Approx(pippi_buff_factor(10, 0) - 1.0f));
  // XP: +1 at 2:00 (the first heal and assist already gave their points; three at most).
  const int xp0 = g->cfg.pippi_state.xp;
  CHECK(xp0 > 54);
  CHECK(g->pip.dirty);
  // The revive: one lethal hit leaves 40% and Pippi sleeps; a second lethal hit ends the run.
  p.invuln = 0;
  p.hp = 1;
  player_hurt(*g, p, 5000.0f);
  CHECK_FALSE(p.dead);
  CHECK(g->pip.revived);
  CHECK(p.hp == doctest::Approx(p.max_hp * 0.4f));
  CHECK(float(g->time) < g->pip.sleep_until);
  p.invuln = 0;
  p.hp = 1;
  player_hurt(*g, p, 5000.0f);
  CHECK(p.hp <= 0);
  // Off by default: tests, QA and group runs never see Pippi.
  std::unique_ptr<Game> off(new Game());
  RunConfig c2; c2.dex = 25; c2.seed = 11; c2.judged = 1;
  off->start_run(c2);
  off->debug_immortal = true;
  off->players[0].hp = off->players[0].max_hp * 0.2f;
  for (int i = 0; i < 12 * 60; ++i) { Input in{}; off->step(&in); if (off->state == ST_LEVELUP) { Input card{}; card.cmd = CMD_CARD; off->step(&card); } }
  CHECK(off->pip.n_moments == 0);
  CHECK(off->pip.say_ev == -1);
}

TEST_CASE("PKMSVV100 Champion Arena (stage 1): tables, unlocks, bracket, ranks, rewards and the ledger file") {
  // Tables of the Web.
  CHECK(std::string(champ_region_name(0)) == "Kanto");
  CHECK(std::string(champ_region_name(9)) == "Tháp Thiên Không");
  CHECK(champ_region_dex(9) == 149);
  CHECK(champ_map_effect(7).atk == doctest::Approx(1.10f));
  CHECK(champ_map_effect(2).ground_only);
  CHECK_FALSE(champ_map_effect(1).ground_only);
  CHECK(champ_balance(9).hp == doctest::Approx(1.15f));
  CHECK(champ_balance(9).tempo == doctest::Approx(0.84f));
  float lo = 0, hi = 0;
  champ_round_range(3, &lo, &hi);
  CHECK(lo == doctest::Approx(1.10f));
  CHECK(hi == doctest::Approx(1.25f));
  CHECK(champ_round_ratio(0, 0.0f) == doctest::Approx(0.90f));
  CHECK(champ_round_ratio(0, 1.0f) == doctest::Approx(1.10f));
  CHECK(champ_round_ratio(0, 9.0f) == doctest::Approx(1.10f));   // clamped
  CHECK(std::string(champ_round_name(3)) == "Chung kết");
  CHECK(champ_champion(0).dex == 6);
  CHECK_FALSE(champ_champion(0).temporary);
  CHECK(champ_champion(1).dex == 248);
  CHECK(champ_champion(1).temporary);
  CHECK(champ_champion(4).dex == 530);
  const int sizes[kChampRegions] = {13, 13, 12, 15, 16, 14, 15, 15, 15, 12};
  for (int r = 0; r < kChampRegions; ++r) {
    const int* pool = nullptr;
    CHECK(champ_pool(r, &pool) == sizes[r]);
  }
  CHECK(champ_prep_secs(0) == 300.0f);
  CHECK(champ_prep_secs(1) == 120.0f);
  CHECK(champ_preview_secs(0) == 60.0f);
  CHECK(champ_fight_secs(2) == 120.0f);
  CHECK(champ_fight_secs(3) == 180.0f);
  CHECK(champ_mega_speed(0) == doctest::Approx(1.16f));
  CHECK(champ_mega_speed(9) == doctest::Approx(1.32f));

  // Unlocks: region 0, a held seal, or every earlier seal.
  ChampLedger l;
  CHECK(champ_region_unlocked(l, 0));
  CHECK_FALSE(champ_region_unlocked(l, 1));
  CHECK(champ_next_story_region(l) == 0);
  l.seal[0] = 1;
  CHECK(champ_region_unlocked(l, 1));
  CHECK_FALSE(champ_region_unlocked(l, 2));
  CHECK(champ_next_story_region(l) == 1);
  CHECK_FALSE(champ_region_unlocked(l, 10));
  CHECK_FALSE(champ_region_unlocked(l, -1));
  CHECK_FALSE(champ_story_completed(l));
  for (int i = 0; i < kChampRegions; ++i) l.seal[i] = 1;
  CHECK(champ_story_completed(l));
  CHECK(champ_seal_count(l) == 10);

  // Bracket: 16 seats, one player, species from the pool, deterministic.
  ChampRng rng;
  rng.s = 12345u;
  ChampBracket b;
  champ_bracket_make(b, rng, 3, false, 25);
  CHECK(b.n == 16);
  int you = 0, elite = 0;
  bool seen[16] = {};
  const int* pool = nullptr;
  const int np = champ_pool(3, &pool);
  for (int i = 0; i < 16; ++i) {
    if (b.seat[i].id == 0) { ++you; CHECK(b.seat[i].dex == 25); CHECK(b.seat[i].tier == CT_HUMAN); }
    else {
      bool in_pool = false;
      for (int k = 0; k < np; ++k) in_pool = in_pool || pool[k] == b.seat[i].dex;
      CHECK(in_pool);
      if (b.seat[i].tier == CT_ELITE) ++elite;
    }
    REQUIRE(b.seat[i].id >= 0);
    REQUIRE(b.seat[i].id < 16);
    CHECK_FALSE(seen[b.seat[i].id]);
    seen[b.seat[i].id] = true;
  }
  CHECK(you == 1);
  CHECK(elite >= 3);
  ChampBracket b2;
  ChampRng rng2;
  rng2.s = 12345u;
  champ_bracket_make(b2, rng2, 3, false, 25);
  for (int i = 0; i < 16; ++i) { CHECK(b.seat[i].id == b2.seat[i].id); CHECK(b.seat[i].dex == b2.seat[i].dex); }
  ChampRng rng3;
  rng3.s = 777u;
  ChampBracket lg;
  champ_bracket_make(lg, rng3, 3, true, 25);
  int lg_elite = 0;
  for (int i = 0; i < 16; ++i) lg_elite += lg.seat[i].tier == CT_ELITE ? 1 : 0;
  CHECK(lg_elite == 15);                                   // the post-game league: every AI is elite

  // Playing through: win every round.
  ChampBracket w = b;
  CHECK(champ_player_opponent(w).id > 0);
  champ_bracket_advance(w, rng, true);
  CHECK(w.n == 8);
  CHECK(w.round == 1);
  champ_bracket_advance(w, rng, true);
  CHECK(w.n == 4);
  champ_bracket_advance(w, rng, true);
  CHECK(w.n == 2);
  CHECK(w.round == 3);
  CHECK(w.n_semi == 2);
  const ChampSeat fin = champ_next_opponent(w, 3);          // the Champion of the region, elite
  CHECK(fin.dex == champ_champion(3).dex);
  CHECK(fin.tier == CT_ELITE);
  // A semi final loss plays the third-place match against the other semi final loser.
  ChampBracket s = b;
  champ_bracket_advance(s, rng, true);
  champ_bracket_advance(s, rng, true);
  champ_bracket_advance(s, rng, false);
  CHECK(s.round == 4);
  CHECK(s.n_semi == 2);
  const ChampSeat third = champ_next_opponent(s, 3);
  CHECK(third.id > 0);
  CHECK((third.id == s.semi_loser[0].id || third.id == s.semi_loser[1].id));
  // AI odds: an elite beats a novice more often than not.
  ChampRng r4;
  r4.s = 99u;
  int elite_wins = 0;
  const ChampSeat e{1, 6, CT_ELITE}, n{2, 6, CT_NOVICE};
  for (int i = 0; i < 2000; ++i) elite_wins += champ_ai_beats(e, n, r4) ? 1 : 0;
  CHECK(elite_wins > 1200);
  CHECK(elite_wins < 1500);                                   // .68 / (.68 + .35) = .66
  CHECK(champ_rank_on_loss(0) == 9);
  CHECK(champ_rank_on_loss(1) == 5);
  CHECK(champ_rank_on_loss(3) == 2);
  CHECK(champ_rank_on_loss(4) == 4);
  CHECK(champ_rank_on_third_place(true) == 3);
  CHECK(champ_rank_on_third_place(false) == 4);

  // Rewards: each better rank pays once; sealed regions and the league pay nothing.
  ChampLedger g;
  ChampSettle a = champ_settle(g, 2, 3, false, false);
  CHECK(a.paid);
  CHECK(a.tickets == 3);
  CHECK(a.coins == 200);
  CHECK_FALSE(a.new_cup);
  a = champ_settle(g, 2, 3, false, false);                   // the same rank again
  CHECK_FALSE(a.paid);
  CHECK(a.coins == 0);
  a = champ_settle(g, 2, 1, true, false);                    // better: only the ticket difference
  CHECK(a.tickets == 7);
  CHECK(a.coins == 500);
  CHECK(a.new_cup);
  CHECK(g.trophy[2] == 1);
  CHECK(champ_settle(g, 2, 1, true, false).coins == 0);
  CHECK(champ_settle(g, 5, 1, true, true).coins == 0);        // league
  CHECK(g.trophy[5] == 0);
  CHECK(champ_settle(g, 6, 9, false, false).coins == 120);    // even a first-round exit pays coins once
  CHECK(champ_settle(g, 6, 9, false, false).coins == 0);
  CHECK_FALSE(champ_claim_seal(g, 4, true));                  // no cup, no seal
  CHECK_FALSE(champ_claim_seal(g, 2, false));                 // only the Crown Journey mints seals
  CHECK(champ_claim_seal(g, 2, true));
  CHECK_FALSE(champ_claim_seal(g, 2, true));                  // once per region
  CHECK(champ_settle(g, 2, 1, true, false).coins == 0);       // sealed: no replay pay
  for (int i = 0; i < 80; ++i) champ_history_add(g, i % 10, 25, 1);
  CHECK(g.hist_n == kChampHistory);

  // The ledger file.
  const std::string dir = fresh_dir();
  CHECK(champ_load(dir.c_str()).hist_n == 0);
  REQUIRE(champ_save(dir.c_str(), g));
  const ChampLedger h = champ_load(dir.c_str());
  CHECK(h.seal[2] == 1);
  CHECK(h.trophy[2] == 1);
  CHECK(h.reward_rank[2] == 1);
  CHECK(h.reward_tickets[2] == 10);
  CHECK(h.hist_n == kChampHistory);
  CHECK(h.hist[0].dex == 25);
  put(dir + "/champion-v1.dat", "garbage");
  CHECK(champ_load(dir.c_str()).seal[2] == 0);
  put(dir + "/champion-v1.dat", "PKMSVV_CHAMP_V1\nSEAL=0,0,1,0,0,0,0,0,0,0\nCUP=0,0,0,0,0,0,0,0,0,0\nRANK=0,0,0,0,0,0,0,0,0,0\nTICK=0,0,0,0,0,0,0,0,0,0\nHIST=0\n");
  CHECK(champ_load(dir.c_str()).trophy[2] == 1);              // a seal without a cup is repaired
  put(dir + "/champion-v1.dat", "PKMSVV_CHAMP_V1\nSEAL=0,0,1\n");
  CHECK(champ_load(dir.c_str()).seal[2] == 0);                // truncated files are ignored
}

TEST_CASE("PKMSVV100 Tranh Trứng: the Web's hash random, corners, egg values, the sealed roll and the ranking") {
  for (int k = 0; k < 200; ++k) { const float r = pkmsvv_egg_rand(77u, k); CHECK(r >= 0.0f); CHECK(r < 1.0f); }
  CHECK(pkmsvv_egg_rand(77u, 5) == pkmsvv_egg_rand(77u, 5));
  CHECK(pkmsvv_egg_rand(77u, 5) != pkmsvv_egg_rand(78u, 5));
  float x, y;
  pkmsvv_egg_start(8, 0, x, y); CHECK(x == -300.0f); CHECK(y == -225.0f);     // seed % 4 == 0
  pkmsvv_egg_start(8, 1, x, y); CHECK(x == 300.0f); CHECK(y == 225.0f);
  pkmsvv_egg_start(1, 0, x, y); CHECK(x == 300.0f); CHECK(y == 225.0f);       // turned by one
  pkmsvv_egg_start(1, 3, x, y); CHECK(x == -300.0f); CHECK(y == -225.0f);
  pkmsvv_egg_start(2, 0, x, y); CHECK(x == -300.0f); CHECK(y == 225.0f);
  CHECK(pkmsvv_egg_value(151) == 20);
  CHECK(pkmsvv_egg_value(385) == 20);
  CHECK(pkmsvv_egg_value(132) == 10);
  CHECK(pkmsvv_egg_value(172) == 5);
  CHECK(pkmsvv_egg_shiny_chance(151) == doctest::Approx(0.10f));
  CHECK(pkmsvv_egg_shiny_chance(172) == doctest::Approx(0.03f));
  CHECK(pkmsvv_egg_kind(0.0f) == 9);        // Mew below 4%
  CHECK(pkmsvv_egg_kind(0.039f) == 9);
  CHECK(pkmsvv_egg_kind(0.04f) == 8);       // Ditto below 12%
  CHECK(pkmsvv_egg_kind(0.119f) == 8);
  CHECK(pkmsvv_egg_kind(0.12f) == 16);      // Jirachi below 16%
  CHECK(pkmsvv_egg_kind(0.16f) == 0);       // then the 14 ordinary ones in the Web order
  CHECK(pkmsvv_egg_kind(0.5f) == 5);
  CHECK(pkmsvv_egg_kind(0.9999f) == 15);
  int mew = 0, ditto = 0, per[kSupportKinds] = {};
  for (int k = 0; k < 20000; ++k) {
    const int kind = pkmsvv_egg_kind(pkmsvv_egg_rand(12345u, k));
    if (kind == 9) ++mew; else if (kind == 8) ++ditto; else ++per[kind];
  }
  CHECK(mew > 600); CHECK(mew < 1000);            // ~4%
  CHECK(ditto > 1400); CHECK(ditto < 1800);       // ~8%
  for (int k = 0; k < kSupportKinds; ++k)
    if (k != 8 && k != 9 && k != 16) CHECK(per[k] > 900);   // 14 ordinary, ~6% each
  // Nest attempts always start farther than the camera diagonal plus 80, and widen with the tries.
  const float screen = 933.0f;
  for (int n = 1; n <= 10; ++n)
    for (int tries = 0; tries < 96; tries += 7) {
      float dx, dy;
      pkmsvv_egg_try(5u, n, tries, screen, dx, dy);
      CHECK(std::hypot(dx, dy) >= screen + 80.0f - 1.5f);
    }
  // Ranking: points, then eggs, then who got an egg first (never = last), then the slot.
  int pts[4] = {10, 20, 20, 5}, eg[4] = {2, 3, 2, 1}, ord[4];
  float at[4] = {50, 60, 40, 0};
  CHECK(pkmsvv_egg_rank(4, pts, eg, at, ord) == 4);
  CHECK(ord[0] == 1); CHECK(ord[1] == 2); CHECK(ord[2] == 0); CHECK(ord[3] == 3);   // 20/3 eggs beats 20/2 eggs
  eg[1] = 2;                                                                       // same eggs: the earlier one wins
  pkmsvv_egg_rank(4, pts, eg, at, ord);
  CHECK(ord[0] == 2); CHECK(ord[1] == 1);
  at[1] = 40;                                                                      // same time: the lower slot
  pkmsvv_egg_rank(4, pts, eg, at, ord);
  CHECK(ord[0] == 1); CHECK(ord[1] == 2);
  CHECK(pkmsvv_egg_coins(1) == 120); CHECK(pkmsvv_egg_coins(2) == 90);
  CHECK(pkmsvv_egg_coins(3) == 60);  CHECK(pkmsvv_egg_coins(4) == 40);
  CHECK(pkmsvv_egg_coins(0) == 0);   CHECK(pkmsvv_egg_coins(5) == 0);
}

// One scripted Tranh Trứng match on `g`, the same actions on every call (`check` only turns the CHECKs on): trainers 0 and
// 3 walk onto each nest as it appears, trainer 2 stands dead on the first one, trainer 1 falls and must get up.
static uint32_t egg_scripted_match(Game& g, bool check) {
  RunConfig c; c.dex = 25; c.seed = 8; c.judged = 1; c.nplayers = 4; c.eggrush = true;
  for (int i = 0; i < 4; ++i) { c.members[i].dex = 25; std::snprintf(c.members[i].name, sizeof(c.members[i].name), "P%d", i); }
  g.start_run(c);
  g.egg_scale = 0.1f;   // 72 s of game time = the 12 minutes
  Input in[kMaxPlayers] = {};
  for (int i = 0; i < 4; ++i) {
    float x, y;
    pkmsvv_egg_start(8, i, x, y);
    if (check) { CHECK(g.players[i].x == x); CHECK(g.players[i].y == y); }
  }
  bool first = false;
  int fell = -1;
  for (int f = 0; f < 60 * 80 && g.state != ST_OVER; ++f) {
    g.enemies.clear();
    for (int i = 0; i < 4; ++i) if (!g.players[i].dead) g.players[i].hp = g.players[i].max_hp;
    if (!first && g.egg_nnests > 0) {
      first = true;
      const float need = std::hypot(800.0f, 480.0f) + 80.0f;   // out of every camera, on free ground
      for (int i = 0; i < 4; ++i) {
        const float d = std::hypot(g.players[i].x - g.egg_nest[0].x, g.players[i].y - g.egg_nest[0].y);
        if (check) CHECK(d >= need);
      }
      if (check) { CHECK(g.world.is_free(g.egg_nest[0].x, g.egg_nest[0].y, 20)); CHECK(g.egg_total == 0); }
      Player& d = g.players[2];                                // a fallen trainer picks nothing up
      d.x = g.egg_nest[0].x; d.y = g.egg_nest[0].y; d.dead = true; d.hp = 0;
      g.step(in);
      if (check) { CHECK(!g.egg_nest[0].taken); CHECK(g.egg_dead_t[2] > 0.0f); }
      d.dead = false; d.hp = d.max_hp; d.x = 4000; d.y = 4000;
      Player& q = g.players[1];
      q.hp = 0; q.dead = true; fell = f;
    }
    int s = -1;
    for (int k = 0; k < g.egg_nnests; ++k) if (!g.egg_nest[k].taken) { s = k; break; }
    if (s >= 0 && g.egg_total < kEggMax) {
      const int who = (s % 2) ? 3 : 0;
      g.players[who].x = g.egg_nest[s].x; g.players[who].y = g.egg_nest[s].y;
    }
    g.step(in);
    if (check && fell >= 0 && f == fell + 150) CHECK(!g.players[1].dead);   // 2 s = 120 steps
  }
  return g.state_hash();
}

TEST_CASE("PKMSVV100 Tranh Trứng in the engine: nests out of sight, sealed eggs, the fall and the finish, the same on every console") {
  std::unique_ptr<Game> a(new Game()), b(new Game());
  const uint32_t ha = egg_scripted_match(*a, true);
  const uint32_t hb = egg_scripted_match(*b, false);
  CHECK(ha == hb);                                   // two consoles, same inputs: the same match
  CHECK(a->state == ST_OVER);
  CHECK(a->egg_done);
  CHECK(a->egg_total == kEggMax);
  CHECK(a->egg_npets == kEggMax);
  int sum = 0, ranks = 0;
  for (int i = 0; i < 4; ++i) { sum += a->egg_score[i]; ranks += a->egg_rank[i]; }
  CHECK(sum == kEggMax);
  CHECK(ranks == 1 + 2 + 3 + 4);                     // a permutation of 1..4
  // The board is what the sealed eggs add up to.
  int pts[4] = {};
  for (int k = 0; k < a->egg_npets; ++k) {
    const Game::EggPet& e = a->egg_pet[k];
    CHECK(e.kind >= 0); CHECK(e.kind < kSupportKinds);
    pts[e.owner] += pkmsvv_egg_value(pkmsvv_support_def(e.kind).dex) * (e.shiny ? 2 : 1);
  }
  int best = 0;
  for (int i = 0; i < 4; ++i) { CHECK(a->egg_points[i] == pts[i]); if (pts[i] > best) best = pts[i]; }
  for (int i = 0; i < 4; ++i) if (a->egg_rank[i] == 1) CHECK(a->egg_points[i] == best);
  for (int i = 0; i < 4; ++i) CHECK(a->egg_points[i] >= 5 * a->egg_score[i]);   // five points an egg at the least
  CHECK(a->egg_points[0] + a->egg_points[1] + a->egg_points[2] + a->egg_points[3] >= 50);
  // Nobody can hurt anybody and falling never ends the match by itself: the Co-op rules are not in play.
  CHECK(!a->summary.dead);
}

TEST_CASE("PKMSVV100 Tranh Trứng: the AI runs for the nests") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 3; c.judged = 1; c.nplayers = 4; c.eggrush = true;
  for (int i = 0; i < 4; ++i) { c.members[i].dex = 25; std::snprintf(c.members[i].name, sizeof(c.members[i].name), "P%d", i); }
  g->start_run(c);
  g->egg_scale = 0.1f;
  Bot bots[4];
  for (int i = 0; i < 4; ++i) bots[i].init(100u + uint32_t(i));
  Input in[kMaxPlayers] = {};
  for (int f = 0; f < 60 * 10 && g->egg_nnests == 0; ++f) { g->enemies.clear(); g->step(in); }
  REQUIRE(g->egg_nnests >= 1);
  Player& p = g->players[1];
  float gx = 0, gy = 0;
  REQUIRE(egg_goal(*g, p, gx, gy));
  g->enemies.clear();
  for (int i = 1; i < 4; ++i) bots[i].decide(*g, in[i], i);
  const float d = std::hypot(gx - p.x, gy - p.y) + 1;
  CHECK(in[1].ax * (gx - p.x) / d + in[1].ay * (gy - p.y) / d > 0.4f);   // heading for the nest
}

// ---------------- Khai quật hóa thạch ----------------

TEST_CASE("PKMSVV100 Web 4.0 moves: the table, the numbers and the families the engine already has") {
  CHECK(kMoveCount == 365);
  CHECK(kMoveCount <= kMaxMoves);
  const int facade = move_index("facade");
  REQUIRE(facade >= 0);
  const MoveDef& f = kMoves[facade];
  CHECK(f.kind == K_PUNCH);
  CHECK(((f.has >> MS_LOWHP) & 1ull) == 1);
  CHECK(f.v[MS_LOWHP] == doctest::Approx(2.5f));
  CHECK(f.v[MS_DMG] == doctest::Approx(10.0f));
  CHECK(f.v[MS_COUNT] == doctest::Approx(3.0f));
  const int jet = move_index("jet-punch");
  REQUIRE(jet >= 0);
  CHECK(kMoves[jet].only[0] == 964);                    // Palafin only
  // ids are unique and every new move builds and climbs its five ranks without trouble
  for (int i = 176; i < kMoveCount; ++i) {
    CAPTURE(kMoves[i].id);
    CHECK(move_index(kMoves[i].id) == i);
    CHECK(kMoves[i].kind >= 0);
    CHECK(kMoves[i].kind < K_COUNT);
    MoveInst m = move_instance(i, 1);
    while (move_level_up(m)) {}
    CHECK(m.lvl == move_max_lvl());
  }
}

TEST_CASE("PKMSVV100 Web 4.0 moves in the engine: damage grows with missing HP and a combo pays on its last hit") {
  auto run = [](const char* id, float hp_frac, int casts) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 77; c.judged = 1; c.nplayers = 1;
    g->start_run(c);
    Player& p = g->players[0];
    p.max_moves = 4;
    REQUIRE(player_add_move(*g, p, move_index(id)));
    p.active_slot = p.nslots - 1;   // cast the new move, not the starter
    p.hp = p.max_hp * hp_frac;
    for (int i = 0; i < 8; ++i) {
      Enemy e; e.id = 9100 + i; e.x = p.x + 30 + i * 4; e.y = p.y; e.r = 8; e.max_hp = e.hp = 1e7f; e.dmg = 0; e.spd = 0;
      Enemy* slot = g->enemies.push(); REQUIRE(slot); *slot = e;
    }
    int cast_done = 0;
    for (int i = 0; i < 60 * 20 && cast_done < casts; ++i) {
      const float before = p.moves[p.nmoves - 1].cast_at;
      p.hp = p.max_hp * hp_frac;
      g->step(nullptr);
      if (p.moves[p.nmoves - 1].cast_at > before) ++cast_done;
    }
    return std::make_pair(p.moves[p.nmoves - 1].dyn_f, p.moves[p.nmoves - 1].dyn_streak);
  };
  const auto full = run("facade", 1.0f, 2);
  const auto low = run("facade", 0.2f, 2);
  CHECK(full.first == doctest::Approx(1.0f));
  CHECK(low.first == doctest::Approx(1 + (2.5f - 1) * 0.8f).epsilon(0.02));   // 1 + (lowHp - 1) * (1 - hp)
  CHECK(low.second >= 2);
}

TEST_CASE("PKMSVV100 Web 4.0 moves, stage 2: hammer, terrain, geyser, hit-and-run and dive really act") {
  // One enemy to the right of the player, the new move in its own slot; run until it has cast and landed.
  struct Out { float dmg, moved, hp, guard; bool cast; };
  auto trial = [](const char* id, float dist_x, float hp_frac, int frames) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 91; c.judged = 1; c.nplayers = 1;
    g->start_run(c);
    Player& p = g->players[0];
    p.max_moves = 4;
    REQUIRE(player_add_move(*g, p, move_index(id)));
    p.active_slot = p.nslots - 1;
    p.hp = p.max_hp * hp_frac;
    const float x0 = p.x, y0 = p.y;
    Enemy e; e.id = 9300; e.x = p.x + dist_x; e.y = p.y; e.r = 8; e.max_hp = e.hp = 1e7f; e.dmg = 0; e.spd = 0;
    Enemy* slot = g->enemies.push(); REQUIRE(slot); *slot = e;
    float guard = 0; bool cast = false;
    for (int i = 0; i < frames; ++i) {
      const float before = p.moves[p.nmoves - 1].cast_at;
      g->step(nullptr);
      if (p.moves[p.nmoves - 1].cast_at > before) cast = true;
      guard = std::fmax(guard, p.guard_t);
      Enemy* t = g->enemy_by_id(9300);
      if (t) { t->x = x0 + dist_x; t->y = y0; }   // the dummy never moves, so every run measures the same thing
    }
    Enemy* t = g->enemy_by_id(9300);
    return Out{t ? 1e7f - t->hp : 0.0f, std::hypot(p.x - x0, p.y - y0), p.hp / p.max_hp, guard, cast};
  };
  // the families exist and the Trail move Torment is filed with terrain
  CHECK(kMoves[move_index("crabhammer")].kind == K_HAMMER);
  CHECK(kMoves[move_index("fire-pledge")].kind == K_TERRAIN);
  CHECK(kMoves[move_index("water-spout")].kind == K_GEYSER);
  CHECK(kMoves[move_index("volt-switch")].kind == K_HITRUN);
  CHECK(kMoves[move_index("dive")].kind == K_DIVE);
  CHECK(kMoves[move_index("torment")].kind == K_TERRAIN);
  CHECK(kMoveCount == 365);
  // hammer: the telegraph first, then one blow within range; it hurts and leaves the player where he stood
  const Out hm = trial("crabhammer", 40, 1.0f, 60 * 4);
  CHECK(hm.cast);
  CHECK(hm.dmg > 0);
  CHECK(hm.moved < 30);
  // an enemy far beyond range + radius is never struck
  CHECK(trial("crabhammer", 400, 1.0f, 60 * 4).dmg == doctest::Approx(0));
  // terrain and geyser strike in pulses, so a long fight deals many times one pulse
  const Out te = trial("fire-pledge", 60, 1.0f, 60 * 8);
  CHECK(te.dmg > 0);
  const Out gy = trial("water-spout", 60, 1.0f, 60 * 8);
  CHECK(gy.dmg > 0);
  // the trail comes out of the player and burns whoever stands on it
  CHECK(trial("torment", 12, 1.0f, 60 * 6).dmg > 0);
  // hit-and-run: strikes the enemy next to him, then backs off from it
  const Out hr = trial("volt-switch", 40, 1.0f, 60 * 4);
  CHECK(hr.dmg > 0);
  CHECK(hr.moved > 20);
  // dive: lands next to a far enemy (within its range) and hits it
  const Out dv = trial("dive", 160, 1.0f, 60 * 6);
  CHECK(dv.dmg > 0);
  CHECK(dv.moved > 60);
}

TEST_CASE("PKMSVV100 Web 4.0 moves, stage 2: the five support moves keep the Web conditions") {
  struct Out { float guard, hp, buff_t; bool cast; };
  auto trial = [](const char* id, float hp_frac) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 92; c.judged = 1; c.nplayers = 1;
    g->start_run(c);
    Player& p = g->players[0];
    p.max_moves = 4;
    REQUIRE(player_add_move(*g, p, move_index(id)));
    p.active_slot = p.nslots - 1;
    p.hp = p.max_hp * hp_frac;
    const float hp0 = p.hp;
    float guard = 0; bool cast = false;
    for (int i = 0; i < 60 * 2; ++i) {
      const float before = p.moves[p.nmoves - 1].cast_at;
      g->step(nullptr);
      if (p.moves[p.nmoves - 1].cast_at > before) cast = true;
      guard = std::fmax(guard, p.guard_t);
    }
    return Out{guard, p.hp - hp0, 0, cast};
  };
  CHECK(trial("detect", 1.0f).guard > 0);   // Detect protects
  CHECK(trial("shore-up", 0.3f).hp > 0);    // heals when hurt (under 40%)
  CHECK(trial("shore-up", 0.8f).hp <= 0);   // and does nothing above that
  CHECK(trial("roost", 0.3f).hp > 0);
  CHECK(trial("roost", 0.8f).hp <= 0);
  CHECK(trial("synthesis", 0.5f).hp > 0);   // regeneration over time, only when hurt
  CHECK(trial("synthesis", 1.0f).hp <= 0);
  CHECK(trial("jungle-healing", 0.5f).hp > 0);
}

TEST_CASE("PKMSVV100 Sky Tower climb: floors advance on their goals, the clock ends the run") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 9; c.judged = 1; c.tower = 0;
  g->start_run(c);
  Input in[kMaxPlayers] = {};
  auto keep_alive = [&]() { Player& p = g->players[0]; p.hp = p.max_hp; p.invuln = 3; if (g->state == ST_LEVELUP) { in[0] = Input(); in[0].cmd = CMD_CARD; } else if (g->state == ST_CHOICE) { in[0] = Input(); in[0].cmd = CMD_EVO; } else in[0] = Input(); };
  keep_alive(); g->step(in);
  CHECK(g->tw.floor == 1); CHECK(g->tw.kind == ps::tower::FK_KILLS); CHECK(g->tw.goal == 35);
  auto climb = [&]() { g->players[0].x = g->tw.sx; g->players[0].y = g->tw.sy; };   // walk onto the stairs
  g->players[0].kills += 35;   // floor 1: enough kills
  for (int i = 0; i < 400 && !g->tw.ready; ++i) { keep_alive(); g->step(in); }
  REQUIRE(g->tw.ready == 1); CHECK(g->tw.cleared == 0); CHECK(g->tw.floor == 1);   // not cleared until the stairs
  climb();
  for (int i = 0; i < 400 && g->tw.floor == 1; ++i) { keep_alive(); g->step(in); }
  CHECK(g->tw.cleared == 1); CHECK(g->tw.floor == 2); CHECK(g->tw.kind == ps::tower::FK_SURVIVAL); CHECK(g->tw.goal == 49);
  for (int i = 0; i < 60 * 80 && g->tw.floor == 2; ++i) { keep_alive(); if (g->tw.ready) climb(); g->step(in); }
  CHECK(g->tw.floor == 3); CHECK(g->tw.kind == ps::tower::FK_ELITE);
  for (int i = 0; i < 60 * 20 && g->tw.target_id < 0; ++i) { keep_alive(); g->step(in); }
  REQUIRE(g->tw.target_id >= 0);
  for (Enemy& e : g->enemies) if (e.id == g->tw.target_id) enemy_hurt(*g, e, 1e9f, 0xffffff);
  for (int i = 0; i < 600 && g->tw.floor == 3; ++i) { keep_alive(); if (g->tw.ready) climb(); g->step(in); }
  CHECK(g->tw.cleared == 3); CHECK(g->tw.floor == 4);
  for (int i = 0; i < 60 * 300 && g->state != ST_OVER; ++i) { keep_alive(); g->step(in); }
  CHECK(g->state == ST_OVER); CHECK(g->tw.done == 2);
  CHECK(ps::tower_time_left(*g) == 0);
}

TEST_CASE("PKMSVV100 Sky Tower: twin bells on floor 5 and Adversity circles") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 11; c.judged = 1; c.tower = 2; c.tower_floor = 5;
  g->start_run(c);
  Input in[kMaxPlayers] = {};
  auto step = [&]() { Player& p = g->players[0]; p.hp = p.max_hp * 0.5f; p.invuln = 3; in[0] = Input(); if (g->state == ST_LEVELUP) in[0].cmd = CMD_CARD; else if (g->state == ST_CHOICE) in[0].cmd = CMD_EVO; g->step(in); };
  step();
  REQUIRE(g->tw.floor == 5); REQUIRE(g->tw.bell == 1);
  for (int k = 0; k < 2; ++k) { g->players[0].x = g->tw.bx; g->players[0].y = g->tw.by; const int hits = g->tw.bell_hits; for (int i = 0; i < 30 && g->tw.bell_hits == hits; ++i) step(); }
  CHECK(g->tw.bell_hits == 2); CHECK(g->tw.belled == (uint64_t(1) << 4));
  bool circle = false;
  for (int i = 0; i < 60 * 8 && !circle; ++i) { step(); for (const Hazard& h : g->hazards) circle = circle || (h.r == 64 && h.pct > 0.11f); }
  CHECK(circle);
}

TEST_CASE("PKMSVV100 Rank per species (Web 4.1): 1+2+3+4+5 duplicates, +6% a level, cooldown from 4") {
  namespace rk = ps::rank;
  rk::Ranks r;
  CHECK(rk::room(r, 25) == 15);
  CHECK(rk::add_copy(r, 25)); CHECK(rk::auto_rank(r, 25) == 1); CHECK(r.level[25] == 1); CHECK(r.copies[25] == 0);
  CHECK(rk::add_copy(r, 25)); CHECK(rk::auto_rank(r, 25) == 0);   // two are needed for Rank 2
  CHECK(rk::add_copy(r, 25)); CHECK(rk::auto_rank(r, 25) == 1); CHECK(r.level[25] == 2);
  int added = 0;
  while (rk::add_copy(r, 25)) ++added;
  CHECK(added == 12);   // 15 in all, 3 already spent
  CHECK(rk::auto_rank(r, 25) == 3); CHECK(r.level[25] == 5); CHECK(rk::room(r, 25) == 0); CHECK(!rk::add_copy(r, 25));
  CHECK(!rk::add_copy(r, 0)); CHECK(rk::add_copy(r, 1026)); CHECK(!rk::add_copy(r, 1200));   // (1026 on: the regional forms)
  CHECK(rk::bonus_percent(0) == 0); CHECK(rk::bonus_percent(5) == 30);
  CHECK(rk::cooldown_mul(3) == 1.0f); CHECK(rk::cooldown_mul(4) == doctest::Approx(0.95f));
  rk::Ranks back;
  CHECK(rk::parse(rk::serialize(r), back)); CHECK(back.level[25] == 5);
  r.fav[25] = true; r.fav[150] = true;
  CHECK(rk::parse(rk::serialize(r), back)); CHECK(back.fav[25]); CHECK(back.fav[150]); CHECK(!back.fav[26]); CHECK(back.level[25] == 5);
  CHECK(!rk::parse("v1 f0", back)); CHECK(!rk::parse("v1 f2000", back));
  CHECK(!rk::parse("v1 25:9:0", back)); CHECK(!rk::parse("v1 25:1:0 junk", back)); CHECK(!rk::parse("x", back));
  // in a run: Rank 5 gives +30% HP and attack and shorter cooldowns
  std::unique_ptr<Game> a(new Game()), b(new Game());
  RunConfig c; c.dex = 25; c.seed = 4; c.judged = 1;
  a->start_run(c);
  c.rank = 5;
  b->start_run(c);
  CHECK(b->players[0].max_hp == doctest::Approx(a->players[0].max_hp * 1.3f).epsilon(0.02));
  CHECK(b->players[0].atk_mul == doctest::Approx(a->players[0].atk_mul * 1.3f));
  CHECK(b->players[0].cd_mul == doctest::Approx(a->players[0].cd_mul * 0.95f));
}

TEST_CASE("PKMSVV100 Vietnamese fills type names into templates (ability text)") {
  const char* v = ps::pkmsvv_vi_tr("Electric-type attacks deal no damage: they heal it a little.");
  REQUIRE(v);
  CHECK(std::string(v).find("Điện") != std::string::npos);
  CHECK(ps::pkmsvv_vi_tr("Zzz qqq nothing matches this sentence") == nullptr);
}

namespace tw = ps::tower;
TEST_CASE("PKMSVV100 Sky Tower rules (Web 4.0): floors, points, checkpoints, claims and loot") {
  tw::Floor f;
  CHECK(!tw::floor_info(0, f)); CHECK(!tw::floor_info(51, f));
  REQUIRE(tw::floor_info(1, f));  CHECK(f.kind == tw::FK_KILLS); CHECK(f.goal == 35); CHECK(f.enemy_bp == 10000);
  REQUIRE(tw::floor_info(2, f));  CHECK(f.kind == tw::FK_SURVIVAL); CHECK(f.goal == 49); CHECK(f.enemy_bp == 10300);
  REQUIRE(tw::floor_info(3, f));  CHECK(f.kind == tw::FK_ELITE); CHECK(f.goal == 1);
  REQUIRE(tw::floor_info(10, f)); CHECK(f.kind == tw::FK_BOSS); CHECK(f.goal == 1); CHECK(f.checkpoint); CHECK(!f.final_floor);
  REQUIRE(tw::floor_info(50, f)); CHECK(f.kind == tw::FK_BOSS); CHECK(!f.checkpoint); CHECK(f.final_floor);
  REQUIRE(tw::floor_info(34, f)); CHECK(f.kind == tw::FK_KILLS); CHECK(f.goal == 30 + 5 * 34);
  REQUIRE(tw::floor_info(33, f)); CHECK(f.kind == tw::FK_ELITE); CHECK(f.goal == 1 + 33 / 10);
  // points are rounded per ten-floor section: the ten floors add up exactly to the rounded section total
  for (const tw::Mode& m : tw::kModes) {
    for (int sec = 0; sec < 5; ++sec) {
      int sum = 0;
      for (int k = 1; k <= 10; ++k) sum += tw::points(sec * 10 + k, m);
      const int base = sec + 1, total = int(double(9 * base + base + 5) * m.percent / 100.0 + 0.5) - 0;
      (void)total;
      CHECK(sum == int(double(10 * base + 5) * m.percent / 100.0 + 0.5));
    }
  }
  // the record: only the next floor can be cleared, claims are once each and in order
  tw::Record r; CHECK(tw::valid(r)); CHECK(tw::checkpoint(r) == 0);
  CHECK(!tw::complete(r, 2)); CHECK(tw::complete(r, 1)); CHECK(r.highest == 1);
  for (int n = 2; n <= 12; ++n) CHECK(tw::complete(r, n));
  CHECK(r.highest == 12); CHECK(tw::checkpoint(r) == 10);
  CHECK(!tw::claim(r, 20)); CHECK(!tw::claim(r, 15)); CHECK(tw::claim(r, 10)); CHECK(!tw::claim(r, 10));
  for (int n = 13; n <= 50; ++n) CHECK(tw::complete(r, n));
  CHECK(tw::checkpoint(r) == 40);   // never resume above floor 41
  CHECK(tw::claim(r, 30)); CHECK(tw::claim(r, 20)); CHECK(r.claimed[0] == 10); CHECK(r.claimed[1] == 20); CHECK(r.claimed[2] == 30);
  tw::Record bad = r; bad.claimed[1] = 5; CHECK(!tw::valid(bad));
  // loot: boss floors pay tickets, the top floor pays the chest, first clears pay coins
  const tw::Loot l1 = tw::loot(10, true, false, tw::kModes[0]);   CHECK(l1.coins == 100); CHECK(l1.single == 2); CHECK(l1.ten == 0);
  const tw::Loot l2 = tw::loot(50, true, true, tw::kModes[1]);    CHECK(l2.coins == 120 + 180); CHECK(l2.single == 5); CHECK(l2.ten == 1);
  const tw::Loot l3 = tw::loot(7, false, false, tw::kModes[2]);   CHECK(l3.coins == 0); CHECK(l3.single == 0);
  CHECK(tw::seconds_left(tw::kModes[0], 0) == 240); CHECK(tw::seconds_left(tw::kModes[0], 239.5) == 1); CHECK(tw::seconds_left(tw::kModes[0], 241) == 0);
  // the record survives its own text, and junk is refused
  tw::Record back; CHECK(tw::parse(tw::serialize(r), back)); CHECK(back.highest == r.highest); CHECK(back.nclaimed == r.nclaimed);
  CHECK(!tw::parse("v1 99 0 0 0", back)); CHECK(!tw::parse("nonsense", back)); CHECK(!tw::parse("v1 5 0 0 1 10", back));
}

namespace fa = ps::fossilai;
static fa::Pt fa_pt(float x, float y, float hp = 60, float mhp = 60) { fa::Pt p; p.x = x; p.y = y; p.hp = hp; p.max_hp = mhp; return p; }
static fa::Ctx fa_ctx(const fa::Pt* en, int ne) {
  fa::Ctx c; c.enemies = en; c.ne = ne; c.has_machine = true; c.mx = -300; c.my = 0;
  c.has_assigned = true; c.ax = -250; c.ay = 40; c.ranged = true; return c;
}
TEST_CASE("PKMSVV100 Khai quat AI (Web 4.1): it digs, defends, focuses the Boss and picks the real threat") {
  const fa::Pt me = fa_pt(0, 0, 100, 100);
  { fa::Ctx c = fa_ctx(nullptr, 0); const fa::Decision d = fa::decide(me, c);   // nothing near: keep digging
    CHECK(d.role == fa::R_OBJECTIVE); CHECK(d.has_goal); CHECK(d.gx == doctest::Approx(-250)); }
  { fa::Pt e[1] = {fa_pt(90, 0)}; fa::Ctx c = fa_ctx(e, 1); const fa::Decision d = fa::decide(me, c);   // a monster on top of the bot
    CHECK(d.role == fa::R_FIGHT); CHECK(d.target == 0); }
  { fa::Pt e[2] = {fa_pt(60, 0), fa_pt(300, 0, 900, 900)}; e[1].boss = true; fa::Ctx c = fa_ctx(e, 2); c.rescue = true;
    const fa::Decision d = fa::decide(me, c); CHECK(d.role == fa::R_BOSS); CHECK(d.target == 1); }
  { fa::Pt e[2] = {fa_pt(70, 0), fa_pt(200, 0, 600, 600)}; fa::Ctx c = fa_ctx(e, 2); c.defend = true; c.mx = 150; c.my = 0;
    const fa::Decision d = fa::decide(me, c); CHECK(d.target == 1); }   // the big one, not the nearest
}
TEST_CASE("PKMSVV100 Khai quat AI (Web 4.2.2): guard a weak human, never walk to a revive, break out, kite when hurt") {
  const fa::Pt me = fa_pt(100, 0, 100, 100);
  { fa::Pt h = fa_pt(-40, 0, 20, 100), e = fa_pt(-190, 0);   // a weak human with a monster coming
    fa::Ctx c = fa_ctx(&e, 1); c.humans = &h; c.nh = 1; c.mates = &h; c.nm = 1;
    const fa::Decision d = fa::decide(me, c);
    CHECK(d.role == fa::R_GUARD);
    CHECK(std::hypot(d.gx - e.x, d.gy - e.y) < std::hypot(h.x - e.x, h.y - e.y)); }   // between them and the threat
  { fa::Pt down = fa_pt(-100, 0, 0, 100); down.dead = true;
    fa::Ctx c = fa_ctx(nullptr, 0); c.humans = &down; c.nh = 1; c.mates = &down; c.nm = 1;
    CHECK(fa::decide(me, c).role != fa::R_REVIVE);          // they get up alone after 3 s, nobody walks over
    fa::Pt e = fa_pt(-110, 0); c.enemies = &e; c.ne = 1;
    CHECK(fa::decide(me, c).role != fa::R_REVIVE); }
  { fa::Pt ring[5]; for (int i = 0; i < 5; ++i) ring[i] = fa_pt(70.0f + float(i) * 6, float(i - 2) * 30);
    fa::Ctx c = fa_ctx(ring, 5); const fa::Decision d = fa::decide(fa_pt(0, 0, 100, 100), c);
    CHECK(d.role == fa::R_BREAKOUT); CHECK(d.gx < 0); }   // away from the pack, which is to the east
  { fa::Pt e = fa_pt(200, 0); fa::Ctx c = fa_ctx(&e, 1); const fa::Decision d = fa::decide(fa_pt(0, 0, 25, 100), c);
    CHECK(d.role == fa::R_KITE); CHECK(std::hypot(d.gx - e.x, d.gy - e.y) >= 190 - 0.01f); }
  // humans are not driven by it and no number is changed: decide() takes everything by const
  { fa::Pt e = fa_pt(90, 0); fa::Ctx c = fa_ctx(&e, 1); const fa::Pt before = e; fa::decide(me, c);
    CHECK(e.hp == before.hp); CHECK(e.x == before.x); }
}

TEST_CASE("PKMSVV100 Vietnamese: a species name inside a sentence, and the Orb texts") {
  const char* a = pkmsvv_vi_tr("Kyurem is enraged!");
  REQUIRE(a);
  CHECK(std::string(a) == "Kyurem đang nổi cơn thịnh nộ!");
  const char* b = pkmsvv_vi_tr("A shiny Mr. Mime was waiting in the rift!");
  REQUIRE(b);   // (a two word name works too)
  CHECK(std::string(b) == "Một Mr. Mime shiny đang chờ trong khe nứt!");
  const char* c = pkmsvv_vi_tr("A shiny Lugia was waiting in the rift!");
  REQUIRE(c);
  CHECK(std::string(c) == "Một Lugia shiny đang chờ trong khe nứt!");
  CHECK(pkmsvv_vi_tr("zzz nothing here") == nullptr);
  CHECK(pkmsvv_vi_lookup("Heal Orb") != nullptr);
  CHECK(pkmsvv_vi_lookup("Coin pouch") != nullptr);
}

TEST_CASE("PKMSVV100 Web save import: both sides are kept, junk is refused, nothing is lost") {
  const int64_t now = 1800000000000;
  // the console save: Pikachu and 700 coins
  Json mine = web::new_save("Console", now);
  mine.set("coins", Json::num(700));
  mine.ref("owned").set("25", Json::num(now - 5000));
  // the Web save: Charmander and Eevee, 1500 coins, wrapped in the export envelope the Web writes
  Json theirs = web::new_save("Web", now - 100000);
  theirs.set("coins", Json::num(1500));
  theirs.ref("owned").set("4", Json::num(now - 90000));
  theirs.ref("owned").set("133", Json::num(now - 80000));
  Json env = Json::object();
  env.set("format", Json::str("PKMSVV_SAVE"));
  env.set("version", Json::num(1));
  env.set("save", theirs);
  Json merged; std::string why;
  REQUIRE(webimport_merge(env.dump(), mine, now, merged, why));
  CHECK(merged["owned"].has("25"));    // the console Pokemon stays
  CHECK(merged["owned"].has("4"));     // the Web ones arrive
  CHECK(merged["owned"].has("133"));
  CHECK(merged["coins"].as_num() >= 1500);
  // the bare save, without the envelope, is accepted as well
  Json merged2;
  REQUIRE(webimport_merge(theirs.dump(), mine, now, merged2, why));
  CHECK(merged2["owned"].has("4"));
  // junk is refused with a reason and changes nothing
  Json none;
  CHECK_FALSE(webimport_merge("", mine, now, none, why));
  CHECK_FALSE(webimport_merge("not json", mine, now, none, why));
  CHECK_FALSE(webimport_merge("{\"hello\": 1}", mine, now, none, why));
  CHECK_FALSE(why.empty());
  CHECK(none.is_null());
}

TEST_CASE("PKMSVV100 Khai quật: the Web rules, rock by rock, Rotom's deadline, the restorer and the numbers") {
  Expedition s;
  float sites[3][2];
  for (int i = 0; i < 3; ++i) { sites[i][0] = 100 + kExSiteOffset[i][0]; sites[i][1] = 50 + kExSiteOffset[i][1]; }
  const float rx = 100 + kExRotomOffset[0], ry = 50 + kExRotomOffset[1];
  REQUIRE(ex_begin(s, 100, 50, sites, rx, ry));
  // too close together or too near the restorer: refused, as in the Web
  float bad[3][2] = {{sites[0][0], sites[0][1]}, {sites[0][0] + 300, sites[0][1]}, {sites[2][0], sites[2][1]}};
  Expedition t;
  CHECK_FALSE(ex_begin(t, 100, 50, bad, rx, ry));
  CHECK_FALSE(ex_layout_ok(100, 50, sites, 120, 80));
  // a rock needs three strikes, from within 85 px, and the nearest one takes them
  CHECK(ex_dig(s, 0, 0) == EXD_NONE);
  int hit = -1;
  CHECK(ex_dig(s, sites[1][0] + 40, sites[1][1], &hit) == EXD_HIT);
  CHECK(hit == 1);
  CHECK(ex_rock_ratio(s.site[1].hits) > 0.66f);
  CHECK(ex_dig(s, sites[1][0], sites[1][1]) == EXD_HIT);
  CHECK(ex_dig(s, sites[1][0], sites[1][1]) == EXD_DONE);
  CHECK(s.collected == 1);
  CHECK(ex_dig(s, sites[1][0], sites[1][1]) == EXD_NONE);   // (a finished rock gives nothing more)
  CHECK(ex_supply_ready(s, 1));
  CHECK_FALSE(ex_supply_ready(s, 3));
  ex_supply_claim(s, 1);
  CHECK_FALSE(ex_supply_ready(s, 1));                       // once
  for (int k : {0, 2}) for (int h = 0; h < 3; ++h) ex_dig(s, sites[k][0], sites[k][1]);
  CHECK(s.collected == 3);
  CHECK(s.phase == EX_RESCUE);
  CHECK(ex_supply_ready(s, 3));
  CHECK_FALSE(ex_rescue(s, rx, ry));                        // Golurk has not even been seen
  CHECK_FALSE(ex_tick(s, 1.0f, 0, false));
  CHECK(s.boss_spawned);
  CHECK_FALSE(ex_rescue(s, rx, ry));                        // ... and is still standing
  CHECK_FALSE(ex_tick(s, 1.0f, 0, true));
  CHECK(s.boss_defeated);
  CHECK_FALSE(ex_rescue(s, rx + 400, ry));                  // too far
  CHECK(ex_rescue(s, rx + 100, ry));
  CHECK(s.phase == EX_ESCORT);
  // Rotom walks, it does not teleport: 165 px/s, and stays 45 px short of its leader
  const float x0 = s.rx, y0 = s.ry;
  ex_move_rotom(s, 100, 50, 1.0f);
  CHECK(std::hypot(s.rx - x0, s.ry - y0) == doctest::Approx(165.0f).epsilon(0.01));
  ex_move_rotom(s, s.rx + 30, s.ry, 1.0f);                  // leader already next to it
  CHECK(std::hypot(s.rx - x0, s.ry - y0) < 200.0f);
  s.rx = 100 + 80; s.ry = 50;                               // right by the restorer
  CHECK_FALSE(ex_tick(s, 0.1f, 0, true));
  CHECK(s.phase == EX_DEFEND);
  CHECK(s.online);
  // Web 4.2.2: it heals 1% of its HP a second and loses 0.68 HP/s for each enemy near it (at most 16)
  CHECK(kExMachineHp == doctest::Approx(720.0f));
  const float before = s.mhp;
  ex_tick(s, 2.0f, 20, true);
  CHECK(before - s.mhp == doctest::Approx((16 * 0.68f - 7.2f) * 2.0f).epsilon(0.001));
  s.mhp = 300.0f;
  const float hurt = s.mhp;
  ex_tick(s, 2.0f, 0, true);                                // nobody near: it heals, and never above its maximum
  CHECK(s.mhp - hurt == doctest::Approx(7.2f * 2.0f).epsilon(0.001));
  s.mhp = kExMachineHp;
  ex_tick(s, 5.0f, 0, true);
  CHECK(s.mhp == doctest::Approx(kExMachineHp));
  ex_tick(s, 1.0f, 8, true);                                // eight attackers no longer outdamage the repair
  CHECK(s.mhp == doctest::Approx(kExMachineHp));
  // surviving to 8:00 clears it, and the two optional goals count
  while (!s.done) ex_tick(s, 1.0f, 0, true);
  CHECK(s.cleared);
  CHECK(s.phase == EX_CLEARED);
  CHECK(s.elapsed >= float(kExTime));
  CHECK(s.optional == 2);

  // Rotom not freed before 4:00 = lost at once
  Expedition u;
  REQUIRE(ex_begin(u, 100, 50, sites, rx, ry));
  for (int i = 0; i < 239; ++i) CHECK_FALSE(ex_tick(u, 1.0f, 0, false));
  CHECK(u.rhp < 1.0f);
  CHECK(ex_tick(u, 1.0f, 0, false));
  CHECK(u.fail == EXF_ROTOM);
  CHECK_FALSE(u.cleared);
  // the restorer destroyed
  Expedition m;
  REQUIRE(ex_begin(m, 100, 50, sites, rx, ry));
  m.freed = true; m.online = m.merged = true; m.phase = EX_DEFEND; m.mhp = 3.0f;
  CHECK(ex_tick(m, 1.0f, 16, true));
  CHECK(m.fail == EXF_MACHINE);

  // the numbers of FOSSIL_BALANCE: speed stages, level-based tuning, rewards
  CHECK(ex_speed_factor(0) == doctest::Approx(1.0f));
  CHECK(ex_speed_factor(119) == doctest::Approx(1.0f));
  CHECK(ex_speed_factor(120) == doctest::Approx(1.1333f).epsilon(0.001));
  CHECK(ex_speed_factor(360) == doctest::Approx(1.4f).epsilon(0.001));
  CHECK(ex_speed_factor(5000) == doctest::Approx(1.4f).epsilon(0.001));
  float sp, hp, dm;
  ex_difficulty(5, sp, hp, dm);
  CHECK(sp == doctest::Approx(0.56f)); CHECK(hp == doctest::Approx(0.48f)); CHECK(dm == doctest::Approx(0.576f));
  ex_difficulty(17.5f, sp, hp, dm);
  CHECK(sp == doctest::Approx(0.63f)); CHECK(hp == doctest::Approx(0.54f)); CHECK(dm == doctest::Approx(0.628f));
  ex_difficulty(40, sp, hp, dm);
  CHECK(sp == doctest::Approx(0.70f)); CHECK(hp == doctest::Approx(0.60f)); CHECK(dm == doctest::Approx(0.68f));
  CHECK(ex_coins(true, 0) == 200);
  CHECK(ex_coins(true, 2) == 240);
  CHECK(ex_coins(false, 1) == 140);
  CHECK(ex_rock_ratio(0) == doctest::Approx(1.0f));
  CHECK(ex_rock_ratio(3) == doctest::Approx(0.0f));
  // the own file
  char dir[64], file[96];
  std::snprintf(dir, sizeof(dir), "/tmp/pkmsvv_ex_test");
  ::mkdir(dir, 0777);
  std::snprintf(file, sizeof(file), "%s/expedition-v1.dat", dir);
  std::remove(file);
  CHECK(pkmsvv_expedition_load(dir) == 0);
  CHECK(pkmsvv_expedition_save(dir, 3));
  CHECK(pkmsvv_expedition_load(dir) == 3);
}

static uint32_t fossil_scripted_match(Game& g, bool check) {
  RunConfig c; c.dex = 25; c.seed = 21; c.judged = 1; c.nplayers = 2; c.fossil = true;
  for (int i = 0; i < 2; ++i) { c.members[i].dex = 25; c.members[i].immortal = true; std::snprintf(c.members[i].name, sizeof(c.members[i].name), "P%d", i); }
  g.start_run(c);
  g.ex_scale = 0.05f;   // 24 s of game time = the 8 minutes
  Input in[kMaxPlayers] = {};
  bool boss_seen = false, checked = false;
  for (int f = 0; f < 60 * 120 && g.state != ST_OVER; ++f) {
    for (int i = 0; i < 2; ++i) if (!g.players[i].dead) g.players[i].hp = g.players[i].max_hp;
    in[0] = Input(); in[1] = Input();
    if (g.state == ST_LEVELUP) { in[0].cmd = CMD_CARD; in[1].cmd = CMD_CARD; }
    if (g.state == ST_CHOICE)
      for (int i = 0; i < 2; ++i) {   // an item, an evolution or a power offer: answer it the same way on every console
        const int8_t ch = g.players[i].choice;
        if (ch == CH_ITEM) { in[i].cmd = CMD_ITEM; in[i].arg = 1; }
        else if (ch == CH_EVO) { in[i].cmd = CMD_EVO; in[i].arg = -1; }
        else if (ch == CH_POWER) { in[i].cmd = CMD_POWER; in[i].arg = 0; }
        else if (ch == CH_BOND) { in[i].cmd = CMD_BOND; in[i].arg = 0; }
      }
    if (g.ex_on) {
      Expedition& s = g.ex;
      if (check && !checked) {   // the layout is spread out and on free ground
        checked = true;
        float st[3][2];
        for (int k = 0; k < 3; ++k) { st[k][0] = s.site[k].x; st[k][1] = s.site[k].y; CHECK(g.world.is_free(st[k][0], st[k][1], 40)); }
        CHECK(ex_layout_ok(s.mx, s.my, st, s.rx, s.ry));
        CHECK(g.world.is_free(s.rx, s.ry, 40));
      }
      if (s.phase == EX_EXCAVATE) {
        for (int k = 0; k < 3; ++k) if (!s.site[k].done) { g.players[0].x = s.site[k].x; g.players[0].y = s.site[k].y; break; }
        g.players[1].x = s.mx + 150; g.players[1].y = s.my;
      } else if (s.phase == EX_RESCUE) {
        if (g.ex_boss_id >= 0) {
          boss_seen = true;
          for (Enemy& e : g.enemies) if (e.id == g.ex_boss_id && !e.dead) { g.players[0].x = s.rx + 200; g.players[0].y = s.ry; enemy_hurt(g, e, 1e9f, 0xffffff); }
        }
        if (s.boss_defeated || boss_seen) { g.players[0].x = s.rx + 100; g.players[0].y = s.ry; }
      } else if (s.phase == EX_ESCORT) {
        g.players[0].x = s.mx + 60; g.players[0].y = s.my - 80;
      } else if (s.phase == EX_DEFEND) {
        g.enemies.clear();   // (the clock is compressed 20 times, the enemies are not: the defenders keep the restorer clear)
        g.players[0].x = s.mx + 100; g.players[0].y = s.my;
        g.players[1].x = s.mx - 100; g.players[1].y = s.my;
      }
    }
    g.step(in);
  }
  return g.state_hash();
}

TEST_CASE("PKMSVV100 Khai quật in the engine: rocks, Golurk, Rotom, the restorer and the finish, the same on every console") {
  std::unique_ptr<Game> a(new Game()), b(new Game());
  const uint32_t ha = fossil_scripted_match(*a, true);
  const uint32_t hb = fossil_scripted_match(*b, false);
  CHECK(ha == hb);                       // two consoles, same inputs: the same mission
  CHECK(a->state == ST_OVER);
  REQUIRE(a->ex_on);
  const Expedition& s = a->ex;
  CHECK(s.done);
  CHECK(s.cleared);
  CHECK(s.collected == 3);
  CHECK(s.freed);
  CHECK(s.merged);
  CHECK(s.online);
  CHECK(s.boss_defeated);
  CHECK(s.elapsed >= float(kExTime));
  CHECK(s.mhp > 0.0f);
  float sites[3][2];
  for (int i = 0; i < 3; ++i) { sites[i][0] = s.site[i].x; sites[i][1] = s.site[i].y; CHECK(s.site[i].done); CHECK(s.site[i].hits == kExRockHits); }
  CHECK(std::hypot(s.mx, s.my) >= 290.0f);                       // the restorer is away from the start
  CHECK(a->world.is_free(s.mx, s.my, 40));
  CHECK(a->pending_levels >= 0);
}

TEST_CASE("PKMSVV100 Đấu Boss Huyền thoại: the Web roster and numbers, the shiny roll, the ledger and its file") {
  CHECK(kRaidCount == 27);
  for (int i = 0; i < kRaidCount; ++i) {
    CHECK(raid_index(raid_dex(i)) == i);
    for (int j = i + 1; j < kRaidCount; ++j) CHECK(raid_dex(i) != raid_dex(j));
  }
  CHECK(raid_index(25) == -1);
  RaidProfile p;
  REQUIRE(raid_profile(150, false, p));  CHECK(p.hp == 9600.0f); CHECK(p.dmg == 26.0f); CHECK(p.spd == 92.0f); CHECK(p.ranged);
  REQUIRE(raid_profile(150, true, p));   CHECK(p.hp == 14400.0f); CHECK(p.dmg == 34.0f); CHECK(p.spd == 101.0f);
  REQUIRE(raid_profile(384, false, p));  CHECK(p.hp == 12000.0f); CHECK(p.dmg == 30.0f); CHECK(p.spd == 104.0f); CHECK_FALSE(p.ranged);
  REQUIRE(raid_profile(384, true, p));   CHECK(p.hp == 18000.0f); CHECK(p.dmg == 39.0f); CHECK(p.spd == 115.0f);
  REQUIRE(raid_profile(144, false, p));  CHECK(p.hp == 10000.0f); CHECK(p.dmg == 26.0f); CHECK(p.spd == 96.0f);
  REQUIRE(raid_profile(144, true, p));   CHECK(p.hp == 15000.0f); CHECK(p.dmg == 34.0f); CHECK(p.spd == 106.0f);   // round(26*1.3), round(96*1.1)
  REQUIRE(raid_profile(1008, false, p)); CHECK(p.hp == 14000.0f); CHECK_FALSE(p.ranged);
  CHECK_FALSE(raid_profile(25, false, p));
  CHECK(raid_hp_scale(150, false) == doctest::Approx(2.0f));
  CHECK(raid_hp_scale(384, true) > raid_hp_scale(384, false));
  // the pick is uniform: equal intervals
  CHECK(raid_pick(0.0f) == 0);
  CHECK(raid_pick(0.9999f) == kRaidCount - 1);
  int hist[kRaidCount] = {};
  for (int i = 0; i < kRaidCount * 100; ++i) hist[raid_pick((float(i) + 0.5f) / float(kRaidCount * 100))]++;
  for (int i = 0; i < kRaidCount; ++i) CHECK(hist[i] == 100);
  // the shiny roll: 5%, or surely at pity 14 with the species owned
  RaidLedger l;
  CHECK(raid_encounter_shiny(l, 3, 0.049f));
  CHECK_FALSE(raid_encounter_shiny(l, 3, 0.05f));
  l.row[3].normal = true; l.row[3].clears = kRaidPityMax - 1;
  CHECK_FALSE(raid_encounter_shiny(l, 3, 0.9f));
  l.row[3].clears = kRaidPityMax;
  CHECK(raid_encounter_shiny(l, 3, 0.9f));
  CHECK_FALSE(raid_encounter_shiny(l, 4, 0.9f));   // another species: no pity
  // rewards: the species first (also on a shiny encounter), then the shiny, normal wins build the pity; a defeat pays nothing
  RaidLedger r;
  CHECK(raid_settle(r, 5, false, false) == RA_NONE);
  CHECK_FALSE(r.row[5].normal);
  CHECK(raid_settle(r, 5, true, true) == RA_NORMAL);
  CHECK(r.row[5].normal); CHECK_FALSE(r.row[5].shiny);
  for (int i = 1; i <= kRaidPityMax + 3; ++i) { CHECK(raid_settle(r, 5, false, true) == RA_NONE); CHECK(r.row[5].clears == std::min(i, kRaidPityMax)); }
  CHECK(raid_settle(r, 5, true, true) == RA_SHINY);
  CHECK(r.row[5].shiny); CHECK(r.row[5].clears == 0);
  CHECK(raid_settle(r, 5, true, true) == RA_NONE);   // the shiny is not paid twice
  CHECK(raid_progress(r) == 1);
  // the file
  const char* dir = "/tmp/pkmsvv_raid_test";
  std::system("mkdir -p /tmp/pkmsvv_raid_test");
  std::remove("/tmp/pkmsvv_raid_test/raid-v1.dat");
  r.row[9].normal = true; r.row[9].clears = 7;
  REQUIRE(pkmsvv_raid_save(dir, r));
  const RaidLedger back = pkmsvv_raid_load(dir);
  CHECK(back.row[5].normal); CHECK(back.row[5].shiny); CHECK(back.row[9].normal); CHECK(back.row[9].clears == 7);
  CHECK_FALSE(back.row[0].normal);
  CHECK(raid_progress(back) == 2);
  CHECK(raid_progress(pkmsvv_raid_load("/tmp/pkmsvv_raid_nothing")) == 0);
}

static uint32_t raid_scripted_match(Game& g, int dex, int shiny, int ending) {   // ending: 0 win, 1 the clock runs out
  RunConfig c; c.dex = 25; c.seed = 31; c.judged = 1; c.nplayers = 2; c.raid = true; c.raid_dex = int16_t(dex); c.raid_shiny = int8_t(shiny);
  for (int i = 0; i < 2; ++i) { c.members[i].dex = 25; c.members[i].immortal = true; std::snprintf(c.members[i].name, sizeof(c.members[i].name), "P%d", i); }
  g.start_run(c);
  Input in[kMaxPlayers] = {};
  int arena_frames = 0;
  for (int f = 0; f < 60 * 180 && g.state != ST_OVER; ++f) {
    in[0] = Input(); in[1] = Input();
    if (g.state == ST_LEVELUP) { in[0].cmd = CMD_CARD; in[1].cmd = CMD_CARD; }
    if (g.state == ST_CHOICE)
      for (int i = 0; i < 2; ++i) {
        const int8_t ch = g.players[i].choice;
        if (ch == CH_ITEM) { in[i].cmd = CMD_ITEM; in[i].arg = 1; }
        else if (ch == CH_EVO) { in[i].cmd = CMD_EVO; in[i].arg = -1; }
        else if (ch == CH_POWER) { in[i].cmd = CMD_POWER; in[i].arg = 0; }
        else if (ch == CH_BOND) { in[i].cmd = CMD_BOND; in[i].arg = 0; }
      }
    if (g.rift.arena && g.state == ST_PLAYING) {
      ++arena_frames;
      if (ending == 0 && arena_frames > 120)   // after two seconds of fight, hit the legend hard every frame until it falls
        for (Enemy& e : g.enemies) if (e.id == g.rift.boss_id && !e.dead) enemy_hurt(g, e, 1e9f, 0xffffff);
      if (ending == 1 && arena_frames == 300) g.rift.at = kRaidTime + 1.0f;
    }
    g.step(in);
  }
  return g.state_hash();
}

TEST_CASE("PKMSVV100 Đấu Boss Huyền thoại in the engine: the same legend on every console, the three-phase fight, win and timeout") {
  std::unique_ptr<Game> a(new Game()), b(new Game());
  const uint32_t ha = raid_scripted_match(*a, 0, -1, 0);
  const uint32_t hb = raid_scripted_match(*b, 0, -1, 0);
  CHECK(ha == hb);                          // two consoles, same inputs: the same fight
  CHECK(a->state == ST_OVER);
  CHECK(a->raid_on); CHECK(a->raid_done); CHECK(a->raid_ok);
  CHECK(raid_index(a->rift.dex) >= 0);      // a legend of the Web roster
  CHECK(a->rift.dex == b->rift.dex); CHECK(a->rift.shiny == b->rift.shiny);
  CHECK(a->rift.type == b->rift.type);
  CHECK(a->cfg.raid);
  for (int i = 0; i < 2; ++i) CHECK(a->players[i].bonds == 0);   // the raid pays through the ledger, not with bonds
  // the app can decide the species and the shiny (AI runs, from its ledger)
  std::unique_ptr<Game> c(new Game());
  raid_scripted_match(*c, 150, 1, 0);
  CHECK(c->rift.dex == 150);
  CHECK(c->rift.shiny == has_shiny(150));
  CHECK(c->raid_ok);
  // the clock: eight minutes, then it is lost and nothing is paid
  std::unique_ptr<Game> d(new Game());
  raid_scripted_match(*d, 384, 0, 1);
  CHECK(d->rift.dex == 384);
  CHECK(d->state == ST_OVER);
  CHECK(d->raid_done); CHECK_FALSE(d->raid_ok);
  CHECK(rift_time_left(*d) == 0.0f);
  // random in the engine: different seeds draw different legends over a handful of runs
  int seen[kRaidCount] = {}, kinds = 0;
  for (int s = 1; s <= 24; ++s) {
    std::unique_ptr<Game> e(new Game());
    RunConfig cc; cc.dex = 25; cc.seed = uint32_t(1000 + s * 37); cc.judged = 1; cc.nplayers = 2; cc.raid = true;
    for (int i = 0; i < 2; ++i) { cc.members[i].dex = 25; cc.members[i].immortal = true; }
    e->start_run(cc);
    Input in[kMaxPlayers] = {};
    for (int f = 0; f < 4 && e->state != ST_OVER; ++f) e->step(in);
    const int ix = raid_index(e->rift.dex);
    REQUIRE(ix >= 0);
    if (!seen[ix]++) ++kinds;
  }
  CHECK(kinds >= 8);
}

TEST_CASE("PKMSVV100 Chuyển Sinh: the Web task table, progress, advance, the bonus and the file") {
  PrestigeGoal g[3];
  REQUIRE(prestige_tasks(0, g));
  CHECK(g[0].task == PT_DEFEATS); CHECK(g[0].goal == 500);
  CHECK(g[1].task == PT_ARENA_WIN); CHECK(g[1].goal == 1);
  CHECK(g[2].task == PT_EXPLORE_CLEAR); CHECK(g[2].goal == 1);
  REQUIRE(prestige_tasks(1, g)); CHECK(g[0].goal == 550); CHECK(g[2].task == PT_RIFT_WIN); CHECK(g[2].goal == 1);
  REQUIRE(prestige_tasks(2, g)); CHECK(g[2].task == PT_RAID_WIN); CHECK(g[2].goal == 1);
  REQUIRE(prestige_tasks(3, g)); CHECK(g[2].task == PT_TOWER_FLOOR); CHECK(g[2].goal == 10);
  REQUIRE(prestige_tasks(20, g)); CHECK(g[0].goal == 1500); CHECK(g[1].goal == 2); CHECK(g[2].task == PT_EXPLORE_CLEAR); CHECK(g[2].goal == 2);
  REQUIRE(prestige_tasks(14, g)); CHECK(g[2].task == PT_RAID_WIN); CHECK(g[2].goal == 1 + 14 / 25);
  REQUIRE(prestige_tasks(99, g)); CHECK(g[0].goal == 5450); CHECK(g[1].goal == 5); CHECK(g[2].task == PT_TOWER_FLOOR); CHECK(g[2].goal == 50);
  CHECK_FALSE(prestige_tasks(100, g));
  CHECK_FALSE(prestige_tasks(-1, g));
  // the bonus: 0.2% a level, 20% at 100
  CHECK(prestige_bp(0) == 0); CHECK(prestige_bp(1) == 50); CHECK(prestige_bp(100) == 5000); CHECK(prestige_bp(500) == 5000);
  CHECK(prestige_tower_cost(0) == 10); CHECK(prestige_tower_cost(25) == 20); CHECK(prestige_tower_cost(100) == 0);
  CHECK(prestige_mult(100) == doctest::Approx(1.5f));
  // progress: only the tasks of the current step count, each is capped, nothing is invented
  PrestigeRow r;
  CHECK_FALSE(prestige_ready(r));
  CHECK_FALSE(prestige_record(r, PT_RAID_WIN, 1));            // not a task of level 0
  CHECK(prestige_record(r, PT_DEFEATS, 300)); CHECK(r.progress[0] == 300);
  CHECK(prestige_record(r, PT_DEFEATS, 900)); CHECK(r.progress[0] == 500);    // capped at the goal
  CHECK_FALSE(prestige_record(r, PT_DEFEATS, 1));             // done: no change
  CHECK_FALSE(prestige_record(r, PT_DEFEATS, 0));
  CHECK_FALSE(prestige_record(r, PT_DEFEATS, -5));
  CHECK_FALSE(prestige_ready(r)); CHECK_FALSE(prestige_advance(r)); CHECK(r.level == 0);
  CHECK(prestige_record(r, PT_ARENA_WIN, 1));
  CHECK(prestige_record(r, PT_EXPLORE_CLEAR, 1));
  CHECK(prestige_ready(r));
  CHECK(prestige_advance(r));
  CHECK(r.level == 1); CHECK(r.progress[0] == 0); CHECK(r.progress[1] == 0); CHECK(r.progress[2] == 0);
  CHECK_FALSE(prestige_record(r, PT_EXPLORE_CLEAR, 1));       // level 1 asks for a Rift win instead
  // the last step and the ceiling
  PrestigeRow top; top.level = 99;
  PrestigeGoal gt[3]; REQUIRE(prestige_tasks(99, gt));
  for (int i = 0; i < 3; ++i) top.progress[i] = uint32_t(gt[i].goal);
  CHECK(prestige_ready(top)); CHECK(prestige_advance(top)); CHECK(top.level == 100);
  CHECK_FALSE(prestige_record(top, PT_DEFEATS, 10)); CHECK_FALSE(prestige_ready(top)); CHECK_FALSE(prestige_advance(top));
  // a forged row is invalid
  PrestigeRow bad; bad.progress[0] = 501; CHECK_FALSE(prestige_valid(bad));
  bad = PrestigeRow(); bad.level = 101; CHECK_FALSE(prestige_valid(bad));
  // the file: the ledger round trips, a forged line is dropped
  const char* dir = "/tmp/pkmsvv_prestige_test";
  std::system("mkdir -p /tmp/pkmsvv_prestige_test");
  std::remove("/tmp/pkmsvv_prestige_test/prestige-v1.dat");
  std::unique_ptr<PrestigeLedger> l(new PrestigeLedger());
  l->row[25].level = 7; l->row[25].progress[0] = 120;
  l->row[150] = top;
  REQUIRE(pkmsvv_prestige_save(dir, *l));
  { FILE* f = std::fopen("/tmp/pkmsvv_prestige_test/prestige-v1.dat", "ab"); REQUIRE(f); std::fprintf(f, "6 0 99999 0 0\n9 2 1 1 1\n"); std::fclose(f); }   // dex 6: progress over its goal; dex 9: valid
  std::unique_ptr<PrestigeLedger> b(pkmsvv_prestige_load(dir));
  CHECK(b->row[25].level == 7); CHECK(b->row[25].progress[0] == 120);
  CHECK(b->row[150].level == 100);
  CHECK(b->row[6].level == 0); CHECK(b->row[6].progress[0] == 0);   // the forged line is ignored
  CHECK(b->row[9].level == 2);
  std::unique_ptr<PrestigeLedger> none(pkmsvv_prestige_load("/tmp/pkmsvv_prestige_nothing"));
  CHECK(none->row[25].level == 0);
}

TEST_CASE("PKMSVV100 Chuyển Sinh in the engine: +0.2% a level to HP and attack, the same on every console, none for others") {
  auto make = [](unsigned bp, bool weekly) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 77; c.judged = 1; c.nplayers = 1; c.prestige_bp = uint16_t(bp); c.weekly = weekly ? 1 : 0;
    g->start_run(c);
    return g;
  };
  auto base = make(0, false), p20 = make(400, false), p100 = make(2000, false);
  CHECK(p20->players[0].max_hp == doctest::Approx(base->players[0].max_hp * 1.04f).epsilon(0.01));
  CHECK(p100->players[0].max_hp == doctest::Approx(base->players[0].max_hp * 1.2f).epsilon(0.01));
  CHECK(p100->players[0].hp == p100->players[0].max_hp);
  CHECK(p100->players[0].atk_mul == doctest::Approx(base->players[0].atk_mul * 1.2f));
  auto wk = make(2000, true);
  CHECK(wk->players[0].atk_mul <= base->players[0].atk_mul * 1.31f);        // the weekly challenge stays neutral (only its own glass cannon at most)
  // a room: the other trainers are never boosted
  std::unique_ptr<Game> two(new Game());
  RunConfig c2; c2.dex = 25; c2.seed = 78; c2.judged = 1; c2.nplayers = 2; c2.prestige_bp = 2000;
  for (int i = 0; i < 2; ++i) c2.members[i].dex = 25;
  two->start_run(c2);
  CHECK(two->players[0].max_hp > two->players[1].max_hp);
  CHECK(two->players[1].atk_mul == doctest::Approx(1.0f).epsilon(0.5));
}

TEST_CASE("PKMSVV100 Lulu: the nine forms, the Web numbers and the file") {
  CHECK(lulu_form(0).dex == 133); CHECK(lulu_form(1).dex == 134); CHECK(lulu_form(8).dex == 700);
  CHECK(lulu_index_of(197) == 5); CHECK(lulu_index_of(25) == -1);
  CHECK(lulu_base_damage(1) == doctest::Approx(13.0f)); CHECK(lulu_base_damage(12) == doctest::Approx(46.0f));
  LuluArea a;
  REQUIRE(lulu_area(134, a)); CHECK(a.radius == doctest::Approx(115.0f)); CHECK(a.slow == doctest::Approx(0.30f)); CHECK(a.secs == doctest::Approx(1.40f)); CHECK(a.mult == doctest::Approx(0.55f));
  REQUIRE(lulu_area(471, a)); CHECK(a.radius == doctest::Approx(160.0f)); CHECK(a.slow == doctest::Approx(0.95f));
  CHECK_FALSE(lulu_area(135, a));
  const char* dir = "/tmp/pkmsvv_lulu_test";
  std::system("mkdir -p /tmp/pkmsvv_lulu_test");
  std::remove("/tmp/pkmsvv_lulu_test/lulu-v1.dat");
  CHECK(lulu_load(dir).pick == -1);
  LuluState st; st.pick = 7;
  REQUIRE(lulu_save(dir, st)); CHECK(lulu_load(dir).pick == 7);
  { FILE* f = std::fopen("/tmp/pkmsvv_lulu_test/lulu-v1.dat", "wb"); REQUIRE(f); std::fprintf(f, "PKMSVV-LULU-1 99\n"); std::fclose(f); }
  CHECK(lulu_load(dir).pick == -1);                              // a forged pick is ignored
}

TEST_CASE("PKMSVV100 Lulu in the engine: she turns into her form after 1.6 s and every form helps") {
  struct Probe { int16_t form; int casts; float hp_after; float slow; float stun; };
  auto run = [](int form) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 91; c.judged = 1; c.nplayers = 1; c.lulu = int8_t(form);
    g->start_run(c);
    g->players[0].hp = g->players[0].max_hp * 0.5f;
    Probe pr{0, 0, 0, 0, 0};
    // a ring of weak dummies around the player so every help has a target
    for (int i = 0; i < 6; ++i) {
      Enemy e; e.id = 9000 + i; e.x = g->players[0].x + 40 + i * 12; e.y = g->players[0].y + (i - 3) * 10; e.r = 8; e.max_hp = e.hp = 5000; e.dmg = 0; e.spd = 0;
      Enemy* slot = g->enemies.push(); REQUIRE(slot); *slot = e;
    }
    for (int i = 0; i < 60 * 10; ++i) g->step(nullptr);
    pr.form = g->lulu.form; pr.casts = g->lulu.casts; pr.hp_after = g->players[0].hp;
    for (const Enemy& e : g->enemies) { if (e.id >= 9000) { pr.slow = std::fmax(pr.slow, e.slow_t); pr.stun = std::fmax(pr.stun, e.stun_t); } }
    return pr;
  };
  for (int f = 0; f < kLuluForms; ++f) {
    const Probe pr = run(f);
    CAPTURE(f);
    CHECK(pr.form == lulu_form(f).dex);       // Eevee stays Eevee; the others change form
    CHECK(pr.casts >= 2);
  }
  const Probe vap = run(1);
  CHECK(vap.hp_after > 0);                    // Vaporeon heals (the player started at half HP; other sources may also heal)
  std::unique_ptr<Game> none(new Game());
  RunConfig c; c.dex = 25; c.seed = 91; c.judged = 1; c.nplayers = 1;
  none->start_run(c);
  for (int i = 0; i < 60 * 5; ++i) none->step(nullptr);
  CHECK(none->lulu.casts == 0);               // no Lulu configured: nothing runs
}

TEST_CASE("PKMSVV100 Khai quật: the mode tunes ordinary mobs and EXP, and the AI heads for the rocks") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 33; c.judged = 1; c.nplayers = 2; c.fossil = true;
  for (int i = 0; i < 2; ++i) { c.members[i].dex = 25; c.members[i].immortal = true; }
  g->start_run(c);
  Input in[kMaxPlayers] = {};
  g->step(in);
  REQUIRE(g->ex_on);
  CHECK(game_xp_factor(*g) > 0.0f);
  // the same run without the mode earns one and a half times less
  std::unique_ptr<Game> n(new Game());
  RunConfig d = c; d.fossil = false;
  n->start_run(d);
  CHECK(game_xp_factor(*g) == doctest::Approx(game_xp_factor(*n) * kExXp).epsilon(0.001));
  CHECK(fossil_spawn_mult(*g) < 0.71f);
  // the bots walk to the rocks, one each
  std::unique_ptr<Game> w(new Game());
  w->start_run(c);
  w->step(in);
  float gx0 = 0, gy0 = 0, gx1 = 0, gy1 = 0;
  REQUIRE(fossil_goal(*w, w->players[0], 0, gx0, gy0));
  REQUIRE(fossil_goal(*w, w->players[1], 1, gx1, gy1));
  CHECK((gx0 != gx1 || gy0 != gy1));
  bool is_site = false;
  for (int i = 0; i < 3; ++i) if (gx0 == w->ex.site[i].x && gy0 == w->ex.site[i].y) is_site = true;
  CHECK(is_site);
  // an ordinary enemy of the mode is tuned once at birth
  const float lvl = float(w->players[0].level);
  float sp, hp, dm;
  ex_difficulty(lvl, sp, hp, dm);
  EnemyDef def; def.dex = 19; def.hp = 100; def.spd = 50; def.dmg = 10; def.xp = 1;
  Enemy* e = enemy_spawn(*w, def, 500, 500, Scale3(), false);
  REQUIRE(e);
  CHECK(e->max_hp == doctest::Approx(100.0f * hp).epsilon(0.02));
  CHECK(e->dmg == doctest::Approx(10.0f * dm).epsilon(0.02));
}


TEST_CASE("PKMSVV100 Explore ease: Kanto at 49% of 4.2 (70% of 70%), fading to Sky, eased boss tables") {
  using namespace explore;
  CHECK(region_factor(0) == doctest::Approx(0.49));
  CHECK(region_factor(9) == doctest::Approx(1.0));
  for (int i = 1; i < 10; ++i) CHECK(region_factor(i) > region_factor(i - 1));
  double hp = 0, dmg = 0;
  mob_factors(0, 0, hp, dmg);                                   // opening scale 0.70 x region 0.49 x ramp start
  CHECK(hp == doctest::Approx(0.65 * 0.7 * 0.49).epsilon(0.001));
  CHECK(dmg == doctest::Approx(0.55 * 0.7 * 0.49).epsilon(0.001));
  mob_factors(0, 720, hp, dmg);
  CHECK(hp == doctest::Approx(0.75 * 0.7 * 0.49).epsilon(0.001));
  mob_factors(9, 500, hp, dmg);                                 // Sky is never eased
  CHECK(hp == doctest::Approx(1.0)); CHECK(dmg == doctest::Approx(1.0));
  boss_stats(0, false, 24, hp, dmg);
  CHECK(hp == doctest::Approx(6174.0)); CHECK(dmg == doctest::Approx(6.0));
  boss_stats(0, true, 43, hp, dmg);
  CHECK(hp == doctest::Approx(14406.0)); CHECK(dmg == doctest::Approx(11.0));
  boss_stats(9, false, 60, hp, dmg);
  CHECK(hp == doctest::Approx(100000.0)); CHECK(dmg == doctest::Approx(60.0));
  boss_stats(9, true, 79, hp, dmg);
  CHECK(hp == doctest::Approx(188000.0)); CHECK(dmg == doctest::Approx(79.0));
  double prev = 0;                                              // the boss HP curve rises with the region
  for (int i = 0; i < 10; ++i) { boss_stats(i, false, 24 + 4 * i, hp, dmg); CHECK(hp > prev); prev = hp; }

  auto mk = [](int idx, int np) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 777; c.kanto_only = true;
    c.pkmsvv_region_index = uint8_t(idx); c.pkmsvv_region_gen = uint8_t(idx + 1); c.nplayers = np;
    for (int i = 0; i < np; ++i) c.members[i].dex = 25;
    g->start_run(c);
    return g;
  };
  auto kanto = mk(0, 1), sky = mk(9, 1), duo = mk(0, 2);
  CHECK(pkmsvv_explore_ease(*kanto));
  CHECK_FALSE(pkmsvv_explore_ease(*sky));                       // Sky keeps its numbers
  CHECK_FALSE(pkmsvv_explore_ease(*duo));                       // so does a group
  for (float t : {0.0f, 300.0f, 900.0f, 1500.0f}) {
    Enemy a, b;                                                 // the same wild Pokemon in both regions
    a.max_hp = b.max_hp = 100000; a.dmg = b.dmg = 100;
    enemies_tune(*kanto, t, a, false); enemies_tune(*sky, t, b, false);
    mob_factors(0, double(t), hp, dmg);
    CHECK(double(a.max_hp) / double(b.max_hp) == doctest::Approx(hp).epsilon(0.001));
    CHECK(double(a.dmg) / double(b.dmg) == doctest::Approx(dmg).epsilon(0.001));
  }
}

TEST_CASE("PKMSVV100 Khai quật (Web 4.2.2): a fallen trainer gets up alone after 3 seconds, even with the team down") {
  auto run = [](bool fossil) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 44; c.judged = 1; c.nplayers = 2; c.fossil = fossil;
    for (int i = 0; i < 2; ++i) { c.members[i].dex = 25; c.members[i].immortal = true; }
    g->start_run(c);
    Input in[kMaxPlayers] = {};
    g->step(in);
    g->players[0].dead = true; g->players[1].dead = true;
    for (int i = 0; i < 60 * 2; ++i) g->step(in);
    const bool down_at_2s = g->players[0].dead && g->players[1].dead && g->state != ST_OVER;
    for (int i = 0; i < 60 * 2; ++i) g->step(in);
    struct R { bool down_at_2s, up, over; } r{down_at_2s, !g->players[0].dead && !g->players[1].dead, g->state == ST_OVER};
    return r;
  };
  const auto f = run(true);
  CHECK(f.down_at_2s);       // not instantly
  CHECK(f.up);               // both stood up on their own
  CHECK_FALSE(f.over);       // and the run did not end
  const auto n = run(false);
  CHECK(n.over);             // any other group mode still ends when everyone falls
}

TEST_CASE("PKMSVV100 Sky Tower: every floor has a walled arena and the Shadow guardians follow the Web tiers") {
  static const int kShadowDex[14] = {399, 937, 6, 526, 623, 212, 24, 693, 169, 149, 330, 646, 213, 721};
  const float tier_hp[5] = {1350, 2050, 2850, 3700, 4550};
  for (int floor : {10, 20, 50}) {
    CAPTURE(floor);
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 21; c.judged = 1; c.tower = 1; c.tower_floor = floor;
    g->start_run(c);
    Input in[kMaxPlayers] = {};
    auto step = [&]() { Player& p = g->players[0]; p.hp = p.max_hp; p.invuln = 3; in[0] = Input(); if (g->state == ST_LEVELUP) in[0].cmd = CMD_CARD; else if (g->state == ST_CHOICE) in[0].cmd = CMD_EVO; g->step(in); };
    for (int i = 0; i < 600 && g->tw.target_id < 0; ++i) step();
    REQUIRE(g->tw.floor == floor);
    REQUIRE(g->tw.target_id >= 0);
    // the arena: on, centred, with a wall ring and the climber standing inside
    CHECK(g->world.arena().on);
    CHECK(g->world.arena().r >= 17.0f);
    const float edge = (g->world.arena().r + 1.5f) * 32.0f;
    CHECK(g->world.is_wall(edge, 0));
    CHECK_FALSE(g->world.is_wall(g->players[0].x, g->players[0].y));
    const Enemy* boss = nullptr;
    for (const Enemy& e : g->enemies) if (e.id == g->tw.target_id) boss = &e;
    REQUIRE(boss != nullptr);
    const float mode_hp = float(ps::tower::kModes[1].hp) / 100.0f;
    const int tier = std::min(4, (floor - 1) / 10);
    if (floor == 50) {
      CHECK(boss->dex == 248);                                   // Tyranitar on the middle mode
      CHECK(boss->max_hp == doctest::Approx(5600.0f * mode_hp).epsilon(0.01));
    } else {
      bool in_list = false;
      for (int d : kShadowDex) in_list |= boss->dex == d;
      CHECK(in_list);
      CHECK(boss->max_hp == doctest::Approx(tier_hp[tier] * mode_hp).epsilon(0.01));
    }
  }
}

TEST_CASE("PKMSVV100 PokeBox individuals (Web 4.1): own nature and ability, lock, fighter, Ready Team, Rank material") {
  std::unique_ptr<box::Box> b(new box::Box());
  rank::Ranks r;
  const uint32_t first = box::add(*b, 25, false, 3, 0);
  CHECK(first == 1);
  CHECK(box::add(*b, 25, false, 24, 2) == 2);                     // another Pikachu: its own nature and hidden ability
  CHECK(box::add(*b, 0, false, 0, 0) == 0);                       // out of range is refused
  CHECK(box::add(*b, 25, false, 25, 0) == 0);
  CHECK(box::add(*b, 25, false, 0, 3) == 0);
  const int it1 = box::find(*b, 2);
  REQUIRE(it1 >= 0);
  CHECK(b->it[it1].nature == 24); CHECK(b->it[it1].slot == 2);
  CHECK(box::spare(*b, 25) == 1);                                  // the oldest ordinary one is never material
  CHECK(box::toggle(*b, 2, box::BX_LOCK));
  CHECK(box::spare(*b, 25) == 0);                                  // a locked one is not material
  CHECK(box::toggle(*b, 2, box::BX_LOCK));
  CHECK(box::toggle(*b, 2, box::BX_FAV));
  CHECK(box::spare(*b, 25) == 0);                                  // nor a favourite
  CHECK(box::toggle(*b, 2, box::BX_FAV));
  CHECK(box::spare(*b, 25) == 1);
  CHECK(box::select(*b, 2));
  CHECK(box::spare(*b, 25) == 0);                                  // nor the fighter
  CHECK_FALSE(box::select(*b, 99));
  b->selected = 0;
  CHECK(box::add(*b, 25, true, 5, 1) == 3);                       // a shiny is never material
  CHECK(box::spare(*b, 25) == 1);
  box::add(*b, 25, false, 7, 0); box::add(*b, 25, false, 8, 0); box::add(*b, 25, false, 9, 0);   // ids 4, 5, 6
  CHECK(box::spare(*b, 25) == 4);
  // Rank: 1 copy for Rank 1, then 2 for Rank 2 (1+2 = 3 of the 4 spare ones)
  CHECK(box::auto_rank(r, *b, 25) == 2);
  CHECK(r.level[25] == 2);
  CHECK(box::spare(*b, 25) == 1);
  CHECK(r.copies[25] == 1);
  CHECK(box::find(*b, 1) >= 0);                                    // the first Pikachu is still there
  CHECK(box::find(*b, 3) >= 0);                                    // and the shiny
  CHECK(box::find(*b, 2) < 0);                                     // the oldest spare ones were spent
  CHECK(box::find(*b, 6) >= 0);                                    // the newest is still waiting
  // the Ready Team: six distinct individuals at most
  uint32_t ids[7];
  for (int k = 0; k < 7; ++k) ids[k] = box::add(*b, 1 + k, false, k, 0);
  for (int k = 0; k < 6; ++k) CHECK(box::team_toggle(*b, ids[k]));
  CHECK(box::team_count(*b) == 6);
  CHECK_FALSE(box::team_toggle(*b, ids[6]));                       // full
  CHECK(box::team_has_dex(*b, 1)); CHECK_FALSE(box::team_has_dex(*b, 25));
  CHECK(box::team_toggle(*b, ids[0]));                             // out
  CHECK(box::team_count(*b) == 5);
  CHECK(box::team_toggle(*b, ids[6]));
  CHECK(box::team_has_dex(*b, 7));
  box::add(*b, 1, false, 1, 0);
  CHECK(box::spare(*b, 1) == 1);                                   // the team member 2 is not material, the new one is
  // save and load
  b->selected = 6;
  const std::string text = box::serialize(*b);
  std::unique_ptr<box::Box> c(new box::Box());
  REQUIRE(box::parse(text.c_str(), *c));
  CHECK(c->n == b->n); CHECK(c->selected == 6); CHECK(c->next_id == b->next_id);
  CHECK(box::team_count(*c) == box::team_count(*b));
  for (int i = 0; i < b->n; ++i) { CHECK(c->it[i].id == b->it[i].id); CHECK(c->it[i].dex == b->it[i].dex); CHECK(c->it[i].nature == b->it[i].nature); CHECK(c->it[i].slot == b->it[i].slot); CHECK(c->it[i].flags == b->it[i].flags); }
  // a damaged file is refused whole and changes nothing
  std::unique_ptr<box::Box> d(new box::Box());
  box::add(*d, 4, false, 1, 0);
  CHECK_FALSE(box::parse("v1 1 5 0 0 0 0 0 0 0\n1 9999 1 0 0\n", *d));       // dex out of range
  CHECK_FALSE(box::parse("v1 2 5 0 0 0 0 0 0 0\n1 4 1 0 0\n1 5 1 0 0\n", *d));   // same id twice
  CHECK_FALSE(box::parse("v1 1 5 0 0 0 0 0 0 0\n1 4 30 0 0\n", *d));       // nature out of range
  CHECK_FALSE(box::parse("v1 1 5 0 0 0 0 0 0 0\n7 4 1 0 0\n", *d));        // id not below next_id
  CHECK_FALSE(box::parse("v1 3", *d));
  CHECK_FALSE(box::parse("x", *d));
  CHECK(d->n == 1);
  // a selected or team id that no longer exists is dropped on load
  REQUIRE(box::parse("v1 1 5 9 9 0 0 0 0 0\n1 4 1 0 0\n", *d));
  CHECK(d->selected == 0); CHECK(box::team_count(*d) == 0);
}

TEST_CASE("team upgrades: Web prices, limits and coins") {
  team::Levels t;
  CHECK(team::cost(team::POWER, 0) == 300);
  CHECK(team::cost(team::POWER, 1) == 390);
  CHECK(team::cost(team::OPENING, 0) == 750);
  CHECK(team::cost(team::OPENING, 1) == 0);
  int64_t coins = 700;
  CHECK(team::buy(t, coins, team::POWER)); CHECK(coins == 400);
  CHECK(team::buy(t, coins, team::POWER)); CHECK(coins == 10);
  CHECK_FALSE(team::buy(t, coins, team::POWER)); CHECK(t.lv[team::POWER] == 2);
}

TEST_CASE("dex gate: defeats open entries, bounds are safe") {
  dexgate::Set a, b;
  CHECK(dexgate::add(a, 25)); CHECK_FALSE(dexgate::add(a, 25)); CHECK(dexgate::has(a, 25));
  CHECK_FALSE(dexgate::add(a, 0)); CHECK_FALSE(dexgate::add(a, 5000));
  CHECK(dexgate::add(b, 1025));
  CHECK(dexgate::merge(a, b)); CHECK(dexgate::has(a, 1025)); CHECK_FALSE(dexgate::merge(a, b));
}

TEST_CASE("dex gate: entries nobody could have met are closed once") {
  bool badge[10] = {true, false, false, false, false, false, false, false, false, false};   // Kanto won, Johto reached
  CHECK(dexgate::can_be_real(1, false, false, false, badge)); CHECK(dexgate::can_be_real(2, false, false, false, badge));
  CHECK_FALSE(dexgate::can_be_real(3, false, false, false, badge));
  CHECK(dexgate::can_be_real(1, false, true, false, badge));          // a Kanto Legendary can be the Badge boss
  CHECK_FALSE(dexgate::can_be_real(2, false, true, false, badge));    // no Johto Badge yet
  CHECK_FALSE(dexgate::can_be_real(7, false, true, false, badge));    // Blacephalon from a rift
  CHECK(dexgate::can_be_real(7, false, true, true, badge));           // won in a raid or hatched
  CHECK(dexgate::baby_evolution(143)); CHECK_FALSE(dexgate::baby_evolution(25));
  dexgate::Set s; dexgate::add(s, 806); dexgate::remove(s, 806); CHECK_FALSE(dexgate::has(s, 806));
}

TEST_CASE("Explore rifts follow the Web: early, often, Rare or Epic species of the region") {
  int seen = 0, epic = 0, early = 0;
  for (int region = 0; region < 10; ++region) for (uint32_t seed = 1; seed <= 3; ++seed) {
    auto g = std::make_unique<Game>();
    RunConfig cfg;
    cfg.dex = 25; cfg.seed = seed * 97 + uint32_t(region); cfg.kanto_only = true;
    cfg.pkmsvv_region_index = uint8_t(region); cfg.pkmsvv_region_gen = uint8_t(region + 1);
    g->start_run(cfg, nullptr);
    g->debug_immortal = true;
    double opened = -1;
    for (int f = 0; f < 60 * 420 && !g->rift.arena && g->state != ST_OVER; ++f) {
      Input in;
      if (g->state == ST_LEVELUP) in.cmd = CMD_CARD;
      if (opened < 0 && g->rift.open) { opened = g->time; CHECK(g->rift.ttl == doctest::Approx(45.0f)); g->pl().x = g->rift.x; g->pl().y = g->rift.y; }
      g->step(&in);
      if (g->state == ST_CHOICE) g->state = ST_PLAYING;
    }
    REQUIRE(g->rift.arena);
    CHECK(opened >= 75.0); CHECK(opened < 75.0 + 30.0 * 8 + 1);
    if (opened < 240) ++early;
    const Mon* m = mon_by_dex(g->rift.dex);
    REQUIRE(m);
    CHECK_FALSE(m->leg); CHECK((m->rarity == 3 || m->rarity == 4)); CHECK(m->reg == 0);
    if (region < 9) CHECK(m->gen == region + 1);
    CHECK_FALSE(incubator::egg_only(m->dex)); CHECK_FALSE(pkmsvv_fossil_is_dex(m->dex));
    const Enemy* boss = g->enemy_by_id(g->rift.boss_id);
    REQUIRE(boss); CHECK(boss->max_hp == doctest::Approx((3200 + opened * 9) * (g->rift.shiny ? 2 : 1)).epsilon(0.01));   // (a shiny one has twice the HP)
    ++seen; epic += m->rarity == 4;
  }
  CHECK(seen == 30); CHECK(early >= 25); CHECK(epic < 20);
}

TEST_CASE("incubator: eggs, capacity and file") {
  using namespace ps::incubator;
  Incubator s;
  CHECK(capacity(s) == 6);
  CHECK(slots(s) == 1);
  for (int i = 0; i < 6; ++i) CHECK(add(s, ps::incubator::kTiers[0].dex[i], EF_BOSS, false));
  CHECK_FALSE(add(s, 175, EF_BOSS, false));                     // full
  CHECK(toggle(s, 0) == TG_ON);
  CHECK(toggle(s, 1) == TG_ON);                                 // one slot: the new choice replaces the old one
  CHECK_FALSE(s.egg[0].active);
  CHECK(advance(s, 200) == 200);
  CHECK(s.egg[0].kills == 0);
  CHECK(advance(s, 9999) == kGoal - 200);                       // never past the goal
  CHECK(ready(s.egg[1]));
  CHECK(toggle(s, 1) == TG_READY);
  Egg out;
  CHECK_FALSE(hatch(s, 0, out));
  CHECK(hatch(s, 1, out));
  CHECK(out.dex == ps::incubator::kTiers[0].dex[1]);
  CHECK(s.n == 5);
  CHECK(s.hatched == 1);
  long long coins = 119;
  CHECK_FALSE(upgrade(s, coins));
  coins = 120;                                                  // Co-op Coins, the Web price
  CHECK(upgrade(s, coins));
  CHECK(coins == 0);
  CHECK(capacity(s) == 8);
  s.pulls = 250;
  CHECK(pending(s) == 2);

  char tmpl[] = "/tmp/pkmsvv-egg-XXXXXX";
  const char* dir = mkdtemp(tmpl);   // no trailing slash, like the app's save folder
  REQUIRE(dir);
  CHECK(save(dir, s));
  CHECK(std::fopen((std::string(dir) + "/egg-v1.dat").c_str(), "rb") != nullptr);
  Incubator back;
  CHECK(load(dir, back));
  CHECK(serialize(back) == serialize(s));
  Incubator keep = back;
  CHECK_FALSE(parse("EGG1 1 7 0 0 0\n", keep));                 // more eggs than the level holds
  CHECK_FALSE(parse("EGG1 1 1 0 0 0\n172 600 500 0 0 0\n", keep));
  CHECK(serialize(keep) == serialize(back));
}

TEST_CASE("dex and team files live inside the save folder and old ones are still read") {
  char tmpl[] = "/tmp/pkmsvv-path-XXXXXX";
  const char* base = mkdtemp(tmpl);
  REQUIRE(base);
  const std::string dir = std::string(base) + "/save";
  REQUIRE(std::system(("mkdir -p " + dir).c_str()) == 0);
  ps::team::Levels lv;
  lv.lv[0] = 3;
  CHECK(ps::team::save(dir.c_str(), lv));
  CHECK(std::fopen((dir + "/team-v1.dat").c_str(), "rb") != nullptr);
  CHECK(std::rename((dir + "/team-v1.dat").c_str(), (dir + "team-v1.dat").c_str()) == 0);   // where earlier builds put it
  ps::team::Levels back;
  CHECK(ps::team::load(dir.c_str(), back));
  CHECK(int(back.lv[0]) == 3);
  ps::dexgate::Set set;
  ps::dexgate::add(set, 25);
  CHECK(ps::dexgate::save(dir.c_str(), set));
  CHECK(std::rename((dir + "/dex-v1.dat").c_str(), (dir + "dex-v1.dat").c_str()) == 0);
  ps::dexgate::Set again;
  CHECK(ps::dexgate::load(dir.c_str(), again));
  CHECK(ps::dexgate::has(again, 25));
}

TEST_CASE("special powers: draws never repeat, Z matches the species, file is all or nothing") {
  using namespace ps::powers;
  static Items it;
  it = Items();
  long long points = 250;
  CHECK(buy(it, DYNA, points, 0.5f) == 0);
  CHECK(it.band);
  CHECK(points == 150);
  CHECK(buy(it, DYNA, points, 0.5f) == -1);   // already complete: nothing is charged
  CHECK(points == 150);
  const int got = buy(it, ZMOVE, points, 0.0f);
  CHECK(got == 0);
  CHECK(buy(it, ZMOVE, points, 0.0f) == -1);  // 50 points left
  points = 100 * 20;
  uint32_t before = it.tera;
  for (int i = 0; i < kTypes; ++i) {
    const int t = buy(it, TERA, points, 0.999f);
    REQUIRE(t >= 0);
    CHECK_FALSE(((before >> t) & 1u) != 0);
    before = it.tera;
  }
  CHECK(owned(it, TERA) == kTypes);
  CHECK(points == 200);
  // a species of types 4 and 7 cannot use the type-0 Z-Crystal, a type-0 species can
  CHECK_FALSE(unlocked(it, ZMOVE, 25, 4, 7));
  CHECK_FALSE(equip(it, 25, ZMOVE, 0, 4, 7));
  CHECK(equip(it, 19, ZMOVE, 0, 0, -1));
  CHECK(equip(it, 25, TERA, 11, 4, -1));
  CHECK(active(it, 25, 4, -1) == TERA);
  CHECK(chosen_type(it, 25, TERA, 4, -1) == 11);
  CHECK(active(it, 1, 4, -1) == NONE);
  static Items back;
  REQUIRE(parse(serialize(it), back));
  CHECK(back.band);
  CHECK(back.tera == it.tera);
  CHECK(back.load[25] == TERA);
  CHECK(back.type[25] == 11);
  CHECK_FALSE(parse("PWR1 1 0 0\n25 9 0\n", back));
  CHECK(back.load[25] == TERA);               // untouched by the bad file
  const std::string dir = fresh_dir();
  REQUIRE(save(dir.c_str(), it));
  static Items disk;
  REQUIRE(load(dir.c_str(), disk));
  CHECK(disk.load[19] == ZMOVE);

  // Max Soup: 32 species, the Band first, its own file so that an older build still reads power-v1.dat
  static Items g;
  g = Items();
  points = 100 * 40;
  CHECK_FALSE(can_buy(g, GMAX, points));
  REQUIRE(buy(g, DYNA, points, 0) == 0);
  CHECK_FALSE(equip(g, 6, GMAX, 0, 1, 9));
  uint32_t had = 0;
  for (int i = 0; i < kGmax; ++i) {
    const int slot = buy(g, GMAX, points, float(i % 7) / 7.0f);
    REQUIRE(slot >= 0);
    REQUIRE(slot < kGmax);
    CHECK_FALSE(((had >> slot) & 1u) != 0);
    had = g.gmax;
  }
  CHECK(owned(g, GMAX) == 32);
  CHECK(buy(g, GMAX, points, 0) == -1);
  CHECK(points == 100 * 7);
  CHECK(equip(g, 6, GMAX, 0, 1, 9));
  CHECK_FALSE(equip(g, 7, GMAX, 0, 2, -1));    // Squirtle has no Gigantamax form
  CHECK(equip(g, 9, DYNA, 0, 2, -1));
  CHECK(active(g, 6, 1, 9) == GMAX);
  const std::string dir2 = fresh_dir();
  REQUIRE(save(dir2.c_str(), g));
  REQUIRE(load(dir2.c_str(), disk));
  CHECK(disk.gmax == 0xffffffffu);
  CHECK(disk.load[6] == GMAX);
  CHECK(disk.load[9] == DYNA);
  std::string old_file;
  REQUIRE(read_text(dir2 + "/power-v1.dat", old_file));
  CHECK(old_file == "PWR1 1 0 0\n9 1 0\n");
  CHECK(equip(g, 6, NONE, 0, 1, 9));
  REQUIRE(save(dir2.c_str(), g));
  REQUIRE(load(dir2.c_str(), disk));
  CHECK(disk.load[6] == NONE);
}

TEST_CASE("special powers: the activation notices are in Vietnamese") {
  CHECK(std::string(pkmsvv_vi_tr("Charizard Dynamaxed!")) == "Charizard đã Dynamax!");
  CHECK(std::string(pkmsvv_vi_tr("Charizard Terastallized! Fire type")) == "Charizard đã Terastal hóa! Hệ Lửa");
}

TEST_CASE("special powers in a run: shared charge, HP share, chosen type, Gigantamax waves") {
  for (int i = 0; i < kGmaxCount; ++i) {
    CHECK(gmax_form(i).dex == powers::kGmaxDex[i]);
    CHECK(gmax_index(gmax_form(i).dex) == i);
    CHECK(mon_by_dex(gmax_form(i).dex) != nullptr);
    for (int shiny = 0; shiny < 2; ++shiny)
      for (int a = 0; a < A_COUNT; ++a) {
        const AnimMeta* m = anim_meta(kGmaxSpriteBase + i, a, shiny != 0);
        REQUIRE(m);
        CHECK(m->n > 0);
        CHECK(m->r == 8);
        for (int f = 0; f < m->n; ++f) CHECK(anim_dur(m->dur + f) > 0);
      }
  }
  auto start = [](int dex, int kind) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = int16_t(dex); c.seed = 31; c.pkmsvv_mega = true; c.kanto_only = true;
    g->start_run(c);
    g->debug_immortal = true;
    Player& p = g->players[0];
    p.epower = int8_t(kind); p.power_item = true; p.mega_pk_slot = -1;
    return g;
  };
  auto dummy = [](Game& g, float dx) {
    EnemyDef def; def.dex = 143; def.hp = 1; def.spd = 0; def.dmg = 0; def.xp = 0;
    Enemy* e = enemy_spawn(g, def, g.players[0].x + dx, g.players[0].y, Scale3(), false);
    if (!e) return e;
    e->hp = e->max_hp = 1e7f;
    const int32_t id = e->id;
    Input idle{};
    g.step(&idle);   // (enemies are found by position from the next step on)
    return g.enemy_by_id(id);
  };
  {   // Dynamax: needs the full charge, spends it, keeps the HP percentage both ways
    auto g = start(6, PWK_DYNA);
    Player& p = g->players[0];
    CHECK_FALSE(power_ready(p));
    mega_energy_add(*g, 40);
    CHECK(p.mega_energy == doctest::Approx(40.0f));
    CHECK_FALSE(power_ready(p));
    mega_energy_add(*g, 100);
    REQUIRE(power_ready(p));
    const float max0 = p.max_hp;
    p.hp = max0 * 0.5f;
    power_start(*g, p);
    CHECK(p.power_on);
    CHECK(p.mega_energy == doctest::Approx(0.0f));
    CHECK(p.max_hp == doctest::Approx(max0 * 2));
    CHECK(p.hp == doctest::Approx(max0));
    mega_energy_add(*g, 50);
    CHECK(p.mega_energy == doctest::Approx(0.0f));      // no charge while it lasts
    p.hp = p.max_hp * 0.25f;
    power_update(*g, p, 12.1f);
    CHECK_FALSE(p.power_on);
    CHECK(p.max_hp == doctest::Approx(max0));
    CHECK(p.hp == doctest::Approx(max0 * 0.25f));
    CHECK(p.power_cd == doctest::Approx(80.0f));
    mega_energy_add(*g, 100);
    CHECK_FALSE(power_ready(p));                         // charged, but still cooling down
  }
  {   // Gigantamax: its own sprite, waves at 3, 6, 9 and 12 seconds, then the old look
    auto g = start(12, PWK_GMAX);                        // Butterfree: Befuddle stuns
    Player& p = g->players[0];
    p.mega_energy = 100;
    power_start(*g, p);
    CHECK(p.anim.dex == kGmaxSpriteBase + gmax_index(12));
    CHECK(power_out_k(p, nullptr) == doctest::Approx(1.4f));
    Enemy* e = dummy(*g, 100);
    REQUIRE(e);
    const int32_t id = e->id;
    int waves = 0;
    for (int i = 0; i < 1205 && p.power_on; ++i) {
      Enemy* t = g->enemy_by_id(id);
      REQUIRE(t);
      const float hp = t->hp;
      gmax_tick(*g, p, 0.01f);
      if (t->hp < hp) { ++waves; CHECK(p.gmax_t > float(waves) * 3 - 0.05f); CHECK(p.gmax_t < float(waves) * 3 + 0.05f); }
    }
    CHECK(waves == 4);
    power_update(*g, p, 12.1f);
    CHECK_FALSE(p.power_on);
    CHECK(p.anim.dex == 12);
  }
  {   // shields and healing
    auto g = start(131, PWK_GMAX);                       // Lapras: Resonance, an 18 % shield for 2 s
    Player& p = g->players[0];
    p.mega_energy = 100;
    power_start(*g, p);
    const float base = player_reduction(p);
    gmax_tick(*g, p, 3.0f);
    CHECK(player_reduction(p) == doctest::Approx(base + 0.18f));
    gmax_tick(*g, p, 2.1f);
    CHECK(player_reduction(p) == doctest::Approx(base));
    auto h = start(3, PWK_GMAX);                         // Venusaur: Vine Lash heals 3.5 %
    Player& q = h->players[0];
    q.mega_energy = 100;
    power_start(*h, q);
    q.hp = q.max_hp * 0.5f;
    gmax_tick(*h, q, 3.0f);
    CHECK(q.hp > q.max_hp * 0.52f);
    // evolving ends it: the form belongs to the species that started it
    auto e = start(133, PWK_GMAX);
    Player& v = e->players[0];
    v.mega_energy = 100;
    power_start(*e, v);
    v.dex = 134;
    power_update(*e, v, 0.01f);
    CHECK_FALSE(v.power_on);
    CHECK(v.epower == PWK_NONE);
    CHECK(v.anim.dex == 134);
  }
  {   // Z-Power hits with the chosen crystal's type; the last wave needs a living player
    auto g = start(6, PWK_Z);                            // Fire / Flying with a Flying crystal (type 9)
    Player& p = g->players[0];
    p.power_type = 9;
    p.mega_energy = 100;
    Enemy* e = dummy(*g, 60);
    REQUIRE(e);
    e->types[0] = 3; e->types[1] = -1;                   // Grass: weak to Fire and Flying alike
    const float a0 = e->hp;
    power_start(*g, p);
    const float flying = a0 - e->hp;
    CHECK(flying > 0);
    e->types[0] = 6;                                     // Fighting: only Flying is strong against it
    p.power_on = false; p.power_cd = 0; p.mega_energy = 100;
    const float a1 = e->hp;
    power_start(*g, p);
    CHECK(a1 - e->hp == doctest::Approx(flying).epsilon(0.01));
    const float a2 = e->hp;
    p.dead = true;
    power_update(*g, p, 0.01f);
    CHECK_FALSE(p.power_on);
    CHECK(e->hp == doctest::Approx(a2));
  }
}

TEST_CASE("PKMSVV100 move names stay in English while the rest is Vietnamese") {
  const Lang lang = i18n_lang();
  const bool vi = i18n_vi();
  i18n_set(LANG_EN);
  i18n_set_vi(true);
  int seen = 0;
  for (int i = 0; i < kMoveCount; ++i) {
    const std::string id = kMoves[i].id;
    if (id != "thunder-wave" && id != "quick-attack" && id != "leaf-storm") continue;
    i18n_set_vi(false);
    const std::string english = tr(kMoves[i].name);
    i18n_set_vi(true);
    CHECK(std::string(tr(kMoves[i].name)) == english);
    ++seen;
  }
  CHECK(seen >= 1);
  CHECK(std::string(tr("Fairy")) == "Tiên");
  i18n_set(lang);
  i18n_set_vi(vi);
}

TEST_CASE("PKMSVV100 co-op coins buy research machines and golden statues as on the Web") {
  using namespace ps;
  CHECK(coopwallet::reward_coop(59) == 0);
  CHECK(coopwallet::reward_coop(125) == 20);
  CHECK(coopwallet::reward_coop(99999) == 200);
  CHECK(coopwallet::reward_rank(1) == 120);
  CHECK(coopwallet::reward_rank(4) == 40);
  CHECK(coopwallet::reward_rank(0) == 0);
  CHECK(coopwallet::reward_rescue(2) == 100);
  CHECK(coopwallet::reward_fossil(true, 2) == 240);
  CHECK(coopwallet::reward_fossil(false, 0) == 120);
  CHECK(coopwallet::reward_raid(true) == 300);
  coopwallet::Wallet w;
  team::Levels t;
  w.coins = 500;
  CHECK(coopwallet::research(w, t, team::POWER, false) == coopwallet::CW_LOCKED);
  t.lv[team::POWER] = 2;   // bought with game coins: research goes on from there, never stacks
  CHECK(coopwallet::research(w, t, team::POWER, true) == coopwallet::CW_OK);
  CHECK(w.coins == 500 - 160);
  CHECK(coopwallet::level(t, w, team::POWER) == 3);
  CHECK(coopwallet::upgraded(w, coopwallet::ST_MEGA));
  CHECK_FALSE(coopwallet::upgraded(w, coopwallet::ST_BERRY));
  CHECK(coopwallet::price(team::REROLL, 1) == 240);
  CHECK(coopwallet::buy_statue(w, coopwallet::GOLD_PIPPI, true) == coopwallet::CW_COINS);
  w.coins = 12000;
  CHECK(coopwallet::buy_statue(w, coopwallet::GOLD_LULU, false) == coopwallet::CW_LOCKED);
  CHECK(coopwallet::buy_statue(w, coopwallet::GOLD_PIPPI, true) == coopwallet::CW_OK);
  CHECK(w.coins == 2001);
  CHECK(coopwallet::buy_statue(w, coopwallet::GOLD_PIPPI, true) == coopwallet::CW_OWNED);
  const std::string dir = ".";
  CHECK(coopwallet::save(dir.c_str(), w));
  coopwallet::Wallet back;
  CHECK(coopwallet::load(dir.c_str(), back));
  CHECK(back.coins == 2001);
  CHECK(back.flags == coopwallet::GOLD_PIPPI);
  CHECK(back.research[team::POWER] == 3);
  std::remove((dir + "/coop-v1.dat").c_str());
  // a team-v1.dat written before Skill Area / Duration existed still loads
  FILE* f = std::fopen((dir + "/team-v1.dat").c_str(), "wb");
  REQUIRE(f);
  const uint8_t old[14] = {'T', 'M', '1', 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 3};
  std::fwrite(old, 1, sizeof(old), f);
  std::fclose(f);
  team::Levels lv;
  CHECK(team::load(dir.c_str(), lv));
  CHECK(lv.lv[team::POWER] == 5);
  CHECK(lv.lv[team::REROLL] == 3);
  CHECK(lv.lv[team::AREA] == 0);
  std::remove((dir + "/team-v1.dat").c_str());
}

TEST_CASE("PKMSVV100 support bond files written before the seven added species still load") {
  const std::string dir = std::string("/tmp/pkmsvv_support_old");
  std::system(("rm -rf " + dir + " && mkdir -p " + dir).c_str());
  FILE* f = std::fopen((dir + "/support-v1.dat").c_str(), "wb");
  REQUIRE(f != nullptr);
  std::fputs("PKMSVV_SUPPORT_V1\nH=4,0,0,0,0,0,0,0,2,1\n", f);
  std::fclose(f);
  SupportBond b = pkmsvv_support_load(dir.c_str());
  CHECK(b.hatched[0] == 4);
  CHECK(b.hatched[9] == 1);
  CHECK(b.hatched[10] == 0);
  b.hatched[16] = 3;
  REQUIRE(pkmsvv_support_save(dir.c_str(), b));
  CHECK(pkmsvv_support_load(dir.c_str()).hatched[16] == 3);
  CHECK(pkmsvv_support_load(dir.c_str()).hatched[0] == 4);
}

TEST_CASE("PKMSVV100 region wilds look ordinary, the 30-minute boss changes once the region was finished") {
  auto game = std::make_unique<Game>();
  for (int idx = 0; idx < 9; ++idx) {
    RunConfig cfg;
    cfg.dex = 25; cfg.seed = 104000 + idx; cfg.kanto_only = true;
    cfg.pkmsvv_region_index = uint8_t(idx); cfg.pkmsvv_region_gen = uint8_t(idx + 1);
    game->start_run(cfg);
    for (int t = 0; t < game->ncast; ++t) {
      for (int i = 0; i < game->cast[t].n; ++i) {
        const Mon* m = mon_by_dex(game->cast[t].list[i].dex);
        REQUIRE(m != nullptr);
        CHECK(int(m->rarity) <= 2);
      }
      if (game->cast[t].has_rare) CHECK(int(mon_by_dex(game->cast[t].rare.dex)->rarity) == 3);
    }
    cfg.pkmsvv_final_cleared = true;
    game->start_run(cfg);
    REQUIRE(game->nbosses == 2);
    CHECK(int(mon_by_dex(game->bosses[1].dex)->rarity) >= 5);
  }
  int legend = 0;
  for (int seed = 0; seed < 200; ++seed) {
    RunConfig cfg;
    cfg.dex = 25; cfg.seed = 105000 + seed; cfg.kanto_only = true; cfg.pkmsvv_region_gen = 1;
    game->start_run(cfg);
    if (int(mon_by_dex(game->bosses[0].dex)->rarity) >= 5) ++legend;
  }
  CHECK(legend > 35);   // 30%
  CHECK(legend < 90);
}

TEST_CASE("PKMSVV100 region finals record") {
  const std::string dir = std::string("/tmp/pkmsvv_finals");
  std::system(("rm -rf " + dir + " && mkdir -p " + dir).c_str());
  CHECK(finals_load(dir.c_str()) == 0);
  REQUIRE(finals_save(dir.c_str(), 0x201));
  CHECK(finals_load(dir.c_str()) == 0x201);
}

TEST_CASE("Companions come into a rift: Pippi, Lulu and hatched helpers") {
  for (int who = 0; who < 2; ++who) {
    auto g = std::make_unique<Game>();
    RunConfig cfg;
    cfg.dex = 25; cfg.seed = 91; cfg.kanto_only = true; cfg.judged = 1;
    cfg.pippi = who == 0; cfg.lulu = int8_t(who == 1 ? 2 : -1); cfg.support = true;
    cfg.pippi_state.xp = 100000;
    g->start_run(cfg, nullptr);
    g->debug_immortal = true;
    auto step = [&] { Input in; if (g->state == ST_LEVELUP) in.cmd = CMD_CARD; g->step(&in); if (g->state == ST_CHOICE) g->state = ST_PLAYING; };
    for (int f = 0; f < 60 * 3; ++f) step();
    Game::Support& h = g->sup[0];
    h.used = h.hatched = true; h.kind = 4; h.scale = 1; h.hp = h.max_hp = 1e6f; h.x = g->pl().x; h.y = g->pl().y;
    g->nest_on = true; g->nest_x = g->pl().x + 4000; g->nest_y = g->pl().y; g->nest_age = 0;
    for (int f = 0; f < 60 * 420 && !g->rift.arena && g->state != ST_OVER; ++f) {
      if (g->rift.open) { g->pl().x = g->rift.x; g->pl().y = g->rift.y; }
      step();
    }
    REQUIRE(g->rift.arena);
    const bool nest = g->nest_on;
    const float age = g->nest_age;
    auto away = [&](float x, float y) { return std::hypot(x - g->pl().x, y - g->pl().y); };
    for (int f = 0; f < 60; ++f) step();
    REQUIRE(g->rift.arena);
    if (who == 0) CHECK(away(g->pip.x, g->pip.y) < 120.0f); else CHECK(away(g->lulu.x, g->lulu.y) < 120.0f);
    CHECK(h.used); CHECK(away(h.x, h.y) < 160.0f);
    CHECK(g->nest_on == nest); CHECK(g->nest_age == age);   // the nest waits outside
    // and they work there: Pippi heals, Lulu attacks
    const int casts = g->lulu.casts;
    g->pl().hp = g->pl().max_hp * 0.4f;
    g->pip.heal_at = 0;
    for (int f = 0; f < 60 * 6 && g->rift.arena; ++f) step();
    if (who == 0) CHECK(g->pip.heal_at > float(g->time) - 6.5f); else CHECK(g->lulu.casts > casts);
  }
}

TEST_CASE("Gift codes: the Web's catalogue, one claim per group and a file that never pays twice") {
  char out[giftcode::kCodeMax + 1];
  CHECK(giftcode::normalize("  quadonate ", out)); CHECK(std::string(out) == "QUADONATE");
  CHECK_FALSE(giftcode::normalize("abc", out)); CHECK_FALSE(giftcode::normalize("mã quà", out)); CHECK_FALSE(giftcode::normalize("a b c d", out));
  const giftcode::Entry* e = giftcode::find("chuyensinh716250");
  REQUIRE(e);
  CHECK(e->group == giftcode::kNoticeGroup); CHECK(e->r.coins == 15000); CHECK(e->r.t10 == 3); CHECK(e->r.arena == 300); CHECK(e->r.coop == 300);
  CHECK(giftcode::find("CHUYENSINH716251") == nullptr);
  giftcode::Claims c;
  giftcode::Reward r;
  CHECK(giftcode::redeem(c, "CHUYENSINH716250", giftcode::kDec8 - 1, r) == giftcode::GC_EARLY); CHECK(c.groups == 0);
  CHECK(giftcode::redeem(c, "CHUYENSINH716250", giftcode::kDec8, r) == giftcode::GC_OK); CHECK(r.coins == 15000);
  CHECK(giftcode::redeem(c, "CHUYENSINH716250", giftcode::kDec8, r) == giftcode::GC_CLAIMED); CHECK(r.coins == 0);
  CHECK(giftcode::redeem(c, "QUADONATE", giftcode::kDec8, r) == giftcode::GC_OK); CHECK(r.t10 == 10);
  CHECK(giftcode::redeem(c, "QUADONATE071226", giftcode::kDec8, r) == giftcode::GC_CLAIMED);   // same group, other code
  uint32_t seen = 0;
  for (const auto& x : giftcode::kEntries) { CHECK(std::strlen(x.digest) == 64); seen |= 1u << x.group; }
  CHECK(seen == 0x7ffu); CHECK(giftcode::kEntryCount == 12);
  const std::string dir = std::filesystem::temp_directory_path().string();
  REQUIRE(giftcode::save(dir.c_str(), c));
  giftcode::Claims back;
  CHECK(giftcode::load(dir.c_str(), back)); CHECK(back.groups == c.groups);
  std::filesystem::rename(dir + "/gift-v1.dat", dir + "/gift-v1.dat.tmp");   // power cut before the last rename
  CHECK(giftcode::load(dir.c_str(), back)); CHECK(back.groups == c.groups);
  std::filesystem::remove(dir + "/gift-v1.dat.tmp");
  CHECK_FALSE(giftcode::load(dir.c_str(), back)); CHECK(back.groups == 0);
}

TEST_CASE("Recruit x1 costs one ticket, gives one Pokemon and counts for the pity") {
  Save s;
  s.t1 = 1; s.t10 = 5;
  const int pity = s.pity[1];
  Rng rng(7);
  PullResult out[100];
  int c1 = 0, c10 = 0;
  CHECK(gacha_cost(s, 1, false, c1, c10)); CHECK(c1 == 1); CHECK(c10 == 0);
  CHECK(gacha_pull(s, 1, 1, false, rng, 1, out) == 1);
  CHECK(s.t1 == 0); CHECK(s.t10 == 5); CHECK((s.pity[1] == pity + 1 || out[0].rarity == 5));
  CHECK(gacha_pull(s, 1, 1, false, rng, 1, out) == 0);
}

// ---- Raid fight, Explore mini-bosses and guards as in the Web 4.2.3 ----
TEST_CASE("PKMSVV100 Raid signatures: the same shapes as the Web code, for the 26 bosses, both phases, normal and shiny") {
  // count, a checksum of every number, the longest warning, type and colour: printed by the Web's own signaturePattern()
  struct Row { int dex, phase, shiny, n; float sum, wind; int type; uint32_t color; };
  static const Row kGold[] = {
{144,2,0,6,5239.50f,1.9700f,T_ICE,0xa6e8ff},
{144,2,1,8,6995.40f,2.2300f,T_ICE,0xa6e8ff},
{144,3,0,3,2511.78f,1.7300f,T_ICE,0xa6e8ff},
{144,3,1,5,4189.09f,1.7300f,T_ICE,0xa6e8ff},
{145,2,0,5,4548.25f,1.8400f,T_ELECTRIC,0xf6d94f},
{145,2,1,7,6343.05f,2.1600f,T_ELECTRIC,0xf6d94f},
{145,3,0,6,4899.60f,1.5400f,T_ELECTRIC,0xf6d94f},
{145,3,1,8,6532.80f,1.5400f,T_ELECTRIC,0xf6d94f},
{146,2,0,3,3124.50f,1.6600f,T_FIRE,0xff9460},
{146,2,1,5,5118.30f,2.0200f,T_FIRE,0xff9460},
{146,3,0,4,3755.50f,1.8000f,T_FIRE,0xff9460},
{146,3,1,6,5565.50f,1.8000f,T_FIRE,0xff9460},
{249,2,0,3,2864.55f,1.4500f,T_FLYING,0xb4dbea},
{249,2,1,5,4784.83f,1.5800f,T_FLYING,0xb4dbea},
{249,3,0,8,6964.50f,2.4500f,T_FLYING,0xb4dbea},
{249,3,1,10,8700.50f,2.8000f,T_FLYING,0xb4dbea},
{250,2,0,7,6663.50f,1.8000f,T_FIRE,0xffb44e},
{250,2,1,9,8580.50f,2.0000f,T_FIRE,0xffb44e},
{250,3,0,3,2623.84f,1.6400f,T_FIRE,0xffb44e},
{250,3,1,5,4406.07f,2.0800f,T_FIRE,0xffb44e},
{382,2,0,3,2793.18f,1.3800f,T_WATER,0x71b4ff},
{382,2,1,5,4655.30f,1.3800f,T_WATER,0x71b4ff},
{382,3,0,10,9041.80f,2.3000f,T_WATER,0x71b4ff},
{382,3,1,14,12632.40f,2.4200f,T_WATER,0x71b4ff},
{383,2,0,7,6170.18f,2.0400f,T_GROUND,0xdb9863},
{383,2,1,9,7984.39f,2.3200f,T_GROUND,0xdb9863},
{383,3,0,15,15650.70f,2.7600f,T_GROUND,0xdb9863},
{383,3,1,19,19760.50f,2.8200f,T_GROUND,0xdb9863},
{384,2,0,3,2865.30f,1.3800f,T_DRAGON,0xbfa3ff},
{384,2,1,5,4529.90f,1.5600f,T_DRAGON,0xbfa3ff},
{384,3,0,3,2622.58f,1.1500f,T_DRAGON,0xbfa3ff},
{384,3,1,5,4386.52f,1.1500f,T_DRAGON,0xbfa3ff},
{483,2,0,5,4770.70f,2.0500f,T_DRAGON,0x95bbff},
{483,2,1,7,6548.00f,2.0500f,T_DRAGON,0x95bbff},
{483,3,0,3,2855.32f,1.8400f,T_STEEL,0x95bbff},
{483,3,1,5,4792.26f,2.2800f,T_STEEL,0x95bbff},
{484,2,0,3,2386.44f,1.7500f,T_DRAGON,0xe4acf5},
{484,2,1,5,3980.90f,1.7500f,T_DRAGON,0xe4acf5},
{484,3,0,4,3901.59f,2.0900f,T_WATER,0xe4acf5},
{484,3,1,6,5727.75f,2.3300f,T_WATER,0xe4acf5},
{487,2,0,4,3979.50f,2.3500f,T_GHOST,0xc3a0f6},
{487,2,1,6,5849.50f,2.3500f,T_GHOST,0xc3a0f6},
{487,3,0,6,5495.29f,2.6000f,T_DRAGON,0xc3a0f6},
{487,3,1,8,7357.72f,2.6000f,T_DRAGON,0xc3a0f6},
{643,2,0,5,4781.79f,1.8400f,T_FIRE,0x71cfff},
{643,2,1,7,6709.20f,2.1400f,T_FIRE,0x71cfff},
{643,3,0,12,11613.70f,2.4200f,T_FIRE,0x71cfff},
{643,3,1,16,15497.30f,2.5200f,T_FIRE,0x71cfff},
{644,2,0,4,3660.10f,1.8400f,T_ELECTRIC,0x6bb8ff},
{644,2,1,6,5420.05f,2.0600f,T_ELECTRIC,0x6bb8ff},
{644,3,0,5,4228.64f,1.9000f,T_ELECTRIC,0x6bb8ff},
{644,3,1,7,5953.70f,2.2200f,T_ELECTRIC,0x6bb8ff},
{646,2,0,10,9007.00f,2.4000f,T_ICE,0xb9eaff},
{646,2,1,14,12643.40f,2.5600f,T_ICE,0xb9eaff},
{646,3,0,3,2973.48f,1.8500f,T_ICE,0xb9eaff},
{646,3,1,5,4978.57f,2.1500f,T_ICE,0xb9eaff},
{716,2,0,9,7416.00f,2.5000f,T_FAIRY,0xf5b6ff},
{716,2,1,13,10714.00f,2.6800f,T_FAIRY,0xf5b6ff},
{716,3,0,6,5073.80f,1.8600f,T_FAIRY,0xf5b6ff},
{716,3,1,8,6671.20f,1.8600f,T_FAIRY,0xf5b6ff},
{717,2,0,3,2723.18f,1.5100f,T_FLYING,0xe36b83},
{717,2,1,5,4555.43f,1.7200f,T_FLYING,0xe36b83},
{717,3,0,8,6991.20f,2.4300f,T_DARK,0xe36b83},
{717,3,1,12,10522.80f,2.5500f,T_DARK,0xe36b83},
{718,2,0,5,4429.29f,1.7400f,T_GROUND,0x75ed83},
{718,2,1,7,6143.39f,2.0000f,T_GROUND,0x75ed83},
{718,3,0,3,2442.95f,1.7200f,T_GROUND,0x75ed83},
{718,3,1,5,4089.59f,1.9600f,T_GROUND,0x75ed83},
{791,2,0,6,5521.43f,2.2000f,T_STEEL,0xffcd6e},
{791,2,1,8,7365.53f,2.3800f,T_STEEL,0xffcd6e},
{791,3,0,4,2356.70f,1.7400f,T_PSYCHIC,0xffcd6e},
{791,3,1,6,4132.62f,2.0400f,T_PSYCHIC,0xffcd6e},
{792,2,0,5,5010.32f,1.6900f,T_GHOST,0xb1a2ff},
{792,2,1,7,7032.20f,1.8500f,T_GHOST,0xb1a2ff},
{792,3,0,7,5818.30f,2.5500f,T_FAIRY,0xb1a2ff},
{792,3,1,9,7413.70f,2.5500f,T_FAIRY,0xb1a2ff},
{800,2,0,7,6655.10f,1.9900f,T_PSYCHIC,0xf5ceff},
{800,2,1,9,8568.90f,1.9900f,T_PSYCHIC,0xf5ceff},
{800,3,0,7,6581.90f,2.4900f,T_PSYCHIC,0xf5ceff},
{800,3,1,11,10419.00f,2.6300f,T_PSYCHIC,0xf5ceff},
{888,2,0,3,2759.65f,1.5800f,T_STEEL,0x86dfff},
{888,2,1,5,4626.41f,1.9400f,T_STEEL,0x86dfff},
{888,3,0,5,3844.75f,1.9200f,T_FIGHTING,0x86dfff},
{888,3,1,7,5415.43f,2.2200f,T_FIGHTING,0x86dfff},
{889,2,0,8,7666.30f,2.4400f,T_STEEL,0xf99791},
{889,2,1,10,9515.00f,2.5800f,T_STEEL,0xf99791},
{889,3,0,5,4862.54f,2.1400f,T_FIGHTING,0xf99791},
{889,3,1,7,6841.30f,2.6200f,T_FIGHTING,0xf99791},
{890,2,0,4,3497.26f,2.5500f,T_DRAGON,0xc077f5},
{890,2,1,6,5051.19f,2.5500f,T_DRAGON,0xc077f5},
{890,3,0,8,8060.15f,2.3600f,T_DRAGON,0xc077f5},
{890,3,1,12,12185.12f,2.6000f,T_DRAGON,0xc077f5},
{1007,2,0,4,4152.43f,1.9300f,T_FIGHTING,0xf28c6b},
{1007,2,1,6,6204.90f,2.3100f,T_FIGHTING,0xf28c6b},
{1007,3,0,8,6637.29f,2.5700f,T_DRAGON,0xf28c6b},
{1007,3,1,12,10019.36f,2.6900f,T_DRAGON,0xf28c6b},
{1008,2,0,7,6293.32f,2.3900f,T_ELECTRIC,0x8fb9ff},
{1008,2,1,11,9969.70f,2.5300f,T_ELECTRIC,0x8fb9ff},
{1008,3,0,6,6229.15f,2.6500f,T_DRAGON,0x8fb9ff},
{1008,3,1,8,8310.64f,2.6500f,T_DRAGON,0x8fb9ff},
{1024,2,0,10,8512.90f,2.5900f,T_NORMAL,0x92f2e5},
{1024,2,1,14,11959.80f,2.7500f,T_NORMAL,0x92f2e5},
{1024,3,0,5,4647.55f,2.1000f,T_ROCK,0x92f2e5},
{1024,3,1,7,5975.42f,2.4400f,T_ROCK,0x92f2e5}
  };
  for (const Row& r : kGold) {
    CAPTURE(r.dex); CAPTURE(r.phase); CAPTURE(r.shiny);
    RaidShape sh[kRaidMaxShapes];
    int type = -1; uint32_t color = 0;
    const int n = raid_signature(r.dex, r.phase, r.shiny != 0, 195, 0, 12, 100, 30, sh, type, color);
    REQUIRE(n == r.n);
    double s = 0; float w = 0;
    for (int i = 0; i < n; ++i) {
      const RaidShape& a = sh[i];
      s += a.x + 2 * a.y + 30 * a.delay + 5 * a.dmg + (a.beam ? 7 * std::cos(a.angle) + 11 * std::sin(a.angle) + a.len + a.w : 13 * a.r);
      w = std::max(w, a.delay);
    }
    CHECK(s == doctest::Approx(r.sum).epsilon(0.0002));
    CHECK(w == doctest::Approx(r.wind));
    CHECK(type == r.type); CHECK(color == r.color);
    CHECK(raid_signature_name(r.dex, r.phase)[0] != 0);
  }
  RaidShape sh[kRaidMaxShapes]; int type = 0; uint32_t color = 0;
  CHECK(raid_signature(150, 2, false, 0, 0, 10, 10, 30, sh, type, color) == 0);   // Mewtwo uses rain and beams
  CHECK(raid_signature(384, 1, false, 0, 0, 10, 10, 30, sh, type, color) == 0);
}

TEST_CASE("PKMSVV100 Raid cast order and team HP") {
  CHECK(raid_attack(384, 1, 1) == kRaidDash); CHECK(raid_attack(384, 1, 2) == kRaidBeam);
  CHECK(raid_attack(384, 2, 1) == kRaidSign); CHECK(raid_attack(384, 2, 2) == kRaidLeap); CHECK(raid_attack(384, 3, 2) == kRaidDash);
  CHECK(raid_attack(150, 1, 1) == kRaidOwn); CHECK(raid_attack(150, 2, 1) == kRaidRain); CHECK(raid_attack(150, 3, 3) == kRaidBeam); CHECK(raid_attack(150, 3, 2) == kRaidOwn);
  CHECK(raid_attack(643, 1, 1) == kRaidBeam); CHECK(raid_attack(643, 1, 2) == kRaidRain);
  CHECK(raid_attack(643, 3, 1) == kRaidSign); CHECK(raid_attack(643, 3, 2) == kRaidBeam); CHECK(raid_attack(643, 3, 4) == kRaidRain);
  CHECK(raid_team_hp(9600, 4, true) == 15360); CHECK(raid_team_hp(9600, 2, false) == 11520); CHECK(raid_team_hp(9600, 4, false) == 15360); CHECK(raid_team_hp(9600, 1, false) == 9600);
}

TEST_CASE("PKMSVV100 Raid fight: the Web's HP, phase floors, the lock, capped control, no levels and no drops") {
  for (int shiny = 0; shiny < 2; ++shiny) {
    std::unique_ptr<Game> gp(new Game()); Game& g = *gp;
    RunConfig c; c.dex = 25; c.seed = 77; c.judged = 1; c.nplayers = 2; c.raid = true; c.raid_ai = true; c.raid_dex = 643; c.raid_shiny = int8_t(shiny);
    for (int i = 0; i < 2; ++i) { c.members[i].dex = 25; c.members[i].immortal = true; }
    g.start_run(c);
    Input in[kMaxPlayers] = {};
    for (int f = 0; f < 10; ++f) g.step(in);
    CHECK(g.state == ST_PLAYING); CHECK(g.pending_levels == 0);      // no free cards
    Enemy* b = g.enemy_by_id(g.rift.boss_id);
    REQUIRE(b); CHECK(b->raid);
    RaidProfile rp; REQUIRE(raid_profile(643, b->shiny, rp));
    CHECK(b->max_hp == std::round(rp.hp * 1.6f)); CHECK(b->dmg == rp.dmg); CHECK(b->spd == rp.spd);
    int guards = 0;
    for (const Enemy& e : g.enemies) if (e.guard_of == b->id) { ++guards; CHECK(e.max_hp >= b->max_hp * 0.299f); CHECK(e.max_hp <= b->max_hp * 0.501f); }
    CHECK(guards >= 1); CHECK(guards <= 3);
    enemy_apply_stun(*b, 5); CHECK(b->stun_t <= 0.6f);
    for (int phase = 1; phase <= 2; ++phase) {
      CHECK(int(g.raid_fight.phase) == phase);
      enemy_hurt(g, *b, 1e8f, 0xffffff);
      CHECK_FALSE(b->dead);
      CHECK(b->hp == doctest::Approx(b->max_hp * kRaidFloor[phase - 1]).epsilon(0.001));
      enemy_hurt(g, *b, 1e8f, 0xffffff);                             // nothing gets through while it changes
      CHECK(b->hp == doctest::Approx(b->max_hp * kRaidFloor[phase - 1]).epsilon(0.001));
      g.step(in);
      CHECK(int(g.raid_fight.phase) == phase + 1); CHECK(g.raid_fight.lock > 1.0f);
      CHECK(b->dmg == doctest::Approx(rp.dmg * (phase == 1 ? 1.08f : 1.22f)));
      const float hp = b->hp;
      for (int f = 0; f < 60; ++f) { enemy_hurt(g, *b, 50, 0xffffff); g.step(in); }
      CHECK(b->hp == hp);
      for (int f = 0; f < 30; ++f) g.step(in);
      CHECK(g.raid_fight.lock == 0.0f);
    }
    CHECK(b->ai.fury);
    int sign = 0;
    for (int f = 0; f < 60 * 12 && !sign; ++f) { g.step(in); if (b->ai.cast == BA_SIGN) sign = g.hazards.n; }
    CHECK(sign >= 9);                                                // Fusion Flare: two rings
    const int drops = g.pickups.n;
    enemy_hurt(g, *b, 1e8f, 0xffffff);
    CHECK(b->dead); CHECK(g.pickups.n == drops);
    for (int f = 0; f < 60; ++f) g.step(in);
    for (const Enemy& e : g.enemies) CHECK(e.guard_of == 0);         // they left with it
  }
}

TEST_CASE("PKMSVV100 Explore mini-bosses: 3, 6, 9, 12 and 15 min, the Web's numbers and the region's species") {
  double hp = 0, dmg = 0;
  minis::scale(0, 180, 1, -1, hp, dmg);
  CHECK(1890 * hp == doctest::Approx(2112.95).epsilon(0.001)); CHECK(dmg == doctest::Approx(1.3 * 0.86));
  minis::scale(4, 900, 1, -1, hp, dmg);
  CHECK(21600 * hp == doctest::Approx(81000)); CHECK(dmg == doctest::Approx(2.5 * 1.25));
  minis::scale(1, 360, 1, 0, hp, dmg);
  CHECK(hp == doctest::Approx(1.6 * 0.92 * 0.76 * 0.70 * 0.49).epsilon(0.001)); CHECK(dmg == doctest::Approx(1.6 * 0.92 * 0.70 * 0.70 * 0.49).epsilon(0.001));
  for (int region : {0, 6}) {
    std::unique_ptr<Game> gp(new Game()); Game& g = *gp;
    RunConfig c; c.dex = 25; c.seed = uint32_t(91 + region); c.judged = 1; c.kanto_only = true;
    c.pkmsvv_region_index = decltype(c.pkmsvv_region_index)(region); c.pkmsvv_region_gen = decltype(c.pkmsvv_region_gen)(region + 1);
    g.start_run(c);
    Input in[kMaxPlayers] = {};
    for (int s = 0; s < minis::kSlots; ++s) {
      CAPTURE(region); CAPTURE(s);
      g.enemies.clear(); g.time = minis::kSlot[s].at + 0.01;
      g.rift.check_t = 99;
      const int before = g.spawner.mini_idx;
      CHECK(before == s);
      g.state = ST_PLAYING;
      g.step(in);
      CHECK(g.spawner.mini_idx == s + 1);
      int found = 0, guards = 0;
      for (const Enemy& e : g.enemies) {
        guards += e.guard_of != 0;
        if (!e.boss || e.id == g.pkmsvv_badge_boss_id) continue;
        ++found;
        const Mon* m = mon_by_dex(e.dex);
        REQUIRE(m); CHECK(m->gen == region + 1); CHECK_FALSE(m->leg); CHECK(m->rarity <= 3);
        double h = 0, d = 0;
        minis::scale(s, double(minis::kSlot[s].at), 1, region, h, d);
        CHECK(e.max_hp == doctest::Approx(minis::kSlot[s].hp * 1.35 * h * (m->rarity == 3 ? 1.2 : 1)).epsilon(0.01));
      }
      CHECK(found == 1); CHECK(guards >= 1);
      if (s == 4) CHECK(g.enemy_by_id(g.pkmsvv_badge_boss_id) != nullptr);   // the 15-minute boss comes as well
    }
  }
}

TEST_CASE("PKMSVV100 boss guards: they follow, act, survive on their own HP and never open the Pokedex") {
  std::unique_ptr<Game> gp(new Game()); Game& g = *gp;
  RunConfig c; c.dex = 25; c.seed = 5; c.judged = 1; c.kanto_only = true;
  g.start_run(c);
  Input in[kMaxPlayers] = {};
  g.time = 180.01;
  g.step(in);
  int32_t boss = 0;
  for (const Enemy& e : g.enemies) if (e.boss) boss = e.id;
  REQUIRE(boss);
  for (int f = 0; f < 60 * 10; ++f) { if (g.state != ST_PLAYING) break; g.step(in); }
  Enemy* b = g.enemy_by_id(boss);
  REQUIRE(b);
  int32_t one = 0; int dex = 0;
  for (Enemy& e : g.enemies) if (e.guard_of == boss) { CHECK(dist(e.x, e.y, b->x, b->y) < 600); one = e.id; dex = e.dex; }
  REQUIRE(one);
  enemy_hurt(g, *g.enemy_by_id(one), 1e8f, 0xffffff);
  CHECK(((g.defeated[dex >> 3] >> (dex & 7)) & 1) == 0);
  CHECK(b->hp > 0);
}

TEST_CASE("PKMSVV100 Web 4.2.3 numbers: Tower routes open one after the other") {
  using namespace ps::tower;
  Record n, h;
  CHECK(can_enter(n, h, 0)); CHECK_FALSE(can_enter(n, h, 1)); CHECK_FALSE(can_enter(n, h, 2));
  auto climb = [](Record& r) { for (int f = 1; f <= kMaxFloor; ++f) { REQUIRE(complete(r, f)); if (f % 10 == 0 && f < kMaxFloor) REQUIRE(claim(r, f)); } };
  climb(n);
  CHECK_FALSE(can_enter(n, h, 1));                              // the summit must also be paid
  REQUIRE(claim(n, kMaxFloor));
  CHECK(can_enter(n, h, 1)); CHECK_FALSE(can_enter(n, h, 2));
  climb(h); REQUIRE(claim(h, kMaxFloor));
  CHECK(can_enter(n, h, 2)); CHECK_FALSE(can_enter(Record(), h, 2)); CHECK_FALSE(can_enter(n, h, 3));
}

TEST_CASE("PKMSVV100 Web 4.2.3 numbers: level cards multiply and the Power card eases off in Explore only") {
  auto mk = [](bool explore) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = 9; c.judged = 1; c.kanto_only = explore; c.raid = !explore;
    g->start_run(c);
    return g;
  };
  for (const bool explore : {true, false}) {
    auto g = mk(explore); Player& p = g->players[0];
    p.nmoves = 4;
    const float a0 = p.atk_mul, s0 = p.spd_mul, c0 = p.cd_mul;
    auto take = [&](int stat) { Card k; k.type = CT_STAT; k.stat = int8_t(stat); levelup_apply(*g, p, k); };
    for (int i = 0; i < 25; ++i) take(LS_ATK);
    const double want = explore ? std::pow(1.10, 10) * std::pow(1.06, 10) * std::pow(1.03, 5) : std::pow(1.10, 25);
    CHECK(p.atk_mul / a0 == doctest::Approx(want).epsilon(0.001));
    take(LS_SPD); take(LS_SPD); CHECK(p.spd_mul / s0 == doctest::Approx(1.07 * 1.07).epsilon(0.001));
    take(LS_CD); take(LS_CD); CHECK(p.cd_mul / c0 == doctest::Approx(0.92 * 0.92).epsilon(0.001));
  }
}

TEST_CASE("PKMSVV100 Web 4.2.3 numbers: one card is a new attack until three are held") {
  for (uint32_t seed = 1; seed <= 40; ++seed) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = seed; c.judged = 1; c.kanto_only = true;
    g->start_run(c);
    Player& p = g->players[0];
    int attacks = 0;
    for (int i = 0; i < p.nmoves; ++i) attacks += !kind_is_status(p.moves[i].kind());
    REQUIRE(attacks < 3);
    p.level = 2;
    levelup_offer(*g, p);
    bool found = false;
    for (int i = 0; i < p.ncards; ++i) found = found || (p.cards[i].type == CT_NEW && !kind_is_status(kMoves[p.cards[i].move].kind));
    CHECK(found);
  }
}

TEST_CASE("PKMSVV100 Web 4.2.3 numbers: Berry Rescue bosses are Munchlax and a giant Snorlax") {
  for (uint32_t seed = 1; seed <= 12; ++seed) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = seed; c.judged = 1; c.rescue = true; c.nplayers = 2;
    for (int i = 0; i < 2; ++i) c.members[i].dex = 25;
    g->start_run(c);
    g->debug_immortal = true;
    Input in[kMaxPlayers] = {};
    for (int k = 0; k < 2; ++k) {
      for (int i = 0; i < 3; ++i) g->rescue_hp[i] = 180;
      g->enemies.clear();
      g->time = k == 0 ? 240.01 : 479.99;
      for (int f = 0; f < 3 && g->rescue_boss <= k; ++f) g->step(in);
      const Enemy* b = nullptr;
      for (const Enemy& e : g->enemies) if (e.boss) b = &e;
      REQUIRE(b);
      CHECK(b->dex == (k == 0 ? 446 : 143));
      CHECK(b->max_hp >= (k == 0 ? 3800.0f * 2 : 7900.0f * 5));
    }
  }
}

TEST_CASE("PKMSVV100 Web 4.2.3 numbers: one farm mini-boss in Arena Solo and one per Champion wave") {
  std::unique_ptr<Game> g(new Game());
  RunConfig c; c.dex = 25; c.seed = 21; c.judged = 1; c.arena = true;
  CHECK(c.arena_prep == 300.0f);
  g->start_run(c);
  g->debug_immortal = true;
  Input in[kMaxPlayers] = {};
  g->arena_t = 239.0f; g->step(in);
  CHECK(g->champ_bosses == 0);
  g->arena_t = 240.0f; g->step(in);
  int bosses = 0;
  for (const Enemy& e : g->enemies) if (e.boss) { ++bosses; CHECK(e.max_hp >= 450.0f); }
  CHECK(bosses == 1);
  for (int region = 1; region <= 10; region += 3) {
    std::unique_ptr<Game> h(new Game());
    RunConfig k; k.dex = 25; k.seed = 3; k.judged = 1; k.arena = true; k.champion = int8_t(region);
    h->start_run(k);
    h->debug_immortal = true;
    h->step(in);
    h->champ_t = 240.0f; h->step(in);
    CHECK(h->champ_bosses == 1);
    bool ok = false; const int* pool = nullptr; const int n = champ_pool(region - 1, &pool);
    for (const Enemy& e : h->enemies) if (e.boss) for (int i = 0; i < n; ++i) ok = ok || e.dex == pool[i];
    CHECK(ok);
  }
}

TEST_CASE("PKMSVV100 pad: the Web's default buttons, conflicts, menu swap and file") {
  pad::Map m;
  CHECK(pad::valid(m));
  CHECK(m.b[pad::DASH] == pad::X);
  CHECK(m.b[pad::USE] == pad::Y);
  CHECK(m.b[pad::MEGA] == pad::L);
  CHECK(m.b[pad::SPEED] == pad::R);
  CHECK(m.b[pad::PAUSE] == pad::START);
  CHECK(pad::bit(pad::A) == 1u);
  CHECK(pad::bit(pad::L) == (1u << 9));
  CHECK(pad::bit(pad::R) == (1u << 8));
  pad::Map c = m;
  c.b[pad::MEGA] = pad::R;                 // speed is already there
  CHECK_FALSE(pad::valid(c));
  c = m; c.b[pad::REROLL] = pad::Y;        // never a card button
  CHECK_FALSE(pad::valid(c));
  c = m; c.b[pad::USE] = pad::A;           // Orb on the confirm button is fine: two different moments
  CHECK(pad::valid(c));
  CHECK(pad::menu_bits(m, 0xffffu) == 0xffffu);
  c = m; c.b[pad::CONFIRM] = pad::B; c.b[pad::BACK] = pad::A;
  REQUIRE(pad::valid(c));
  CHECK(pad::menu_bits(c, pad::bit(pad::B)) == pad::bit(pad::A));
  CHECK(pad::menu_bits(c, pad::bit(pad::A)) == pad::bit(pad::B));
  CHECK(pad::menu_bits(c, pad::bit(pad::X) | pad::bit(pad::L)) == (pad::bit(pad::X) | pad::bit(pad::L)));
  c = m; c.b[pad::CONFIRM] = pad::Y;       // every face button keeps exactly one part
  uint32_t seen = 0;
  for (int b = pad::A; b <= pad::Y; ++b) seen |= pad::menu_bits(c, pad::bit(b));
  CHECK(seen == (pad::bit(pad::A) | pad::bit(pad::B) | pad::bit(pad::X) | pad::bit(pad::Y)));
  CHECK(pad::menu_bits(c, pad::bit(pad::Y)) == pad::bit(pad::A));
  std::remove(pad::path(".").c_str());
  pad::Map r;
  CHECK_FALSE(pad::load(".", r));
  REQUIRE(pad::save(".", c));
  REQUIRE(pad::load(".", r));
  for (int a = 0; a < pad::ACTIONS; ++a) CHECK(r.b[a] == c.b[a]);
  if (FILE* f = std::fopen(pad::path(".").c_str(), "wb")) { std::fputs("PAD1\1\1\1\1\1\1\1\1\1\1", f); std::fclose(f); }
  r = pad::Map();
  CHECK_FALSE(pad::load(".", r));          // a damaged file keeps the defaults
  CHECK(r.b[pad::CONFIRM] == pad::A);
  std::remove(pad::path(".").c_str());
}

TEST_CASE("PKMSVV100 lab theme: the Web's three rooms and when each is open") {
  using namespace labtheme;
  CHECK_FALSE(winter_active(1796083199, false));
  CHECK(winter_active(1796083200, false));
  CHECK_FALSE(winter_active(1798761600, false));
  for (int64_t t = 1796083200; t < 1798761600; t += 43200) CHECK_FALSE(winter_active(t));   // retired: no date brings it back
  CHECK(kListed == 2);
  CHECK(resolve(WINTER, 5, winter_active(1797000000)) == CLASSIC);    // a console that had chosen the Christmas room
  CHECK(resolve(NONE, 0, true) == WINTER);
  CHECK(resolve(NONE, 5, false) == CLASSIC);
  CHECK(resolve(WINTER, 5, false) == CLASSIC);
  CHECK(resolve(FULL, 4, true) == CLASSIC);
  CHECK(resolve(FULL, 5, true) == FULL);
  CHECK(resolve(CLASSIC, 5, true) == CLASSIC);
  team::Levels t{};
  coopwallet::Wallet w;
  CHECK(maxed(t, w) == 0);
  w.research[team::VITAL] = uint8_t(team::def(team::VITAL).max);
  CHECK(maxed(t, w) == 0);                 // both perks of the machine are needed
  w.research[team::GUARD] = uint8_t(team::def(team::GUARD).max);
  CHECK(maxed(t, w) == 1);
  for (int i = 0; i < team::COUNT; ++i) w.research[i] = uint8_t(team::def(i).max);
  CHECK(maxed(t, w) == 5);
  std::remove(labtheme::path(".").c_str());
  CHECK(labtheme::load(".") == NONE);
  REQUIRE(labtheme::save(".", FULL));
  CHECK(labtheme::load(".") == FULL);
  CHECK_FALSE(labtheme::save(".", 7));
  std::remove(labtheme::path(".").c_str());
}

TEST_CASE("PKMSVV100 recruit: the guarantee waits while no 5-star is open, then pays at once") {
  using namespace ps;
  std::unique_ptr<Save> s(new Save());
  save_from_json(*s, "{}");
  static uint8_t open[(kMaxDex >> 3) + 1];
  std::memset(open, 0, sizeof(open));
  auto unlock = [&](int d) { open[d >> 3] |= uint8_t(1 << (d & 7)); };
  int five = 0, low = 0;
  for (int i = 0; i < kDexCount; ++i) {
    if (kDex[i].gen != 1 || kDex[i].reg) continue;
    if (kDex[i].rarity == 5) { if (!five) five = kDex[i].dex; }
    else if (kDex[i].rarity <= 2 && low < 12) { unlock(kDex[i].dex); ++low; }
  }
  REQUIRE(five > 0);
  gacha_open_dex = open;
  Rng rng(11);
  static PullResult out[100];
  s->t1 = 1000;
  CHECK_FALSE(gacha_can_legend(1));
  for (int k = 0; k < 3; ++k) {
    REQUIRE(gacha_pull(*s, 100, 1, false, rng, 1, out) == 100);
    for (const PullResult& r : out) CHECK(r.rarity < 5);
  }
  CHECK(s->pity[1] == kPity5);
  unlock(five);
  CHECK(gacha_can_legend(1));
  REQUIRE(gacha_pull(*s, 1, 1, false, rng, 1, out) == 1);
  CHECK(out[0].rarity == 5);
  CHECK(s->pity[1] == 0);
  gacha_open_dex = nullptr;
}

TEST_CASE("PKMSVV100 every move fires in every PKMSVV mode, with each player's own skill slots") {
  using namespace ps;
  RunConfig c;
  c.seed = 5; c.nplayers = 2; c.pkmsvv_mega = true; c.kanto_only = false;
  for (int i = 0; i < 2; ++i) { c.members[i].dex = 25; c.members[i].immortal = true; }
  c.members[0].move_slots = 8; c.members[1].move_slots = 3;
  c.dex = 25;
  uint8_t buf[1400];
  const int n = net::write_config(c, buf, sizeof(buf));
  REQUIRE(n > 0);
  RunConfig d;
  REQUIRE(net::read_config(buf, n, d));
  CHECK(d.members[0].move_slots == 8);
  CHECK(d.members[1].move_slots == 3);
  std::unique_ptr<Game> g(new Game());
  g->start_run(d, nullptr);
  CHECK(g->players[0].max_moves == 8);
  CHECK(g->players[1].max_moves == 3);
  Player& p = g->players[0];
  REQUIRE(player_add_move(*g, p, move_index("water-gun")));
  p.active_slot = 0;
  Input in[4];
  for (auto& m : p.moves) m.cast_at = -1;
  int fired = 0;
  for (int t = 0; t < 60 * 40 && fired < 2; ++t) {
    if (g->state == ST_LEVELUP) for (int k = 0; k < 2; ++k) { in[k].cmd = CMD_CARD; in[k].arg = 0; } else for (auto& x : in) x = Input();
    g->step(in);
    fired = 0;
    for (int i = 0; i < 2; ++i) if (p.moves[i].cast_at > 0) ++fired;
  }
  CHECK(fired == 2);
}

TEST_CASE("PKMSVV100 Wisdom: once per run, +15% XP, only in Explore and the group run") {
  using namespace ps;
  RunConfig c;
  c.seed = 9; c.dex = 25; c.kanto_only = true; c.pkmsvv_mega = true; c.pkmsvv_region_gen = 1;
  std::unique_ptr<Game> g(new Game());
  g->start_run(c, nullptr);
  Player& p = g->players[0];
  int seen = 0;
  for (int i = 0; i < 600; ++i) { levelup_offer(*g, p); for (int k = 0; k < p.ncards; ++k) seen += p.cards[k].type == CT_WISDOM; }
  CHECK(seen > 0);
  const float xp = p.xp_mul;
  Card w; w.type = CT_WISDOM;
  levelup_apply(*g, p, w);
  CHECK(p.xp_mul == doctest::Approx(xp * 1.15f));
  levelup_apply(*g, p, w);
  CHECK(p.xp_mul == doctest::Approx(xp * 1.15f));
  for (int i = 0; i < 600; ++i) { levelup_offer(*g, p); for (int k = 0; k < p.ncards; ++k) CHECK(p.cards[k].type != CT_WISDOM); }
  p.wisdom = false; g->cfg.arena = true;
  for (int i = 0; i < 600; ++i) { levelup_offer(*g, p); for (int k = 0; k < p.ncards; ++k) CHECK(p.cards[k].type != CT_WISDOM); }
}

TEST_CASE("PKMSVV100 a boss cannot be kept stunned: one short window, then a recovery") {
  using namespace ps;
  Enemy e;
  e.boss = true; e.ctrl = 1;
  enemy_apply_stun(e, 5);
  CHECK(e.stun_t == doctest::Approx(0.65f));
  CHECK(e.hard_left == doctest::Approx(2.65f));
  e.stun_t = 0;
  enemy_apply_sleep(e, 3);
  CHECK(e.sleep_t == 0);        // still recovering
  e.hard_left = 0;
  enemy_apply_sleep(e, 3);
  CHECK(e.sleep_t == doctest::Approx(0.65f));
  Enemy m;                       // ordinary Pokémon: as before
  enemy_apply_stun(m, 2);
  CHECK(m.stun_t == doctest::Approx(2.0f));
}

// ---- Web 4.2.3: Legendary "+" moves, regional forms in Explore, Eternamax in the Galar final ----

TEST_CASE("PKMSVV100 signature plus: 26 Legendary moves, +70% damage and nothing else") {
  int n = 0;
  for (int i = 0; i < kMoveCount; ++i) {
    if (!move_plus_name(i)) continue;
    ++n;
    CAPTURE(kMoves[i].name);
    CHECK(kMoves[i].only[0] > 0);
    MoveInst m = move_instance(i);
    EvoInfo ev; uint8_t st[LS_COUNT] = {};
    CHECK_FALSE(move_plus_info(m, st, ev));                    // not at the top level yet
    while (move_level_up(m)) {}
    REQUIRE(move_plus_info(m, st, ev)); CHECK_FALSE(ev.ready); CHECK(ev.need == LS_ATK);
    st[LS_ATK] = 1;
    REQUIRE(move_plus_info(m, st, ev)); CHECK(ev.ready);
    const MoveInst was = m;
    REQUIRE(move_evolve(m));
    CHECK(m.v[MS_DMG] == doctest::Approx(was.v[MS_DMG] * 1.7f));
    for (int s = 0; s < MS_NUM; ++s) if (s != MS_DMG) CHECK(m.v[s] == was.v[s]);
    CHECK(std::string(m.name()) == std::string(kMoves[i].name) + " +");
    CHECK_FALSE(move_evolve(m)); CHECK_FALSE(move_plus_info(m, st, ev));
  }
  CHECK(n == 26);
}

TEST_CASE("PKMSVV100 signature plus: offered to its own Legendary in solo Explore only") {
  auto offered = [](int dex, int players, bool explore) {
    std::unique_ptr<Game> gp(new Game()); Game& g = *gp;
    RunConfig c; c.dex = dex; c.seed = 77; c.judged = 1; c.kanto_only = explore; c.nplayers = players;
    for (int i = 0; i < players; ++i) c.members[i].dex = dex;
    g.start_run(c);
    Player& p = g.players[0];
    p.nmoves = 1; p.moves[0] = move_instance(move_index("psystrike"), 5); p.stats_taken[LS_ATK] = 1; p.level = 20;
    int seen = 0;
    for (int k = 0; k < 40; ++k) { levelup_offer(g, p); for (int i = 0; i < p.ncards; ++i) seen += p.cards[i].type == CT_EVO; }
    return seen > 0;
  };
  CHECK(offered(150, 1, true));
  CHECK_FALSE(offered(25, 1, true));
  CHECK_FALSE(offered(150, 2, true));
  CHECK_FALSE(offered(150, 1, false));
}

TEST_CASE("PKMSVV100 regional forms: which one and when") {
  float seq = 0.5f; bool sh = false;
  auto next = [&] { return seq; };
  auto none = [](int, bool) { return false; };
  CHECK(forms::choose(6, 119, none, next, sh) == 0); CHECK(forms::choose(6, 1791, none, next, sh) == 0);
  for (int r = 0; r < 10; ++r) CHECK((forms::choose(r, 1000, none, next, sh) != 0) == (r >= 6 && r <= 8));
  Rng rng(9);
  for (float t : {120.0f, 300.0f, 600.0f, 900.0f}) for (int r = 6; r <= 8; ++r) for (int k = 0; k < 200; ++k) {
    const int d = forms::choose(r, t, none, [&] { return rng.next(); }, sh);
    if (!d) continue;   // (Paldea has a single form below Rare)
    const Mon* m = mon_by_dex(d);
    REQUIRE(m); CHECK(forms::region_of(m->reg) == r); CHECK(m->rarity <= forms::rarity_at(t));
    if (sh) CHECK(has_shiny(d));
  }
  // one that is missing always comes before one you have
  auto all_but = [](int d, bool) { return d != 1031; };
  for (int k = 0; k < 50; ++k) { const int d = forms::choose(6, 1000, all_but, [&] { return rng.next(); }, sh); if (!sh) CHECK(d == 1031); }
}

TEST_CASE("PKMSVV100 regional forms: they appear in Alola, join when beaten and drop nothing") {
  for (int region : {0, 6}) {
    std::unique_ptr<Game> gp(new Game()); Game& g = *gp;
    RunConfig c; c.dex = 25; c.seed = 41; c.judged = 1; c.kanto_only = true;
    c.pkmsvv_region_index = decltype(c.pkmsvv_region_index)(region); c.pkmsvv_region_gen = decltype(c.pkmsvv_region_gen)(region + 1);
    g.start_run(c);
    Input in[kMaxPlayers] = {};
    int seen = 0;
    for (int f = 0; f < 60 * 10 && !seen; ++f) {
      if (f == 0) g.time = 120.01;
      g.rift.check_t = 99; g.state = ST_PLAYING; g.players[0].hp = g.players[0].max_hp;
      g.step(in);
      for (const Enemy& e : g.enemies) seen += e.form;
    }
    CHECK(seen == (region == 6 ? 1 : 0));
    if (!seen) continue;
    CHECK(g.spawner.form_n == 1); CHECK(g.spawner.form_next == doctest::Approx(g.time + 90).epsilon(0.02));
    Enemy* e = g.enemy_by_id(g.spawner.form_id);
    REQUIRE(e);
    CHECK_FALSE(e->boss); CHECK(e->xp == 0); CHECK(mon_by_dex(e->dex)->reg == 1);
    const int dex = e->dex, drops = g.pickups.n;
    enemy_hurt(g, *e, 1e8f, 0xffffff);
    CHECK(e->dead); CHECK(g.pickups.n == drops);
    REQUIRE(g.nform == 1); CHECK(g.form_dex[0] == dex);
    CHECK(((g.defeated[dex >> 3] >> (dex & 7)) & 1) == 0);   // forms are met, never recruited with tickets
  }
}

TEST_CASE("PKMSVV100 regional forms: names and a Rank file of their own") {
  forms::rename_all(); forms::rename_all();
  CHECK(std::string(mon_by_dex(1026)->name) == "Rattata Alola");
  CHECK(std::string(mon_by_dex(1038)->name) == "Growlithe Hisui");
  CHECK(std::string(mon_by_dex(1056)->name) == "Tauros Paldea (Thủy)");
  std::unique_ptr<rank::Ranks> r(new rank::Ranks()), a(new rank::Ranks()), b(new rank::Ranks());
  r->level[25] = 2; r->fav[1031] = true;
  CHECK(rank::add_copy(*r, 1031)); CHECK(rank::auto_rank(*r, 1031) == 1);
  const std::string nat = rank::serialize(*r), form = rank::serialize(*r, true);
  CHECK(nat == "v1 25:2:0"); CHECK(form == "v1 1031:1:0 f1031");   // an older build still reads the first one
  REQUIRE(rank::parse(nat, *a)); REQUIRE(rank::parse(form, *b));
  CHECK(a->level[25] == 2); CHECK(b->level[1031] == 1); CHECK(b->fav[1031]);
}

TEST_CASE("PKMSVV100 Eternamax: the Galar final changes form at 55% and only the second fall wins") {
  std::unique_ptr<Game> gp(new Game()); Game& g = *gp;
  RunConfig c; c.dex = 25; c.seed = 12; c.judged = 1; c.kanto_only = true; c.pkmsvv_region_index = 7; c.pkmsvv_region_gen = 8;
  g.start_run(c);
  Input in[kMaxPlayers] = {};
  auto step = [&] { g.rift.check_t = 99; g.state = ST_PLAYING; g.players[0].dead = false; g.players[0].hp = g.players[0].max_hp; g.players[0].invuln = 1; g.step(in); };
  g.time = 1800.01; g.spawner.boss_idx = 1; g.spawner.mini_idx = minis::kSlots; g.pkmsvv_badge_claimed = true;
  step();
  Enemy* e = g.enemy_by_id(g.pkmsvv_final_boss_id);
  REQUIRE(e); CHECK(e->dex == 890); REQUIRE(e->emx == 1);
  const int32_t id = e->id;
  const float max_hp = e->max_hp, dmg = e->dmg;
  enemy_hurt(g, *e, 1e9f, 0xffffff);                       // one huge hit cannot skip the second form
  CHECK_FALSE(e->dead); CHECK(e->emx == 2); CHECK(e->max_hp == max_hp); CHECK(e->hp == doctest::Approx(max_hp * 0.55f).epsilon(0.001));
  CHECK(e->dmg == doctest::Approx(dmg * 1.2f)); CHECK(e->atk_type == T_DRAGON); CHECK_FALSE(g.pkmsvv_region_victory);
  const float hp = e->hp;
  enemy_hurt(g, *e, 1000, 0xffffff); CHECK(e->hp == hp);   // untouchable while it changes
  int beams = 0, zones = 0;
  for (int f = 0; f < 60 * 40; ++f) {
    step();
    e = g.enemy_by_id(id); REQUIRE(e);
    e->hp = std::max(e->hp, hp * 0.9f);
    for (const Hazard& h : g.hazards) if (h.own == id && h.t <= 0.02f) { beams += h.beam && h.w == 62; zones += !h.beam && h.r == 45; }
  }
  CHECK(beams > 0); CHECK(zones >= 3);
  enemy_apply_stun(*e, 5); CHECK(e->stun_t <= 0.5f);
  enemy_hurt(g, *e, 1e9f, 0xffffff);
  CHECK(e->dead); CHECK(g.pkmsvv_region_victory);
}

// ---------------- Cộng hưởng, Chuyển Sinh milestones, Orb achievements ----------------
namespace {
std::unique_ptr<ps::Game> reso_game(const char* a, const char* b, int bp = 0, int dex = 25) {
  using namespace ps;
  RunConfig c;
  c.seed = 11; c.dex = int16_t(dex); c.kanto_only = true; c.pkmsvv_mega = true; c.pkmsvv_region_gen = 1; c.prestige_bp = uint16_t(bp);
  std::unique_ptr<Game> g(new Game());
  g->start_run(c, nullptr);
  Player& p = g->players[0];
  p.nmoves = p.nslots = 0;
  for (const char* id : {a, b}) if (id) REQUIRE(player_add_move(*g, p, move_index(id)));
  for (int i = 0; i < p.nmoves; ++i) p.moves[i].lvl = int8_t(move_max_lvl());
  g->enemies.clear();
  return g;
}
ps::Enemy* reso_foe(ps::Game& g, float x, float hp = 1000) {
  using namespace ps;
  EnemyDef d;
  d.dex = 19; d.hp = hp; d.spd = 1; d.dmg = 1; d.xp = 1;
  Enemy* e = enemy_spawn(g, d, x, 0, Scale3());
  REQUIRE(e);
  e->x = x; e->y = 0; e->max_hp = e->hp = hp; e->boss = e->legend = false; e->shield = 0;
  return e;
}
}  // namespace

TEST_CASE("PKMSVV100 resonance: two maximum moves, once per run, solo Explore only") {
  using namespace ps;
  auto g = reso_game("ember", "air-slash");
  Player& p = g->players[0];
  CHECK(resonance_ready(*g, p, RS_FIRE_WIND));
  CHECK_FALSE(resonance_ready(*g, p, RS_WATER_ELECTRIC));
  CHECK(resonance_card(*g, p) == RS_FIRE_WIND);
  p.moves[1].lvl = 4;
  CHECK_FALSE(resonance_ready(*g, p, RS_FIRE_WIND));
  CHECK(resonance_pair(p, RS_FIRE_WIND, false));
  p.moves[1].lvl = 5;
  for (int k = 0; k < 9; ++k) {
    const RunConfig was = g->cfg;
    if (k == 0) g->cfg.arena = true;
    if (k == 1) g->cfg.raid = true;
    if (k == 2) g->cfg.rescue = true;
    if (k == 3) g->cfg.royale = true;
    if (k == 4) g->cfg.eggrush = true;
    if (k == 5) g->cfg.fossil = true;
    if (k == 6) g->cfg.tower = 0;
    if (k == 7) g->cfg.kanto_only = false;
    if (k == 8) g->nplayers = 2;
    CHECK_FALSE(resonance_ready(*g, p, RS_FIRE_WIND));
    g->cfg = was; g->nplayers = 1;
  }
  // the card is in every offer until it is taken, and both moves stay
  for (int i = 0; i < 50; ++i) {
    levelup_offer(*g, p);
    int n = 0;
    for (int k = 0; k < p.ncards; ++k) n += p.cards[k].type == CT_RESONANCE;
    CHECK(n == 1);
    CHECK(p.ncards == 3);
  }
  Card c; c.type = CT_RESONANCE; c.move = RS_FIRE_WIND;
  levelup_apply(*g, p, c);
  CHECK(g->res_id == RS_FIRE_WIND);
  CHECK(p.nmoves == 2);
  CHECK_FALSE(resonance_activate(*g, p, RS_FIRE_WIND));
  levelup_offer(*g, p);
  for (int k = 0; k < p.ncards; ++k) CHECK(p.cards[k].type != CT_RESONANCE);
  g->start_run(g->cfg, nullptr);
  CHECK(g->res_id < 0);
}

TEST_CASE("PKMSVV100 resonance: mark, reaction, cooldown and boss share") {
  using namespace ps;
  auto g = reso_game("ember", "air-slash");
  Player& p = g->players[0];
  const MoveInst &fire = p.moves[0], &wind = p.moves[1];
  Enemy *a = reso_foe(*g, 400), *b = reso_foe(*g, 450), *far = reso_foe(*g, 700);
  g->rebuild_grid();
  CHECK(resonance_after_hit(*g, p, *a, fire, 100) == 0);   // nothing chosen yet
  REQUIRE(resonance_activate(*g, p, RS_FIRE_WIND));
  CHECK(resonance_after_hit(*g, p, *a, wind, 100) == 0);   // no fire mark: the order matters
  CHECK(resonance_after_hit(*g, p, *a, fire, 100) == 0);
  b->boss = true;
  CHECK(resonance_after_hit(*g, p, *a, wind, 100) == 2);
  CHECK(a->hp == doctest::Approx(955)); CHECK(b->hp == doctest::Approx(977)); CHECK(far->hp == doctest::Approx(1000));   // 45, half on a boss
  CHECK(a->slow == doctest::Approx(0.2f)); CHECK(b->slow_t == doctest::Approx(0.35f));
  resonance_after_hit(*g, p, *a, fire, 100);
  CHECK(resonance_after_hit(*g, p, *a, wind, 100) == 0);   // 3 s between reactions
  g->time += 3.1;
  CHECK(resonance_after_hit(*g, p, *a, wind, 100) == 2);
  g->time += 3.1;
  resonance_after_hit(*g, p, *a, fire, 100);
  g->time += 5.1;
  CHECK(resonance_after_hit(*g, p, *a, wind, 100) == 0);   // the mark is over
  resonance_after_hit(*g, p, *a, fire, 100);
  p.moves[0].lvl = 4;
  CHECK(resonance_after_hit(*g, p, *a, wind, 100) == 0);   // both moves must still be held at the top level
}

TEST_CASE("PKMSVV100 resonance: thunder leaves the marked enemy out, toxic bloom needs a defeat") {
  using namespace ps;
  {
    auto g = reso_game("water-gun", "thunder-shock");
    Player& p = g->players[0];
    Enemy* a = reso_foe(*g, 400);
    for (int i = 0; i < 6; ++i) reso_foe(*g, 410 + i * 10.0f);
    g->rebuild_grid();
    REQUIRE(resonance_activate(*g, p, RS_WATER_ELECTRIC));
    resonance_after_hit(*g, p, *a, p.moves[0], 100);
    CHECK(resonance_after_hit(*g, p, *a, p.moves[1], 100) == 4);
    CHECK(a->hp == doctest::Approx(1000));
  }
  {
    auto g = reso_game("poison-sting", "razor-leaf");
    Player& p = g->players[0];
    Enemy *a = reso_foe(*g, 400), *b = reso_foe(*g, 450);
    g->rebuild_grid();
    REQUIRE(resonance_activate(*g, p, RS_POISON_GRASS));
    resonance_after_hit(*g, p, *a, p.moves[0], 100);
    CHECK(resonance_after_hit(*g, p, *a, p.moves[1], 100) == 0);
    a->hp = 0; a->dead = true;
    CHECK(resonance_after_hit(*g, p, *a, p.moves[1], 100) == 1);
    CHECK(b->hp == doctest::Approx(950));
  }
}

TEST_CASE("PKMSVV100 prestige milestones: the Web's numbers, only in its modes") {
  using namespace ps;
  auto base = reso_game("ember", nullptr), five = reso_game("ember", nullptr, prestige_bp(5)), top = reso_game("ember", nullptr, prestige_bp(100));
  const Player &p0 = base->players[0], &p5 = five->players[0];
  Player& p = top->players[0];
  CHECK(p0.cs_level == 0);
  CHECK(p5.spd_mul == doctest::Approx(p0.spd_mul * 1.05f)); CHECK(p5.crit == doctest::Approx(p0.crit)); CHECK(p5.cd_mul == doctest::Approx(p0.cd_mul));
  CHECK(p.spd_mul == doctest::Approx(p0.spd_mul * 1.15f)); CHECK(p.crit == doctest::Approx(p0.crit + 0.05f)); CHECK(p.cd_mul == doctest::Approx(p0.cd_mul * 0.95f));
  CHECK(prestige_dealt(29, true, false) == 1.0f); CHECK(prestige_dealt(30, true, false) == doctest::Approx(1.1f));
  CHECK(prestige_dealt(90, true, false) == doctest::Approx(1.25f)); CHECK(prestige_dealt(90, false, false) == 1.0f);
  CHECK(prestige_taken(39, false) == 1.0f); CHECK(prestige_taken(40, false) == doctest::Approx(0.92f));
  CHECK(prestige_crit_damage(69) == 1.0f); CHECK(prestige_crit_damage(70) == 1.25f);
  CHECK(prestige_aura(9, false, 0) == 0); CHECK(prestige_aura(10, false, 0) == 0x56cfff); CHECK(prestige_aura(25, false, 0) == 0xc088ff);
  CHECK(prestige_aura(50, false, 0) == 0xffcd36); CHECK(prestige_aura(75, false, 0) == 0xff5050); CHECK(prestige_aura(100, true, 0) == 0xfffbe3);
  CHECK(prestige_aura(100, false, 0) != prestige_aura(100, false, 3));
  // damage dealt: ×1.25 on a boss
  Enemy* e = reso_foe(*top, 900);
  e->boss = true;
  enemy_hurt(*top, *e, 100, 0xffffff);
  CHECK(e->hp == doctest::Approx(875));
  // regeneration: 1% every five seconds
  Input in;
  p.regen_flat = 0; p.hp = p.max_hp * 0.5f;
  const float h = p.hp;
  for (int i = 0; i < 303; ++i) player_update(*top, p, in, 1 / 60.0f);
  CHECK(p.hp == doctest::Approx(h + std::max(1.0f, std::round(p.max_hp * 0.01f))));
  // awakening under 30%: 12 s, then 90 s from its start before the next one
  p.hp = p.max_hp * 0.2f; p.slow_t = 5;
  player_update(*top, p, in, 1 / 60.0f);
  CHECK(p.cs_active > 11.9f); CHECK(p.slow_t == 0);
  for (int i = 0; i < 60 * 13; ++i) { p.hp = p.max_hp * 0.2f; player_update(*top, p, in, 1 / 60.0f); }
  CHECK(p.cs_active == 0); CHECK(p.cs_cd > 70);
  // the revival, once
  p.hp = 1; p.invuln = 0;
  player_hurt(*top, p, 1e6f, -1, true, -1);
  CHECK_FALSE(p.dead); CHECK(p.hp == doctest::Approx(std::round(p.max_hp * 0.3f))); CHECK(p.invuln >= 1);
  p.hp = 1; p.invuln = 0;
  player_hurt(*top, p, 1e6f, -1, true, -1);
  CHECK(p.dead);
  // not a prestige mode of the Web
  RunConfig c;
  c.seed = 3; c.dex = 25; c.prestige_bp = uint16_t(prestige_bp(100)); c.rescue = true;
  top->start_run(c, nullptr);
  CHECK(top->players[0].cs_level == 0);
}

TEST_CASE("PKMSVV100 Orb achievements: goals, one payment each, own file") {
  using namespace ps;
  orbach::Stats s;
  CHECK(orbach::pending(s, 7) == 0);
  CHECK(orbach::pending(s, 8) == 1u << orbach::SLOT8);
  s.picked = 9; s.used = 9; s.mask = 31;
  CHECK(orbach::pending(s, 3) == 1u << orbach::ORB_FIRST);
  s.picked = s.used = 10; s.mask = 63; s.eight = 1;
  CHECK(orbach::pending(s, 8) == 63);
  s.done = 63;
  CHECK(orbach::pending(s, 8) == 0);
  CHECK(orbach::add(orbach::kCap - 1, 5) == orbach::kCap);
  const std::string dir = "orbach_test_dir";
  mkdir(dir.c_str(), 0755);
  REQUIRE(orbach::save(dir.c_str(), s));
  orbach::Stats b;
  REQUIRE(orbach::load(dir.c_str(), b));
  CHECK((b.picked == 10 && b.used == 10 && b.mask == 63 && b.eight == 1 && b.done == 63));
  FILE* f = std::fopen((dir + "/orbach-v1.dat").c_str(), "r+b");
  REQUIRE(f);
  std::fputc('X', f); std::fclose(f);
  CHECK_FALSE(orbach::load(dir.c_str(), b));
  CHECK(b.done == 0);
  std::remove((dir + "/orbach-v1.dat").c_str());
  std::remove(dir.c_str());
  // counters of a run: only what this console's player did
  auto g = reso_game("ember", nullptr);
  Player& p = g->players[0];
  p.orb_qn = 0; p.orb_cd = 0;
  orb_got(*g, p, ORB_FOCUS);
  CHECK(g->orb_picked_n == 1);
  CHECK(orb_use(*g, p, 0));
  CHECK((g->orb_used_n == 1 && g->orb_used_mine == 1u << ORB_FOCUS));
}

TEST_CASE("PKMSVV100 power item icons follow the catalogs") {
  using namespace ps;
  CHECK(PIT_MEGA == kMegaForms);
  CHECK(PIT_TERA - PIT_MEGA == 4);   // one per power, in the order of the tabs
  CHECK(PIT_TERA_TYPE - PIT_Z_TYPE == T_COUNT);
  CHECK(PIT_COUNT - PIT_TERA_TYPE == T_COUNT);
}

TEST_CASE("PKMSVV100 duel: the rival's numbers are the Web's (golden values from its own code)") {
  struct Row { int style, round, attacks, support; float hp, atk, spd; double pressure, duel; float mitigation, regen, q, out_hp, dmg, out_spd, tempo; };
  static const Row kRows[] = {
    {2,-1,1,0,180,1,100,5.5,14.3,1,0,1.05,300,11.34,105,0.97128},
    {2,0,1,0,180,1,100,5.5,14.3,1,0,0.95,272,8.89,95,0.97128},
    {2,2,1,0,180,1,100,5.5,14.3,1,0,1.12,384,13.51,112,0.92128},
    {2,3,1,0,180,1,100,5.5,14.3,1,0,1.2,446,15.77,120,0.89628},
    {2,4,1,0,180,1,100,5.5,14.3,1,0,1.1,378,13.27,110,0.87128},
    {1,-1,3,0,420,2.4,130,68.4,114.36,0.8,2,1.05,2402,35.6,137,0.89817},
    {1,0,3,0,420,2.4,130,68.4,114.36,0.8,2,0.95,2173,28.21,124,0.89817},
    {1,2,3,0,420,2.4,130,68.4,114.36,0.8,2,1.12,3074,42.08,146,0.84817},
    {1,3,3,0,420,2.4,130,68.4,114.36,0.8,2,1.2,3568,48.87,156,0.82317},
    {1,4,3,0,420,2.4,130,68.4,114.36,0.8,2,1.1,3019,41.33,143,0.79817},
    {2,-1,7,1,900,5,150,365.36752,899.92636,0.6,6,1.05,18898,102.06,158,0.74469},
    {2,0,7,1,900,5,150,365.36752,899.92636,0.6,6,0.95,17099,80.94,143,0.74469},
    {2,2,7,1,900,5,150,365.36752,899.92636,0.6,6,1.12,24190,120.62,168,0.69469},
    {2,3,7,1,900,5,150,365.36752,899.92636,0.6,6,1.2,28078,117,180,0.68},
    {2,4,7,1,900,5,150,365.36752,899.92636,0.6,6,1.1,23758,118.47,165,0.68}
  };
  for (const Row& w : kRows) {
    duel::Profile b;
    b.hp = w.hp; b.atk = w.atk; b.spd = w.spd; b.pressure = w.pressure; b.duel_pressure = w.duel; b.attacks = w.attacks; b.support = w.support;
    b.mitigation = w.mitigation; b.regen = w.regen;
    const duel::Stats s = duel::stats(b, {w.q, w.q, w.q}, w.round);
    CAPTURE(w.hp); CAPTURE(w.round);
    CHECK(s.hp == doctest::Approx(w.out_hp).epsilon(0.0002));
    CHECK(s.dmg == doctest::Approx(w.dmg).epsilon(0.001));
    CHECK(s.spd == doctest::Approx(w.out_spd).epsilon(0.009));
    CHECK(s.tempo == doctest::Approx(w.tempo).epsilon(0.0005));
  }
}

TEST_CASE("PKMSVV100 duel: the rival casts its own moves, uses one power, and the Champion's helpers act and leave") {
  Input in[kMaxPlayers] = {};
  int casts = 0, powers = 0, hurt = 0, helped = 0;
  for (int seed = 1; seed <= 6; ++seed) {
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = 25; c.seed = unsigned(seed); c.judged = 1; c.arena = true; c.champion = 1; c.champion_qa = true; c.duel_powers = true;
    g->start_run(c);
    Player& p = g->players[0];
    p.max_hp = p.hp = 4000;
    for (int i = 0; i < 60 * 30 && g->champ_stage != CS_FIGHT; ++i) { g->step(in); if (g->state == ST_CHOICE) { p.choice = CH_NONE; g->state = ST_PLAYING; } if (g->state == ST_LEVELUP) { Input k{}; k.cmd = CMD_CARD; g->step(&k); } }
    REQUIRE(g->champ_stage == CS_FIGHT);
    g->champ_len = 60;
    CHECK(g->duel.on);
    CHECK(g->duel.nkit >= 3);
    CHECK(g->duel.nkit <= duel::kMaxKit);
    CHECK(g->duel.power != duel::PW_NONE);
    bool attack = false;
    for (int i = 0; i < g->duel.nkit; ++i) attack = attack || g->duel.kit[i].family != duel::FM_BUFF;
    CHECK(attack);
    Enemy* e = g->enemy_by_id(g->champ_target);
    REQUIRE(e);
    e->max_hp = 60000; e->hp = 42000;                         // wounded enough for the power, too tough to fall
    const float mine = p.hp;
    for (int i = 0; i < 60 * 40 && g->champ_stage == CS_FIGHT; ++i) {
      Input m{}; m.ax = i / 90 % 2 ? 1.0f : -1.0f;
      p.hp = std::fmax(p.hp, 1500.0f);
      g->step(&m);
      if (g->state == ST_LEVELUP) { Input k{}; k.cmd = CMD_CARD; g->step(&k); }
      if (p.hp < mine) hurt = 1;
    }
    casts += g->duel.casts; powers += g->duel.power_used ? 1 : 0;
    for (int i = 0; i < g->duel.nhelp; ++i) helped += g->duel.help[i].uses;
    CHECK(g->duel.uses <= 2);
    g->champ_t = g->champ_len;
    for (int i = 0; i < 5; ++i) g->step(in);
    CHECK_FALSE(g->duel.on);                                  // nobody follows you back to the farm
    if (g->state != ST_OVER) CHECK(p.atk_mul > 0);
  }
  CHECK(casts >= 24);
  CHECK(powers >= 4);
  CHECK(hurt == 1);
  CHECK(helped >= 1);
}

TEST_CASE("PKMSVV100 Web move numbers: every tuned move at levels 1, 3 and 5 (golden values from the Web's own code)") {
  struct Row { const char* id; int lvl; float cd, dmg, amount, stacks, dur; };
  static const Row kRows[] = {
    {"tackle",1,0.94f,16.0f,-1.0f,-1.0f,-1.0f},
    {"tackle",3,0.94f,22.4f,-1.0f,-1.0f,-1.0f},
    {"tackle",5,0.705f,33.6f,-1.0f,-1.0f,-1.0f},
    {"quick-attack",1,2.03f,13.0f,-1.0f,-1.0f,-1.0f},
    {"quick-attack",3,2.03f,18.2f,-1.0f,-1.0f,-1.0f},
    {"quick-attack",5,1.5225f,29.12f,-1.0f,-1.0f,-1.0f},
    {"swords-dance",1,8.5f,-1.0f,0.182f,1.0f,7.0f},
    {"swords-dance",3,8.5f,-1.0f,0.2184f,1.0f,8.75f},
    {"swords-dance",5,8.5f,-1.0f,0.2184f,1.0f,11.375f},
    {"nasty-plot",1,8.5f,-1.0f,0.182f,1.0f,7.0f},
    {"nasty-plot",3,8.5f,-1.0f,0.2184f,1.0f,8.75f},
    {"nasty-plot",5,8.5f,-1.0f,0.2184f,1.0f,11.375f},
    {"agility",1,8.5f,-1.0f,0.14f,1.0f,7.0f},
    {"agility",3,8.5f,-1.0f,0.168f,1.0f,8.75f},
    {"agility",5,8.5f,-1.0f,0.168f,1.0f,11.375f},
    {"harden",1,8.5f,-1.0f,0.098f,1.0f,7.0f},
    {"harden",3,8.5f,-1.0f,0.1176f,1.0f,8.75f},
    {"harden",5,8.5f,-1.0f,0.1176f,1.0f,11.375f},
    {"ember",1,1.05f,18.0f,-1.0f,-1.0f,-1.0f},
    {"ember",3,1.05f,26.1f,-1.0f,-1.0f,-1.0f},
    {"ember",5,0.7875f,26.1f,-1.0f,-1.0f,-1.0f},
    {"flamethrower",1,1.5f,7.0f,-1.0f,-1.0f,-1.0f},
    {"flamethrower",3,1.5f,9.8f,-1.0f,-1.0f,-1.0f},
    {"flamethrower",5,1.5f,9.8f,-1.0f,-1.0f,-1.0f},
    {"fire-spin",1,0.64f,14.0f,-1.0f,-1.0f,-1.0f},
    {"fire-spin",3,0.64f,21.7f,-1.0f,-1.0f,-1.0f},
    {"fire-spin",5,0.64f,33.635f,-1.0f,-1.0f,-1.0f},
    {"heat-wave",1,2.46f,13.0f,-1.0f,-1.0f,-1.0f},
    {"heat-wave",3,2.46f,18.2f,-1.0f,-1.0f,-1.0f},
    {"heat-wave",5,1.845f,18.2f,-1.0f,-1.0f,-1.0f},
    {"water-gun",1,0.98f,14.0f,-1.0f,-1.0f,-1.0f},
    {"water-gun",3,0.98f,20.3f,-1.0f,-1.0f,-1.0f},
    {"water-gun",5,0.735f,20.3f,-1.0f,-1.0f,-1.0f},
    {"bubble",1,2.15f,9.0f,-1.0f,-1.0f,-1.0f},
    {"bubble",3,2.15f,12.6f,-1.0f,-1.0f,-1.0f},
    {"bubble",5,1.6125f,12.6f,-1.0f,-1.0f,-1.0f},
    {"hydro-pump",1,2.3f,29.0f,-1.0f,-1.0f,-1.0f},
    {"hydro-pump",3,2.3f,42.05f,-1.0f,-1.0f,-1.0f},
    {"hydro-pump",5,1.725f,63.075f,-1.0f,-1.0f,-1.0f},
    {"aqua-ring",1,8.5f,-1.0f,2.24f,1.0f,8.0f},
    {"aqua-ring",3,8.5f,-1.0f,2.688f,1.0f,10.0f},
    {"aqua-ring",5,8.5f,-1.0f,2.688f,1.0f,13.0f},
    {"vine-whip",1,1.05f,19.0f,-1.0f,-1.0f,-1.0f},
    {"vine-whip",3,1.05f,26.6f,-1.0f,-1.0f,-1.0f},
    {"vine-whip",5,0.7875f,39.9f,-1.0f,-1.0f,-1.0f},
    {"razor-leaf",1,1.75f,10.0f,-1.0f,-1.0f,-1.0f},
    {"razor-leaf",3,1.75f,14.5f,-1.0f,-1.0f,-1.0f},
    {"razor-leaf",5,1.75f,20.3f,-1.0f,-1.0f,-1.0f},
    {"leaf-storm",1,0.6f,14.0f,-1.0f,-1.0f,-1.0f},
    {"leaf-storm",3,0.6f,21.7f,-1.0f,-1.0f,-1.0f},
    {"leaf-storm",5,0.6f,33.635f,-1.0f,-1.0f,-1.0f},
    {"giga-drain",1,1.0f,9.0f,-1.0f,-1.0f,-1.0f},
    {"giga-drain",3,1.0f,13.05f,-1.0f,-1.0f,-1.0f},
    {"giga-drain",5,0.7f,19.575f,-1.0f,-1.0f,-1.0f},
    {"thunder-shock",1,0.94f,13.0f,-1.0f,-1.0f,-1.0f},
    {"thunder-shock",3,0.94f,18.85f,-1.0f,-1.0f,-1.0f},
    {"thunder-shock",5,0.705f,18.85f,-1.0f,-1.0f,-1.0f},
    {"discharge",1,0.9f,8.0f,-1.0f,-1.0f,-1.0f},
    {"discharge",3,0.9f,11.6f,-1.0f,-1.0f,-1.0f},
    {"discharge",5,0.63f,17.4f,-1.0f,-1.0f,-1.0f},
    {"thunderbolt",1,1.94f,21.0f,-1.0f,-1.0f,-1.0f},
    {"thunderbolt",3,1.94f,30.45f,-1.0f,-1.0f,-1.0f},
    {"thunderbolt",5,1.455f,42.63f,-1.0f,-1.0f,-1.0f},
    {"confusion",1,1.1f,13.0f,-1.0f,-1.0f,-1.0f},
    {"confusion",3,1.1f,18.85f,-1.0f,-1.0f,-1.0f},
    {"confusion",5,0.825f,18.85f,-1.0f,-1.0f,-1.0f},
    {"psybeam",1,1.99f,17.0f,-1.0f,-1.0f,-1.0f},
    {"psybeam",3,1.99f,24.65f,-1.0f,-1.0f,-1.0f},
    {"psybeam",5,1.4925f,36.975f,-1.0f,-1.0f,-1.0f},
    {"psychic",1,2.6f,10.0f,-1.0f,-1.0f,-1.0f},
    {"psychic",3,2.6f,14.0f,-1.0f,-1.0f,-1.0f},
    {"psychic",5,1.95f,14.0f,-1.0f,-1.0f,-1.0f},
    {"sludge",1,1.12f,17.0f,-1.0f,-1.0f,-1.0f},
    {"sludge",3,1.12f,24.65f,-1.0f,-1.0f,-1.0f},
    {"sludge",5,0.84f,24.65f,-1.0f,-1.0f,-1.0f},
    {"mud-shot",1,2.24f,11.0f,-1.0f,-1.0f,-1.0f},
    {"mud-shot",3,2.24f,15.4f,-1.0f,-1.0f,-1.0f},
    {"mud-shot",5,1.68f,15.4f,-1.0f,-1.0f,-1.0f},
    {"gust",1,0.6f,13.0f,-1.0f,-1.0f,-1.0f},
    {"gust",3,0.6f,20.15f,-1.0f,-1.0f,-1.0f},
    {"gust",5,0.6f,31.2325f,-1.0f,-1.0f,-1.0f},
    {"wing-attack",1,0.98f,17.0f,-1.0f,-1.0f,-1.0f},
    {"wing-attack",3,0.98f,23.8f,-1.0f,-1.0f,-1.0f},
    {"wing-attack",5,0.735f,35.7f,-1.0f,-1.0f,-1.0f},
    {"body-slam",1,1.36f,36.0f,-1.0f,-1.0f,-1.0f},
    {"body-slam",3,1.36f,50.4f,-1.0f,-1.0f,-1.0f},
    {"body-slam",5,1.02f,75.6f,-1.0f,-1.0f,-1.0f},
    {"hyper-voice",1,2.33f,12.0f,-1.0f,-1.0f,-1.0f},
    {"hyper-voice",3,2.33f,16.8f,-1.0f,-1.0f,-1.0f},
    {"hyper-voice",5,1.7475f,16.8f,-1.0f,-1.0f,-1.0f},
    {"poison-sting",1,0.94f,8.0f,-1.0f,-1.0f,-1.0f},
    {"poison-sting",3,0.94f,11.6f,-1.0f,-1.0f,-1.0f},
    {"poison-sting",5,0.705f,11.6f,-1.0f,-1.0f,-1.0f},
    {"toxic",1,2.1f,6.0f,-1.0f,-1.0f,3.0f},
    {"toxic",3,2.1f,8.4f,-1.0f,-1.0f,4.2f},
    {"toxic",5,2.1f,12.6f,-1.0f,-1.0f,4.2f},
    {"bulldoze",1,1.15f,11.0f,-1.0f,-1.0f,-1.0f},
    {"bulldoze",3,1.15f,15.95f,-1.0f,-1.0f,-1.0f},
    {"bulldoze",5,0.805f,23.925f,-1.0f,-1.0f,-1.0f},
    {"bug-bite",1,0.86f,13.0f,-1.0f,-1.0f,-1.0f},
    {"bug-bite",3,0.86f,18.2f,-1.0f,-1.0f,-1.0f},
    {"bug-bite",5,0.645f,27.3f,-1.0f,-1.0f,-1.0f},
    {"string-shot",1,2.59f,14.0f,-1.0f,-1.0f,7.0f},
    {"string-shot",3,2.59f,21.0f,-1.0f,-1.0f,7.0f},
    {"string-shot",5,1.9425f,21.0f,-1.0f,-1.0f,7.0f},
    {"bug-buzz",1,0.9f,8.0f,-1.0f,-1.0f,-1.0f},
    {"bug-buzz",3,0.9f,11.6f,-1.0f,-1.0f,-1.0f},
    {"bug-buzz",5,0.63f,17.4f,-1.0f,-1.0f,-1.0f},
    {"rock-throw",1,1.21f,24.0f,-1.0f,-1.0f,-1.0f},
    {"rock-throw",3,1.21f,34.8f,-1.0f,-1.0f,-1.0f},
    {"rock-throw",5,0.9075f,34.8f,-1.0f,-1.0f,-1.0f},
    {"rock-slide",1,2.93f,21.0f,-1.0f,-1.0f,-1.0f},
    {"rock-slide",3,2.93f,30.45f,-1.0f,-1.0f,-1.0f},
    {"rock-slide",5,2.344f,30.45f,-1.0f,-1.0f,-1.0f},
    {"ice-beam",1,1.94f,20.0f,-1.0f,-1.0f,-1.0f},
    {"ice-beam",3,1.94f,29.0f,-1.0f,-1.0f,-1.0f},
    {"ice-beam",5,1.455f,43.5f,-1.0f,-1.0f,-1.0f},
    {"powder-snow",1,1.0f,8.0f,-1.0f,-1.0f,-1.0f},
    {"powder-snow",3,1.0f,11.6f,-1.0f,-1.0f,-1.0f},
    {"powder-snow",5,0.7f,17.4f,-1.0f,-1.0f,-1.0f},
    {"karate-chop",1,0.94f,22.0f,-1.0f,-1.0f,-1.0f},
    {"karate-chop",3,0.94f,30.8f,-1.0f,-1.0f,-1.0f},
    {"karate-chop",5,0.705f,46.2f,-1.0f,-1.0f,-1.0f},
    {"aura-sphere",1,1.14f,17.0f,-1.0f,-1.0f,-1.0f},
    {"aura-sphere",3,1.14f,24.65f,-1.0f,-1.0f,-1.0f},
    {"aura-sphere",5,0.855f,24.65f,-1.0f,-1.0f,-1.0f},
    {"lick",1,0.92f,14.0f,-1.0f,-1.0f,-1.0f},
    {"lick",3,0.92f,19.6f,-1.0f,-1.0f,-1.0f},
    {"lick",5,0.69f,29.4f,-1.0f,-1.0f,-1.0f},
    {"shadow-ball",1,1.17f,19.0f,-1.0f,-1.0f,-1.0f},
    {"shadow-ball",3,1.17f,27.55f,-1.0f,-1.0f,-1.0f},
    {"shadow-ball",5,0.8775f,27.55f,-1.0f,-1.0f,-1.0f},
    {"dragon-rage",1,1.83f,24.0f,-1.0f,-1.0f,-1.0f},
    {"dragon-rage",3,1.83f,34.8f,-1.0f,-1.0f,-1.0f},
    {"dragon-rage",5,1.3725f,52.2f,-1.0f,-1.0f,-1.0f},
    {"dragon-dance",1,8.5f,-1.0f,0.154f,1.0f,7.0f},
    {"dragon-dance",3,8.5f,-1.0f,0.1848f,1.0f,8.75f},
    {"dragon-dance",5,8.5f,-1.0f,0.1848f,1.0f,11.375f},
    {"fairy-wind",1,2.19f,11.0f,-1.0f,-1.0f,-1.0f},
    {"fairy-wind",3,2.19f,15.4f,-1.0f,-1.0f,-1.0f},
    {"fairy-wind",5,1.6425f,15.4f,-1.0f,-1.0f,-1.0f},
    {"dazzling-gleam",1,0.95f,9.0f,-1.0f,-1.0f,-1.0f},
    {"dazzling-gleam",3,0.95f,13.05f,-1.0f,-1.0f,-1.0f},
    {"dazzling-gleam",5,0.665f,19.575f,-1.0f,-1.0f,-1.0f},
    {"metal-claw",1,0.94f,18.0f,-1.0f,-1.0f,-1.0f},
    {"metal-claw",3,0.94f,25.2f,-1.0f,-1.0f,-1.0f},
    {"metal-claw",5,0.705f,37.8f,-1.0f,-1.0f,-1.0f},
    {"flash-cannon",1,1.88f,23.0f,-1.0f,-1.0f,-1.0f},
    {"flash-cannon",3,1.88f,33.35f,-1.0f,-1.0f,-1.0f},
    {"flash-cannon",5,1.41f,50.025f,-1.0f,-1.0f,-1.0f},
    {"bite",1,0.89f,17.0f,-1.0f,-1.0f,-1.0f},
    {"bite",3,0.89f,23.8f,-1.0f,-1.0f,-1.0f},
    {"bite",5,0.6675f,35.7f,-1.0f,-1.0f,-1.0f},
    {"dark-pulse",1,2.35f,14.0f,-1.0f,-1.0f,-1.0f},
    {"dark-pulse",3,2.35f,19.6f,-1.0f,-1.0f,-1.0f},
    {"dark-pulse",5,1.7625f,19.6f,-1.0f,-1.0f,-1.0f},
    {"night-shade",1,0.95f,9.0f,-1.0f,-1.0f,-1.0f},
    {"night-shade",3,0.95f,13.05f,-1.0f,-1.0f,-1.0f},
    {"night-shade",5,0.665f,19.575f,-1.0f,-1.0f,-1.0f},
    {"bonemerang",1,1.8f,16.0f,-1.0f,-1.0f,-1.0f},
    {"bonemerang",3,1.8f,23.2f,-1.0f,-1.0f,-1.0f},
    {"bonemerang",5,1.8f,32.48f,-1.0f,-1.0f,-1.0f},
    {"psycho-cut",1,1.64f,9.0f,-1.0f,-1.0f,-1.0f},
    {"psycho-cut",3,1.64f,13.05f,-1.0f,-1.0f,-1.0f},
    {"psycho-cut",5,1.64f,18.27f,-1.0f,-1.0f,-1.0f},
    {"spikes",1,2.67f,18.0f,-1.0f,-1.0f,8.0f},
    {"spikes",3,2.67f,27.0f,-1.0f,-1.0f,8.0f},
    {"spikes",5,2.0025f,27.0f,-1.0f,-1.0f,8.0f},
    {"toxic-spikes",1,2.59f,11.0f,-1.0f,-1.0f,8.0f},
    {"toxic-spikes",3,2.59f,16.5f,-1.0f,-1.0f,8.0f},
    {"toxic-spikes",5,1.9425f,16.5f,-1.0f,-1.0f,8.0f},
    {"hail",1,2.84f,18.0f,-1.0f,-1.0f,-1.0f},
    {"hail",3,2.84f,26.1f,-1.0f,-1.0f,-1.0f},
    {"hail",5,2.272f,26.1f,-1.0f,-1.0f,-1.0f},
    {"meteor-mash",1,3.03f,24.0f,-1.0f,-1.0f,-1.0f},
    {"meteor-mash",3,3.03f,34.8f,-1.0f,-1.0f,-1.0f},
    {"meteor-mash",5,2.424f,34.8f,-1.0f,-1.0f,-1.0f},
    {"will-o-wisp",1,5.98f,15.0f,-1.0f,-1.0f,6.0f},
    {"will-o-wisp",3,5.98f,22.5f,-1.0f,-1.0f,6.0f},
    {"will-o-wisp",5,5.98f,31.5f,-1.0f,-1.0f,9.0f},
    {"substitute",1,6.4f,14.0f,-1.0f,-1.0f,6.0f},
    {"substitute",3,6.4f,21.0f,-1.0f,-1.0f,6.0f},
    {"substitute",5,6.4f,29.4f,-1.0f,-1.0f,9.0f},
    {"aerial-ace",1,2.03f,20.0f,-1.0f,-1.0f,-1.0f},
    {"aerial-ace",3,2.03f,28.0f,-1.0f,-1.0f,-1.0f},
    {"aerial-ace",5,1.5225f,44.8f,-1.0f,-1.0f,-1.0f},
    {"flame-wheel",1,2.1f,10.0f,-1.0f,-1.0f,2.6f},
    {"flame-wheel",3,2.1f,14.0f,-1.0f,-1.0f,3.64f},
    {"flame-wheel",5,2.1f,21.0f,-1.0f,-1.0f,3.64f},
    {"bubble-beam",1,1.45f,6.0f,-1.0f,-1.0f,-1.0f},
    {"bubble-beam",3,1.45f,8.4f,-1.0f,-1.0f,-1.0f},
    {"bubble-beam",5,1.45f,8.4f,-1.0f,-1.0f,-1.0f},
    {"hex",1,1.89f,17.0f,-1.0f,-1.0f,-1.0f},
    {"hex",3,1.89f,24.65f,-1.0f,-1.0f,-1.0f},
    {"hex",5,1.4175f,34.51f,-1.0f,-1.0f,-1.0f},
    {"hyper-beam",1,3.6f,58.0f,-1.0f,-1.0f,-1.0f},
    {"hyper-beam",3,3.6f,84.1f,-1.0f,-1.0f,-1.0f},
    {"hyper-beam",5,2.88f,126.15f,-1.0f,-1.0f,-1.0f},
    {"rapid-spin",1,1.85f,9.0f,-1.0f,-1.0f,-1.0f},
    {"rapid-spin",3,1.85f,12.6f,-1.0f,-1.0f,-1.0f},
    {"rapid-spin",5,1.3875f,16.38f,-1.0f,-1.0f,-1.0f},
    {"flame-charge",1,2.07f,26.0f,-1.0f,-1.0f,-1.0f},
    {"flame-charge",3,2.07f,36.4f,-1.0f,-1.0f,-1.0f},
    {"flame-charge",5,1.5525f,58.24f,-1.0f,-1.0f,-1.0f},
    {"whirlpool",1,4.5f,8.0f,-1.0f,-1.0f,2.6f},
    {"whirlpool",3,4.5f,11.2f,-1.0f,-1.0f,2.6f},
    {"whirlpool",5,4.5f,15.68f,-1.0f,-1.0f,3.9f},
    {"seed-bomb",1,1.32f,10.0f,-1.0f,-1.0f,-1.0f},
    {"seed-bomb",3,1.32f,14.5f,-1.0f,-1.0f,-1.0f},
    {"seed-bomb",5,0.99f,14.5f,-1.0f,-1.0f,-1.0f},
    {"energy-ball",1,1.27f,19.0f,-1.0f,-1.0f,-1.0f},
    {"energy-ball",3,1.27f,27.55f,-1.0f,-1.0f,-1.0f},
    {"energy-ball",5,0.9525f,38.57f,-1.0f,-1.0f,-1.0f},
    {"solar-beam",1,3.6f,62.0f,-1.0f,-1.0f,-1.0f},
    {"solar-beam",3,3.6f,89.9f,-1.0f,-1.0f,-1.0f},
    {"solar-beam",5,2.88f,134.85f,-1.0f,-1.0f,-1.0f},
    {"thunder-wave",1,3.17f,22.0f,-1.0f,-1.0f,-1.0f},
    {"thunder-wave",3,3.17f,30.8f,-1.0f,-1.0f,-1.0f},
    {"thunder-wave",5,2.3775f,40.04f,-1.0f,-1.0f,-1.0f},
    {"electro-ball",1,1.34f,10.0f,-1.0f,-1.0f,-1.0f},
    {"electro-ball",3,1.34f,14.5f,-1.0f,-1.0f,-1.0f},
    {"electro-ball",5,1.005f,14.5f,-1.0f,-1.0f,-1.0f},
    {"extrasensory",1,2.12f,16.0f,-1.0f,-1.0f,-1.0f},
    {"extrasensory",3,2.12f,22.4f,-1.0f,-1.0f,-1.0f},
    {"extrasensory",5,1.59f,31.36f,-1.0f,-1.0f,-1.0f},
    {"mist-ball",1,1.2f,13.0f,-1.0f,-1.0f,-1.0f},
    {"mist-ball",3,1.2f,18.85f,-1.0f,-1.0f,-1.0f},
    {"mist-ball",5,0.9f,26.39f,-1.0f,-1.0f,-1.0f},
    {"acid-spray",1,1.38f,8.0f,-1.0f,-1.0f,-1.0f},
    {"acid-spray",3,1.38f,11.6f,-1.0f,-1.0f,-1.0f},
    {"acid-spray",5,1.035f,11.6f,-1.0f,-1.0f,-1.0f},
    {"sand-tomb",1,4.5f,9.0f,-1.0f,-1.0f,2.6f},
    {"sand-tomb",3,4.5f,12.6f,-1.0f,-1.0f,2.6f},
    {"sand-tomb",5,4.5f,17.64f,-1.0f,-1.0f,3.9f},
    {"magnitude",1,2.55f,18.0f,-1.0f,-1.0f,-1.0f},
    {"magnitude",3,2.55f,26.1f,-1.0f,-1.0f,-1.0f},
    {"magnitude",5,1.9125f,26.1f,-1.0f,-1.0f,-1.0f},
    {"whirlwind",1,2.02f,14.0f,-1.0f,-1.0f,-1.0f},
    {"whirlwind",3,2.02f,19.6f,-1.0f,-1.0f,-1.0f},
    {"whirlwind",5,1.515f,27.44f,-1.0f,-1.0f,-1.0f},
    {"air-slash",1,1.2f,9.0f,-1.0f,-1.0f,-1.0f},
    {"air-slash",3,1.2f,13.05f,-1.0f,-1.0f,-1.0f},
    {"air-slash",5,0.9f,18.27f,-1.0f,-1.0f,-1.0f},
    {"signal-beam",1,1.32f,10.0f,-1.0f,-1.0f,-1.0f},
    {"signal-beam",3,1.32f,14.5f,-1.0f,-1.0f,-1.0f},
    {"signal-beam",5,0.99f,14.5f,-1.0f,-1.0f,-1.0f},
    {"u-turn",1,1.98f,18.0f,-1.0f,-1.0f,-1.0f},
    {"u-turn",3,1.98f,25.2f,-1.0f,-1.0f,-1.0f},
    {"u-turn",5,1.485f,40.32f,-1.0f,-1.0f,-1.0f},
    {"rock-tomb",1,3.26f,31.0f,-1.0f,-1.0f,-1.0f},
    {"rock-tomb",3,3.26f,43.4f,-1.0f,-1.0f,-1.0f},
    {"rock-tomb",5,2.445f,56.42f,-1.0f,-1.0f,-1.0f},
    {"ancient-power",1,0.62f,13.0f,-1.0f,-1.0f,-1.0f},
    {"ancient-power",3,0.62f,20.15f,-1.0f,-1.0f,-1.0f},
    {"ancient-power",5,0.62f,31.2325f,-1.0f,-1.0f,-1.0f},
    {"power-gem",1,1.38f,11.0f,-1.0f,-1.0f,-1.0f},
    {"power-gem",3,1.38f,15.95f,-1.0f,-1.0f,-1.0f},
    {"power-gem",5,1.035f,15.95f,-1.0f,-1.0f,-1.0f},
    {"ice-shard",1,1.02f,9.0f,-1.0f,-1.0f,-1.0f},
    {"ice-shard",3,1.02f,13.05f,-1.0f,-1.0f,-1.0f},
    {"ice-shard",5,0.765f,18.27f,-1.0f,-1.0f,-1.0f},
    {"freeze-dry",1,3.17f,24.0f,-1.0f,-1.0f,-1.0f},
    {"freeze-dry",3,3.17f,33.6f,-1.0f,-1.0f,-1.0f},
    {"freeze-dry",5,2.3775f,43.68f,-1.0f,-1.0f,-1.0f},
    {"rolling-kick",1,1.8f,11.0f,-1.0f,-1.0f,-1.0f},
    {"rolling-kick",3,1.8f,15.4f,-1.0f,-1.0f,-1.0f},
    {"rolling-kick",5,1.35f,20.02f,-1.0f,-1.0f,-1.0f},
    {"vacuum-wave",1,2.02f,17.0f,-1.0f,-1.0f,-1.0f},
    {"vacuum-wave",3,2.02f,23.8f,-1.0f,-1.0f,-1.0f},
    {"vacuum-wave",5,1.515f,33.32f,-1.0f,-1.0f,-1.0f},
    {"dynamic-punch",1,3.26f,33.0f,-1.0f,-1.0f,-1.0f},
    {"dynamic-punch",3,3.26f,46.2f,-1.0f,-1.0f,-1.0f},
    {"dynamic-punch",5,2.445f,60.06f,-1.0f,-1.0f,-1.0f},
    {"shadow-sneak",1,1.1f,14.0f,-1.0f,-1.0f,-1.0f},
    {"shadow-sneak",3,1.1f,20.3f,-1.0f,-1.0f,-1.0f},
    {"shadow-sneak",5,0.825f,28.42f,-1.0f,-1.0f,-1.0f},
    {"ominous-wind",1,4.5f,9.0f,-1.0f,-1.0f,2.6f},
    {"ominous-wind",3,4.5f,12.6f,-1.0f,-1.0f,2.6f},
    {"ominous-wind",5,4.5f,17.64f,-1.0f,-1.0f,3.9f},
    {"dragon-breath",1,1.5f,7.0f,-1.0f,-1.0f,-1.0f},
    {"dragon-breath",3,1.5f,9.8f,-1.0f,-1.0f,-1.0f},
    {"dragon-breath",5,1.5f,9.8f,-1.0f,-1.0f,-1.0f},
    {"dragon-claw",1,0.95f,23.0f,-1.0f,-1.0f,-1.0f},
    {"dragon-claw",3,0.95f,32.2f,-1.0f,-1.0f,-1.0f},
    {"dragon-claw",5,0.7125f,48.3f,-1.0f,-1.0f,-1.0f},
    {"outrage",1,1.94f,12.0f,-1.0f,-1.0f,-1.0f},
    {"outrage",3,1.94f,16.8f,-1.0f,-1.0f,-1.0f},
    {"outrage",5,1.455f,21.84f,-1.0f,-1.0f,-1.0f},
    {"draining-kiss",1,1.2f,13.0f,-1.0f,-1.0f,-1.0f},
    {"draining-kiss",3,1.2f,18.85f,-1.0f,-1.0f,-1.0f},
    {"draining-kiss",5,0.9f,26.39f,-1.0f,-1.0f,-1.0f},
    {"play-rough",1,1.03f,26.0f,-1.0f,-1.0f,-1.0f},
    {"play-rough",3,1.03f,36.4f,-1.0f,-1.0f,-1.0f},
    {"play-rough",5,0.7725f,54.6f,-1.0f,-1.0f,-1.0f},
    {"disarming-voice",1,2.07f,15.0f,-1.0f,-1.0f,-1.0f},
    {"disarming-voice",3,2.07f,21.0f,-1.0f,-1.0f,-1.0f},
    {"disarming-voice",5,1.5525f,29.4f,-1.0f,-1.0f,-1.0f},
    {"mirror-shot",1,1.36f,10.0f,-1.0f,-1.0f,-1.0f},
    {"mirror-shot",3,1.36f,14.5f,-1.0f,-1.0f,-1.0f},
    {"mirror-shot",5,1.02f,14.5f,-1.0f,-1.0f,-1.0f},
    {"gyro-ball",1,1.9f,12.0f,-1.0f,-1.0f,-1.0f},
    {"gyro-ball",3,1.9f,16.8f,-1.0f,-1.0f,-1.0f},
    {"gyro-ball",5,1.425f,21.84f,-1.0f,-1.0f,-1.0f},
    {"sucker-punch",1,1.35f,22.0f,-1.0f,-1.0f,-1.0f},
    {"sucker-punch",3,1.35f,31.9f,-1.0f,-1.0f,-1.0f},
    {"sucker-punch",5,1.0125f,44.66f,-1.0f,-1.0f,-1.0f},
    {"night-slash",1,1.85f,11.0f,-1.0f,-1.0f,-1.0f},
    {"night-slash",3,1.85f,15.4f,-1.0f,-1.0f,-1.0f},
    {"night-slash",5,1.3875f,20.02f,-1.0f,-1.0f,-1.0f}
  };
  for (const Row& w : kRows) {
    const int def = move_index(w.id);
    REQUIRE(def >= 0);
    const MoveInst m = move_instance(def, w.lvl);
    CAPTURE(w.id); CAPTURE(w.lvl);
    if (w.cd >= 0) CHECK(m.get(MS_CD) == doctest::Approx(w.cd).epsilon(0.002));
    if (w.dmg >= 0) CHECK(m.get(MS_DMG) == doctest::Approx(w.dmg).epsilon(0.002));
    if (w.amount >= 0) CHECK(m.get(MS_AMOUNT) == doctest::Approx(w.amount).epsilon(0.002));
    if (w.stacks >= 0) CHECK(m.get(MS_STACKS) == doctest::Approx(w.stacks).epsilon(0.002));
    if (w.dur >= 0) CHECK(m.get(MS_DUR) == doctest::Approx(w.dur).epsilon(0.002));
  }
}

TEST_CASE("PKMSVV100 collection goals: stamps, regions, today's and this week's Pokemon, chapter tickets, file") {
  using namespace collect;
  const int64_t now = 1798502400000LL;                        // 2026-12-29, a Tuesday
  uint32_t day = 0, week = 0;
  periods(now, day, week);
  CHECK(day == 20261229u); CHECK(week == 20261228u);
  CHECK(collect::hash(20261229u, 25) == 3673445244u); CHECK(collect::hash(20261228u, 1025) == 3663206760u);
  std::unique_ptr<Save> s(new Save());
  collect::State c;
  CHECK(ensure(c, *s, now));
  CHECK(c.daily == 0);                                        // nothing owned yet
  Gift none;
  CHECK_FALSE(run_end(c, *s, 25, 400, now, none));            // not yours: no stamp
  CHECK_FALSE(none.any());
  for (int d : {1, 4, 7, 25}) s->owned_at[d] = 1;
  s->pused[1] = 5; s->pused[4] = 2; s->pused[7] = 2; s->pused[25] = 9;
  c = collect::State();
  CHECK(ensure(c, *s, now)); CHECK_FALSE(ensure(c, *s, now + 3600000));
  CHECK((c.daily == 4 || c.daily == 7));                      // the least played
  CHECK(weekly_count(c) == 3); CHECK(c.weekly[2] == 1);
  Gift g;
  CHECK_FALSE(run_end(c, *s, c.daily, 179.9, now, g));        // three minutes
  CHECK(run_end(c, *s, c.daily, 180, now, g));
  CHECK(g.coins == 150); CHECK(c.daily_done == 1);
  Gift again; run_end(c, *s, c.daily, 500, now, again);
  CHECK_FALSE(again.any());                                   // one stamp per species
  CHECK(claim(c, false).t1 == 2); CHECK_FALSE(claim(c, false).any());
  CHECK_FALSE(claim(c, true).any());
  for (int d : {1, 4, 7}) { Gift x; run_end(c, *s, d, 200, now, x); }
  const Gift w = claim(c, true);
  CHECK(w.coins == 2500); CHECK(w.t10 == 1); CHECK_FALSE(claim(c, true).any());
  CHECK(ensure(c, *s, now + 86400000LL)); CHECK(c.daily_claimed == 0); CHECK(c.weekly_claimed == 1);   // a new day, the same week
  CHECK(ensure(c, *s, now + 6 * 86400000LL)); CHECK(c.weekly_claimed == 0);                            // Monday
  for (int d = 1; d <= 151; ++d) s->owned_at[d] = 1;
  Gift k = check(c, *s);
  CHECK(k.coins == 5000); CHECK(k.t10 == 1); CHECK_FALSE(check(c, *s).any());
  for (int d = 1; d <= 151; ++d) s->shiny_at[d] = 1;
  CHECK(check(c, *s).coins == 10000);
  int coins = 0;
  for (int d = 10; d <= 60; ++d) { Gift x; run_end(c, *s, d, 200, now, x); coins += x.coins; }
  CHECK(coins == 51 * 150 + 500 + 1250 + 3000);               // 54 stamps: past 10, 25 and 50 (Pikachu's comes now too)
  StoryState st;
  st.seen = 0x1F; st.mp = MP_COOP;
  CHECK(chapter_tickets(c, st) == 4); CHECK(chapter_tickets(c, st) == 0);   // chapter 5 waits for Song Con
  st.mp |= MP_ROYALE;
  CHECK(chapter_tickets(c, st) == 1);
  st.seen = 0x3FF;
  CHECK(chapter_tickets(c, st) == 5); CHECK(chapter_tickets(c, st) == 0);
  const std::string dir = fresh_dir();
  CHECK(collect::save(dir.c_str(), c));
  collect::State back;
  CHECK(collect::load(dir.c_str(), back));
  CHECK(stamps(back) == stamps(c)); CHECK(back.chapters == c.chapters); CHECK(back.weekly[1] == c.weekly[1]); CHECK(back.gens == c.gens);
  { FILE* f = std::fopen((dir + "/collect-v1.dat").c_str(), "r+b"); REQUIRE(f); std::fseek(f, 9, SEEK_SET); std::fputc(0x55, f); std::fclose(f); }
  CHECK_FALSE(collect::load(dir.c_str(), back)); CHECK(stamps(back) == 0);   // a damaged file is never half read
}

TEST_CASE("PKMSVV100 Web evolved moves: recharge and damage at level 5 (golden values from the Web's own code)") {
  struct Row { const char* id; float cd, dmg; };
  static const Row kRows[] = {
    {"tackle", 0.705f, 63.84f}, {"quick-attack", 1.218f, 55.328f}, {"body-slam", 1.02f, 143.64f}, {"hyper-voice", 1.7475f, 26.88f},
    {"ember", 0.7875f, 46.98f}, {"flamethrower", 1.5f, 16.66f}, {"fire-spin", 0.64f, 57.1795f}, {"heat-wave", 1.845f, 29.12f},
    {"water-gun", 0.735f, 36.54f}, {"bubble", 1.6125f, 20.16f}, {"hydro-pump", 1.46625f, 113.535f}, {"vine-whip", 0.7875f, 75.81f},
    {"razor-leaf", 1.75f, 36.54f}, {"leaf-storm", 0.6f, 57.1795f}, {"giga-drain", 0.7f, 35.235f}, {"thunder-shock", 0.705f, 33.93f},
    {"discharge", 0.63f, 31.32f}, {"thunderbolt", 1.455f, 72.471f}, {"confusion", 0.825f, 33.93f}, {"psybeam", 1.26862f, 66.555f},
    {"psychic", 1.95f, 22.4f}, {"sludge", 0.84f, 44.37f}, {"poison-sting", 0.705f, 20.88f}, {"toxic", 2.1f, 22.68f},
    {"mud-shot", 1.68f, 24.64f}, {"bulldoze", 0.805f, 43.065f}, {"gust", 0.6f, 53.09525f}, {"wing-attack", 0.735f, 67.83f},
    {"bug-bite", 0.645f, 51.87f}, {"string-shot", 1.9425f, 37.8f}, {"bug-buzz", 0.63f, 31.32f}, {"rock-throw", 0.9075f, 62.64f},
    {"rock-slide", 2.344f, 51.765f}, {"ice-beam", 1.23675f, 78.3f}, {"powder-snow", 0.7f, 31.32f}, {"karate-chop", 0.705f, 87.78f},
    {"aura-sphere", 0.855f, 44.37f}, {"lick", 0.69f, 55.86f}, {"shadow-ball", 0.8775f, 49.59f}, {"dragon-rage", 1.16663f, 93.96f},
    {"fairy-wind", 1.6425f, 24.64f}, {"dazzling-gleam", 0.665f, 35.235f}, {"metal-claw", 0.705f, 71.82f}, {"flash-cannon", 1.1985f, 90.045f},
    {"bite", 0.6675f, 67.83f}, {"dark-pulse", 1.7625f, 31.36f}, {"night-shade", 0.665f, 35.235f}, {"bonemerang", 1.8f, 58.464f},
    {"psycho-cut", 1.64f, 32.886f}, {"spikes", 2.0025f, 48.6f}, {"toxic-spikes", 1.9425f, 29.7f}, {"hail", 2.272f, 44.37f},
    {"meteor-mash", 2.424f, 59.16f}, {"will-o-wisp", 5.98f, 56.7f}, {"substitute", 6.4f, 52.92f}, {"aerial-ace", 1.218f, 85.12f},
    {"flame-wheel", 2.1f, 37.8f}, {"bubble-beam", 1.45f, 14.28f}, {"hex", 1.4175f, 58.667f}, {"hyper-beam", 2.88f, 227.07f},
    {"rapid-spin", 1.3875f, 29.484f}, {"flame-charge", 1.242f, 110.656f}, {"whirlpool", 4.5f, 28.224f}, {"seed-bomb", 0.99f, 26.1f},
    {"energy-ball", 0.9525f, 69.426f}, {"solar-beam", 2.88f, 242.73f}, {"thunder-wave", 2.3775f, 72.072f}, {"electro-ball", 1.005f, 26.1f},
    {"extrasensory", 1.59f, 56.448f}, {"mist-ball", 0.9f, 47.502f}, {"acid-spray", 1.035f, 20.88f}, {"sand-tomb", 4.5f, 31.752f},
    {"magnitude", 1.9125f, 46.98f}, {"whirlwind", 1.515f, 49.392f}, {"air-slash", 0.9f, 32.886f}, {"signal-beam", 0.99f, 26.1f},
    {"u-turn", 1.188f, 76.608f}, {"rock-tomb", 2.445f, 101.556f}, {"ancient-power", 0.62f, 53.09525f}, {"power-gem", 1.035f, 28.71f},
    {"ice-shard", 0.765f, 32.886f}, {"freeze-dry", 2.3775f, 78.624f}, {"rolling-kick", 1.35f, 36.036f}, {"vacuum-wave", 1.515f, 59.976f},
    {"dynamic-punch", 2.445f, 108.108f}, {"shadow-sneak", 0.825f, 51.156f}, {"ominous-wind", 4.5f, 31.752f}, {"dragon-breath", 1.5f, 16.66f},
    {"dragon-claw", 0.7125f, 91.77f}, {"outrage", 1.455f, 39.312f}, {"draining-kiss", 0.9f, 47.502f}, {"play-rough", 0.7725f, 103.74f},
    {"disarming-voice", 1.5525f, 52.92f}, {"mirror-shot", 1.02f, 26.1f}, {"gyro-ball", 1.425f, 39.312f}, {"sucker-punch", 1.0125f, 80.388f},
    {"night-slash", 1.3875f, 36.036f},
  };
  for (const Row& w : kRows) {
    const int def = move_index(w.id);
    REQUIRE(def >= 0);
    MoveInst m = move_instance(def, 5);
    REQUIRE(move_evolve(m));
    CAPTURE(w.id);
    if (w.cd >= 0) CHECK(m.get(MS_CD) == doctest::Approx(w.cd).epsilon(0.002));
    if (w.dmg >= 0) CHECK(m.get(MS_DMG) == doctest::Approx(w.dmg).epsilon(0.002));
  }
}

TEST_CASE("PKMSVV100 every Mega form shows its own art, not the ordinary Pokemon") {
  int none = 0;
  for (int i = 0; i < kMegaForms; ++i) {
    const MegaFormInfo& f = mega_form(i);
    const int spr = mega_form_sprite(i);
    if (spr == f.dex) { ++none; CHECK_FALSE(f.art); CHECK_FALSE(mega_playable(i)); continue; }   // (nobody has drawn these: the Web has no art either)
    CHECK(spr >= kMegaSpriteBase);
    CHECK(kMegas[spr - kMegaSpriteBase].base == f.dex);
    for (int k = 0; k < i; ++k) CHECK((mega_form_sprite(k) != spr || f.dex == 978));   // (Tatsugiri: one drawing for its three forms)
  }
  CHECK(none == 6);
  const auto of = [](const char* key) { for (int i = 0; i < kMegaForms; ++i) if (!std::strcmp(mega_form(i).key, key)) return std::string(kMegas[mega_form_sprite(i) - kMegaSpriteBase].mon.name); return std::string(); };
  CHECK(of("aerodactylmega") == "Mega-Aerodactyl");
  CHECK(of("charizardmegay") == "Mega-Charizard Y");
  CHECK(of("mewtwomegax") == "Mega-Mewtwo X");
  // in a run the player really turns into that form, whatever the species
  for (int i = 0; i < kMegaForms; ++i) {
    if (!mega_playable(i)) continue;
    const MegaDef& d = kMegas[mega_form_engine(i)];
    std::unique_ptr<Game> g(new Game());
    RunConfig c; c.dex = d.base; c.seed = 5; c.pkmsvv_mega = true; c.mega_forms = uint16_t(1u << d.slot);
    g->start_run(c);
    g->debug_immortal = true;
    Player& p = g->players[0];
    REQUIRE(p.mega_pk_slot == d.slot);
    p.mega_energy = kPkMegaEnergyMax;
    Input in{}; in.cmd = CMD_MEGA;
    g->step(&in);
    REQUIRE(p.mega == mega_form_engine(i));
    CHECK(p.anim.dex == mega_form_sprite(i));
    for (int k = 0; k < 60; ++k) { Input q{}; g->step(&q); }
    CHECK(std::isfinite(p.hp)); CHECK(player_atk(p) > 0);
  }
}

// ---- the 105 December moves, the Web upgrade ranks and the Explore pool ----
#include "pkmsvv_test_moves365.h"

TEST_CASE("PKMSVV100 all 365 moves at ranks 1..5 carry exactly the Web's numbers") {
  std::set<int> seen;
  for (const WebMoveRow& w : kWebMoveRows) {
    const int def = move_index(w.id);
    CAPTURE(w.id); CAPTURE(w.lvl);
    REQUIRE(def >= 0);
    seen.insert(def);
    const MoveInst m = move_instance(def, w.lvl);
    bool listed[MS_NUM] = {};
    for (int i = 0; i < w.n; ++i) {
      const int s = w.s[i].stat;
      listed[s] = true;
      if (s == MS_SPREAD && m.geti(MS_COUNT) <= 1) continue;   // (one shot flies straight)
      float want = w.s[i].v, have = m.get(MoveStat(s));
      if (s == MS_ARC) { want = std::fmin(want, 6.2832f); have = std::fmin(have, 6.2832f); }   // (a full turn is a full turn)
      if (s == MS_DUR && kMoves[def].kind == K_TREMOR && have == 0) have = 0.55f;   // (the wave of a tremor always lasts 0.55 s here)
      if (s == MS_COUNT) have = std::fmax(have, 1.0f);   // (no count = one)
      CAPTURE(kMoveStatId[s]);
      CHECK(have == doctest::Approx(want).epsilon(0.002));
    }
    for (int s = 0; s < MS_NUM; ++s) {
      if (listed[s] || s == MS_SPREAD || s == MS_COUNT) continue;
      CAPTURE(kMoveStatId[s]);
      CHECK(m.get(MoveStat(s)) == doctest::Approx(0.0f));
    }
  }
  CHECK(int(seen.size()) == kMoveCount);
}

TEST_CASE("PKMSVV100 moves beyond id 255 can be vetoed and signature moves know all their owners") {
  MoveBits b;
  for (int id : {0, 63, 64, 255, 256, 259, 260, kMoveCount - 1}) { CHECK_FALSE(b.has(id)); b.set(id); CHECK(b.has(id)); }
  CHECK_FALSE(b.has(kMoveCount)); CHECK_FALSE(b.has(-1));
  const int ru = move_index("ruination");
  REQUIRE(ru >= 0);
  for (int dex : {1001, 1002, 1003, 1004}) {
    int16_t ex[16];
    const int n = move_exclusives_for(dex, ex, 16);
    bool has = false;
    for (int i = 0; i < n; ++i) has = has || ex[i] == ru;
    CAPTURE(dex); CHECK(has);
  }
}

namespace {
struct Range365 {   // one move, one target that never moves nor dies, straight ahead
  std::unique_ptr<Game> g{new Game()};
  float x0, y0;
  Range365(const char* id, float dist, int dex = 25) {
    RunConfig c; c.dex = dex; c.seed = 77; c.kanto_only = true; c.pkmsvv_region_gen = 1;
    g->start_run(c); g->debug_immortal = true;
    Player& p = g->players[0]; p.nmoves = p.nslots = 0; p.max_moves = 4;
    REQUIRE(player_add_move(*g, p, move_index(id)));
    x0 = p.x; y0 = p.y;
    g->enemies.clear();
    EnemyDef d; d.dex = 132; d.behavior = BH_CHASE; d.hp = 100; d.spd = 0; d.dmg = 0;
    Enemy* e = enemy_spawn(*g, d, x0 + dist, y0, Scale3{1, 1, 1});
    e->id = 9365; e->max_hp = e->hp = 1e6f; e->dmg = 0; e->spd = 0; e->burn = 0;
  }
  void step(float dist) {
    Player& p = g->players[0]; p.x = x0; p.y = y0;
    for (Enemy& e : g->enemies) if (e.id == 9365) { e.x = x0 + dist; e.y = y0; e.kx = e.ky = 0; } else { e.x = x0 + 4000; e.y = y0; }
    g->spawner.surge_t = 99; g->spawner.acc = 0;
    g->step(nullptr);
  }
};
}  // namespace

TEST_CASE("PKMSVV100 Aqua Tail, Kowtow Cleave and Shadow Claw send one slash forward per cast") {
  for (const char* id : {"aqua-tail", "kowtow-cleave", "shadow-claw", "slash"}) {
    CAPTURE(id);
    const int own = kMoves[move_index(id)].only[0];
    Range365 r(id, 45, own > 0 ? own : 25);
    MoveInst& m = r.g->players[0].moves[0];
    int shots = 0, casts = 0; float last = m.cast_at;
    std::set<int32_t> ids;
    for (int f = 0; f < 240; ++f) {
      r.step(45);
      if (m.cast_at > last) { ++casts; last = m.cast_at; }
      for (const Projectile& q : r.g->projectiles) if (q.friendly && ids.insert(q.id).second) {
        ++shots; CHECK(q.pierce + q.nhits == 2);
        CHECK(q.dmg == doctest::Approx(m.get(MS_DMG) * player_atk_for(r.g->players[0], m) * m.get(MS_WAKE)).epsilon(0.01));
      }
    }
    REQUIRE(casts >= 2);
    CHECK(shots == (m.get(MS_WAKE) > 0 ? casts : 0));
  }
}

TEST_CASE("PKMSVV100 recovering after Hydro Cannon stops new attacks but not the cooldowns") {
  Range365 r("hydro-cannon", 60);
  Player& p = r.g->players[0];
  MoveInst& m = p.moves[0];
  for (int f = 0; f < 300 && p.recover_t <= 0; ++f) r.step(60);
  REQUIRE(p.recover_t > 0);
  const float t = m.t, at = m.cast_at, rec = p.recover_t;
  for (int f = 0; f < 30; ++f) r.step(60);
  CHECK(m.t == doctest::Approx(t - 0.5f).epsilon(0.02));
  CHECK(p.recover_t == doctest::Approx(rec - 0.5f).epsilon(0.02));
  CHECK(m.cast_at == at);
}

TEST_CASE("PKMSVV100 Sludge Bomb, Gunk Shot and Salt Cure leave one puddle per shot, also where the shot ends") {
  for (const char* id : {"sludge-bomb", "gunk-shot", "salt-cure"}) {
    CAPTURE(id);
    const int own = kMoves[move_index(id)].only[0];
    Range365 r(id, 60, own > 0 ? own : 25);
    const float life = r.g->players[0].moves[0].get(MS_PUDDLE);
    int casts = 0, puddles = 0; float last = r.g->players[0].moves[0].cast_at;
    for (int f = 0; f < 240; ++f) {
      const int shots = r.g->players[0].moves[0].geti(MS_COUNT);
      r.step(60);
      if (r.g->players[0].moves[0].cast_at > last) { casts += std::max(1, shots); last = r.g->players[0].moves[0].cast_at; }
      for (const Field& q : r.g->fields) if (q.kind == FK_PATCH && q.t < 1.0f / 60 + 1e-4f) ++puddles;
    }
    CHECK(life > 0); REQUIRE(casts >= 2);
    CHECK(puddles >= 1); CHECK(puddles <= casts);
  }
}

TEST_CASE("PKMSVV100 Explore draws the same wild strength in every region, only the looks change") {
  double hp[2][16] = {}, dmg[2][16] = {}; int tiers = 0, foreign = 0;
  for (int side = 0; side < 2; ++side)
    for (int seed = 0; seed < 150; ++seed) {
      RunConfig c; c.dex = 25; c.seed = 365000 + seed; c.kanto_only = true;
      c.pkmsvv_region_index = uint8_t(side ? 8 : 0); c.pkmsvv_region_gen = uint8_t(side ? 9 : 1);
      auto g = std::make_unique<Game>(); g->start_run(c);
      tiers = g->ncast;
      for (int t = 0; t < g->ncast; ++t) {
        double h = 0, d = 0;
        for (int i = 0; i < g->cast[t].n; ++i) {
          h += g->cast[t].list[i].hp; d += g->cast[t].list[i].dmg;
          foreign += !pkmsvv_gen_ok(side ? 9 : 1, *mon_by_dex(g->cast[t].list[i].dex));
        }
        hp[side][t] += h / g->cast[t].n; dmg[side][t] += d / g->cast[t].n;
      }
    }
  REQUIRE(tiers >= 5);
  for (int t = 0; t < tiers; ++t) {
    CAPTURE(t);
    CHECK(hp[1][t] == doctest::Approx(hp[0][t]).epsilon(0.05));
    CHECK(dmg[1][t] == doctest::Approx(dmg[0][t]).epsilon(0.05));
  }
  CHECK(foreign == 0);
}
