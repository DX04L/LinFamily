"""Conservative delivery guards. Geometry is not character recognition."""
import hashlib
import re
import unicodedata

import numpy as np


def name_records(name):
    name = unicodedata.normalize('NFC', name).strip()
    if not name or len(name) > 64 or any(unicodedata.category(c).startswith('C') for c in name):
        raise ValueError('FS-NAME-001: invalid font family name')
    slug = re.sub('[^A-Za-z0-9]', '', name)[:40] or 'FontStudio'
    ps = slug + '-' + hashlib.sha256(name.encode('utf-8')).hexdigest()[:12]
    return dict(familyName=name, styleName='Regular', uniqueFontIdentifier=ps+'-Regular',
                fullName=name+' Regular', psName=ps+'-Regular', version='Version 0.5',
                typographicFamily=name, typographicSubfamily='Regular')


def _dimensions(mask):
    y, x = np.where(mask)
    if not len(x):
        return 0, 0, 0
    return int(np.ptp(x))+1, int(np.ptp(y))+1, len(x)


def geometry_issue(sample, base):
    """Relative checks retain naturally narrow glyphs such as 一 and 丨."""
    w, h, area = _dimensions(sample)
    bw, bh, ba = _dimensions(base)
    if not min(w, h, area, bw, bh, ba):
        return 'empty-geometry'
    if not .40 <= (w/h)/(bw/bh) <= 2.50:
        return 'aspect-mismatch'
    if not .40 <= w/bw <= 2.50 or not .40 <= h/bh <= 2.50:
        return 'extent-mismatch'
    if not .18 <= area/ba <= 4.0:
        return 'ink-mismatch'
    return None


def sample_issue(sample, base, distance):
    issue = geometry_issue(sample, base)
    if issue:
        return issue
    score = float(distance(sample, base))
    if not np.isfinite(score) or score > 9.0:
        return 'skeleton-mismatch'
    return None
