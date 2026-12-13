"""Estimate endpoint and curvature differences within canonical stroke families."""

import cv2
import numpy as np
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize
from stroke_family_v2 import stroke_family, short_terminal_knot


def paths(lines):
    # Sample by arc length. Keep corners and hooks separate from straight strokes.
    result = []
    for line in lines:
        line = np.asarray(line, dtype=float)
        if line.ndim != 2 or line.shape[1] != 2 or len(line) < 2 or not np.isfinite(line).all():
            continue
        line = line[np.r_[True, np.linalg.norm(np.diff(line, axis=0), axis=1) > 1e-9]]
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        if t[-1] < 8:
            continue
        terminal = short_terminal_knot(line)
        if terminal is not None:
            family, knot = terminal
            # Six body probes (including the bend) and three terminal probes.
            positions = np.r_[np.linspace(0, knot, 6), np.linspace(knot, t[-1], 4)[1:]]
        else:
            positions = np.linspace(0, t[-1], 9)
            family = None
        points = np.column_stack([np.interp(positions, t, v) for v in line.T])
        if family is None:
            family = stroke_family(points)
            if family and family.startswith(('hook-short-', 'turn-short-')):
                # A uniform probe layout must not mix with bend-aligned offsets.
                family = family.split('-')[0]
        if family:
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
        if family.startswith(('hook-short-', 'turn-short-')):
            # A good main stem must not conceal a missing terminal leg.
            tail = ok[5:]
            if not tail[0] or not tail[-1] or tail.sum() < 3:
                continue
            if not all(_preserves_progress(points[5:][tail], m[i][5:][tail]) for m in (x, y)):
                continue
            # Require actual terminal displacement, not just travel backwards along the stem.
            direction = points[-1] - points[5]
            side = points[5] - points[0]
            side /= np.linalg.norm(side)
            normal = direction - np.dot(direction, side) * side
            if np.linalg.norm(normal) < 2:
                continue
            if any(np.dot(m[i][-1] - m[i][5], normal) < .45 * np.dot(normal, normal) for m in (x, y)):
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
