#!/usr/bin/env python3
"""Package the Alpha10 QA artifacts, evidence and notices; never saves."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import zipfile

from package099 import sha, verify_pair
from qa_emulator100 import qa


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--build-dir', type=Path, required=True)
    p.add_argument('--license-dir', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    a = p.parse_args()
    repo = Path(__file__).resolve().parents[2]
    cia = (a.build_dir/'alpha100.cia').read_bytes()
    three = (a.build_dir/'alpha100.3dsx').read_bytes()
    romfs_count = verify_pair(cia, three)

    evidence = a.build_dir/'evidence100'
    report = json.loads((evidence/'report.json').read_text(encoding='utf8'))
    assert [r['mode'] for r in report] == [mode for mode, _ in qa.CASES], 'Emulator scenario missing'
    assert all(r['passed'] and r['artifactSha256'] == sha(three) for r in report)
    for name in ('host-sanitizers.log', 'host-full.log'):
        log = (evidence/name).read_text(encoding='utf8')
        assert 'Status: SUCCESS!' in log and ' 0 failed' in log, name

    payload = {'PKMSVV-Alpha10.0.cia': cia, 'PKMSVV-Alpha10.0.3dsx': three}
    for name in ['LICENSE', 'LICENSE-NONCOMMERCIAL.md', 'CREDITS.md']:
        payload['licenses/'+name] = (a.license_dir/name).read_bytes()
    for name in ['3DS_ALPHA100.md', '3DS_WEB_MENU_AUDIT.md', '3DS_NATIVE_PORT_PIPELINE.md', '3DS_WEB_PARITY_MATRIX.md',
                 '3DS_UPSTREAM_SYNC.md', '3DS_PERFORMANCE_REPORT.md', '3DS_HANDOFF.md']:
        payload['docs/'+name] = (repo/'docs'/name).read_bytes()
    payload['data/regions-v1.json'] = (repo/'data/3ds-native/regions-v1.json').read_bytes()
    for f in sorted(evidence.iterdir()):
        if f.suffix in ('.log', '.csv', '.json', '.png'):
            payload['qa/'+f.name] = f.read_bytes()
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
    identity = dict(schema=1, sourceCommit=revision, titleId='000400000F5B1400',
                    productCode='CTR-H-PK01', ciaVersion=subprocess.check_output([sys.executable, str(repo/'tools/3ds-native/release_serial.py'), '--ported'], text=True).strip(), romfsFiles=romfs_count,
                    romfsMatch=True, artifacts={k: sha(v) for k, v in payload.items() if k.endswith(('.cia', '.3dsx'))})
    payload['BUILD_IDENTITY.json'] = (json.dumps(identity, indent=2)+'\n').encode()
    payload['README.txt'] = (repo/'tools/3ds-native/native100/README_QA.txt').read_bytes()
    payload['SHA256SUMS.txt'] = ''.join(sha(v)+'  '+k+'\n' for k, v in sorted(payload.items())).encode()
    a.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(a.output, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for k, v in payload.items():
            z.writestr(k, v)
    with zipfile.ZipFile(a.output) as z:
        assert z.testzip() is None
        assert all(sha(z.read(k)) == sha(v) for k, v in payload.items())
    print(json.dumps(dict(zip=str(a.output.resolve()), sha256=sha(a.output.read_bytes()), **identity), indent=2))


if __name__ == '__main__':
    main()
