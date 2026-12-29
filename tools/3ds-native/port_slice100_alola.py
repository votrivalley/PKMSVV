#!/usr/bin/env python3
"""Alpha10: playable Alola (Gen 7) and a badge ledger that survives 3DS rename rules.

Apply once, on top of a tree that already has the Alpha09.9 delta. `git apply`
fails closed when the pinned sources drift. Save struct/ABI is not touched.
"""
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent


def main():
    root = Path(sys.argv[1]).resolve()
    if 'PKMSVV Alpha 09.9' not in (root/'src/core/version.h').read_text(encoding='utf8'):
        raise SystemExit('NATIVE100_NEEDS_FRESH_ALPHA099_TREE')
    # Check the patch before copying anything, so a refusal leaves the tree as it was.
    patch = str(HERE/'alpha100.patch')
    subprocess.run(['git', '-C', str(root), 'apply', '--check', patch], check=True)
    subprocess.run(['git', '-C', str(root), 'apply', patch], check=True)
    for name, target in (('pkmsvv_badges.h', 'src/core'), ('pkmsvv_badges.cpp', 'src/core'),
                         ('pkmsvv_starter.h', 'src/core'), ('pkmsvv_region.h', 'src/core'),
                         ('pkmsvv_vi.h', 'src/core'), ('pkmsvv_vi_dict.cpp', 'src/core'), ('pkmsvv_vi.cpp', 'src/core'),
                         ('pkmsvv_guide.h', 'src/core'), ('pkmsvv_guide.cpp', 'src/core'),
                         ('pkmsvv_story.h', 'src/core'), ('pkmsvv_story.cpp', 'src/core'), ('pkmsvv_story_data.h', 'src/core'),
                         ('pkmsvv_fossil.h', 'src/core'), ('pkmsvv_fossil.cpp', 'src/core'),
                         ('pkmsvv_berry.h', 'src/core'), ('pkmsvv_berry.cpp', 'src/core'),
                         ('pkmsvv_arena.h', 'src/core'), ('pkmsvv_arena.cpp', 'src/core'),
                         ('pkmsvv_support.h', 'src/core'), ('pkmsvv_support.cpp', 'src/core'),
                         ('pkmsvv_pippi.h', 'src/core'), ('pkmsvv_pippi.cpp', 'src/core'),
                         ('pkmsvv_champion.h', 'src/core'), ('pkmsvv_incubator.h', 'src/core'), ('pkmsvv_powers.h', 'src/core'), ('pkmsvv_gmax.h', 'src/core'), ('pkmsvv_gmax.cpp', 'src/core'), ('pkmsvv_gmax_data.h', 'src/core'), ('pkmsvv_labart.h', 'src/core'), ('pkmsvv_labtheme.h', 'src/core'), ('pkmsvv_labthemeart.h', 'src/core'), ('pkmsvv_pad.h', 'src/core'), ('pkmsvv_forms.h', 'src/core'), ('pkmsvv_resonance.h', 'src/core'), ('pkmsvv_resonance.cpp', 'src/core'), ('pkmsvv_orbach.h', 'src/core'), ('pkmsvv_poweritems.h', 'src/core'), ('pkmsvv_web_balance.h', 'src/core'), ('pkmsvv_duel.h', 'src/core'), ('pkmsvv_collect.h', 'src/core'), ('pkmsvv_duel.cpp', 'src/core'), ('pkmsvv_web_evo.h', 'src/core'), ('pkmsvv_orbart.h', 'src/core'), ('pkmsvv_skinart.h', 'src/core'), ('pkmsvv_coopwallet.h', 'src/core'), ('pkmsvv_forget.h', 'src/core'), ('pkmsvv_credits.h', 'src/core'), ('pkmsvv_app_box.cpp', 'src/platform/3ds'), ('pkmsvv_champion.cpp', 'src/core'), ('pkmsvv_mega.h', 'src/core'), ('pkmsvv_mega.cpp', 'src/core'), ('pkmsvv_eggrush.h', 'src/core'), ('pkmsvv_eggrush.cpp', 'src/core'), ('pkmsvv_expedition.h', 'src/core'), ('pkmsvv_expedition.cpp', 'src/core'), ('pkmsvv_raid.h', 'src/core'), ('pkmsvv_minis.h', 'src/core'), ('pkmsvv_raidai.h', 'src/core'), ('pkmsvv_raid.cpp', 'src/core'), ('pkmsvv_prestige.h', 'src/core'), ('pkmsvv_prestige.cpp', 'src/core'), ('pkmsvv_lulu.h', 'src/core'), ('pkmsvv_lulu.cpp', 'src/core'), ('pkmsvv_webimport.h', 'src/core'), ('pkmsvv_fossilai.h', 'src/core'), ('pkmsvv_tower.h', 'src/core'), ('pkmsvv_rank.h', 'src/core'), ('pkmsvv_explore.h', 'src/core'), ('pkmsvv_box.h', 'src/core'), ('pkmsvv_csicons.h', 'src/core'), ('pkmsvv_luluart.h', 'src/core'), ('pkmsvv_chatter.h', 'src/core'), ('pkmsvv_pippiart.h', 'src/core'), ('pkmsvv_team.h', 'src/core'), ('pkmsvv_dexgate.h', 'src/core'), ('pkmsvv_giftcode.h', 'src/core'), ('pkmsvv_app_pages.cpp', 'src/platform/3ds'), ('pkmsvv_tower_run.h', 'src/core'), ('pkmsvv_tower_run.cpp', 'src/core'), ('pkmsvv_webimport.cpp', 'src/core'), ('pkmsvv_moves4_data.h', 'src/core'), ('pkmsvv_moves4_vis.h', 'src/core'), ('pkmsvv_moves4_ladder.h', 'src/core'), ('pkmsvv_test_moves365.h', 'tests'), ('pkmsvv_mega_data.h', 'src/core'),
                         ('pkmsvv_update.h', 'src/core'), ('pkmsvv_update.cpp', 'src/core'), ('pkmsvv_release.h', 'src/core'), ('pkmsvv_news_data.h', 'src/core'),
                         ('test_native100.cpp', 'tests')):
        shutil.copyfile(HERE/'native100'/name, root/target/name)
    # The version is the PC/Android release this code has caught up with (gen_release.py); it must match its changelog.
    subprocess.run([sys.executable, str(HERE/'gen_release.py'), '--check'], check=True)
    # Region covers: converted to RomFS textures by the build step (needs tex3ds).
    shutil.copytree(HERE.parents[1]/'assets/3ds-native/region-covers', root/'assets-src/pkmsvv-region-covers', dirs_exist_ok=True)
    shutil.copyfile(HERE/'native100'/'build_region_covers.py', root/'tools/pkmsvv_build_region_covers.py')
    shutil.copytree(HERE.parents[1]/'assets/3ds-native/story-art', root/'assets-src/pkmsvv-story-art', dirs_exist_ok=True)
    shutil.copyfile(HERE/'native100'/'build_story_art.py', root/'tools/pkmsvv_build_story_art.py')
    shutil.copyfile(HERE/'native100'/'build_gmax_art.py', root/'tools/pkmsvv_build_gmax_art.py')
    shutil.copyfile(HERE/'native100'/'pkmsvv_fix_viet_font.py', root/'tools/pkmsvv_fix_viet_font.py')
    # HOME Menu banner text; the caller regenerates build/cia/banner.png.
    banner = root/'tools/cia/gen_banner.py'
    text = banner.read_text(encoding='utf8')
    for old, new in (('6 REGIONS', '7 REGIONS'), ('ALPHA 09 - KALOS', 'ALPHA 10 - ALOLA')):
        if text.count(old) != 1:
            raise SystemExit('NATIVE100_BANNER_DRIFT ' + old)
        text = text.replace(old, new)
    banner.write_text(text, encoding='utf8', newline='\n')
    print('PKMSVV_NATIVE100_ALOLA_APPLIED save_abi=unchanged regions=7/10')


if __name__ == '__main__':
    main()
