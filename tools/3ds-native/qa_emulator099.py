#!/usr/bin/env python3
"""Run native assertions in an explicitly disposable emulator profile only."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import time

CASES = [
    ('touch8qa', ['PKMSVV_TOUCH098_RUNTIME_PASS', 'PKMSVV_SAVE098_BACKUP_PASS', 'PKMSVV_PIPELINE099_RUNTIME_PASS']),
    ('fusion8qa', ['PKMSVV_FUSION097_RUNTIME_PASS']),
    ('skillqa', ['PKMSVV_SKILL095_RUNTIME_PASS']),
    ('speedqa', ['PKMSVV_SPEED_REALTIME_PASS']),
    ('kalosgate', ['PKMSVV_REGION04_GATE_BEFORE_PASS', 'PKMSVV_REGION04_GATE_AFTER_PASS', 'PKMSVV_REGION04_FINAL_DEFEAT_PASS', 'PKMSVV_REGION09_BOSS_CFG_PASS', 'PKMSVV_REGION09_LIVE_PASS']),
    ('save099write', ['PKMSVV_SAVE099_WRITE_PASS']),
    ('save099read', ['PKMSVV_SAVE099_RELOAD_PASS']),
    ('soak099', ['PKMSVV_SKILL096_EIGHT_RUNTIME_PASS', 'FIN · 300 s']),
]


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--emulator', type=Path, required=True)
    p.add_argument('--artifact', type=Path, required=True)
    p.add_argument('--qa-root', type=Path, required=True)
    p.add_argument('--sd', type=Path, required=True)
    p.add_argument('--out', type=Path, required=True)
    a = p.parse_args()
    root, sd, out = a.qa_root.resolve(), a.sd.resolve(), a.out.resolve()
    if not sd.is_relative_to(root) or sd == root:
        p.error('SD path must be nested inside the explicit disposable QA root')
    sd.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(a.artifact.read_bytes()).hexdigest()
    report = []
    for mode, markers in CASES:
        (sd/'autotest.txt').write_text(mode+'\n', encoding='utf8')
        (sd/'autotest.log').write_text('', encoding='utf8')
        text, passed = '', False
        with (out/(mode+'.stdout')).open('wb') as stdout:
            proc = subprocess.Popen([str(a.emulator.resolve()), str(a.artifact.resolve())], stdout=stdout, stderr=subprocess.STDOUT)
            try:
                deadline = time.monotonic() + (540 if mode in ('soak099', 'tower100') else 180)
                while time.monotonic() < deadline:
                    time.sleep(1)
                    try:
                        text = (sd/'autotest.log').read_text(encoding='utf8')
                    except (FileNotFoundError, PermissionError):
                        continue
                    if re.search(r'^PKMSVV_\S*_FAIL\b', text, re.M):
                        break
                    if all(m in text for m in markers) and ('FIN ·' in text or mode.endswith('gate')):
                        passed = True
                        break
                    if proc.poll() is not None:
                        break
            finally:
                if proc.poll() is None:
                    proc.terminate()
                try:
                    proc.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
        (out/(mode+'.log')).write_text(text, encoding='utf8')
        if (sd/'frames099.csv').exists():
            shutil.copyfile(sd/'frames099.csv', out/(mode+'-frames.csv'))
        report.append(dict(mode=mode, passed=passed, markers=markers, artifactSha256=digest))
        (out/'report.json').write_text(json.dumps(report, indent=2), encoding='utf8')
        print('PKMSVV_NATIVE099_'+mode+('_PASS' if passed else '_FAIL'), flush=True)
        if not passed:
            raise SystemExit(text[-2200:])


if __name__ == '__main__':
    main()
