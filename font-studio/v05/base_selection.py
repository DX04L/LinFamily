"""Compare reviewed glyphs on equal character evidence; isolate unusable bases."""
from pathlib import Path
import numpy as np
from PIL import ImageFont
from fontTools.ttLib import TTFont, TTLibError
from fontTools.pens.boundsPen import BoundsPen


def required_outline_failures(tt, cmap, required):
    """A cmap entry alone is not a usable glyph. Validate required outlines once."""
    if not required:
        return 0
    glyphset = tt.getGlyphSet()
    valid = {}
    failures = 0
    for c in sorted(required):
        name = cmap.get(ord(c))
        if not name or name == '.notdef' or name not in glyphset:
            failures += 1
            continue
        if c == ' ':
            # The space character may legitimately have no outline.
            continue
        if name not in valid:
            try:
                pen = BoundsPen(glyphset)
                glyphset[name].draw(pen)
                b = pen.bounds
                valid[name] = bool(b and np.isfinite(b).all() and b[2] > b[0] and b[3] > b[1])
            except (OSError, TTLibError, ValueError, KeyError, IndexError, AssertionError, TypeError, OverflowError, RecursionError):
                valid[name] = False
        failures += int(not valid[name])
    return failures


def reviewed_candidate(path, index, labels, samples, required, wanted, full_cjk, render, distance, size=160):
    info = {'file': Path(path).name, 'face': index}
    try:
        with open(path, 'rb') as file, TTFont(file, fontNumber=index, lazy=True) as tt:
            cmap = tt.getBestCmap() or {}
            missing = sum(ord(c) not in cmap for c in required)
            if missing:
                return None, dict(info, status='missing-target', missing_target_count=missing)
            invalid = required_outline_failures(tt, cmap, required)
            if invalid:
                return None, dict(info, status='invalid-target-outline', invalid_target_count=invalid)
        info['required_outlines_checked'] = len(required)
        accepted = [i for i, c in enumerate(labels) if ord(c) in cmap]
        if len({labels[i] for i in accepted}) < 4:
            return None, dict(info, status='insufficient-samples')
        font = ImageFont.truetype(str(path), size, index=index)
        rendered = {c: render(font, c) for c in dict.fromkeys(labels[i] for i in accepted)}
        bases = [rendered[labels[i]] for i in accepted]
        grouped = {}
        for i, b in zip(accepted, bases):
            d = float(distance(samples[i], b))
            if not np.isfinite(d):
                return None, dict(info, status='invalid-glyph')
            grouped.setdefault(labels[i], []).append(d)
        scores = {c: float(np.median(v)) for c, v in grouped.items()}
        score = float(np.mean(list(scores.values())))
        coverage = sum(0x3400 <= cp <= 0x9fff for cp in cmap) if full_cjk else sum(ord(c) in cmap for c in wanted)
        source = (score, -coverage, str(path), index, font, cmap, bases, accepted)
        return source, dict(info, status='eligible', distinct_samples=len(scores), character_scores=scores)
    except (OSError, TTLibError, ValueError, KeyError, IndexError, AssertionError, TypeError, OverflowError):
        return None, dict(info, status='unreadable-or-invalid')


def rank_reviewed(sources, details, labels):
    """Use a shared comparison set when possible; penalize missing distinct labels."""
    eligible = [d for d in details if d['status'] == 'eligible']
    if len(eligible) != len(sources):
        raise ValueError('candidate diagnostics mismatch')
    if not sources:
        return []
    common = set.intersection(*(set(d['character_scores']) for d in eligible))
    shared = len(common) >= 4
    total = len(set(labels))
    ranked = []
    for source, info in zip(sources, eligible):
        scores = info['character_scores']
        comparable = sorted(common if shared else scores)
        comparison = float(np.mean([scores[c] for c in comparable]))
        penalty = 4 * (1 - len(scores) / total)
        info.update(comparison_characters=len(comparable), common_comparison=shared,
                    comparison_distance=comparison, coverage_penalty=penalty,
                    ranking_score=comparison + penalty)
        ranked.append((source, info))
    ranked.sort(key=lambda pair: (pair[1]['ranking_score'], -pair[1]['distinct_samples'], pair[0][1]))
    return [source for source, _ in ranked]
