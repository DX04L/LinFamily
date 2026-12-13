"""Contour-preserving width transfer; select only with distinct-character validation."""
import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt as edt
import stroke_style


def apply(mask, profile):
    mask = np.asarray(mask, dtype=bool)
    sk, r, direction, near, reliable = stroke_style.features(mask)
    if not sk.any():
        return mask.copy()
    ratios = np.asarray(profile['ratios'])
    factor = np.where(reliable, ratios[direction, near.astype(int)], profile['global_ratio'])
    delta = np.clip(r * (factor - 1), -8, 8)
    idx = edt(~sk, return_distances=False, return_indices=True)
    offset = cv2.GaussianBlur(delta[tuple(idx)].astype(np.float32), (5, 5), 1)
    signed = np.where(mask, r - .5, .5 - edt(~mask))
    return signed + offset > 0


def _iou(a, b):
    return float(np.sum(a & b) / max(1, np.sum(a | b)))


def _guard(base, profile, method, signature):
    expected = signature(base)
    for strength in (1., .75, .5, .25):
        p = dict(profile, global_ratio=1 + strength * (profile['global_ratio'] - 1),
                 ratios=(1 + strength * (np.asarray(profile['ratios']) - 1)).tolist())
        out = method(base, p)
        if expected[0] > 0 and signature(out) == expected and not (out[0].any() or out[-1].any() or out[:, 0].any() or out[:, -1].any()):
            return out
    return base.copy()


def choose(labels, bases, samples, signature):
    """Two disjoint character folds; never choose from the final unseen glyphs."""
    chars = sorted(set(labels))
    result = dict(method='legacy', validation_characters=0)
    if len(chars) < 8:
        return result
    scores = []
    for fold in (0, 1):
        valid = chars[fold::2]
        train = [i for i, c in enumerate(labels) if c not in valid]
        profile = stroke_style.fit([samples[i] for i in train], [bases[i] for i in train])
        for c in [valid[i] for i in np.linspace(0, len(valid)-1, min(8, len(valid)), dtype=int)]:
            rows = []
            for label, b, t in zip(labels, bases, samples):
                if label != c:
                    continue
                old = _guard(b, profile, stroke_style.apply, signature)
                new = _guard(b, profile, apply, signature)
                rows.append((_iou(b,t), _iou(old,t), _iou(new,t)))
            scores.append(np.median(rows, axis=0))
    base, old, new = np.mean(scores, axis=0)
    result.update(validation_characters=len(scores), base_iou=float(base), legacy_iou=float(old), contour_iou=float(new))
    if new > old + .005 and new > base + .01:
        result['method'] = 'contour'
    return result
