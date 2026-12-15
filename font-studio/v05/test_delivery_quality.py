import tempfile
import unittest
from pathlib import Path
import numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from delivery_quality import name_records, geometry_issue, sample_issue


def rectangle(w,h):
    a=np.zeros((160,160),bool);a[10:10+h,10:10+w]=True;return a


class DeliveryTests(unittest.TestCase):
    def test_collapsed_moon(self):
        self.assertEqual(geometry_issue(rectangle(14,132),rectangle(90,132)),'aspect-mismatch')
    def test_naturally_narrow(self):
        for w,h in [(8,132),(132,8)]:
            a=rectangle(w,h);self.assertIsNone(geometry_issue(a,a))
    def test_empty_and_wrong_skeleton(self):
        a=rectangle(70,100)
        self.assertEqual(geometry_issue(np.zeros_like(a),a),'empty-geometry')
        self.assertEqual(sample_issue(a,a,lambda *_: 12),'skeleton-mismatch')
        self.assertIsNone(sample_issue(a,a,lambda *_: 0))
    def test_names(self):
        a=name_records(' 魯迅 V1 ');b=name_records('另一款 V1')
        self.assertEqual(a['familyName'],'魯迅 V1')
        self.assertNotEqual(a['psName'],b['psName'])
        self.assertLessEqual(len(name_records('A'*64)['psName']),63)
        for invalid in ('','x\x00','a'*65):
            with self.assertRaises(ValueError):name_records(invalid)
    def test_roundtrip_ttf(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'test.ttf';fb=FontBuilder(1000,isTTF=True)
            fb.setupGlyphOrder(['.notdef']);fb.setupCharacterMap({})
            fb.setupGlyf({'.notdef':TTGlyphPen(None).glyph()});fb.setupHorizontalMetrics({'.notdef':(1000,0)})
            fb.setupHorizontalHeader(ascent=850,descent=-150);fb.setupNameTable(name_records('魯迅 V1'));fb.setupOS2();fb.setupPost();fb.save(p)
            with TTFont(p) as font:
                for id,value in [(1,'魯迅 V1'),(4,'魯迅 V1 Regular'),(16,'魯迅 V1')]:
                    self.assertEqual(font['name'].getDebugName(id),value)
                self.assertEqual(font['name'].getDebugName(6),name_records('魯迅 V1')['psName'])

if __name__=='__main__':unittest.main()
