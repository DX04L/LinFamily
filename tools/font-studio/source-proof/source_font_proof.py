"""Installable Source-first proof. Placement uses source ink and structure guides."""
import io

import cv2
import numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

from delivery_quality import name_records
from source_proof import GUIDES
from source_redraw import prepare, render
from source_resolution import prepare as prepare_edges

# Placement coordinates only, in the existing 192 × 192 guide space.
PROOF_GUIDES = GUIDES | {
    '丨': [('vertical',96,21,150)],
    '土': [('horizontal',44,74,104),('vertical',96,25,125),('horizontal',22,154,148)],
    '士': [('horizontal',24,69,144),('vertical',96,24,129),('horizontal',48,155,96)],
    '干': [('horizontal',40,42,112),('horizontal',22,83,148),('vertical',96,43,128)],
    '丰': [('horizontal',42,45,108),('horizontal',31,82,130),('horizontal',20,119,152),('vertical',96,23,147)],
    '井': [('horizontal',28,67,136),('horizontal',21,116,150),('vertical',70,28,134),('vertical',122,26,140)],
}


def candidates(gray, accepted_boxes):
    """Keep only original components admitted to the local AI stroke library."""
    bases, _ = prepare(gray)
    edges, _ = prepare_edges(gray)
    allowed = {tuple(box) for box in accepted_boxes}
    return tuple({
        direction: [row for row in rows if tuple(row['box']) in allowed]
        for direction, rows in groups.items()
    } for groups in (bases, edges))


def reconstruct(groups):
    results, _ = render(groups, guides=PROOF_GUIDES)
    for char, row in results.items():
        if row['alpha'] is None:
            continue
        bitmap = (row['alpha'] >= 128).astype('uint8')
        _, hierarchy = cv2.findContours(bitmap, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        holes = 0 if hierarchy is None else sum(parent >= 0 for parent in hierarchy[0,:,3])
        if holes != (1 if char == '井' else 0):
            row['alpha'], row['reason'] = None, '原稿筆畫重疊，字形留白不符合結構'
    return results


def _outline(alpha):
    pen = TTGlyphPen(None)
    bitmap = (alpha >= 128).astype('uint8')
    # Preserve placement, common scale, contour orientation and enclosed holes.
    contours, _ = cv2.findContours(bitmap, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    scale = 864 / bitmap.shape[1]
    for shape in contours:
        if abs(cv2.contourArea(shape)) < 2:
            continue
        points = cv2.approxPolyDP(shape, .85, True).reshape(-1,2)
        if len(points) < 3:
            continue
        xy = [(round(68+x*scale), round(800-y*scale)) for x,y in points]
        pen.moveTo(xy[0])
        for point in xy[1:]:
            pen.lineTo(point)
        pen.closePath()
    return pen.glyph()


def compile_proof(results, reviewed, name='Font Studio Source Proof'):
    """Use the Classic compiler's FontBuilder layout, without importing its OCR path."""
    glyphs = {'.notdef':TTGlyphPen(None).glyph(), 'space':TTGlyphPen(None).glyph()}
    cmap = {32:'space'}
    for char in dict.fromkeys(reviewed):
        if char not in results or results[char]['alpha'] is None:
            continue
        outline = _outline(results[char]['alpha'])
        if outline.numberOfContours < 1:
            continue
        key = f'uni{ord(char):04X}'
        glyphs[key], cmap[ord(char)] = outline, key
    if len(cmap) < 2:
        raise ValueError('NO_REVIEWED_GLYPHS')
    builder = FontBuilder(1000, isTTF=True)
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(cmap)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics({key:(1000, getattr(glyph,'xMin',0)) for key,glyph in glyphs.items()})
    builder.setupHorizontalHeader(ascent=850, descent=-150)
    builder.setupNameTable(name_records(name))
    builder.setupOS2(sTypoAscender=850, sTypoDescender=-150, usWinAscent=850, usWinDescent=150)
    builder.setupPost()
    output = io.BytesIO()
    builder.save(output)
    data = output.getvalue()
    with TTFont(io.BytesIO(data)) as font:
        if font.getBestCmap() != cmap:
            raise ValueError('PROOF_CMAP_MISMATCH')
        for cp, key in cmap.items():
            if cp == 32:
                continue
            glyph = font['glyf'][key]
            if glyph.numberOfContours < 1 or not (0 <= glyph.xMin < glyph.xMax <= 1000 and
                                                   -150 <= glyph.yMin < glyph.yMax <= 850):
                raise ValueError('PROOF_OUTLINE_INVALID')
    return data, ''.join(chr(cp) for cp in cmap if cp != 32)
