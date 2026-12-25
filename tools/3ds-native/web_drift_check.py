#!/usr/bin/env python3
"""Web -> 3DS drift check.

Reads the balance numbers that the 3DS port copies from the Web source (read from any git ref of the Web
repository, nothing is checked out or modified) and compares them with the numbers in tools/3ds-native/native100.
Prints one line per number and exits 1 when something differs, so a Web update that changes a number is caught
before anybody has to read the commit history.

  python tools/3ds-native/web_drift_check.py --web-repo <path to a clone of the Web repo> --ref origin/develop/post-4.2-20261221

Add a number by adding one Check(...) to CHECKS: where it lives on the Web, where it lives on the 3DS, and the two regexes.
"""
import argparse
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent
NATIVE = ROOT / 'native100'


class Check:
    def __init__(self, name, web_file, web_re, native_file, native_re, scale=1.0):
        self.name, self.web_file, self.web_re = name, web_file, web_re
        self.native_file, self.native_re, self.scale = native_file, native_re, scale


def nums(text):
    return [float(x) for x in re.findall(r'-?\d*\.?\d+', text)]


CHECKS = [
    # Explore ease (src/pkmsvv-quick-region.js -> native100/pkmsvv_explore.h)
    Check('Explore: Kanto share of live stats', 'src/pkmsvv-quick-region.js', r'=>(\.\d+)\*\*\(\(SKY-i\)/SKY\)',
          'pkmsvv_explore.h', r'kKantoStatShare = ([\d.]+)'),
    Check('Explore: badge boss HP table', 'src/pkmsvv-quick-region.js', r'BADGE_HP=Object\.freeze\(\[([\d,]+)\]\)',
          'pkmsvv_explore.h', r'kBadgeHp\[kRegions\] = \{([\d, ]+)\}'),
    Check('Explore: final boss HP table', 'src/pkmsvv-quick-region.js', r'FINAL_HP=Object\.freeze\(\[([\d,]+)\]\)',
          'pkmsvv_explore.h', r'kFinalHp\[kRegions\] = \{([\d, ]+)\}'),
    Check('Explore: wild HP ramp', 'src/pkmsvv-quick-region.js', r'hp=mini\?[\d.+*a-z]+:(\.\d+\+\.\d+\*progress\+\.\d+\*late)',
          'pkmsvv_explore.h', r'const double h = ([\d.]+ \+ [\d.]+ \* progress \+ [\d.]+ \* late)'),
    Check('Explore: wild damage ramp', 'src/pkmsvv-quick-region.js', r'dmg=mini\?[\d.+*a-z]+:(\.\d+\+\.\d+\*progress\+\.\d+\*late)',
          'pkmsvv_explore.h', r'const double d = ([\d.]+ \+ [\d.]+ \* progress \+ [\d.]+ \* late)'),
    # Region bosses and wild looks
    Check('Explore: Legendary share of the 15-minute boss', 'src/pkmsvv-quick-region.js', r'BADGE_LEGEND_RATE=(\.\d+)',
          'pkmsvv_explore.h', r'kBadgeLegendRate = ([\d.]+)f'),
    Check('Explore: share of ordinary wilds', 'src/pkmsvv-encounter-rarity-qa.js', r'COMMON_RATE=(\.\d+)',
          'pkmsvv_explore.h', r'kCommonWildRate = ([\d.]+)f'),
    # Khai quat (src/pkmsvv-fossil-expedition-core.cjs -> native100/pkmsvv_expedition.*)
    Check('Fossil: restorer max HP', 'src/pkmsvv-fossil-expedition-core.cjs', r'MAX_MACHINE_HP=(\d+)',
          'pkmsvv_expedition.h', r'kExMachineHp = ([\d.]+)f'),
    Check('Fossil: shared EXP multiplier', 'src/pkmsvv-fossil-expedition-core.cjs', r'XP_MULTIPLIER=([\d.]+)',
          'pkmsvv_expedition.h', r'kExXp = ([\d.]+)f'),
    Check('Fossil: restorer repair per second', 'src/pkmsvv-fossil-expedition-core.cjs', r'maxHp\*(\.\d+)-Math\.min',
          'pkmsvv_expedition.h', r'kExMachineRegen = ([\d.]+)f'),
    Check('Fossil: damage per enemy near it', 'src/pkmsvv-fossil-expedition-core.cjs', r'Math\.min\(threats,\d+\)\*(\.\d+)',
          'pkmsvv_expedition.h', r'kExThreatDps = ([\d.]+)f'),
    Check('Fossil: enemies counted near it', 'src/pkmsvv-fossil-expedition-core.cjs', r'Math\.min\(threats,(\d+)\)\*',
          'pkmsvv_expedition.h', r'kExThreatCap = (\d+)'),
    Check('Fossil: spawn multiplier (level 25)', 'src/pkmsvv-fossil-expedition-core.cjs', r'SPAWN_MULTIPLIER=([\d.]+)',
          'pkmsvv_expedition.cpp', r'spawn = [\d.]+f \+ \(([\d.]+)f'),
    Check('Fossil: mob HP multiplier (level 25)', 'src/pkmsvv-fossil-expedition-core.cjs', r'MOB_HP_MULTIPLIER=([\d.]+)',
          'pkmsvv_expedition.cpp', r'hp = [\d.]+f \+ \(([\d.]+)f'),
    Check('Fossil: mob damage multiplier (level 25)', 'src/pkmsvv-fossil-expedition-core.cjs', r'MOB_DAMAGE_MULTIPLIER=([\d.]+)',
          'pkmsvv_expedition.cpp', r'damage = [\d.]+f \+ \(([\d.]+)f'),
    Check('Fossil: mob HP multiplier (level 10)', 'src/pkmsvv-fossil-expedition-core.cjs', r'hp:lerp\(([\d.]+),MOB_HP',
          'pkmsvv_expedition.cpp', r'hp = ([\d.]+)f \+ \('),
    Check('Fossil: mob damage multiplier (level 10)', 'src/pkmsvv-fossil-expedition-core.cjs', r'damage:lerp\(([\d.]+),MOB_DAMAGE',
          'pkmsvv_expedition.cpp', r'damage = ([\d.]+)f \+ \('),
]


def web_text(repo, ref, path):
    out = subprocess.run(['git', '-c', 'core.longpaths=true', '-C', str(repo), 'show', f'{ref}:{path}'],
                         capture_output=True, text=True, encoding='utf8', errors='replace')
    if out.returncode != 0:
        raise RuntimeError(f'cannot read {path} at {ref}: {out.stderr.strip()[:120]}')
    return out.stdout


def first(pattern, text):
    m = re.search(pattern, text)
    return m.group(1) if m else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--web-repo', required=True, help='path to a clone of the Web repository (any state, only `git show` is used)')
    ap.add_argument('--ref', required=True, help='git ref of the Web version to compare with')
    a = ap.parse_args()
    cache = {}
    bad = 0
    for c in CHECKS:
        try:
            if c.web_file not in cache:
                cache[c.web_file] = web_text(a.web_repo, a.ref, c.web_file)
            w = first(c.web_re, cache[c.web_file])
        except RuntimeError as e:
            print(f'MISSING  {c.name}: {e}')
            bad += 1
            continue
        n = first(c.native_re, (NATIVE / c.native_file).read_text(encoding='utf8'))
        if w is None or n is None:
            print(f'MISSING  {c.name}: pattern not found on the {"Web" if w is None else "3DS"} side (the source was reshaped, update the check)')
            bad += 1
            continue
        wv, nv = nums(w), nums(n)
        same = len(wv) == len(nv) and all(abs(x - y * c.scale) < 1e-9 for x, y in zip(wv, nv))
        if not same:
            bad += 1
        print(f'{"ok      " if same else "DRIFT   "} {c.name}: Web {w.strip()}  |  3DS {n.strip()}')
    print(f'\n{len(CHECKS) - bad}/{len(CHECKS)} numbers match the Web at {a.ref}')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
