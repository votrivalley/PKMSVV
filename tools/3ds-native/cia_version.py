#!/usr/bin/env python3
"""Write the title version into a CIA (TMD and ticket) and read it back.

makerom 0.19.0 always leaves the middle six bits (-minor, or the same bits of -ver) at 0, so 9475 came out as 9219 and
4.4.0 would have been lower than 4.2.3: consoles would refuse that update. Only these two fields change; content,
content hashes and Title ID stay as they are. usage: cia_version.py <file.cia> <version>
"""
import struct
import sys


def offsets(head):
    size, _, _, certs, ticket, tmd = struct.unpack_from('<IHHIII', head)
    up = lambda n: (n + 63) & ~63
    t = up(size) + up(certs)
    m = t + up(ticket)
    if struct.unpack_from('>I', head, t)[0] != 0x10004 or struct.unpack_from('>I', head, m)[0] != 0x10004 or tmd < 0x208:
        raise SystemExit('CIA_NOT_UNDERSTOOD')
    if head[t + 0x1DC:t + 0x1E4] != head[m + 0x18C:m + 0x194]:
        raise SystemExit('CIA_TITLE_ID_MISMATCH')
    return t + 0x1E6, m + 0x1DC   # ticket and TMD title version, big-endian


def read(path):
    with open(path, 'rb') as f:
        head = f.read(0x10000)
    return [struct.unpack_from('>H', head, o)[0] for o in offsets(head)]


def write(path, version):
    if not 0 < version <= 65535:
        raise SystemExit('CIA_VERSION_OUT_OF_RANGE')
    with open(path, 'r+b') as f:
        for o in offsets(f.read(0x10000)):
            f.seek(o)
            f.write(struct.pack('>H', version))
    if read(path) != [version, version]:
        raise SystemExit('CIA_VERSION_NOT_WRITTEN')


if __name__ == '__main__':
    write(sys.argv[1], int(sys.argv[2]))
    print('CIA_TITLE_VERSION', read(sys.argv[1])[1])
