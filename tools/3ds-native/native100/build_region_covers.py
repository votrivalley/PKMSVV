#!/usr/bin/env python3
"""Turn the Web region covers into 400x240 RGB565 3DS textures (romfs/gfx/regionNN.t3x).

Runs inside the devkitARM container (Pillow + tex3ds). Center-crops to 5:3, so
nothing is stretched. Fails if any of the ten covers is missing or unreadable.
"""
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image

W, H = 400, 240


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    files = sorted(src.glob('[0-9][0-9]-*.webp'))
    if [f.name[:2] for f in files] != ['%02d' % i for i in range(1, 11)]:
        raise SystemExit('COVERS_MISSING: need exactly ten covers 01..10')
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for f in files:
            im = Image.open(f).convert('RGB')
            want = W / H
            if im.width / im.height > want:
                w = round(im.height * want)
                im = im.crop(((im.width - w) // 2, 0, (im.width - w) // 2 + w, im.height))
            else:
                h = round(im.width / want)
                im = im.crop((0, (im.height - h) // 2, im.width, (im.height - h) // 2 + h))
            png = Path(tmp) / (f.stem + '.png')
            im.resize((W, H), Image.LANCZOS).save(png)
            dst = out / ('region%s.t3x' % f.name[:2])
            subprocess.run(['tex3ds', '-f', 'rgb565', '-z', 'auto', '-o', str(dst), str(png)], check=True)
            print('COVER', dst.name, dst.stat().st_size)
    print('PKMSVV_COVERS_BUILT count=10')


if __name__ == '__main__':
    main()
