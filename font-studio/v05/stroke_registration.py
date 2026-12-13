"""Estimate endpoint and curvature differences within canonical stroke families."""

import cv2
import numpy as np
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize


def paths(lines):
    # Sample by arc length. Keep corners and hooks separate from straight strokes.
    result = []
    for line in lines:
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        if t[-1] < 18:
            continue
        points = np.column_stack(
            [np.interp(np.linspace(0, t[-1], 9), t, v) for v in line.T]
        )
        chord = points[-1] - points[0]
        angle = int(np.round(np.arctan2(chord[1], chord[0]) * 4 / np.pi)) % 8
        family = str(angle) + ("b" if np.linalg.norm(chord) < 0.85 * t[-1] else "s")
        result.append((family, points))
    return result


def _preserves_progress(reference, matched):
    # Nearest points can collapse onto a short fragment or the wrong crossing.
    # Require forward travel along the canonical path, allowing pixel rounding.
    steps = np.diff(reference, axis=0)
    length = np.linalg.norm(steps, axis=1)
    travel = np.diff(matched, axis=0)
    total = float(length.sum())
    if total < 1e-6:
        return False
    forward = float(np.sum(np.sum(steps * travel, axis=1) / np.maximum(length, 1e-6)))
    arc = float(np.linalg.norm(travel, axis=1).sum())
    return forward + 1.5 >= .65 * total and arc <= 1.8 * total + 1.5


def observations(lines, base, sample):
    curves = paths(lines)
    if not curves:
        return {}
    probes = np.vstack([p for _, p in curves])
    mapped = []
    for mask in [base, sample]:
        cloud = np.argwhere(skeletonize(mask))[:, ::-1]
        if not len(cloud):
            return {}
        dist, idx = cKDTree(cloud).query(probes)
        mapped.append((cloud[idx].reshape(-1, 9, 2), dist.reshape(-1, 9)))
    (x, dx), (y, dy) = mapped
    result = {}
    for i, (family, points) in enumerate(curves):
        delta = y[i] - x[i]
        ok = (dx[i] < 10) & (dy[i] < 12) & (np.linalg.norm(delta, axis=1) < 11)
        if ok.sum() < 7 or not ok[4]:
            continue
        if not all(_preserves_progress(points[ok], m[i][ok]) for m in (x, y)):
            continue
        # Ignore ambiguous matches jumping branches at crossings.
        if np.max(np.linalg.norm(np.diff(delta[ok], axis=0), axis=1)) > 9:
            continue
        offsets = np.column_stack(
            [np.interp(np.arange(9), np.flatnonzero(ok), v[ok]) for v in delta.T]
        )
        offsets -= offsets.mean(axis=0)
        result.setdefault(family, []).append(offsets)
    return result


def summarize(groups):
    ret = {}
    for key in {k for g in groups for k in g}:
        values = [np.median(g[key], axis=0) for g in groups if key in g]
        if len(values) < 3:
            continue
        avg = np.median(values, axis=0)
        avg = np.clip(avg, -4, 4)
        ret[key] = dict(count=len(values), offsets=avg.tolist())
    return ret


def local_field(lines, styles):
    # Normalized convolution averages competing vectors at intersections.
    field = np.zeros((40, 40, 3), np.float32)
    for family, curve in paths(lines):
        if family not in styles:
            continue
        xy = np.clip(np.rint(curve / 4), 0, 39).astype(int)
        np.add.at(
            field,
            (xy[:, 1], xy[:, 0]),
            np.column_stack([styles[family]["offsets"], np.ones(9)]),
        )
    if not field.any():
        return
    f = cv2.GaussianBlur(field, (11, 11), 1.8)
    return cv2.resize(f[:, :, :2] / (f[:, :, 2:] + 0.045), (160, 160))
