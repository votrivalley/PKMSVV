#!/usr/bin/env python3
"""Add the Vietnamese letters that Pixelify Sans lacks, built from its own glyphs.

Pixelify Sans has the base letters and the acute, grave, tilde, circumflex and breve
marks, but not dot-below, hook-above or horn. Those three marks are drawn here on the
font's own pixel grid (44 units), then every missing precomposed letter is assembled
from base + marks. Without this, mkbcfnt falls back to DejaVu for them, which looks
out of place at pixel size.

usage: pkmsvv_fix_viet_font.py in.ttf out.ttf [text-or-source-files...]
Only letters that are actually missing are added.
"""
import sys
import unicodedata

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphComponent

CAP = 171            # existing marks sit this much higher on capitals
TARGET_CENTER = 301  # horizontal centre existing marks aim for (603 / 2)
MARKS = {0x300: 'gravecomb', 0x301: 'acutecomb', 0x302: 'uni0302', 0x303: 'tildecomb',
         0x306: 'uni0306', 0x309: 'uni0309', 0x31B: 'uni031B', 0x323: 'uni0323'}
TONES = {0x300, 0x301, 0x303, 0x309}
SHAPE = {0x302, 0x306}   # circumflex, breve


def rect(pen, x0, y0, x1, y1):
    pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()


def add_simple(font, name, draw, adv=0):
    pen = TTGlyphPen(None)
    draw(pen)
    g = pen.glyph()
    font['glyf'].glyphs[name] = g
    order = font.getGlyphOrder()
    if name not in order:
        order.append(name)
        font.setGlyphOrder(order)
    g.recalcBounds(font['glyf'])
    font['hmtx'].metrics[name] = (adv, g.xMin if g.numberOfContours else 0)


def open_c(font):
    """Pixelify's C/c leave a 34-unit gap on the right, so they read as O when small.
    Widen it by shortening both arms (same outline, two edges moved)."""
    glyf = font['glyf']
    for name, upper_old, lower_old, upper_new, lower_new in (
            ('C', 331, 297, 430, 200), ('c', None, None, None, None)):
        g = glyf[name]
        coords, ends, flags = g.getCoordinates(glyf)
        pts = [list(c) for c in coords]
        if name == 'C':
            for pt in pts:
                if pt[1] == upper_old and pt[0] in (414, 542):
                    pt[1] = upper_new
                elif pt[1] == lower_old and pt[0] in (414, 542):
                    pt[1] = lower_new
        else:
            ys = sorted({pt[1] for pt in pts})
            # find the right-side gap: two edges at the glyph's right bound facing each other
            xmax = max(pt[0] for pt in pts)
            right = sorted({pt[1] for pt in pts if pt[0] == xmax})
            inner = sorted({pt[1] for pt in pts if pt[0] == xmax - 128})
            gap_lo = max((y for y in right if y < 233), default=None)
            gap_hi = min((y for y in right if y >= 233), default=None)
            if gap_lo is None or gap_hi is None or gap_hi - gap_lo > 120:
                continue
            for pt in pts:
                if pt[0] in (xmax, xmax - 128):
                    if pt[1] == gap_hi:
                        pt[1] = gap_hi + 70
                    elif pt[1] == gap_lo:
                        pt[1] = gap_lo - 70
        g.coordinates.__init__([tuple(p) for p in pts])
        g.recalcBounds(glyf)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    font = TTFont(src)
    glyf, hmtx, cmap = font['glyf'], font['hmtx'], font.getBestCmap()
    text = ''
    for p in sys.argv[3:]:
        text += open(p, encoding='utf-8').read()
    vietnamese = [0x1A0, 0x1A1, 0x1AF, 0x1B0] + list(range(0x1EA0, 0x1EFA))
    wanted = sorted({chr(c) for c in vietnamese if c not in cmap} |
                    {c for c in text if 0xC0 <= ord(c) <= 0x1EF9 and ord(c) not in cmap})
    if not wanted:
        font.save(dst)
        print('viet-font: nothing missing')
        return
    u = 44.1
    # dot below: a 3x3 unit square under the baseline, centred on origin (moved per glyph)
    add_simple(font, 'uni0323', lambda p: rect(p, 0, -215, 127, -88))
    # hook above: a small pixel question mark on a 4x4 grid sitting where the acute sits
    def hook(p):   # a small "?" as thick as the acute: top bar, right side, tail
        rect(p, 65, 645, 236, 689)
        rect(p, 192, 559, 236, 645)
        rect(p, 148, 559, 192, 603)
        rect(p, 148, 510, 192, 559)
    add_simple(font, 'uni0309', hook)
    # horn: a short tick off the upper right of a lowercase letter (raised on capitals)
    add_simple(font, 'uni031B', lambda p: rect(p, 500, 360, 640, 467))
    for cp, nm in ((0x323, 'uni0323'), (0x309, 'uni0309'), (0x31B, 'uni031B')):
        for t in font['cmap'].tables:
            if t.isUnicode():
                t.cmap[cp] = nm
    cmap = font.getBestCmap()

    def mark_box(name):
        g = glyf[name]
        g.recalcBounds(glyf)
        return g.xMin, g.xMax

    def comp(name, dx, dy):
        c = GlyphComponent()
        c.glyphName, c.x, c.y, c.flags = name, int(round(dx)), int(round(dy)), 0x0006
        return c

    open_c(font)
    made = 0
    for ch in wanted:
        parts = unicodedata.normalize('NFD', ch)
        base_ch, marks = parts[0], [ord(m) for m in parts[1:]]
        if any(m not in MARKS for m in marks):
            continue
        base_ch = {'i': 'ı'}.get(base_ch, base_ch) if any(m in (0x309,) for m in marks) and base_ch == 'i' else base_ch
        if ord(base_ch) not in cmap:
            continue
        base = cmap[ord(base_ch)]
        cap = base_ch.isupper()
        up = CAP if cap else 0
        adv = hmtx[base][0]
        comps = [comp(base, 0, 0)]
        shape = [m for m in marks if m in SHAPE]
        tone = [m for m in marks if m in TONES]
        horn = 0x31B in marks
        dot = 0x323 in marks
        cx = TARGET_CENTER

        def above(mark, center, dy):
            x0, x1 = mark_box(MARKS[mark])
            return comp(MARKS[mark], center - (x0 + x1) / 2, dy)

        if shape and tone:
            if cap:   # side by side: stacking would pass the line's ascent
                a0, a1 = mark_box(MARKS[shape[0]])
                b0, b1 = mark_box(MARKS[tone[0]])
                gap = 30
                total = (a1 - a0) + gap + (b1 - b0)
                left = cx - total / 2
                comps.append(comp(MARKS[shape[0]], left - a0, up))
                comps.append(comp(MARKS[tone[0]], left + (a1 - a0) + gap - b0, up))
            else:     # stacked: there is room above a lowercase letter
                comps.append(above(shape[0], cx, 0))
                comps.append(above(tone[0], cx, 181))
        elif shape:
            comps.append(above(shape[0], cx, up))
        elif tone:
            comps.append(above(tone[0], 124.5 if base_ch in 'iı' else cx, up))
        if horn:
            comps.append(comp('uni031B', 0, up))
            adv = max(adv, 670)
        if dot:
            comps.append(comp('uni0323', adv / 2 - 63.5 if not horn else hmtx[base][0] / 2 - 63.5, 0))
        name = 'uni%04X' % ord(ch)
        from fontTools.ttLib.tables._g_l_y_f import Glyph
        g = Glyph()
        g.numberOfContours = -1
        g.components = comps
        glyf.glyphs[name] = g
        order = font.getGlyphOrder()
        order.append(name)
        font.setGlyphOrder(order)
        g.recalcBounds(glyf)
        hmtx.metrics[name] = (adv, g.xMin)
        for t in font['cmap'].tables:
            if t.isUnicode() and (ord(ch) <= 0xFFFF or t.format == 12):
                t.cmap[ord(ch)] = name
        made += 1
    font.save(dst)
    check = TTFont(dst).getBestCmap()
    lacking = [hex(c) for c in vietnamese if c not in check]
    if lacking:
        raise SystemExit('viet-font: still missing ' + ' '.join(lacking))
    print('viet-font: added %d of %d missing letters' % (made, len(wanted)))


if __name__ == '__main__':
    main()
