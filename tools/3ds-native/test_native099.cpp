// Real portable native core acceptance, compiled with ASan + UBSan on host.
#include <doctest/doctest.h>
#include <memory>
#include "core/game.h"
#include "core/pkmsvv_web_regions.h"
#if __has_include("core/pkmsvv_explore.h")
#include "core/pkmsvv_explore.h"   // from stage 1.0.0 the bosses use the Web 4.2 eased numbers
#define PKMSVV_EASED_BOSSES 1
#endif

using namespace ps;

TEST_CASE("PKMSVV099 generated region values reach actual native boss definitions") {
  auto game=std::make_unique<Game>();
  for(int region=0;region<6;++region) {
    RunConfig cfg;
    cfg.dex=25; cfg.seed=152900+region; cfg.kanto_only=true;
    cfg.pkmsvv_region_index=region; cfg.pkmsvv_region_gen=region+1;
    game->start_run(cfg);
    const auto& data=pkmsvv_region_data(region);
    REQUIRE(game->nbosses==2);
    CHECK(game->bosses[1].dex==data.mascot);
    for(int i=0;i<2;++i) {
      const auto& def=game->bosses[i];
      const auto scale=enemies_boss_scale(*game,float(def.at),def);
      CHECK(def.at==(i?data.final_at:data.badge_at));
#ifdef PKMSVV_EASED_BOSSES
      double want_hp=0,want_dmg=0;
      explore::boss_stats(region,i!=0,double(i?data.final_damage:data.badge_damage),want_hp,want_dmg);
      CHECK(def.hp*scale.hp==doctest::Approx(want_hp).epsilon(0.001));
      CHECK(def.dmg*scale.dmg==doctest::Approx(want_dmg).epsilon(0.001));
#else
      CHECK(def.hp*scale.hp==doctest::Approx(i?data.final_hp:data.badge_hp));
      CHECK(def.dmg*scale.dmg==doctest::Approx(i?data.final_damage:data.badge_damage));
#endif
    }
    // Actual native spawn/kill gate, not merely JSON or elapsed-time checks.
    game->time=1801;
    spawner_update(*game,0);
    auto first=game->enemy_by_id(game->pkmsvv_badge_boss_id);
    REQUIRE(first!=nullptr);
    CHECK(game->pkmsvv_final_boss_id<0);
    CHECK_FALSE(game->pkmsvv_badge_claimed);
    enemy_die(*game,*first);
    CHECK(game->pkmsvv_badge_claimed);
    spawner_update(*game,0);
    auto final=game->enemy_by_id(game->pkmsvv_final_boss_id);
    REQUIRE(final!=nullptr);
    CHECK(final->dex==data.mascot);
    CHECK_FALSE(game->pkmsvv_region_victory);
    enemy_die(*game,*final);
    CHECK(game->pkmsvv_region_victory);
  }
}
