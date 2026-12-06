#!/usr/bin/env python3
"""Package verified homebrew artifacts, evidence and notices; never saves."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import zipfile
import extract_romfs


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify_pair(cia, three):
    """Check native identity and that both containers carry the same RomFS."""
    assert three[:4] == b'3DSX'
    ncch = cia.index(b'NCCH') - 256
    assert cia[ncch+0x118:ncch+0x120] == bytes.fromhex('00145b0f00000400')
    assert cia[ncch+0x150:ncch+0x15a] == b'CTR-H-PK01'
    # 3DSX contains raw RomFS level 3; CIA wraps it in IVFC. Compare every
    # path and content instead of mistaking different container hashes for drift.
    cia_files = {'/'.join(path): sha(cia[offset:offset+size])
                 for path, offset, size in extract_romfs.collect(cia)}
    root = struct.unpack_from('<I', three, 40)[0]
    assert struct.unpack_from('<I', three, root)[0] == 40
    _, _, dm, ds, _, _, fm, ms, files = struct.unpack_from('<9I', three, root+4)
    extract_romfs.parse = lambda _: (root, (dm, ds, fm, ms, files))
    three_files = {'/'.join(path): sha(three[offset:offset+size])
                   for path, offset, size in extract_romfs.collect(three)}
    assert cia_files == three_files, 'CIA and 3DSX RomFS differ'
    return len(cia_files)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--build-dir', type=Path, required=True)
    p.add_argument('--license-dir', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    a = p.parse_args()
    repo = Path(__file__).resolve().parents[2]
    cia = (a.build_dir/'alpha099.cia').read_bytes()
    three = (a.build_dir/'alpha099.3dsx').read_bytes()
    romfs_count = verify_pair(cia, three)
    evidence = a.build_dir/'evidence099'
    report = json.loads((evidence/'report.json').read_text(encoding='utf8'))
    assert len(report) == 8 and all(r['passed'] and r['artifactSha256'] == sha(three) for r in report)
    host = (evidence/'host-sanitizers.log').read_text(encoding='utf8')
    assert '22 passed' in host and '42182 passed' in host and 'SUCCESS!' in host
    payload = {'PKMSVV-Alpha09.9.cia': cia, 'PKMSVV-Alpha09.9.3dsx': three}
    for name in ['LICENSE', 'LICENSE-NONCOMMERCIAL.md', 'CREDITS.md']:
        payload['licenses/'+name] = (a.license_dir/name).read_bytes()
    for name in ['3DS_NATIVE_PORT_PIPELINE.md', '3DS_WEB_PARITY_MATRIX.md',
                 '3DS_UPSTREAM_SYNC.md', '3DS_PERFORMANCE_REPORT.md', '3DS_HANDOFF.md']:
        payload['docs/'+name] = (repo/'docs'/name).read_bytes()
    payload['data/regions-v1.json'] = (repo/'data/3ds-native/regions-v1.json').read_bytes()
    payload['CHANGELOG.txt'] = ('Alpha09.9 — native experimental QA\n\n'
        '- Add versioned Web region JSON and compact C++ export.\n'
        '- Consume mascot, clock, HP, damage and chance in six native regions.\n'
        '- Reuse reviewed upstream Quick Arceus summon balancing.\n'
        '- Add actual runtime probes, six-region host boss gates, two-boot\n'
        '  isolated save QA and five-minute eight-skill gameplay test.\n'
        '- Retain Alpha09.8 Fusion/touch/save behavior and native save identity.\n'
        '- Normalize source provenance hashing across Windows CRLF/Linux LF.\n\n'
        'Not included: four later regions, full Web story/items/forms parity,\n'
        'Web save import, configurable Web Raid lobby or independent regional\n'
        'Rank. Those Web fixes are a separate source branch.\n').encode('utf8')
    for f in evidence.iterdir():
        if f.suffix in ('.log', '.csv', '.json'):
            payload['qa/'+f.name] = f.read_bytes()
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()
    identity = dict(schema=1, sourceCommit=revision, titleId='000400000F5B1400',
                    productCode='CTR-H-PK01', ciaVersion='0.9.9', romfsFiles=romfs_count,
                    romfsMatch=True, artifacts={k: sha(v) for k, v in payload.items() if k.endswith(('.cia', '.3dsx'))})
    payload['BUILD_IDENTITY.json'] = (json.dumps(identity, indent=2)+'\n').encode()
    payload['README.txt'] = ('POKÉMON CHUYỂN SINH — NATIVE 3DS ALPHA09.9\n\n'
        'Bản thử nghiệm native C++, tiếp tục Alpha09.8.\n'
        'CIA: cài bằng công cụ homebrew sẵn có trên 3DS.\n'
        '3DSX: chép vào thư mục /3ds/ rồi mở Homebrew Launcher.\n'
        'Giữ nguyên Title ID và save sdmc:/3ds/pkmsvv-kanto01/.\n'
        'Sao lưu thư mục save trước khi thử bản alpha; không xóa save cũ.\n'
        'Không nhập save Web vào thư mục native.\n\n'
        'Đã qua 8 ca Azahar và 22 ca lõi ASan/UBSan. Chưa kiểm thử máy 3DS thật,\n'
        'âm thanh, cài đè và chơi 30 phút. Sáu vùng Kanto–Kalos; bốn vùng\n'
        'sau mới có dữ liệu, chưa tích hợp gameplay. Sửa Raid/dạng vùng Web\n'
        'nằm ở nhánh nguồn riêng, chưa port vào bản 3DS này.\n'
        'Xem docs/ và qa/ để biết phạm vi, chỉ số hiệu năng và bàn giao.\n').encode('utf8')
    payload['SHA256SUMS.txt'] = ''.join(sha(v)+'  '+k+'\n' for k,v in sorted(payload.items())).encode()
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
