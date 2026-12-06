#!/usr/bin/env python3
"""Reproduce the audited Alpha09.8 patch chain, optionally add Alpha09.9 / Alpha10."""
from pathlib import Path
import argparse
import re
import shutil
import subprocess
import sys

REPO = Path(__file__).resolve().parents[2]


def main():
    p = argparse.ArgumentParser()
    p.add_argument('engine',type=Path)
    p.add_argument('--alpha',choices=['098','099','100'],default='100')
    a = p.parse_args()
    root = a.engine.resolve()
    # Refuse a reused patched tree; no reset/clean or save access.
    if 'PKMSVV' in (root/'src/core/version.h').read_text(encoding='utf8'):
        raise SystemExit('Use a fresh pinned v1.0.0 source tree; refusing double patch')
    workflow=(REPO/'.github/workflows/build-3ds-fusion098.yml').read_text(encoding='utf8')
    scripts=re.findall(r'python3 (tools/3ds-native/(?:isolate_qa|port_slice[\w]+)\.py) native-3ds\s*\n',workflow)
    if len(scripts)!=22:
        raise SystemExit('Baseline patch-chain drift')
    for script in scripts:
        subprocess.run([sys.executable,str(REPO/script),str(root)],check=True,cwd=REPO)
    shutil.copyfile(REPO/'tools/3ds-native/qa_banner.py',root/'tools/cia/gen_banner.py')
    if a.alpha in ('099','100'):
        subprocess.run([sys.executable,str(REPO/'tools/3ds-native/port_slice099_pipeline.py'),str(root)],check=True)
        subprocess.run(['git','-C',str(root),'apply',str(REPO/'tools/3ds-native/upstream-quick-1.0.2.patch')],check=True)
    if a.alpha=='100':
        subprocess.run([sys.executable,str(REPO/'tools/3ds-native/port_slice100_alola.py'),str(root)],check=True)
    print('PKMSVV_NATIVE_PREPARE_PASS alpha='+a.alpha)


if __name__=='__main__':
    main()
