#!/usr/bin/env python3
"""Pack the fetched Gigantamax sheets into romfs/spr with the engine's own sprite packer (needs PIL and tex3ds).
Usage: pkmsvv_build_gmax_art.py <fetched dir> <romfs/spr>"""
import json, os, sys, tempfile
from multiprocessing import Pool
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import gen_sprites as gs

src, out = Path(sys.argv[1]), sys.argv[2]
man = json.loads((src / 'manifest.json').read_text(encoding='utf8'))

def job(a):
    form, tmp = a
    meta = {str(form['sprite']): {'sh': True, 'a': {Path(f['file']).stem: f for f in form['files'] if '/s/' not in f['file']},
                                  'sa': {Path(f['file']).stem: f for f in form['files'] if '/s/' in f['file']}}}
    link = Path(tmp) / str(form['sprite'])
    if not link.exists():
        os.symlink((src / str(form['dex'])).resolve(), link)
    gs.SRC = tmp
    return [gs.build(form['sprite'], meta, shiny, out, tmp) for shiny in (False, True)]

if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, Pool() as pool:
        res = [r for rs in pool.map(job, [(f, tmp) for f in man['forms']]) for r in rs]
    assert len(res) == 64 and all(res)
    print('PKMSVV_GMAX_PACK_PASS sprites=%d disk=%dKB biggest=%dKB' % (len(res), sum(r[4] for r in res) // 1024, max(r[3] for r in res) // 1024))
