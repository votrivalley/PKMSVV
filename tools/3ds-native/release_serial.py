#!/usr/bin/env python3
"""Release tag -> build serial, the same rule as native100/pkmsvv_update.cpp.

pkmsvv-beta-4002003-<sha> -> 4002003, v3.0.1 -> 3000001. `--title-version <serial>` prints the CIA title version. No tag -> nothing (a hand build).
`--ported` prints the serial of the PC/Android release the 3DS code has caught up with (first version in
web_changelog_vi.txt); a release tag with another number is refused, so old 3DS code never ships under a new number.
Anything else stops the build: a release must never get a made-up number.
"""
import pathlib
import re
import sys


def serial(tag):
    m = re.fullmatch(r'pkmsvv-beta-(\d{7,9})(-[0-9A-Za-z._-]+)?', tag)
    if m:
        return int(m.group(1))
    m = re.fullmatch(r'v(\d{1,3})\.(\d{1,3})\.(\d{1,3})', tag)
    if m:
        x, y, z = (int(v) for v in m.groups())
        return x * 1000000 + y * 1000 + z
    return None


def title_version(n):
    """1024 + (X-3)*8192 + Y*128 + Z: 3.0.0 to 9.63.127. None when it does not fit in the 16 bits of a CIA."""
    x, y, z = n // 1000000, n // 1000 % 1000, n % 1000
    v = 1024 + (x - 3) * 8192 + y * 128 + z
    return v if x >= 3 and y <= 63 and z <= 127 and v <= 65535 else None


def ported():
    text = (pathlib.Path(__file__).resolve().parent/'web_changelog_vi.txt').read_text(encoding='utf8')
    return serial('v' + re.search(r'^# *([0-9.]+)', text, re.M).group(1))


if __name__ == '__main__':
    if sys.argv[1:] == ['--ported']:
        print(ported())
        sys.exit(0)
    if len(sys.argv) == 3 and sys.argv[1] == '--title-version':
        v = title_version(int(sys.argv[2]))
        if v is None:
            sys.exit('RELEASE_SERIAL_DOES_NOT_FIT %s' % sys.argv[2])
        print(v)
        sys.exit(0)
    tag = sys.argv[1].strip() if len(sys.argv) > 1 else ''
    if not tag:
        sys.exit(0)
    n = serial(tag)
    if n is None or title_version(n) is None:
        sys.exit('RELEASE_TAG_NOT_UNDERSTOOD %r' % tag)
    if n != ported():
        sys.exit('RELEASE_NOT_PORTED_YET %s: the 3DS code is at %s (web_changelog_vi.txt)' % (n, ported()))
    print(n)
