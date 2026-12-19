#!/usr/bin/env python3
"""Turn the Web story illustrations into 400x240 RGB565 3DS textures (romfs/gfx/story_<name>.t3x).

Runs inside the devkitARM container (Pillow + tex3ds). Center-crops to 5:3, so nothing is stretched.
Fails if one of the expected illustrations is missing or unreadable.
"""
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image

W, H = 400, 240
KEYS = ['eyes', 'gate', 'reveal', 'chapter1-echo', 'chapter1-fragments', 'chapter2-orbs', 'chapter2-shadow', 'chapter3-nest', 'chapter3-hatch', 'chapter5-gate', 'chapter5-trials', 'chapter6-arena', 'chapter6-champion', 'chapter6-berry-grove', 'chapter6-berry-rescue', 'chapter7-seal', 'chapter7-mega', 'chapter10-darkening', 'chapter10-shadow-sky']


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    missing = [k for k in KEYS if not (src / (k + '.webp')).exists()]
    if missing:
        raise SystemExit('STORY_ART_MISSING: ' + ', '.join(missing))
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for k in KEYS:
            im = Image.open(src / (k + '.webp')).convert('RGB')
            want = W / H
            if im.width / im.height > want:
                w = round(im.height * want)
                im = im.crop(((im.width - w) // 2, 0, (im.width - w) // 2 + w, im.height))
            else:
                h = round(im.width / want)
                im = im.crop((0, (im.height - h) // 2, im.width, (im.height - h) // 2 + h))
            png = Path(tmp) / (k + '.png')
            im.resize((W, H), Image.LANCZOS).save(png)
            dst = out / ('story_%s.t3x' % k)
            subprocess.run(['tex3ds', '-f', 'rgb565', '-z', 'auto', '-o', str(dst), str(png)], check=True)
            print('STORYART', dst.name, dst.stat().st_size)
    print('PKMSVV_STORY_ART_BUILT count=%d' % len(KEYS))


if __name__ == '__main__':
    main()
