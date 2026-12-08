#!/usr/bin/env python3
"""Release tag -> build serial, the same rule as native100/pkmsvv_update.cpp.

pkmsvv-beta-3000023-<sha> -> 3000023, v3.0.1 -> 3000001. No tag -> nothing (a hand build).
Anything else stops the build: a release must never get a made-up number.
"""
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


if __name__ == '__main__':
    tag = sys.argv[1].strip() if len(sys.argv) > 1 else ''
    if not tag:
        sys.exit(0)
    n = serial(tag)
    if n is None or not 3000000 <= n <= 3064511:
        sys.exit('RELEASE_TAG_NOT_UNDERSTOOD %r' % tag)
    print(n)
