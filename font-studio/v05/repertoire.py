from pathlib import Path

from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

MOE = Path(__file__).with_name("moe4808.txt").read_text().strip()
EXTRA = (
    "".join(map(chr, range(33, 127)))
    + "，。！？；：、（）「」『』《》〈〉【】…—～％．－／＋＄＠“”‘’·"
)


def repertoire(scope):
    if scope == "moe":
        return MOE
    if scope == "extended":
        return "".join(dict.fromkeys(MOE + "".join(map(chr, range(0x4E00, 0xA000)))))[
            :13000
        ]
    raise ValueError("未知字表")


def add_symbols(path, index, glyphs, cmap):
    metrics = {}
    with TTFont(path, fontNumber=index) as tt:
        source = tt.getGlyphSet()
        scale = 1000 / tt["head"].unitsPerEm
        for c in EXTRA + " ":
            key = tt.getBestCmap().get(ord(c))
            if not key:
                continue
            name = "space" if c == " " else f"uni{ord(c):04X}"
            pen = TTGlyphPen(None)
            recording=DecomposingRecordingPen(source)
            source[key].draw(recording)
            recording.replay(
                TransformPen(
                    Cu2QuPen(pen, 1, reverse_direction="CFF " in tt),
                    (scale, 0, 0, scale, 0, 0),
                )
            )
            glyphs[name] = pen.glyph()
            cmap[ord(c)] = name
            metrics[name] = tuple(round(v * scale) for v in tt["hmtx"][key])
        names = {i: tt["name"].getDebugName(i) for i in (0, 13, 14)}
        if Path(path).name=="WenKaiTC.ttf":
            names[13]=Path(__file__).with_name("WenKaiTC-OFL.txt").read_text()
            names[14]="https://openfontlicense.org"
            names[0]="Copyright 2022-2026 The LXGW WenKai Project Authors"
        elif names[13] and "SIL Open Font License" in names[13]:
            names[13] = Path(__file__).with_name("OFL.txt").read_text()
    return metrics, {k: v for k, v in names.items() if v}


def audit(path, target):
    with TTFont(path) as tt:
        cmap = tt.getBestCmap()
        missing = [c for c in target if ord(c) not in cmap]
        invalid = [
            chr(cp)
            for cp, k in cmap.items()
            if cp != 32 and tt["glyf"][k].numberOfContours <= 0
        ]
        return dict(
            missing=missing,
            invalid=invalid,
            coverage=sum(ord(c) in cmap and c not in invalid for c in target)
            / len(target),
        )
