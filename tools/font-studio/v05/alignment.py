"""Register canonical stroke medians to both skeletons. Never infer stroke order."""

import json
import os
from pathlib import Path

import cv2
import numpy as np
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize

import stroke_registration as strokes


def anchors(mask):
    sk = skeletonize(mask).astype("uint8")
    degree = cv2.filter2D(sk, -1, np.ones((3, 3), np.uint8)) - sk
    return [
        np.argwhere((sk > 0) & m)[:, ::-1]
        for m in (degree == 1, degree == 2, degree >= 3)
    ]


def match(a, b):
    # Compare like landmarks only. Require reciprocal proximity for ambiguous joins.
    pairs = []
    for x, y in zip(anchors(a), anchors(b)):
        if not len(x) or not len(y):
            continue
        tx, ty = cKDTree(x), cKDTree(y)
        d, j = ty.query(x)
        keep = (d < 12) & (tx.query(y[j])[1] == np.arange(len(x)))
        pairs.extend(zip(x[keep], y[j[keep]]))
    return pairs


def guides(c):
    root = os.getenv("HANZI_DATA")
    if not root:
        return
    if len(c) != 1 or not 0x3400 <= ord(c) <= 0x9FFF:
        return
    path = Path(root) / (c + ".json")
    if not path.exists():
        return
    lines = json.loads(path.read_text()).get("medians")
    if not lines or not all(lines):
        return
    p = np.vstack(lines).astype(float)
    p[:, 1] *= -1
    scale = 124 / max(np.ptp(p, axis=0))
    center = (p.min(0) + p.max(0)) / 2
    return [(np.array(line) * [1, -1] - center) * scale + 80 for line in lines]


def guide_field(c, profile):
    if not profile.get("families"):
        return
    lines = guides(c)
    if lines:
        return strokes.local_field(lines, profile["families"])


def fit(labels, bases, samples):
    groups = {}
    fields = {}
    guided = set()
    grid = np.mgrid[16:145:32, 16:145:32][::-1].transpose(1, 2, 0)
    for c, a, b in zip(labels, bases, samples):
        guide = guides(c)
        pairs = match(a, b)
        if guide:
            obs = strokes.observations(guide, a, b)
            group = groups.setdefault(c, {})
            for key, values in obs.items():
                group.setdefault(key, []).append(np.median(values, axis=0))
        if len(pairs) < 20:
            continue
        if guide is not None:
            guided.add(c)
        x, y = np.array(pairs).transpose(1, 0, 2)
        weights = np.exp(-np.sum((grid[:, :, None] - x) ** 2, axis=-1) / 800)
        fields.setdefault(c, []).append(weights @ (y - x) / (weights.sum(-1, keepdims=True) + 2))
    # Repeated photos of one character count as one independent example.
    per_char_groups = [{k: [np.median(v, axis=0)] for k, v in g.items()} for g in groups.values()]
    per_char_fields = [np.median(v, axis=0) for v in fields.values()]
    result = {
        "families": strokes.summarize(per_char_groups),
        "matched": len(fields),
        "guided": len(guided),
        "accepted": False,
    }
    if len(fields) >= 3:
        field = np.clip(np.median(per_char_fields, axis=0), -5, 5)
        if np.max(abs(field)) > 0.6:
            result.update(accepted=True, offsets=field.tolist())
    return result


def warp(mask, profile, strength):
    if not profile.get("enabled"):
        return mask
    offsets = cv2.resize(
        np.float32(profile.get("offsets", np.zeros((5, 5, 2)))),
        mask.shape[::-1],
        interpolation=cv2.INTER_CUBIC,
    )
    if not profile["accepted"]:
        offsets.fill(0)
    if profile.get("local") is not None:
        offsets += profile["local"]
    coords = (
        np.indices(mask.shape, dtype=np.float32)[::-1].transpose(1, 2, 0)
        - offsets * strength
    )
    return cv2.remap(mask.astype("float32"), coords, None, cv2.INTER_LINEAR) >= 0.5


def validated(labels, bases, samples, metric):
    # Leave identical characters out together so repetition cannot pass the gate.
    profile = fit(labels, bases, samples)
    profile["enabled"] = False
    if len(set(labels)) < 4 or not (profile["accepted"] or profile["families"]):
        return profile
    gains = []
    distinct = sorted(set(labels))
    # Spread the bounded validation budget across distinct characters, independent of OCR ordering.
    held_out = [distinct[i] for i in np.linspace(0, len(distinct)-1, min(10, len(distinct)), dtype=int)]
    for c in held_out:
        train = [j for j, t in enumerate(labels) if t != c]
        model = fit(
            [labels[j] for j in train],
            [bases[j] for j in train],
            [samples[j] for j in train],
        )
        model.update(enabled=True, local=guide_field(c, model))
        # All observations of the held-out character are excluded from training.
        # Give every character equal weight, even if several photos contain it.
        char_gains = [metric(a, b) - metric(warp(a, model, 1), b)
                      for label, a, b in zip(labels, bases, samples) if label == c]
        gains.append(float(np.median(char_gains)))
    profile.update(
        validation_gain=float(np.mean(gains)),
        validation_characters=len(gains),
        validation_median_gain=float(np.median(gains)),
        validation_positive_fraction=float(np.mean(np.array(gains) > 0.02)),
        enabled=bool(np.median(gains) > 0.02 and np.mean(gains) > 0.02),
    )
    return profile
