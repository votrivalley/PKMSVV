#!/usr/bin/env python3
"""Consume generated Web Region data in real native Explore combat; retain save ABI."""
from pathlib import Path
import re
import shutil
import sys

repo=Path(__file__).resolve().parents[2]
root=Path(sys.argv[1])


def patch(file,old,new,count=1):
    p=root/file
    src=p.read_text(encoding='utf8')
    if src.count(old)!=count:
        raise SystemExit('NATIVE099_ANCHOR_FAIL '+file+' '+old[:70])
    p.write_text(src.replace(old,new),encoding='utf8',newline='\n')


shutil.copyfile(repo/'data/3ds-native/pkmsvv_web_regions.h',root/'src/core/pkmsvv_web_regions.h')
shutil.copyfile(repo/'tools/3ds-native/test_native099.cpp',root/'tests/test_native099.cpp')
patch('src/core/enemies.cpp','#include "core/game.h"','#include "core/game.h"\n#include "core/pkmsvv_web_regions.h"')
p=root/'src/core/enemies.cpp'
src=p.read_text(encoding='utf8')
src,n=re.subn(r'    const int mascot = g.cfg.pkmsvv_region_index == 5[\s\S]*?;\n    int first_dex',
             '    const auto& region = pkmsvv_region_data(g.cfg.pkmsvv_region_index);\n'
             '    const int mascot = region.mascot;\n    int first_dex',src)
if n!=1: raise SystemExit('NATIVE099_MASCOT_DRIFT')
src=src.replace('g.rng.next() >= 0.15f && nepic','g.rng.next() >= region.legendary_bp / 10000.0f && nepic')
src=src.replace('const int at[2] = {900, 1800};','const int at[2] = {region.badge_at, region.final_at};')
src,n=re.subn(r'    const float hp = \(b.at == 1800 \? 62000.0f : 28000.0f\)[\s\S]*?4.0f \* g.cfg.pkmsvv_region_index;',
             '    const auto& region = pkmsvv_region_data(g.cfg.pkmsvv_region_index);\n'
             '    const float hp = b.at == region.final_at ? region.final_hp : region.badge_hp;\n'
             '    const float dmg = b.at == region.final_at ? region.final_damage : region.badge_damage;',src)
if n!=1: raise SystemExit('NATIVE099_BOSS_STATS_DRIFT')
p.write_text(src,encoding='utf8',newline='\n')

# Native QA uses the actual rolled definitions/scales, not the exported file alone.
patch('src/platform/3ds/main.cpp','#include "core/game.h"','#include "core/game.h"\n#include "core/pkmsvv_web_regions.h"')
# The inherited ordinary-run probe expected no bosses killed / living mobs.
# Gate QA deliberately kills both bosses at dt=0; assert its terminal state instead.
patch('src/platform/3ds/main.cpp',
      '(!g->pkmsvv_badge_claimed && !g->pkmsvv_region_victory) ? "PASS" : "FAIL",',
      '(at.pk_region_gate_qa ? (g->pkmsvv_badge_claimed && g->pkmsvv_region_victory) :\n'
      '                    (!g->pkmsvv_badge_claimed && !g->pkmsvv_region_victory)) ? "PASS" : "FAIL",')
patch('src/platform/3ds/main.cpp','foreign == 0 && live > 0 ? "PASS" : "FAIL", live, foreign);',
      'foreign == 0 && (at.pk_region_gate_qa ? live == 0 : live > 0) ? "PASS" : "FAIL", live, foreign);')
patch('src/platform/3ds/main.cpp','  bool pk_touch8_qa = false;',
      '  bool pk_save099_write = false, pk_save099_read = false;\n  bool pk_touch8_qa = false;')
patch('src/platform/3ds/main.cpp','  else if (!std::strcmp(first, "touch8qa")) {',
'''  else if (!std::strcmp(first, "save099write") || !std::strcmp(first, "save099read")) {
    a.pk_save099_write = !std::strcmp(first,"save099write");
    a.pk_save099_read = !a.pk_save099_write;
    a.seconds=2; a.dex=25; a.immortal=true;
  }
  else if (!std::strcmp(first, "touch8qa")) {''')
patch('src/platform/3ds/main.cpp','  if (at.log) {\n    if (g->cfg.kanto_only) {',
'''  if (at.log) {
    if (g->cfg.kanto_only) {
      const auto& data=pkmsvv_region_data(g->cfg.pkmsvv_region_index);
      bool valid=g->nbosses==2 && g->bosses[1].dex==data.mascot;
      for(int i=0;i<2 && valid;++i) {
        const EnemyDef& b=g->bosses[i];
        const Scale3 scale=enemies_boss_scale(*g,float(b.at),b);
        const float hp=i?data.final_hp:data.badge_hp;
        const float dmg=i?data.final_damage:data.badge_damage;
        valid=b.at==(i?data.final_at:data.badge_at) &&
          std::fabs(b.hp*scale.hp-hp)<1.0f && std::fabs(b.dmg*scale.dmg-dmg)<0.1f;
      }
      std::fprintf(at.log,"PKMSVV_PIPELINE099_RUNTIME_%s region=%u mascot=%u badge_hp=%lu final_hp=%lu\\n",
        valid?"PASS":"FAIL",unsigned(g->cfg.pkmsvv_region_index),unsigned(data.mascot),
        (unsigned long)data.badge_hp,(unsigned long)data.final_hp);
    }
    if (g->cfg.kanto_only) {''')

# Additional opt-in sustained native run. No save writes or arbitrary time warps.
patch('src/platform/3ds/main.cpp','  else if (!std::strcmp(first, "touch8qa")) {',
'''  else if (!std::strcmp(first, "soak099")) {
    a.pk_skill8_qa = a.pk_skill_qa = true;
    a.seconds = 300; a.dex = 25; a.immortal = true;
  }
  else if (!std::strcmp(first, "touch8qa")) {''')
patch('src/platform/3ds/main.cpp','  u64 last = osGetTime();',
'''  if(at.pk_save099_write || at.pk_save099_read) {
    const char* dir="sdmc:/3ds/pkmsvv-kanto01/pipeline099-saveqa";
    static Save fixture;
    bool ok=false;
    if(at.pk_save099_write) {
      mkdir(dir,0777);
      new_save(fixture,"PIPELINE099_QA_ONLY",1234567890000LL);
      fixture.partner=25; fixture.owned_at[25]=1234567890000LL;
      fixture.coins=429; fixture.stats.total_kills=998;
      save_set_raw(Json(),fixture);
      ok=save_write_file(dir,fixture);
    } else {
      ok=save_read_file(dir,fixture)==1 && fixture.partner==25 &&
        fixture.coins==429 && fixture.stats.total_kills==998;
    }
    if(at.log) std::fprintf(at.log,"PKMSVV_SAVE099_%s_%s coins=%lld kills=%ld\\n",
      at.pk_save099_write?"WRITE":"RELOAD",ok?"PASS":"FAIL",
      (long long)fixture.coins,(long)fixture.stats.total_kills);
  }
  FILE* pkmsvv_frames = at.on ? std::fopen("sdmc:/3ds/pkmsvv-kanto01/frames099.csv","wb") : nullptr;
  if(pkmsvv_frames) std::fputs("frame_ms,phase,linear_free_kb,heap_used_kb\\n",pkmsvv_frames);
  u64 last = osGetTime();''')
patch('src/platform/3ds/main.cpp','    acc += frame_ms;',
'''    if(pkmsvv_frames) std::fprintf(pkmsvv_frames,"%.3f,game,%lu,%lu\\n",frame_ms,(unsigned long)(linearSpaceFree()/1024),(unsigned long)(mallinfo().uordblks/1024));
    acc += frame_ms;''')
patch('src/platform/3ds/main.cpp','  saver3ds::shutdown();   // (lo que quedara por escribir, antes de salir)',
      '  if(pkmsvv_frames) std::fclose(pkmsvv_frames);\n  saver3ds::shutdown();   // (lo que quedara por escribir, antes de salir)')
patch('src/core/version.h','PKMSVV Region 0.9','PKMSVV Alpha 09.9')
patch('src/core/version.h','kVersion = "1.0.0"','kVersion = "0.9.9"')
patch('Makefile','PKMSVV Region 0.9','PKMSVV Alpha 09.9')
print('PKMSVV_NATIVE099_PIPELINE_APPLIED save_abi=unchanged regions=6/10')
