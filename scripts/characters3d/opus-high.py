"""
Opus-high 3D character builder asset pipeline (Pandemic Legacy: Season 0, 1962).

Sculpts both field operatives, their hair, hats, scarf and jewelry as signed-distance fields in numpy,
meshes them with surface nets, binds every garment to a hand-built armature with skin weights derived
from the same SDF parts, and exports rigged GLBs for the `/debug/characters-3d` arena.

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 \
    --python scripts/characters3d/opus-high.py -- [male] [female] [wardrobe] [--preview <dir>]

Every shape is a callable `f(P) -> d` over an (N, 3) array of points in Three.js space (+Y up, +Z
forward, +X = the character's left). Distances are approximate for ellipsoids and tapered capsules; the
mesher re-projects vertices with Newton steps so the zero level set is exact.
"""
import math
import os
import sys

import numpy as np


def v3(x, y, z):
    return np.array([x, y, z], dtype=np.float64)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h - k * h * (1.0 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float64)


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float64)


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float64)


def to_local(P, c, R=None):
    Q = P - c
    if R is not None:
        Q = Q @ R
    return Q


def sphere(c, r):
    c = np.asarray(c, dtype=np.float64)
    return lambda P: np.linalg.norm(P - c, axis=1) - r


def ellipsoid(c, r, R=None):
    c = np.asarray(c, dtype=np.float64)
    r = np.asarray(r, dtype=np.float64)

    def f(P):
        Q = to_local(P, c, R)
        k0 = np.linalg.norm(Q / r, axis=1)
        k1 = np.linalg.norm(Q / (r * r), axis=1)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)

    return f


def capsule(a, b, ra, rb=None):
    """Tapered capsule from a (radius ra) to b (radius rb)."""
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    rb = ra if rb is None else rb
    ba = b - a
    bb = float(ba @ ba)

    def f(P):
        pa = P - a
        h = np.clip((pa @ ba) / bb, 0.0, 1.0)
        return np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)

    return f


def _frame(axis, up_hint):
    axis = axis / np.linalg.norm(axis)
    up = np.asarray(up_hint, dtype=np.float64)
    if abs(float(axis @ up)) > 0.95:
        up = np.array([0.0, 0.0, 1.0]) if abs(axis[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    u = np.cross(up, axis)
    u /= np.linalg.norm(u)
    w = np.cross(axis, u)
    return axis, u, w


def ecapsule(a, b, ra, rb, side_hint=(1.0, 0.0, 0.0)):
    """Capsule with elliptic cross-section: ra/rb are (r_side, r_depth) at each end.
    `side_hint` picks the direction the first radius spans (projected perpendicular to the axis)."""
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    ra = np.asarray(ra, dtype=np.float64)
    rb = np.asarray(rb, dtype=np.float64)
    ba = b - a
    L = float(np.linalg.norm(ba))
    axis = ba / L
    s = np.asarray(side_hint, dtype=np.float64)
    s = s - axis * float(s @ axis)
    s /= np.linalg.norm(s)
    t = np.cross(axis, s)

    def f(P):
        pa = P - a
        h = np.clip((pa @ axis) / L, 0.0, 1.0)
        rs = ra[0] + (rb[0] - ra[0]) * h
        rd = ra[1] + (rb[1] - ra[1]) * h
        q = pa - (h * L)[:, None] * axis
        x = q @ s
        y = q @ t
        z = q @ axis
        rz = np.minimum(rs, rd)
        k = np.sqrt((x / rs) ** 2 + (y / rd) ** 2 + (z / rz) ** 2)
        return (k - 1.0) * rz

    return f


def box(c, half, R=None, rounding=0.0):
    c = np.asarray(c, dtype=np.float64)
    half = np.asarray(half, dtype=np.float64) - rounding

    def f(P):
        Q = np.abs(to_local(P, c, R)) - half
        outside = np.linalg.norm(np.maximum(Q, 0.0), axis=1)
        inside = np.minimum(np.max(Q, axis=1), 0.0)
        return outside + inside - rounding

    return f


def torus(c, major, minor, R=None):
    """Torus lying in the local XZ plane (axis = local Y)."""
    c = np.asarray(c, dtype=np.float64)

    def f(P):
        Q = to_local(P, c, R)
        qx = np.sqrt(Q[:, 0] ** 2 + Q[:, 2] ** 2) - major
        return np.sqrt(qx * qx + Q[:, 1] ** 2) - minor

    return f


def etorus(c, rx, rz, tube_h, tube_w, R=None):
    """Elliptic ring (radii rx, rz in local XZ) with an elliptic tube (half-height tube_h, half-width tube_w)."""
    c = np.asarray(c, dtype=np.float64)

    def f(P):
        Q = to_local(P, c, R)
        ang = np.arctan2(Q[:, 2] / rz, Q[:, 0] / rx)
        ring = np.stack([rx * np.cos(ang), np.zeros_like(ang), rz * np.sin(ang)], axis=1)
        d = Q - ring
        radial = np.stack([np.cos(ang) / rx, np.zeros_like(ang), np.sin(ang) / rz], axis=1)
        radial /= np.linalg.norm(radial, axis=1)[:, None]
        dr = np.sum(d * radial, axis=1)
        dy = d[:, 1]
        k = np.sqrt((dr / tube_w) ** 2 + (dy / tube_h) ** 2)
        return (k - 1.0) * min(tube_w, tube_h)

    return f


def plane(n, offset):
    """Half-space n·p <= offset is inside."""
    n = np.asarray(n, dtype=np.float64)
    n = n / np.linalg.norm(n)
    return lambda P: P @ n - offset


def polygon2d(points):
    """Signed distance to a closed 2D polygon (list of (u, v)); returns f(U, V)."""
    pts = np.asarray(points, dtype=np.float64)

    def f(U, V):
        n = len(pts)
        d = np.full(U.shape, np.inf)
        s = np.ones(U.shape)
        for i in range(n):
            ax, ay = pts[i]
            bx, by = pts[(i + 1) % n]
            ex, ey = bx - ax, by - ay
            wx, wy = U - ax, V - ay
            t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0.0, 1.0)
            dx, dy = wx - ex * t, wy - ey * t
            d = np.minimum(d, dx * dx + dy * dy)
            c1 = V >= ay
            c2 = V < by
            c3 = ex * wy > ey * wx
            flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
            s = np.where(flip, -s, s)
        return s * np.sqrt(d)

    return f


def ellipse2d(cu, cv, ru, rv):
    def f(U, V):
        k = np.sqrt(((U - cu) / ru) ** 2 + ((V - cv) / rv) ** 2)
        return (k - 1.0) * min(ru, rv)

    return f


def extrude_xy(f2d, z_min=-np.inf, z_max=np.inf):
    """2D region in the XY (front view) plane, extruded along Z between z_min and z_max."""

    def f(P):
        d = f2d(P[:, 0], P[:, 1])
        if np.isfinite(z_min):
            d = np.maximum(d, z_min - P[:, 2])
        if np.isfinite(z_max):
            d = np.maximum(d, P[:, 2] - z_max)
        return d

    return f


def union(k, *fs):
    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            d = smin(d, g(P), k)
        return d

    return f


def subtract(k, a, *bs):
    def f(P):
        d = a(P)
        for b in bs:
            d = smax(d, -b(P), k)
        return d

    return f


def intersect(k, a, *bs):
    def f(P):
        d = a(P)
        for b in bs:
            d = smax(d, b(P), k)
        return d

    return f


def shell(base, inner, outer):
    """Region where inner < base(P) < outer: a skin hugging the base surface."""

    def f(P):
        d = base(P)
        return np.maximum(d - outer, inner - d)

    return f


def offset(base, amount):
    return lambda P: base(P) - amount


def displace(base, fn):
    return lambda P: base(P) + fn(P)


def transformed(base, c, R=None, scale=1.0):
    """Places a shape authored in a local frame at origin c with rotation R (local->world) and uniform scale."""
    c = np.asarray(c, dtype=np.float64)

    def f(P):
        Q = (P - c)
        if R is not None:
            Q = Q @ R
        return base(Q / scale) * scale

    return f


def hash_noise3(P, freq, seed=0.0):
    """Cheap smooth pseudo-noise in [-1, 1] built from incommensurate sines."""
    x, y, z = P[:, 0] * freq, P[:, 1] * freq, P[:, 2] * freq
    return (
        np.sin(x * 1.0 + seed + np.sin(y * 1.7 + 0.3) * 0.9)
        * np.sin(y * 1.3 + seed * 1.3 + np.sin(z * 1.9 + 1.1) * 0.9)
        * np.sin(z * 1.1 + seed * 0.7 + np.sin(x * 2.1 + 2.3) * 0.9)
    )


# ----------------------------------------------------------------------------------------------
# Surface nets mesher
# ----------------------------------------------------------------------------------------------


def _eval_grid(f, lo, h, shape, chunk=400_000):
    nx, ny, nz = shape
    xs = lo[0] + np.arange(nx) * h
    ys = lo[1] + np.arange(ny) * h
    zs = lo[2] + np.arange(nz) * h
    F = np.empty(shape, dtype=np.float32)
    plane_pts = nx * nz
    rows = max(1, chunk // plane_pts)
    X, Z = np.meshgrid(xs, zs, indexing="ij")
    for j0 in range(0, ny, rows):
        j1 = min(ny, j0 + rows)
        Y = ys[j0:j1]
        P = np.empty((nx, j1 - j0, nz, 3))
        P[..., 0] = X[:, None, :]
        P[..., 1] = Y[None, :, None]
        P[..., 2] = Z[:, None, :]
        F[:, j0:j1, :] = f(P.reshape(-1, 3)).reshape(nx, j1 - j0, nz)
    return F


def _eval_sparse(f, lo, h, shape, coarse=4):
    """Two-level evaluation: a coarse grid locates the surface band, then only nearby fine points are sampled."""
    nx, ny, nz = shape
    cshape = ((nx - 1) // coarse + 2, (ny - 1) // coarse + 2, (nz - 1) // coarse + 2)
    hc = h * coarse
    Fc = _eval_grid(f, lo, hc, cshape)
    # Upsample coarse values (nearest) as the fallback for far-from-surface samples.
    ii = np.minimum(np.round(np.arange(nx) / coarse).astype(int), cshape[0] - 1)
    jj = np.minimum(np.round(np.arange(ny) / coarse).astype(int), cshape[1] - 1)
    kk = np.minimum(np.round(np.arange(nz) / coarse).astype(int), cshape[2] - 1)
    F = Fc[np.ix_(ii, jj, kk)].astype(np.float32)
    band = np.abs(Fc) < hc * 1.9
    near_fine = band[np.ix_(ii, jj, kk)]
    # Dilate so fine points between coarse samples near the surface are always refined.
    grown = near_fine.copy()
    for axis in range(3):
        for shift in range(1, coarse + 1):
            grown |= np.roll(near_fine, shift, axis=axis)
            grown |= np.roll(near_fine, -shift, axis=axis)
    idx = np.nonzero(grown)
    if len(idx[0]):
        P = np.stack(
            [lo[0] + idx[0] * h, lo[1] + idx[1] * h, lo[2] + idx[2] * h], axis=1
        )
        out = np.empty(len(P), dtype=np.float32)
        step = 500_000
        for s in range(0, len(P), step):
            out[s : s + step] = f(P[s : s + step])
        F[idx] = out
    return F


def surface_nets(f, lo, hi, h, project_steps=3, sparse=True):
    """Meshes the zero level set of f inside the box [lo, hi] at spacing h. Returns (V, Q) with quads."""
    lo = np.asarray(lo, dtype=np.float64) - 2 * h
    hi = np.asarray(hi, dtype=np.float64) + 2 * h
    shape = tuple(int(math.ceil((hi[i] - lo[i]) / h)) + 1 for i in range(3))
    F = _eval_sparse(f, lo, h, shape) if sparse else _eval_grid(f, lo, h, shape)
    nx, ny, nz = shape
    inside = F < 0

    S = np.zeros((nx - 1, ny - 1, nz - 1, 3))
    C = np.zeros((nx - 1, ny - 1, nz - 1))

    def crossing(axis):
        a = [slice(None)] * 3
        b = [slice(None)] * 3
        a[axis] = slice(0, -1)
        b[axis] = slice(1, None)
        f0 = F[tuple(a)]
        f1 = F[tuple(b)]
        m = inside[tuple(a)] != inside[tuple(b)]
        t = np.where(m, f0 / np.where(m, f0 - f1, 1.0), 0.0)
        return m, t, inside[tuple(a)]

    mx, tx, ix = crossing(0)
    my, ty, iy = crossing(1)
    mz, tz, iz = crossing(2)

    for a in (0, 1):
        for b in (0, 1):
            m = mx[:, a : ny - 1 + a, b : nz - 1 + b]
            t = tx[:, a : ny - 1 + a, b : nz - 1 + b]
            S[..., 0] += m * t
            S[..., 1] += m * a
            S[..., 2] += m * b
            C += m
            m = my[a : nx - 1 + a, :, b : nz - 1 + b]
            t = ty[a : nx - 1 + a, :, b : nz - 1 + b]
            S[..., 0] += m * a
            S[..., 1] += m * t
            S[..., 2] += m * b
            C += m
            m = mz[a : nx - 1 + a, b : ny - 1 + b, :]
            t = tz[a : nx - 1 + a, b : ny - 1 + b, :]
            S[..., 0] += m * a
            S[..., 1] += m * b
            S[..., 2] += m * t
            C += m

    cells = C > 0
    vid = np.full(C.shape, -1, dtype=np.int64)
    ci = np.nonzero(cells)
    vid[ci] = np.arange(len(ci[0]))
    rel = S[ci] / C[ci][:, None]
    V = lo + (np.stack(ci, axis=1) + rel) * h

    quads = []
    # Edge along axis a with cyclic others (b, c); quad cells at (b-1,c-1),(b,c-1),(b,c),(b-1,c).
    for axis, m, ins in ((0, mx, ix), (1, my, iy), (2, mz, iz)):
        b_ax = (axis + 1) % 3
        c_ax = (axis + 2) % 3
        e = np.array(np.nonzero(m)).T
        ok = (e[:, b_ax] >= 1) & (e[:, c_ax] >= 1)
        ok &= e[:, b_ax] <= [nx, ny, nz][b_ax] - 2
        ok &= e[:, c_ax] <= [nx, ny, nz][c_ax] - 2
        e = e[ok]
        flip = ins[tuple(e.T)]

        def cell(db, dc):
            q = e.copy()
            q[:, b_ax] += db
            q[:, c_ax] += dc
            return vid[tuple(q.T)]

        q0, q1, q2, q3 = cell(-1, -1), cell(0, -1), cell(0, 0), cell(-1, 0)
        quad = np.stack([q0, q1, q2, q3], axis=1)
        quad[~flip] = quad[~flip][:, ::-1]
        quads.append(quad)
    Q = np.concatenate(quads, axis=0)
    Q = Q[(Q >= 0).all(axis=1)]

    eps = h * 0.25
    for _ in range(project_steps):
        d = f(V)
        g = np.zeros_like(V)
        for k in range(3):
            o = np.zeros(3)
            o[k] = eps
            g[:, k] = (f(V + o) - f(V - o)) / (2 * eps)
        gn = np.sum(g * g, axis=1)
        step = d / np.maximum(gn, 1e-12)
        step = np.clip(step, -h * 0.6, h * 0.6)
        V = V - g * step[:, None]

    used = np.zeros(len(V), dtype=bool)
    used[Q.ravel()] = True
    remap = np.cumsum(used) - 1
    V = V[used]
    Q = remap[Q]
    return V, Q


def symx(f):
    """Mirror a shape authored on the +X (character's left) side onto both sides."""

    def g(P):
        Q = P.copy()
        Q[:, 0] = np.abs(Q[:, 0])
        return f(Q)

    return g


def loft_y(rows, n=2.0, radial=None):
    """Generalised cylinder along +Y: rows of (y, cx, cz, rx, rz) define superelliptic cross-sections.
    `radial(phi, y)` optionally scales the section (drape folds) without disturbing the flat caps."""
    rows = np.asarray(rows, dtype=np.float64)
    ys = rows[:, 0]

    def f(P):
        y = np.clip(P[:, 1], ys[0], ys[-1])
        cx = np.interp(y, ys, rows[:, 1])
        cz = np.interp(y, ys, rows[:, 2])
        rx = np.interp(y, ys, rows[:, 3])
        rz = np.interp(y, ys, rows[:, 4])
        if radial is not None:
            m = radial(np.arctan2(P[:, 0] - cx, P[:, 2] - cz), y)
            rx = rx * m
            rz = rz * m
        u = np.abs(P[:, 0] - cx) / rx
        v = np.abs(P[:, 2] - cz) / rz
        k = (u**n + v**n) ** (1.0 / n)
        d = (k - 1.0) * np.minimum(rx, rz)
        below = ys[0] - P[:, 1]
        above = P[:, 1] - ys[-1]
        return smax(smax(d, below, 0.007), above, 0.007)

    return f


def loft_section(rows, y):
    rows = np.asarray(rows, dtype=np.float64)
    ys = rows[:, 0]
    return [float(np.interp(y, ys, rows[:, i])) for i in range(1, 5)]


def norm(v):
    v = np.asarray(v, dtype=np.float64)
    return v / np.linalg.norm(v)


def raycast_z(f, x, y, z_from=0.5, z_to=-0.5, steps=400):
    """First surface hit of f marching along -Z at (x, y); returns (point, outward normal)."""
    zs = np.linspace(z_from, z_to, steps)
    P = np.stack([np.full(steps, x), np.full(steps, y), zs], axis=1)
    d = f(P)
    idx = int(np.argmax(d < 0))
    lo, hi = zs[idx - 1], zs[idx]
    for _ in range(40):
        mid = 0.5 * (lo + hi)
        if f(np.array([[x, y, mid]]))[0] < 0:
            hi = mid
        else:
            lo = mid
    p = np.array([x, y, 0.5 * (lo + hi)])
    return p, gradient(f, p)


def raycast(f, origin, direction, max_dist=0.5, steps=500):
    origin = np.asarray(origin, dtype=np.float64)
    direction = norm(direction)
    ts = np.linspace(0, max_dist, steps)
    P = origin[None, :] + ts[:, None] * direction[None, :]
    d = f(P)
    idx = int(np.argmax(d < 0))
    lo, hi = ts[max(idx - 1, 0)], ts[idx]
    for _ in range(40):
        mid = 0.5 * (lo + hi)
        if f((origin + mid * direction)[None, :])[0] < 0:
            hi = mid
        else:
            lo = mid
    p = origin + 0.5 * (lo + hi) * direction
    return p, gradient(f, p)


def gradient(f, p, eps=1e-4):
    p = np.asarray(p, dtype=np.float64)
    g = np.zeros(3)
    for k in range(3):
        o = np.zeros(3)
        o[k] = eps
        g[k] = (f((p + o)[None, :])[0] - f((p - o)[None, :])[0]) / (2 * eps)
    return norm(g)


def frame_from(z_axis, y_hint):
    """Rotation matrix (columns = local X, Y, Z in world) with Z = z_axis and Y close to y_hint."""
    z = norm(z_axis)
    y = np.asarray(y_hint, dtype=np.float64)
    y = norm(y - z * float(y @ z))
    x = np.cross(y, z)
    return np.column_stack([x, y, z])


# ==============================================================================================
# Skeleton
# ==============================================================================================

A_POSE = math.radians(24.0)


def skeleton(female):
    if female:
        p = dict(
            hips=0.92, spine=1.03, chest=1.18, neck=1.385, head=1.515, top=1.68,
            shoulder=(0.163, 1.36, -0.032), upper=0.28, fore=0.245, palm=0.083, finger=0.076,
            hip=(0.088, 0.875, 0.0), knee=(0.085, 0.47, 0.015), ankle=(0.08, 0.105, -0.035),
            ball=(0.084, 0.018, 0.085), toe=(0.086, 0.012, 0.15),
            head_origin=(0.0, 1.567, 0.0), head_scale=0.93, hand_scale=0.9,
        )
    else:
        p = dict(
            hips=0.97, spine=1.09, chest=1.25, neck=1.47, head=1.605, top=1.78,
            shoulder=(0.185, 1.445, -0.035), upper=0.30, fore=0.265, palm=0.092, finger=0.085,
            hip=(0.095, 0.935, 0.0), knee=(0.10, 0.505, 0.012), ankle=(0.105, 0.088, -0.02),
            ball=(0.11, 0.024, 0.115), toe=(0.114, 0.02, 0.19),
            head_origin=(0.0, 1.655, 0.0), head_scale=1.0, hand_scale=1.0,
        )
    J = dict(p)
    S = np.array(p["shoulder"], dtype=np.float64)
    up_dir = norm((math.sin(A_POSE), -math.cos(A_POSE), -0.03))
    E = S + p["upper"] * up_dir
    fore_dir = norm((math.sin(A_POSE - math.radians(3)), -math.cos(A_POSE - math.radians(3)), 0.2))
    W = E + p["fore"] * fore_dir
    a = norm(fore_dir + np.array([0.0, 0.0, 0.05]))
    n_in = np.array([-1.0, 0.0, 0.0])
    n_in = norm(n_in - a * float(n_in @ a))
    f = norm(np.cross(n_in, a))
    hs = p["hand_scale"]
    K = W + a * p["palm"]
    T0 = W + a * 0.022 * hs + f * 0.03 * hs + n_in * 0.008 * hs
    T1 = T0 + 0.042 * hs * norm(a * 0.6 + f * 0.55 + n_in * 0.45)
    T2 = T1 + 0.032 * hs * norm(a * 0.75 + f * 0.2 + n_in * 0.6)
    J.update(S=S, E=E, W=W, a=a, n_in=n_in, f=f, K=K, T0=T0, T1=T1, T2=T2)
    J["clav"] = np.array([0.025 if not female else 0.022, S[1] - 0.01, 0.0])
    for key in ("hip", "knee", "ankle", "ball", "toe", "head_origin"):
        J[key] = np.array(p[key], dtype=np.float64)
    neck_z = -0.03
    bones = [
        ("root", (0, 0, 0), (0, 0.12, 0), None),
        ("hips", (0, p["hips"], 0), (0, p["spine"], -0.005), "root"),
        ("spine", (0, p["spine"], -0.005), (0, p["chest"], -0.015), "hips"),
        ("chest", (0, p["chest"], -0.015), (0, p["neck"], neck_z), "spine"),
        ("neck", (0, p["neck"], neck_z), (0, p["head"], -0.02), "chest"),
        ("head", (0, p["head"], -0.02), (0, p["top"], -0.01), "neck"),
    ]
    for side, sx in (("L", 1.0), ("R", -1.0)):
        m = np.array([sx, 1.0, 1.0])
        bones += [
            (f"clavicle_{side}", J["clav"] * m, S * m, "chest"),
            (f"upperarm_{side}", S * m, E * m, f"clavicle_{side}"),
            (f"forearm_{side}", E * m, W * m, f"upperarm_{side}"),
            (f"hand_{side}", W * m, K * m, f"forearm_{side}"),
            (f"fingers_{side}", K * m, (K + a * p["finger"]) * m, f"hand_{side}"),
            (f"thumb_{side}", T0 * m, T2 * m, f"hand_{side}"),
            (f"thigh_{side}", J["hip"] * m, J["knee"] * m, "hips"),
            (f"shin_{side}", J["knee"] * m, J["ankle"] * m, f"thigh_{side}"),
            (f"foot_{side}", J["ankle"] * m, J["ball"] * m, f"shin_{side}"),
            (f"toes_{side}", J["ball"] * m, J["toe"] * m, f"foot_{side}"),
        ]
    J["bones"] = [(n, np.asarray(h, dtype=np.float64), np.asarray(t, dtype=np.float64), par) for n, h, t, par in bones]
    J["female"] = female
    return J


# Weight parts: (shape, bones) where bones is {name: w} or callable(P) -> {name: array}. Names may
# contain "{s}", resolved per vertex to L/R from the sign of x (shapes authored on the +X side).
def part(fn, bones, sym=False):
    return dict(fn=fn, bones=bones, sym=sym)


def head_xf(J):
    return J["head_origin"], J["head_scale"]


def to_head(J, P):
    o, s = head_xf(J)
    return (P - o) / s


def place_head(J, f):
    o, s = head_xf(J)
    return transformed(f, o, None, s)


# ==============================================================================================
# Head (authored in a canonical head frame: origin between the ears at eye level, metres)
# ==============================================================================================

EYE_C = np.array([0.031, 0.004, 0.0715])
EYE_R = 0.0122


def eye_opening(female):
    cx, cy = EYE_C[0], (0.0042 if female else 0.0036)
    ru, rv = (0.0142, 0.0047) if female else (0.0134, 0.0038)
    tilt = 0.12 if female else 0.07

    def f2(U, V):
        u = np.abs(U) - cx
        v = V - cy - tilt * u
        k = np.sqrt((u / ru) ** 2 + (v / rv) ** 2)
        return (k - 1.0) * rv

    return f2


def bend_mouth(f, k=11.0):
    """Wraps mouth shapes around the dental arch so lip corners recede."""

    def g(P):
        Q = P.copy()
        Q[:, 2] = Q[:, 2] + k * Q[:, 0] ** 2
        return f(Q)

    return g


def lid_fold(female):
    """Soft upper-eyelid crease riding just above the opening on the +X eye."""
    cx, cy, cz = EYE_C
    r = EYE_R + 0.0021
    pts = []
    for dx, dy in ((-0.0115, 0.0068), (-0.004, 0.0098), (0.004, 0.0101), (0.0115, 0.0075)):
        dyy = dy + (0.0008 if female else 0.0)
        dz = math.sqrt(max(r * r - dx * dx - dyy * dyy, 1e-8))
        pts.append((cx + dx, cy + dyy, cz + dz))
    rad = 0.0013 if female else 0.0016
    segs = [capsule(pts[i], pts[i + 1], rad) for i in range(len(pts) - 1)]
    return union(0.001, *segs)


def head_parts(female):
    F = female
    cran = ellipsoid((0, 0.03, -0.012), (0.074, 0.09, 0.098))
    fore = ellipsoid((0, 0.045, 0.03), (0.066, 0.058, 0.055))
    face = ellipsoid((0, -0.028, 0.02), (0.06, 0.074, 0.068)) if F else ellipsoid((0, -0.03, 0.02), (0.063, 0.078, 0.07))
    jx = 0.05 if F else 0.057
    jaw = symx(capsule((jx, -0.058, -0.02), (0.019 if F else 0.022, -0.096 if F else -0.101, 0.058), 0.011 if F else 0.0158))
    chin = ellipsoid((0, -0.094, 0.063), (0.019, 0.017, 0.017)) if F else ellipsoid((0, -0.099, 0.064), (0.025, 0.02, 0.019))
    cheek = symx(ellipsoid((0.047, -0.004 if F else -0.01, 0.045), (0.023, 0.016, 0.022) if F else (0.022, 0.015, 0.022)))
    bz = -0.003 if F else 0.0
    br = 0.0085 if F else 0.0115
    brow = union(
        0.01,
        capsule((0.0, 0.026, 0.087 + bz), (0.046, 0.024, 0.074 + bz), br),
        capsule((-0.046, 0.024, 0.074 + bz), (0.0, 0.026, 0.087 + bz), br),
    )
    muzzle = ellipsoid((0, -0.058, 0.072), (0.032 if F else 0.034, 0.03, 0.026))
    base = union(0.025, cran, fore, face)
    base = union(0.022, base, jaw, chin)
    base = union(0.02, base, cheek)
    fat = symx(ellipsoid((0.036, -0.034, 0.053), (0.021, 0.023, 0.024) if F else (0.022, 0.023, 0.022)))
    base = union(0.02, base, fat)
    base = union(0.012, base, brow)
    base = union(0.016, base, muzzle)
    socket = symx(sphere((EYE_C[0], 0.006, 0.09), 0.0165))
    base = subtract(0.012, base, socket)
    opening = eye_opening(F)
    lid = subtract(0.0012, symx(sphere(EYE_C, EYE_R + 0.0011)), extrude_xy(opening, z_min=0.06))
    base = union(0.004, base, lid)
    fold = symx(lid_fold(F))
    base = union(0.0025, base, fold)
    ns = 0.86 if F else 1.0
    nose = union(
        0.006 * ns,
        capsule((0, 0.014, 0.085), (0, -0.026 * ns, 0.085 + 0.024 * ns), 0.0068 * ns, 0.0088 * ns),
        sphere((0, -0.029 * ns, 0.083 + 0.024 * ns), 0.0097 * ns),
        symx(ellipsoid((0.0116 * ns, -0.035 * ns, 0.0945), (0.0071 * ns, 0.0066 * ns, 0.008 * ns))),
    )
    base = union(0.007, base, nose)
    nostril = symx(ellipsoid((0.0068 * ns, -0.0405 * ns, 0.0995), (0.0034 * ns, 0.0021, 0.0046)))
    base = subtract(0.002, base, nostril)
    lt = 1.2 if F else 1.0
    lip_up = union(
        0.0025,
        symx(ellipsoid((0.0068, -0.0546, 0.0952), (0.0148, 0.0053 * lt, 0.0076 * lt), rot_z(-0.13))),
        ellipsoid((0, -0.0566, 0.0962), (0.0062, 0.0034 * lt, 0.0072 * lt)),
    )
    lip_lo = ellipsoid((0, -0.0648, 0.0928), (0.0178, 0.0074, 0.0094) if F else (0.0172, 0.006, 0.0084))
    lips = bend_mouth(union(0.002, lip_up, lip_lo))
    base = union(0.005, base, lips)
    slit = bend_mouth(ellipsoid((0, -0.0598, 0.1), (0.0228, 0.00085, 0.012)))
    base = subtract(0.0012, base, slit)
    ear_R = rot_y(0.28) @ rot_x(-0.18)
    ear = symx(ellipsoid((0.073, -0.004, -0.012), (0.0085, 0.03, 0.0185), ear_R))
    lobe = symx(ellipsoid((0.074, -0.03, -0.004), (0.006, 0.009, 0.008)))
    ear = union(0.004, ear, lobe)
    concha = symx(ellipsoid((0.0825, -0.008, -0.007), (0.007, 0.017, 0.011), ear_R))
    ear = subtract(0.003, ear, concha)
    base = union(0.006, base, ear)
    nr = 0.05 if F else 0.06
    neck_up = capsule((0, -0.05, -0.022), (0, -0.17, -0.026), nr)
    neck_lo = capsule((0, -0.17, -0.026), (0, -0.29, -0.03), nr, nr + 0.014)
    parts_neck = union(0.02, neck_up, neck_lo)
    if not F:
        adam = ellipsoid((0, -0.118, 0.03), (0.009, 0.013, 0.008))
        parts_neck = union(0.008, parts_neck, adam)
    head = union(0.03, base, parts_neck)
    return dict(
        head=head,
        skull=union(0.025, cran, fore),
        scalp=union(0.025, cran, fore, face),
        weights=[
            part(base, {"head": 1.0}),
            part(neck_up, {"neck": 1.0}),
            part(neck_lo, {"chest": 1.0}),
        ],
        lips=lips,
        neck_r=nr,
        opening=opening,
    )


def head_colors(female, Pc):
    """Linear RGB multipliers baked into the skin's COLOR_0 (canonical head frame points)."""
    H = head_parts_cache(female)
    n = len(Pc)
    col = np.ones((n, 3))
    lips_d = H["lips"](Pc)
    lm = smoothstep(0.0022, -0.0008, lips_d)
    lip_tint = np.array([0.86, 0.12, 0.14]) if female else np.array([0.9, 0.7, 0.68])
    col = col * (1 - lm[:, None]) + lip_tint * lm[:, None]
    cheek_d = np.linalg.norm((np.column_stack([np.abs(Pc[:, 0]), Pc[:, 1], Pc[:, 2]]) - np.array([0.042, -0.025, 0.07])) / np.array([0.022, 0.018, 0.03]), axis=1)
    cm = smoothstep(1.0, 0.0, cheek_d) * (0.55 if female else 0.3)
    col *= 1 - cm[:, None] * np.array([0.0, 0.14, 0.12])
    if female:
        U, V = Pc[:, 0], Pc[:, 1]
        od = H["opening"](U, V)
        upper = V > (0.0045 + 0.12 * (np.abs(U) - EYE_C[0]))
        front = Pc[:, 2] > 0.06
        liner = smoothstep(0.0014, 0.0, od) * smoothstep(-0.0016, 0.0, od) * upper * front
        shadow = smoothstep(0.006, 0.0, od) * upper * front * (od > 0)
        col *= 1 - shadow[:, None] * np.array([0.22, 0.3, 0.24])
        col = col * (1 - liner[:, None]) + np.array([0.04, 0.03, 0.03]) * liner[:, None]
    else:
        jawzone = smoothstep(-0.035, -0.06, Pc[:, 1]) * smoothstep(-0.02, 0.03, Pc[:, 2])
        upperlip = smoothstep(0.012, 0.0, np.abs(Pc[:, 1] + 0.048)) * smoothstep(0.08, 0.095, Pc[:, 2]) * smoothstep(0.03, 0.012, np.abs(Pc[:, 0]))
        stub = np.clip(jawzone + upperlip, 0, 1) * (1 - lm) * 0.22
        col *= 1 - stub[:, None] * np.array([0.32, 0.3, 0.22])
    return col


_HEAD_CACHE = {}


def head_parts_cache(female):
    if female not in _HEAD_CACHE:
        _HEAD_CACHE[female] = head_parts(female)
    return _HEAD_CACHE[female]


def polyline2d(points, radii):
    pts = np.asarray(points, dtype=np.float64)
    rs = np.asarray(radii, dtype=np.float64)

    def f(U, V):
        d = np.full(U.shape, np.inf)
        for i in range(len(pts) - 1):
            ax, ay = pts[i]
            bx, by = pts[i + 1]
            ex, ey = bx - ax, by - ay
            t = np.clip(((U - ax) * ex + (V - ay) * ey) / (ex * ex + ey * ey), 0, 1)
            dx = U - ax - ex * t
            dy = V - ay - ey * t
            d = np.minimum(d, np.sqrt(dx * dx + dy * dy) - (rs[i] + (rs[i + 1] - rs[i]) * t))
        return d

    return f


def brows_shape(female):
    H = head_parts_cache(female)
    if female:
        band = polyline2d([(0.013, 0.0205), (0.032, 0.0285), (0.05, 0.021)], [0.0026, 0.0023, 0.0011])
    else:
        band = polyline2d([(0.012, 0.0205), (0.03, 0.0245), (0.051, 0.0215)], [0.0043, 0.0037, 0.0021])

    def band_sym(U, V):
        return band(np.abs(U), V)

    return intersect(0.0005, shell(H["head"], -0.001, 0.00105), extrude_xy(band_sym, z_min=0.045))


def eye_mesh(female, side):
    """Polar UV sphere whose pole looks along the gaze, so iris and pupil rings stay crisp."""
    c = EYE_C * np.array([side, 1.0, 1.0])
    gaze = norm(np.array([-0.04 * side, 0.0, 1.0]))
    R = frame_from(gaze, (0, 1, 0))
    thetas = [0.0, 0.1, 0.19, 0.21, 0.33, 0.45, 0.5, 0.53, 0.62, 0.85, 1.15, 1.5, 1.9, 2.4, 2.85, math.pi]
    seg = 28
    V, C = [], []
    iris = srgb_lin((0.4, 0.27, 0.15)) if female else srgb_lin((0.34, 0.44, 0.52))
    iris_in = iris * 0.55
    sclera = srgb_lin((0.94, 0.92, 0.88))
    for th in thetas:
        if th < 0.2:
            col = np.array([0.008, 0.008, 0.01])
        elif th < 0.47:
            t = (th - 0.2) / 0.27
            col = iris_in * (1 - t) + iris * t
        elif th < 0.52:
            col = iris * 0.35
        elif th < 1.2:
            col = sclera
        else:
            col = sclera * np.array([0.95, 0.85, 0.82])
        rings = 1 if th in (0.0, math.pi) else seg
        for k in range(rings):
            phi = 2 * math.pi * k / seg
            local = np.array([math.sin(th) * math.cos(phi), math.sin(th) * math.sin(phi), math.cos(th)])
            V.append(c + EYE_R * (R @ local))
            C.append(col)
    faces = []
    base = 1
    for k in range(seg):
        faces.append((0, 1 + k, 1 + (k + 1) % seg))
    nr = len(thetas) - 2
    for r in range(nr - 1):
        a0 = 1 + r * seg
        b0 = 1 + (r + 1) * seg
        for k in range(seg):
            k1 = (k + 1) % seg
            faces.append((a0 + k, b0 + k, b0 + k1, a0 + k1))
    last = len(V) - 1
    a0 = 1 + (nr - 1) * seg
    for k in range(seg):
        faces.append((a0 + k, last, a0 + (k + 1) % seg))
    del base
    return np.array(V), faces, np.array(C)


def srgb_lin(c):
    c = np.asarray(c, dtype=np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ==============================================================================================
# Hands (+X / left side, mirrored)
# ==============================================================================================


def hand_parts(J):
    W, a, n, f = J["W"], J["a"], J["n_in"], J["f"]
    hs = J["hand_scale"]
    R = np.column_stack([f, a, n])
    palm = box(W + a * 0.05 * hs + n * 0.0015 * hs, (0.04 * hs, 0.046 * hs, 0.0135 * hs), R, 0.0115 * hs)
    knuckle = W + a * J["palm"]
    offs = [0.028, 0.0095, -0.0095, -0.0265]
    lens = [0.08, 0.088, 0.083, 0.066]
    rads = [0.0093, 0.0096, 0.0091, 0.008]
    fingers = []
    for off, ln, r in zip(offs, lens, rads):
        b0 = knuckle + f * off * hs - a * 0.006 * hs
        d1 = norm(a * math.cos(0.26) + n * math.sin(0.26) - f * off * 0.6)
        b1 = b0 + d1 * ln * 0.47 * hs
        d2 = norm(a * math.cos(0.62) + n * math.sin(0.62) - f * off * 0.6)
        b2 = b1 + d2 * ln * 0.53 * hs
        fingers.append(union(0.003 * hs, capsule(b0, b1, r * hs, r * 0.93 * hs), capsule(b1, b2, r * 0.93 * hs, r * 0.8 * hs)))
    finger_fn = fingers[0]
    for g in fingers[1:]:
        finger_fn = union(0.0, finger_fn, g)
    thumb = union(
        0.004 * hs,
        capsule(J["T0"], J["T1"], 0.0125 * hs, 0.0102 * hs),
        capsule(J["T1"], J["T2"], 0.0102 * hs, 0.0086 * hs),
    )
    thenar = capsule(J["T0"] - a * 0.01 * hs, W + a * 0.055 * hs + n * 0.004 * hs, 0.014 * hs, 0.012 * hs)
    wrist_lo = ecapsule(W - a * 0.075, W - a * 0.02, (0.028 * hs, 0.02 * hs), (0.0265 * hs, 0.0185 * hs), side_hint=f)
    wrist_hi = ecapsule(W - a * 0.02, W + a * 0.012, (0.0265 * hs, 0.0185 * hs), (0.03 * hs, 0.0155 * hs), side_hint=f)
    shape = union(0.007 * hs, palm, finger_fn)
    shape = union(0.01 * hs, shape, thenar, thumb)
    shape = union(0.012 * hs, shape, wrist_hi, wrist_lo)
    weights = [
        part(palm, {"hand_{s}": 1.0}, sym=True),
        part(finger_fn, {"fingers_{s}": 1.0}, sym=True),
        part(thumb, {"thumb_{s}": 1.0}, sym=True),
        part(thenar, {"hand_{s}": 0.7, "thumb_{s}": 0.3}, sym=True),
        part(wrist_hi, {"hand_{s}": 1.0}, sym=True),
        part(wrist_lo, {"forearm_{s}": 1.0}, sym=True),
    ]
    return symx(shape), weights


# ==============================================================================================
# Blender plumbing (everything above is plain numpy and runs without bpy)
# ==============================================================================================

M_T2B = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], dtype=np.float64)


def t2b(P):
    return np.asarray(P, dtype=np.float64) @ M_T2B.T


def b2t(P):
    return np.asarray(P, dtype=np.float64) @ M_T2B


class Blend:
    def __init__(self):
        import bpy

        self.bpy = bpy
        self.mats = {}

    def material(self, name, rgb=(0.6, 0.6, 0.6), roughness=0.6, metallic=0.0):
        if name in self.mats:
            return self.mats[name]
        bpy = self.bpy
        mat = bpy.data.materials.new(name=name)
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        lin = srgb_lin(rgb)
        bsdf.inputs["Base Color"].default_value = (lin[0], lin[1], lin[2], 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        self.mats[name] = mat
        return mat

    def use_vertex_colors(self, mat):
        nodes = mat.node_tree.nodes
        if nodes.get("VCol"):
            return
        bsdf = nodes.get("Principled BSDF")
        attr = nodes.new("ShaderNodeVertexColor")
        attr.name = "VCol"
        attr.layer_name = "Color"
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[6].default_value = bsdf.inputs["Base Color"].default_value[:]
        links = mat.node_tree.links
        links.new(attr.outputs["Color"], mix.inputs[7])
        links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    def mesh_object(self, name, V_three, faces, mat, smooth=True):
        bpy = self.bpy
        V = t2b(V_three)
        mesh = bpy.data.meshes.new(name)
        if isinstance(faces, np.ndarray) and faces.ndim == 2:
            nf, nc = faces.shape
            mesh.vertices.add(len(V))
            mesh.vertices.foreach_set("co", V.astype(np.float32).ravel())
            mesh.loops.add(nf * nc)
            mesh.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
            mesh.polygons.add(nf)
            mesh.polygons.foreach_set("loop_start", np.arange(0, nf * nc, nc, dtype=np.int32))
            mesh.update(calc_edges=True)
        else:
            mesh.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in faces])
            mesh.update()
        mesh.validate()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        if mat is not None:
            obj.data.materials.append(mat)
        if smooth:
            mesh.shade_smooth()
        return obj

    def decimate(self, obj, target_tris, symmetric=True, sharp_deg=None):
        bpy = self.bpy
        mesh = obj.data
        mesh.calc_loop_triangles()
        tris = len(mesh.loop_triangles)
        if tris <= target_tris:
            if sharp_deg:
                mesh.set_sharp_from_angle(angle=math.radians(sharp_deg))
            return tris
        mod = obj.modifiers.new("dec", "DECIMATE")
        mod.ratio = target_tris / tris
        mod.use_collapse_triangulate = True
        if symmetric:
            mod.use_symmetry = True
            mod.symmetry_axis = "X"
        dg = bpy.context.evaluated_depsgraph_get()
        new = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
        obj.modifiers.clear()
        old = obj.data
        obj.data = new
        bpy.data.meshes.remove(old)
        new.validate()
        new.shade_smooth()
        if sharp_deg:
            new.set_sharp_from_angle(angle=math.radians(sharp_deg))
        new.calc_loop_triangles()
        return len(new.loop_triangles)

    def verts_three(self, obj):
        n = len(obj.data.vertices)
        co = np.empty(n * 3, dtype=np.float64)
        obj.data.vertices.foreach_get("co", co)
        return b2t(co.reshape(-1, 3))

    def set_colors(self, obj, colors_lin):
        mesh = obj.data
        attr = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        rgba = np.ones((len(colors_lin), 4), dtype=np.float32)
        rgba[:, :3] = colors_lin
        attr.data.foreach_set("color", rgba.ravel())
        mesh.color_attributes.active_color = attr
        mesh.attributes.default_color_name = "Color"


def sculpt(B, name, f, lo, hi, h, mat, target, symmetric=True, project_steps=3, sharp_deg=None):
    import time as _t

    t0 = _t.time()
    V, Q = surface_nets(f, lo, hi, h, project_steps=project_steps)
    obj = B.mesh_object(name, V, Q, mat)
    tris = B.decimate(obj, target, symmetric, sharp_deg)
    print(f"  sculpt {name}: {len(Q) * 2} -> {tris} tris ({_t.time() - t0:.1f}s)")
    return obj


def setup_studio(B):
    bpy = B.bpy
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.2, 0.19, 0.18, 1.0)
    bg.inputs["Strength"].default_value = 0.6
    scene.world = world

    def light(name, energy, loc, color, size):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.size = size
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        scene.collection.objects.link(lo)
        c = lo.constraints.new("TRACK_TO")
        target = bpy.data.objects.get("_aim") or bpy.data.objects.new("_aim", None)
        if target.name not in scene.collection.objects:
            scene.collection.objects.link(target)
        target.location = (0, 0, 1.2)
        c.target = target
        c.track_axis = "TRACK_NEGATIVE_Z"
        c.up_axis = "UP_Y"

    light("Key", 900, (2.2, -2.6, 3.0), (1.0, 0.94, 0.86), 1.6)
    light("Fill", 380, (-2.6, -1.8, 1.8), (0.8, 0.88, 1.0), 2.4)
    light("Rim", 600, (-1.2, 2.6, 2.4), (1.0, 0.95, 0.88), 1.4)
    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    return cam


def render_view(B, cam, eye_three, target_three, lens, path, res=(640, 800)):
    from mathutils import Vector

    bpy = B.bpy
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = res
    cam.data.lens = lens
    eye = Vector(t2b(eye_three))
    tgt = Vector(t2b(target_three))
    cam.location = eye
    cam.rotation_euler = (tgt - eye).normalized().to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ==============================================================================================
# Hair (canonical head frame)
# ==============================================================================================

HAIR_CZ = -0.012
HAIRLINES = {
    "male": [0.062, 0.064, 0.05, 0.03, -0.012, -0.012, 0.03, 0.032, -0.018, -0.055, -0.07],
    "crew": [0.067, 0.071, 0.057, 0.036, 0.0, -0.002, 0.03, 0.032, -0.012, -0.045, -0.062],
    "female": [0.058, 0.06, 0.05, 0.035, 0.006, 0.002, 0.03, 0.03, -0.02, -0.058, -0.075],
}
HAIRLINE_PHI = [0.0, 0.55, 0.85, 1.12, 1.3, 1.42, 1.5, 1.78, 2.0, 2.4, math.pi]


def head_phi(P):
    return np.abs(np.arctan2(P[:, 0], P[:, 2] - HAIR_CZ))


def hairline_mask(kind):
    ys = HAIRLINES[kind]

    def f(P):
        return np.interp(head_phi(P), HAIRLINE_PHI, ys) - P[:, 1]

    return f


def strand_grooves(P, amp, top_dir_perp, top_from=0.075, period=0.0048):
    """Combed-strand ridges: perpendicular coordinate on the crown, circumferential on the sides."""
    phi = np.arctan2(P[:, 0], P[:, 2] - HAIR_CZ)
    side = np.sin(phi * 0.095 * 2 * math.pi / period)
    u = P[:, 0] * top_dir_perp[0] + P[:, 2] * top_dir_perp[1]
    top = np.sin(u * 2 * math.pi / period)
    w = smoothstep(top_from - 0.02, top_from + 0.02, P[:, 1])
    return amp * (side * (1 - w) + top * w)


def hair_male_sidepart():
    H = head_parts_cache(False)
    scalp, mask = H["scalp"], hairline_mask("male")
    part_x = 0.03

    def thick(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        top = smoothstep(0.02, 0.1, y)
        front = smoothstep(-0.03, 0.07, z)
        right = smoothstep(part_x + 0.01, part_x - 0.03, x)
        t = 0.005 + 0.005 * top + 0.0095 * top * front * right
        t -= 0.0022 * smoothstep(0.02, -0.05, y)
        edge = smoothstep(0.0, 0.012, -mask(P))
        return np.maximum(t * (0.35 + 0.65 * edge), 0.0013)

    def body(P):
        d = scalp(P) - thick(P)
        return smax(d, mask(P), 0.004)

    pts = [raycast(body, (part_x - dz * 0.06, 0.25, z), (0, -1, 0))[0] for dz, z in ((0.0, 0.07), (0.5, 0.02), (1.0, -0.035))]
    groove = union(0.0, capsule(pts[0], pts[1], 0.0024), capsule(pts[1], pts[2], 0.0024, 0.0012))

    def f(P):
        d = smax(body(P), -groove(P), 0.0015)
        right = P[:, 0] < part_x
        perp = np.where(right, 1.0, -1.0)
        u = (-0.45 * perp) * P[:, 0] + P[:, 2]
        top = np.sin(u * 2 * math.pi / 0.0046)
        phi = np.arctan2(P[:, 0], P[:, 2] - HAIR_CZ)
        side = np.sin(phi * 0.095 * 2 * math.pi / 0.0052)
        w = smoothstep(0.06, 0.09, P[:, 1])
        return d + 0.00048 * (side * (1 - w) + top * w)

    return f


def hair_male_crew():
    H = head_parts_cache(False)
    scalp, mask = H["scalp"], hairline_mask("crew")

    def f(P):
        y, z = P[:, 1], P[:, 2]
        top = smoothstep(0.03, 0.1, y)
        t = 0.0027 + 0.0058 * top + 0.0035 * top * smoothstep(0.0, 0.07, z)
        edge = smoothstep(0.0, 0.008, -mask(P))
        t = np.maximum(t * (0.4 + 0.6 * edge), 0.0012)
        d = smax(scalp(P) - t, mask(P), 0.003)
        d = smax(d, y - 0.1262, 0.006)
        return d + 0.00032 * hash_noise3(P, 820.0) + 0.00018 * hash_noise3(P, 1500.0, 2.0)

    return f


def hair_female_bouffant():
    crown = ellipsoid((0, 0.062, -0.02), (0.091, 0.094, 0.11))
    bell = loft_y(
        [
            (-0.074, 0, -0.012, 0.086, 0.094),
            (-0.045, 0, -0.014, 0.083, 0.096),
            (-0.01, 0, -0.016, 0.088, 0.104),
            (0.03, 0, -0.018, 0.093, 0.11),
            (0.06, 0, -0.019, 0.093, 0.111),
        ],
        n=2.0,
    )
    flip = etorus((0, -0.07, -0.013), 0.093, 0.097, 0.011, 0.016)
    bangs = ellipsoid((0.01, 0.073, 0.072), (0.072, 0.024, 0.032), rot_z(-0.24))
    hair = union(0.028, crown, bell)
    hair = union(0.012, hair, flip)
    hair = union(0.016, hair, bangs)
    face_cut = extrude_xy(ellipse2d(0.0, -0.036, 0.0635, 0.099), z_min=0.0)
    hair = subtract(0.01, hair, face_cut)
    inner = loft_y([(-0.14, 0, -0.016, 0.073, 0.082), (-0.03, 0, -0.016, 0.073, 0.082), (0.0, 0, -0.016, 0.077, 0.086)], n=2.0)
    hair = subtract(0.008, hair, inner)

    def f(P):
        phi = np.arctan2(P[:, 0], P[:, 2] - HAIR_CZ)
        side = np.sin(phi * 105.0 + 0.9 * np.sin(P[:, 1] * 60))
        top = np.sin(P[:, 0] * 2 * math.pi / 0.0065 + 0.6 * np.sin(P[:, 2] * 50))
        w = smoothstep(0.085, 0.125, P[:, 1])
        return hair(P) + 0.00065 * (side * (1 - w) + top * w)

    return f


def hair_female_twist():
    H = head_parts_cache(True)
    scalp, mask = H["scalp"], hairline_mask("female")

    def shell_f(P):
        y, z = P[:, 1], P[:, 2]
        t = 0.0055 + 0.0105 * smoothstep(0.03, 0.11, y) * smoothstep(-0.04, 0.06, z) + 0.002 * smoothstep(0.05, 0.11, y)
        edge = smoothstep(0.0, 0.01, -mask(P))
        t = np.maximum(t * (0.35 + 0.65 * edge), 0.0013)
        return smax(scalp(P) - t, mask(P), 0.004)

    roll = ecapsule((0.012, -0.064, -0.103), (0.004, 0.082, -0.094), (0.021, 0.023), (0.017, 0.019), side_hint=(1, 0, 0))
    seam = capsule((-0.0045, -0.058, -0.1195), (-0.0085, 0.074, -0.108), 0.0017)
    hair = union(0.012, shell_f, roll)
    hair = subtract(0.0012, hair, seam)

    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        on_roll = smoothstep(-0.085, -0.1, z)
        sides = np.sin(y * 2 * math.pi / 0.0048 + 0.5 * np.sin(z * 40))
        top = np.sin(x * 2 * math.pi / 0.0048)
        rollg = np.sin((y * 0.75 + x * 0.65) * 2 * math.pi / 0.0062)
        w = smoothstep(0.075, 0.1, y)
        g = sides * (1 - w) + top * w
        return hair(P) + 0.00045 * (g * (1 - on_roll) + rollg * on_roll)

    return f


HAIRSTYLES = {
    False: {"hair-1": (hair_male_sidepart, 0.0012, 5200), "hair-2": (hair_male_crew, 0.0011, 4200)},
    True: {"hair-1": (hair_female_bouffant, 0.0015, 6800), "hair-2": (hair_female_twist, 0.0012, 5600)},
}
HAIR_BOUNDS = {
    False: ((-0.095, -0.08, -0.125), (0.095, 0.14, 0.1)),
    True: ((-0.13, -0.1, -0.15), (0.13, 0.17, 0.11)),
}


# ==============================================================================================
# Hats (hat frame: origin at the centre of the head opening, +Y up, +Z forward)
# ==============================================================================================


def ellip_dist(x, z, A, Bz, n=2.0):
    k = (np.abs(x / A) ** n + np.abs(z / Bz) ** n) ** (1.0 / n)
    return (k - 1.0) * np.minimum(A, Bz)


def fedora():
    a, b, H = 0.08, 0.102, 0.108

    def side(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        t = np.clip(y / H, 0, 1.2)
        s = 1.0 - 0.16 * t + 0.03 * np.sin(np.clip(t, 0, 1) * math.pi)
        return ellip_dist(x, z, (a + 0.004) * s, (b + 0.004) * s, 2.2)

    def top(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        crease = 0.024 * np.exp(-((x / 0.022) ** 2)) * smoothstep(-0.105, -0.035, z)
        return y - (H - crease - 0.01 * (z / b) - 0.006 * (x / a) ** 2)

    pinch = symx(ellipsoid((0.058, 0.084, 0.066), (0.018, 0.036, 0.02), rot_y(0.5)))
    open_solid = subtract(0.016, intersect(0.014, side, top), pinch)
    floor = lambda P: -0.004 - P[:, 1]
    crown = intersect(0.002, open_solid, floor)
    cavity = offset(open_solid, -0.0036)
    crown_shell = subtract(0.0008, crown, cavity)
    A, Bz = a + 0.058, b + 0.064

    def brim_y(P):
        x, z = P[:, 0], P[:, 2]
        zn, xn = z / Bz, np.abs(x) / A
        y = 0.003 + 0.018 * smoothstep(0.1, 1.0, -zn) ** 1.3 - 0.012 * smoothstep(0.15, 1.0, zn)
        return y + 0.0095 * smoothstep(0.55, 1.0, xn) * (1 - smoothstep(0.2, 0.9, zn))

    def brim(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        e_out = ellip_dist(x, z, A, Bz)
        k = (x / A) ** 2 + (z / Bz) ** 2
        th = 0.0023 + 0.0011 * smoothstep(0.8, 1.0, k)
        d = np.abs(y - brim_y(P)) - th
        d = np.maximum(d, e_out)
        return np.maximum(d, -ellip_dist(x, z, a + 0.0015, b + 0.0015))

    felt = union(0.004, crown_shell, brim)

    def band(P):
        y = P[:, 1]
        ring = np.abs(side(P) - 0.0024) - 0.0016
        return np.maximum(ring, np.abs(y - 0.0198) - 0.0112)

    bow = union(
        0.0025,
        ellipsoid((0.0822, 0.0172, -0.034), (0.0026, 0.0088, 0.011)),
        ellipsoid((0.0838, 0.0172, -0.0215), (0.0034, 0.0052, 0.0048)),
    )
    band_f = union(0.0015, band, bow)

    def hull(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        c = np.maximum(open_solid(P), brim_y(P) - 0.0045 - y)
        bh = np.maximum(np.abs(y - brim_y(P)) - 0.006, ellip_dist(x, z, A, Bz))
        return np.minimum(c, bh)

    return dict(parts=[("felt", felt, 0.0011, 8000), ("hatband", band_f, 0.0008, 3500)], hull=hull,
                bounds=((-A - 0.01, -0.03, -Bz - 0.01), (A + 0.01, H + 0.012, Bz + 0.01)), material_solid=felt)


def pirozhok():
    a, b, H = 0.086, 0.107, 0.086

    def side(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        t = np.clip(y / H, 0, 1)
        s = 1.0 + 0.05 * t + 0.02 * np.sin(t * math.pi)
        return ellip_dist(x, z, a * s, b * s, 2.4)

    def top(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        crease = 0.019 * np.exp(-((x / 0.016) ** 2)) * (1 - 0.4 * smoothstep(0.5, 1.0, np.abs(z) / b))
        return y - (H - crease)

    open_solid = intersect(0.022, side, top)

    def curls(P):
        f = 2 * math.pi / 0.0105
        x, y, z = P[:, 0] * f, P[:, 1] * f, P[:, 2] * f
        c = np.sin(x + 1.7 * np.sin(y * 0.6)) * np.sin(z + 1.7 * np.sin(x * 0.6)) * np.sin(y + 1.7 * np.sin(z * 0.6))
        rim = smoothstep(0.002, 0.014, P[:, 1])
        return (-0.0024 * c * c + 0.0005 * hash_noise3(P, 900.0)) * rim

    fur = displace(intersect(0.006, open_solid, lambda P: -P[:, 1]), curls)
    cavity = offset(open_solid, -0.0075)
    shell_f = subtract(0.001, fur, cavity)

    def hull(P):
        return np.maximum(offset(open_solid, 0.003)(P), -0.001 - P[:, 1])

    return dict(parts=[("karakul", shell_f, 0.0011, 9000)], hull=hull, asym=True,
                bounds=((-0.1, -0.01, -0.125), (0.1, H + 0.012, 0.125)), material_solid=shell_f)


HATS = {"hat-1": fedora, "hat-2": pirozhok}
_HAT_CACHE = {}


def hat_def(hat_id):
    if hat_id not in _HAT_CACHE:
        _HAT_CACHE[hat_id] = HATS[hat_id]()
    return _HAT_CACHE[hat_id]


BASE_SEATS = {"hat-1": ((0.0, 0.068, -0.011), 0.09, 1.0), "hat-2": ((0.0, 0.07, -0.012), 0.04, 1.0)}
HAIR_SEAT_ADJUST = {
    (False, "none"): ((0, -0.002, 0), 0.0, 0.975),
    (False, "hair-1"): ((0, 0.006, -0.001), 0.0, 1.0),
    (False, "hair-2"): ((0, 0.003, 0), 0.0, 0.99),
    (True, "none"): ((0, -0.002, 0), 0.0, 0.975),
    (True, "hair-1"): ((0, 0.024, -0.012), -0.07, 1.07),
    (True, "hair-2"): ((0, 0.011, -0.004), 0.0, 1.02),
}


_SEAT_CACHE = {}
_SKULL_PTS = {}


def skull_points(female):
    if female not in _SKULL_PTS:
        H = head_parts_cache(female)
        V, _ = surface_nets(H["head"], (-0.1, -0.12, -0.13), (0.1, 0.14, 0.13), 0.003, project_steps=1)
        _SKULL_PTS[female] = V[V[:, 1] > 0.0]
    return _SKULL_PTS[female]


def seat(female, hair, hat_id):
    """Hat placement in the canonical head frame; lifted until the hat shell clears the scalp by 0.6 mm."""
    key = (female, hair, hat_id)
    if key not in _SEAT_CACHE:
        (px, py, pz), tilt, sc = BASE_SEATS[hat_id]
        (dx, dy, dz), dt, ds = HAIR_SEAT_ADJUST[(female, hair)]
        pos = np.array([px + dx, py + dy, pz + dz])
        R = rot_x(tilt + dt)
        solid = hat_def(hat_id)["material_solid"]
        V = skull_points(female)
        for _ in range(30):
            if hat_in_head(solid, pos, R, sc * ds)(V).min() >= 0.0006:
                break
            pos = pos + np.array([0.0, 0.001, 0.0])
        _SEAT_CACHE[key] = (pos, R, sc * ds)
    return _SEAT_CACHE[key]


def hat_in_head(f_hat, pos, R, sc):
    return transformed(f_hat, pos, R, sc)


# ==============================================================================================
# Wardrobe on the body (model frame)
# ==============================================================================================

COAT_M = [
    (0.555, 0, 0.0, 0.212, 0.158),
    (0.70, 0, 0.0, 0.203, 0.15),
    (0.86, 0, 0.0, 0.193, 0.14),
    (0.98, 0, 0.002, 0.185, 0.132),
    (1.08, 0, 0.004, 0.182, 0.13),
    (1.20, 0, 0.004, 0.19, 0.132),
    (1.31, 0, -0.006, 0.196, 0.128),
    (1.39, 0, -0.02, 0.19, 0.112),
    (1.445, 0, -0.032, 0.15, 0.088),
    (1.495, 0, -0.036, 0.085, 0.07),
]

COAT_F = [
    (0.44, 0, 0.012, 0.238, 0.19),
    (0.58, 0, 0.01, 0.218, 0.172),
    (0.74, 0, 0.006, 0.196, 0.152),
    (0.86, 0, 0.002, 0.182, 0.138),
    (0.95, 0, 0.004, 0.158, 0.117),
    (1.00, 0, 0.006, 0.139, 0.104),
    (1.06, 0, 0.008, 0.142, 0.108),
    (1.15, 0, 0.012, 0.155, 0.118),
    (1.22, 0, 0.008, 0.162, 0.122),
    (1.29, 0, -0.008, 0.166, 0.112),
    (1.34, 0, -0.02, 0.158, 0.094),
    (1.385, 0, -0.03, 0.115, 0.074),
    (1.42, 0, -0.034, 0.068, 0.06),
]


def inset_rows(rows, inset, y0, y1, steps=8):
    out = []
    for y in np.linspace(y0, y1, steps):
        cx, cz, rx, rz = loft_section(rows, y)
        out.append((y, cx, cz, rx - inset, rz - inset))
    return out


def neck_radius(J, y):
    """Model-space neck radius at height y (matches the head sculpt's neck capsules)."""
    o, s = head_xf(J)
    nr = head_parts_cache(J["female"])["neck_r"]
    yc = (y - o[1]) / s
    r = nr + 0.014 * np.clip((-0.17 - yc) / 0.12, 0.0, 1.0)
    return r * s


def neck_axis_z(J, y):
    o, s = head_xf(J)
    yc = (y - o[1]) / s
    return o[2] + s * np.interp(yc, [-0.29, -0.17, -0.05], [-0.03, -0.026, -0.022])


def torso_weights(J, leg_share):
    yh, ys, yc = J["hips"], J["spine"], J["chest"]

    def w(P):
        x, y = P[:, 0], P[:, 1]
        wc = smoothstep(yc - 0.1, yc + 0.03, y)
        wh = 1 - smoothstep(yh - 0.02, ys - 0.0, y)
        wsp = np.clip(1 - wc - wh, 0, 1)
        leg = smoothstep(yh - 0.02, yh - 0.36, y) * leg_share
        sl = smoothstep(-0.07, 0.07, x)
        return {"chest": wc, "spine": wsp, "hips": wh * (1 - leg), "thigh_L": wh * leg * sl, "thigh_R": wh * leg * (1 - sl)}

    return w


def skirt_folds(y_top, y_hem, count, amp, phase=0.4):
    """Relative radius modulation for loft_y: soft vertical drape folds growing toward the hem."""

    def g(phi, y):
        a = amp * smoothstep(y_top, y_hem, y)
        return 1.0 + a * np.sin(phi * count + phase + 0.6 * np.sin(phi * 3.0))

    return g


def arm_sleeve(J, r_sh, r_el, r_cuff, cuff_back, cuff_band=0.0):
    S, E, W, a = J["S"], J["E"], J["W"], J["a"]
    cuff = W - a * cuff_back
    upper = ecapsule(S, E, r_sh, r_el, side_hint=(0, 0, 1))
    lower = ecapsule(E, cuff + a * 0.01, r_el, r_cuff, side_hint=(0, 0, 1))
    head = sphere(S + np.array([0.004, 0.002, 0.0]), r_sh[0] * 0.94)
    sleeve = union(0.03, union(0.025, upper, lower), head)
    if cuff_band > 0:
        band = capsule(cuff - a * 0.055, cuff, r_cuff[0] + cuff_band)
        sleeve = union(0.004, sleeve, band)
    E_ = E.copy()

    inner = norm(np.array([-1.0, 0.0, 0.6]))

    def wrinkles(P):
        t = (P - E_) @ norm(E_ - S)
        gate = np.exp(-((t / 0.05) ** 2))
        facing = smoothstep(0.1, 0.8, norm_rows(P - E_) @ inner)
        return 0.0011 * gate * facing * np.sin(t * 2 * math.pi / 0.02)

    sleeve = displace(sleeve, wrinkles)
    sleeve = intersect(0.003, sleeve, lambda P: (P - cuff) @ a)
    hollow = capsule(cuff - a * 0.06, cuff + a * 0.05, r_cuff[0] - 0.0065)
    sleeve = subtract(0.003, sleeve, hollow)
    weights = [
        part(head, {"upperarm_{s}": 0.55, "clavicle_{s}": 0.45}, sym=True),
        part(upper, {"upperarm_{s}": 1.0}, sym=True),
        part(lower, {"forearm_{s}": 1.0}, sym=True),
    ]
    return sleeve, weights


def norm_rows(V):
    return V / np.maximum(np.linalg.norm(V, axis=1, keepdims=True), 1e-9)


def surface_groove(base, region, depth):
    """Thin seam/groove: removes a shallow layer of `base` only inside `region`."""
    return intersect(0.0, region, lambda P: -base(P) - depth)


def button_shape(c, n, r, t=0.0028):
    R = frame_from(n, (0, 1, 0))

    def f(P):
        Q = (P - c) @ R
        rho = np.sqrt(Q[:, 0] ** 2 + Q[:, 1] ** 2)
        d2 = rho - r
        dz = np.abs(Q[:, 2] - t * 0.5) - t * 0.5
        inside = np.minimum(np.maximum(d2, dz), 0.0)
        out = np.sqrt(np.maximum(d2, 0) ** 2 + np.maximum(dz, 0) ** 2)
        d = inside + out - 0.0008
        dish = np.sqrt(Q[:, 0] ** 2 + Q[:, 1] ** 2 + (Q[:, 2] - t - r * 2.2) ** 2) - r * 2.25
        d = smax(d, -dish, 0.0006)
        for hx, hy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
            hole = np.sqrt((Q[:, 0] - hx * r * 0.28) ** 2 + (Q[:, 1] - hy * r * 0.28) ** 2) - r * 0.13
            d = np.maximum(d, -hole)
        return d

    return f


def place_on(base, x, y, z_from=0.5):
    p, n = raycast_z(base, x, y, z_from=z_from)
    return p, n


def male_outfit(J):
    out = {}
    rows = COAT_M
    torso = loft_y(rows, n=2.4, radial=skirt_folds(1.0, 0.555, 7, 0.018))
    yoke = symx(capsule((0.06, 1.475, -0.035), (0.19, 1.452, -0.035), 0.05, 0.058))
    sleeve, sleeve_w = arm_sleeve(J, (0.066, 0.064), (0.057, 0.055), (0.05, 0.048), 0.036)
    coat = union(0.03, torso, yoke)
    coat = union(0.02, coat, symx(sleeve))
    nz = -0.033

    def neck_cyl(P):
        rho = np.sqrt(P[:, 0] ** 2 + (P[:, 2] - nz) ** 2)
        return np.maximum(rho - 0.071, 1.40 - P[:, 1])

    coat_base = subtract(0.006, coat, neck_cyl)
    v_poly = polygon2d([(-0.072, 1.56), (0.072, 1.56), (0.0, 1.165)])
    coat_v = subtract(0.003, coat_base, extrude_xy(v_poly, z_min=0.0))
    hollow = loft_y(inset_rows(rows, 0.012, 0.5, 0.8), n=2.4)
    coat_v = subtract(0.004, coat_v, hollow)
    closure = extrude_xy(lambda U, V: np.maximum(np.abs(U) - 0.0013, V - 1.165), z_min=0.02)
    vent = extrude_xy(lambda U, V: np.maximum(np.abs(U) - 0.0015, V - 0.83), z_max=-0.05)
    coat_v = subtract(0.0008, coat_v, surface_groove(coat_base, closure, 0.0035))
    coat_v = subtract(0.0008, coat_v, surface_groove(coat_base, vent, 0.004))
    coat_w = [part(torso, torso_weights(J, 0.6)), part(yoke, {"chest": 0.5, "clavicle_{s}": 0.5}, sym=True)] + sleeve_w
    out["coat"] = dict(fn=coat_v, lo=(-0.52, 0.53, -0.2), hi=(0.52, 1.53, 0.2), h=0.0042, mat="coat", target=12000, weights=coat_w)

    lapel_poly = polygon2d([(0.0, 1.16), (0.054, 1.475), (0.098, 1.468), (0.117, 1.405), (0.106, 1.394), (0.148, 1.372), (0.026, 1.205)])
    lapels = intersect(0.0012, shell(coat_base, -0.003, 0.0055), extrude_xy(lambda U, V: lapel_poly(np.abs(U), V), z_min=0.02))

    def collar(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        rho = np.sqrt(x**2 + (z - nz) ** 2)
        phi = np.abs(np.arctan2(x, z - nz))
        r0 = 0.0785 + (y - 1.42) * 0.18
        ring = np.abs(rho - r0) - 0.0068
        top = 1.478 + 0.058 * smoothstep(1.35, 3.0, phi)
        d = np.maximum(ring, np.maximum(1.405 - y, y - top))
        return np.maximum(d, 1.0 - phi)

    flap_poly = polygon2d([(0.045, 1.004), (0.172, 1.0), (0.172, 0.952), (0.045, 0.956)])
    flaps = intersect(0.001, shell(coat_base, -0.002, 0.0042), extrude_xy(lambda U, V: flap_poly(np.abs(U), V), z_min=0.02))
    welt_poly = polygon2d([(0.088, 1.283), (0.156, 1.279), (0.156, 1.262), (0.088, 1.266)])
    welt = intersect(0.0008, shell(coat_base, -0.002, 0.003), extrude_xy(welt_poly, z_min=0.02))
    details = union(0.0, lapels, union(0.003, collar, flaps, welt))
    out["coat_details"] = dict(fn=details, lo=(-0.2, 0.93, -0.12), hi=(0.2, 1.55, 0.17), h=0.0022, mat="coat", target=6000, weights=coat_w)

    buttons = []
    for y in (1.135, 0.995, 0.855):
        p, n = place_on(coat_v, 0.0, y)
        buttons.append(button_shape(p + n * 0.0008, n, 0.0115))
    btn = union(0.0, *buttons)
    out["buttons"] = dict(fn=btn, lo=(-0.03, 0.83, 0.08), hi=(0.03, 1.16, 0.2), h=0.0007, mat="button", target=1500, weights=[part(torso, torso_weights(J, 0.6))])

    shirt_torso = loft_y(inset_rows(rows, 0.012, 1.0, 1.52), n=2.4)
    shirt_front = intersect(0.004, shirt_torso, extrude_xy(polygon2d([(-0.095, 1.62), (0.095, 1.62), (0.0, 1.12)]), z_min=-0.03))

    def shirt_collar(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        rho = np.sqrt(x**2 + (z - neck_axis_z(J, y)) ** 2)
        ring = np.abs(rho - (neck_radius(J, y) + 0.0042)) - 0.0021
        d = np.maximum(ring, np.abs(y - 1.458) - 0.024)
        return np.maximum(d, 0.006 - np.abs(x) - np.maximum(z - 0.0, 0) * 0.0)

    collar_pts = polygon2d([(0.005, 1.466), (0.052, 1.474), (0.036, 1.41)])
    collar_points = intersect(0.0008, shell(shirt_torso, -0.001, 0.0032), extrude_xy(lambda U, V: collar_pts(np.abs(U), V), z_min=0.0))
    shirt = union(0.004, shirt_front, shirt_collar, collar_points)
    neck_w = [part(shirt_torso, torso_weights(J, 0.0)), part(lambda P: np.abs(P[:, 1] - 1.458) - 0.03 + 0.0 * P[:, 0], {"neck": 0.5, "chest": 0.5})]
    out["shirt"] = dict(fn=shirt, lo=(-0.11, 1.1, -0.1), hi=(0.11, 1.52, 0.15), h=0.0018, mat="shirt", target=3200, weights=neck_w)

    pk, nk = place_on(shirt_torso, 0.0, 1.447)
    knot = ellipsoid(pk + nk * 0.007 + np.array([0, 0, 0.002]), (0.0135, 0.0155, 0.0095), rot_x(-0.25))
    blade_poly = polygon2d([(-0.0105, 1.44), (0.0105, 1.44), (0.031, 1.205), (0.0, 1.17), (-0.031, 1.205)])
    blade = intersect(0.0008, shell(shirt_torso, -0.001, 0.0042), extrude_xy(blade_poly, z_min=0.0))
    tie = union(0.003, knot, blade)
    out["tie"] = dict(fn=tie, lo=(-0.04, 1.16, 0.0), hi=(0.04, 1.47, 0.15), h=0.0013, mat="tie", target=1800,
                      weights=[part(tie, {"chest": 1.0})], colors=tie_stripes)

    hipj, knee, ankle = J["hip"], J["knee"], J["ankle"]
    thigh = capsule(hipj, knee, 0.085, 0.064)
    shin_end = np.array([ankle[0], 0.02, ankle[2] + 0.012])
    shin = capsule(knee, shin_end, 0.062, 0.054)
    pelvis = ellipsoid((0, J["hips"] - 0.04, 0.0), (0.17, 0.12, 0.12))
    legs = union(0.03, thigh, shin)

    def crease(P):
        t = np.clip((P[:, 1] - 0.05) / 0.85, 0, 1)
        lx = ankle[0] + (hipj[0] - ankle[0]) * t
        front = smoothstep(0.0, 0.04, P[:, 2] - (ankle[2] + (hipj[2] - ankle[2]) * t))
        return -0.0012 * np.exp(-(((np.abs(P[:, 0]) - lx) / 0.005) ** 2)) * front

    trousers = union(0.04, pelvis, displace(symx(legs), crease))
    hem = lambda P: (0.042 + 0.13 * (P[:, 2] - ankle[2])) - P[:, 1]
    trousers = intersect(0.002, trousers, hem)
    trousers = subtract(0.003, trousers, symx(capsule((ankle[0], -0.05, ankle[2] + 0.01), (ankle[0], 0.16, ankle[2] + 0.01), 0.046)))
    out["trousers"] = dict(fn=trousers, lo=(-0.21, 0.02, -0.15), hi=(0.21, 1.02, 0.15), h=0.0042, mat="trousers", target=5000,
                          weights=[part(pelvis, {"hips": 1.0}), part(thigh, {"thigh_{s}": 1.0}, sym=True), part(shin, {"shin_{s}": 1.0}, sym=True)])

    out["shoes"] = male_shoes(J)
    out["_coat_base"] = coat_base
    out["_lapels"] = lapels
    out["_shirt_front"] = shirt_front
    return out


def tie_stripes(P):
    u = (P[:, 0] * 0.7 + P[:, 1] * 0.7) * 2 * math.pi / 0.024
    s = smoothstep(0.55, 0.75, np.sin(u))
    base = srgb_lin((0.13, 0.15, 0.26))
    stripe = srgb_lin((0.55, 0.12, 0.12))
    return base[None, :] * (1 - s[:, None]) + stripe[None, :] * s[:, None]


def male_shoes(J):
    ankle, ball, toe = J["ankle"], J["ball"], J["toe"]
    x = ankle[0]
    heel_c = np.array([x, 0.042, -0.048])
    toe_c = np.array([toe[0] + 0.003, 0.034, toe[2] - 0.012])
    upper = ecapsule(heel_c, toe_c, (0.041, 0.04), (0.04, 0.026), side_hint=(1, 0, 0))
    collar = ecapsule(np.array([x, 0.05, -0.035]), np.array([x, 0.088, -0.026]), (0.036, 0.042), (0.034, 0.04), side_hint=(1, 0, 0))
    body = union(0.022, upper, collar)
    body = intersect(0.006, body, lambda P: 0.014 - P[:, 1] + 0.0 * P[:, 0], lambda P: P[:, 1] - 0.092)
    body = intersect(0.004, body, lambda P: 0.015 - P[:, 1])

    def sole(P):
        Q = P.copy()
        Q[:, 1] = 0.036
        d = upper(Q) - 0.0036
        return np.maximum(d, np.abs(P[:, 1] - 0.0085) - 0.0085)

    heel = box((x, 0.013, -0.05), (0.031, 0.013, 0.031), None, 0.004)
    laces = []
    for i, zz in enumerate((0.03, 0.05, 0.07)):
        p, n = raycast(body, (x, 0.2, zz), (0, -1, 0))
        laces.append(capsule(p + np.array([-0.012, 0.0005, 0]), p + np.array([0.012, 0.0005, 0]), 0.0018))
    shoe = union(0.003, body, sole, heel)
    shoe = union(0.0015, shoe, *laces)
    return dict(fn=symx(shoe), lo=(-0.17, -0.002, -0.1), hi=(0.17, 0.1, 0.22), h=0.0022, mat="shoe", target=4200,
                weights=[part(ecapsule(heel_c, ball, (0.04, 0.04), (0.04, 0.03), side_hint=(1, 0, 0)), {"foot_{s}": 1.0}, sym=True),
                         part(ecapsule(ball, toe_c, (0.04, 0.03), (0.04, 0.026), side_hint=(1, 0, 0)), {"toes_{s}": 1.0}, sym=True),
                         part(collar, {"foot_{s}": 0.6, "shin_{s}": 0.4}, sym=True)])


def female_outfit(J):
    out = {}
    rows = COAT_F
    torso = loft_y(rows, n=2.2, radial=skirt_folds(0.9, 0.44, 9, 0.022, 1.1))
    bust = symx(ellipsoid((0.05, 1.212, 0.07), (0.058, 0.055, 0.05)))
    yoke = symx(capsule((0.05, 1.392, -0.033), (0.158, 1.366, -0.033), 0.042, 0.045))
    sleeve, sleeve_w = arm_sleeve(J, (0.052, 0.052), (0.047, 0.046), (0.043, 0.042), 0.045, cuff_band=0.0045)
    body = union(0.035, torso, bust)
    coat = union(0.028, body, yoke)
    coat = union(0.018, coat, symx(sleeve))
    nz = -0.032

    def neck_cyl(P):
        rho = np.sqrt(P[:, 0] ** 2 + (P[:, 2] - nz) ** 2)
        return np.maximum(rho - 0.056, 1.33 - P[:, 1])

    coat_base = subtract(0.005, coat, neck_cyl)
    v_poly = polygon2d([(-0.05, 1.5), (0.05, 1.5), (0.0, 1.215)])
    coat_v = subtract(0.003, coat_base, extrude_xy(v_poly, z_min=0.0))
    hollow = loft_y(inset_rows(rows, 0.012, 0.38, 0.72), n=2.2)
    coat_v = subtract(0.004, coat_v, hollow)
    closure = extrude_xy(lambda U, V: np.maximum(np.abs(U + 0.045) - 0.0013, V - 1.215), z_min=0.02)
    coat_v = subtract(0.0008, coat_v, surface_groove(coat_base, closure, 0.0035))
    coat_w = [part(torso, torso_weights(J, 0.5)), part(bust, {"chest": 1.0}), part(yoke, {"chest": 0.5, "clavicle_{s}": 0.5}, sym=True)] + sleeve_w
    out["coat"] = dict(fn=coat_v, lo=(-0.48, 0.42, -0.23), hi=(0.48, 1.44, 0.23), h=0.0042, mat="coat", target=12000, weights=coat_w)

    collar_poly = polygon2d([(0.0, 1.203), (0.047, 1.47), (0.09, 1.452), (0.126, 1.392), (0.133, 1.34), (0.112, 1.29), (0.062, 1.243), (0.02, 1.205)])
    front_collar = intersect(0.0012, shell(coat_base, -0.003, 0.0062), extrude_xy(lambda U, V: collar_poly(np.abs(U), V), z_min=0.015))
    back_collar = intersect(0.004, etorus((0, 1.402, -0.034), 0.071, 0.067, 0.02, 0.0125, rot_x(0.25)), lambda P: P[:, 2] - 0.012)
    belt = intersect(0.0012, shell(coat_base, -0.002, 0.0056), lambda P: np.abs(P[:, 1] - 1.0) - 0.0185)
    flap_poly = polygon2d([(0.06, 0.885), (0.168, 0.865), (0.164, 0.842), (0.056, 0.862)])
    flaps = intersect(0.001, shell(coat_base, -0.002, 0.0042), extrude_xy(lambda U, V: flap_poly(np.abs(U), V), z_min=0.02))
    details = union(0.0, front_collar, union(0.004, back_collar, belt, flaps))
    out["coat_details"] = dict(fn=details, lo=(-0.2, 0.82, -0.12), hi=(0.2, 1.46, 0.17), h=0.0022, mat="coat", target=6000, weights=coat_w)

    buttons = []
    for x in (0.055, -0.055):
        for y in (1.14, 0.9, 0.79):
            p, n = place_on(coat_v, x, y)
            buttons.append(button_shape(p + n * 0.0008, n, 0.0108))
    bp, bn = place_on(belt, 0.0, 1.0)
    R = frame_from(bn, (0, 1, 0))
    buckle_outer = box(bp + bn * 0.004, (0.026, 0.0235, 0.0025), R, 0.0018)
    buckle_inner = box(bp + bn * 0.004, (0.016, 0.0135, 0.01), R, 0.002)
    buckle = subtract(0.001, buckle_outer, buckle_inner)
    prong = capsule(bp + bn * 0.006 + R[:, 0] * -0.012, bp + bn * 0.006 + R[:, 0] * 0.004, 0.0016)
    buckle = union(0.0, buckle, prong)
    out["buttons"] = dict(fn=union(0.0, *buttons), lo=(-0.08, 0.76, 0.06), hi=(0.08, 1.17, 0.22), h=0.0007, mat="button", target=2600,
                          weights=[part(torso, torso_weights(J, 0.5))])
    out["buckle"] = dict(fn=buckle, lo=bp - 0.04, hi=bp + 0.04, h=0.0006, mat="gold", target=900, weights=[part(torso, torso_weights(J, 0.5))])

    blouse_torso = loft_y(inset_rows(rows, 0.011, 1.12, 1.44), n=2.2)
    blouse = intersect(0.004, union(0.03, blouse_torso, offset(bust, -0.011)), extrude_xy(polygon2d([(-0.07, 1.55), (0.07, 1.55), (0.0, 1.17)]), z_min=-0.03))

    def blouse_neck(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        rho = np.sqrt(x**2 + (z - neck_axis_z(J, y)) ** 2)
        ring = np.abs(rho - (neck_radius(J, y) + 0.0035)) - 0.002
        return np.maximum(ring, np.abs(y - 1.36) - 0.022)

    blouse = union(0.004, blouse, blouse_neck)
    out["shirt"] = dict(fn=blouse, lo=(-0.1, 1.15, -0.09), hi=(0.1, 1.4, 0.15), h=0.0018, mat="shirt", target=3000,
                        weights=[part(blouse_torso, torso_weights(J, 0.0)), part(lambda P: np.abs(P[:, 1] - 1.36) - 0.03, {"neck": 0.5, "chest": 0.5})])

    hipj, knee, ankle = J["hip"], J["knee"], J["ankle"]
    thigh = capsule(hipj, knee, 0.07, 0.048)
    shin = capsule(knee, ankle, 0.047, 0.026)
    calf = ellipsoid((knee[0] - 0.002, 0.335, -0.018), (0.042, 0.088, 0.04))
    kneecap = ellipsoid(knee + np.array([0, 0.005, 0.034]), (0.026, 0.024, 0.014))
    heel_c = np.array([ankle[0], 0.074, -0.05])
    ball_c = np.array([J["ball"][0], 0.021, J["ball"][2] - 0.01])
    toe_c = np.array([J["toe"][0], 0.014, J["toe"][2] - 0.012])
    foot_back = ecapsule(heel_c, ball_c, (0.026, 0.028), (0.03, 0.019), side_hint=(1, 0, 0))
    foot_front = ecapsule(ball_c, toe_c, (0.03, 0.017), (0.019, 0.011), side_hint=(1, 0, 0))
    leg = union(0.03, thigh, shin)
    leg = union(0.03, leg, calf)
    leg = union(0.012, leg, kneecap)
    foot = union(0.012, foot_back, foot_front)
    leg = union(0.02, leg, foot)
    out["legs"] = dict(fn=symx(intersect(0.0, leg, lambda P: P[:, 1] - 0.75)), lo=(-0.18, -0.005, -0.12), hi=(0.18, 0.77, 0.18), h=0.0022,
                       mat="stocking", target=6000,
                       weights=[part(thigh, {"thigh_{s}": 1.0}, sym=True), part(union(0.03, shin, calf), {"shin_{s}": 1.0}, sym=True),
                                part(foot_back, {"foot_{s}": 1.0}, sym=True), part(foot_front, {"toes_{s}": 1.0}, sym=True)])

    cover_z = [-0.095, -0.06, -0.025, 0.02, 0.06, 0.25]
    cover_y = [0.098, 0.096, 0.058, 0.036, 0.038, 0.06]
    pump_upper = intersect(0.003, offset(foot, 0.0026), lambda P: P[:, 1] - np.interp(P[:, 2], cover_z, cover_y))
    pump_upper = subtract(0.002, pump_upper, offset(foot, 0.0003))
    point = intersect(0.004, ellipsoid(toe_c + np.array([0.0, 0.0, 0.022]), (0.021, 0.013, 0.042)), lambda P: -P[:, 1] + 0.001)
    sole_ = intersect(0.002, offset(foot, 0.003), lambda P: P[:, 1] - 0.012 - 0.6 * np.maximum(-0.0 - P[:, 2] + 0.02, 0) * 0.0, lambda P: 0.0 - P[:, 1])
    heel = union(0.003, capsule(np.array([ankle[0], 0.058, -0.06]), np.array([ankle[0], 0.004, -0.066]), 0.0115, 0.0052),
                 sphere(np.array([ankle[0], 0.0045, -0.066]), 0.0058))
    pump = union(0.004, pump_upper, point)
    pump = union(0.003, pump, heel)
    pump = union(0.002, pump, sole_)
    out["shoes"] = dict(fn=symx(pump), lo=(-0.15, -0.003, -0.11), hi=(0.15, 0.11, 0.21), h=0.0016, mat="shoe", target=4200,
                        weights=[part(foot_back, {"foot_{s}": 1.0}, sym=True), part(foot_front, {"toes_{s}": 1.0}, sym=True),
                                 part(heel, {"foot_{s}": 1.0}, sym=True)])
    out["_coat_base"] = coat_base
    out["_collar"] = front_collar
    return out


def scarf_male(J, coat_base, shirt_front):
    ring = etorus((0, 1.462, -0.032), 0.092, 0.094, 0.034, 0.0135, rot_x(0.2))
    ring = displace(ring, lambda P: 0.0016 * np.sin(np.arctan2(P[:, 0], P[:, 2] + 0.032) * 9 + P[:, 1] * 90))
    base = union(0.02, coat_base, shirt_front)
    tail_poly = polygon2d([(0.018, 1.445), (0.088, 1.445), (0.094, 1.07), (0.022, 1.07)])
    tails = intersect(0.002, shell(base, 0.003, 0.0155), extrude_xy(lambda U, V: tail_poly(np.abs(U), V), z_min=0.02))

    def rib(P):
        return 0.0007 * np.sin(P[:, 0] * 2 * math.pi / 0.0085) * smoothstep(1.42, 1.38, P[:, 1])

    scarf = union(0.012, ring, displace(tails, rib))
    fringe = []
    for sx in (1, -1):
        for i in range(8):
            x = sx * (0.026 + i * 0.0088)
            p, _ = raycast_z(base, x, 1.071)
            p = p + np.array([0, 0, 0.0095])
            fringe.append(capsule(p, p + np.array([0.0, -0.026, 0.0015]), 0.0024, 0.0019))
    scarf = union(0.002, scarf, *fringe)
    weights = [part(ring, {"neck": 0.35, "chest": 0.65}), part(tails, {"chest": 1.0}), part(union(0.0, *fringe), {"chest": 1.0})]
    return dict(fn=scarf, lo=(-0.13, 1.03, -0.15), hi=(0.13, 1.51, 0.18), h=0.002, mat="scarf", target=5200, weights=weights)


def scarf_female(J, base):
    ring = etorus((0, 1.407, -0.03), 0.071, 0.071, 0.016, 0.0095, rot_x(0.24))
    knot = ellipsoid((-0.046, 1.393, 0.04), (0.017, 0.015, 0.013), rot_z(0.3))
    tail_a = polygon2d([(-0.034, 1.405), (-0.066, 1.398), (-0.092, 1.3), (-0.074, 1.272)])
    tail_b = polygon2d([(-0.042, 1.397), (-0.056, 1.397), (-0.049, 1.292), (-0.032, 1.262), (-0.026, 1.31)])
    tails = intersect(0.0015, shell(base, 0.004, 0.0085), extrude_xy(lambda U, V: np.minimum(tail_a(U, V), tail_b(U, V)), z_min=0.0))
    scarf = union(0.008, ring, knot)
    scarf = union(0.006, scarf, tails)
    return dict(fn=scarf, lo=(-0.11, 1.24, -0.12), hi=(0.1, 1.45, 0.15), h=0.0016, mat="scarf", target=4200,
                weights=[part(ring, {"neck": 0.35, "chest": 0.65}), part(knot, {"chest": 1.0}), part(tails, {"chest": 1.0})])


# ==============================================================================================
# Jewelry (socket frames: the watch wraps local Y with its face on +Z; the brooch faces +Z)
# ==============================================================================================

WRIST = (0.0265, 0.0185)


def watch_parts():
    rz = WRIST[1] + 0.0032
    rx = WRIST[0] + 0.0033
    strap = etorus((0, 0, 0), rx, rz, 0.0078, 0.0019)
    strap = subtract(0.0008, strap, lambda P: np.maximum(np.abs(P[:, 0]) - 0.012, rz - 0.002 - P[:, 2]))
    zc = rz + 0.0036
    R = np.eye(3)

    def disc(c, r, half, round_=0.0008):
        c = np.asarray(c, dtype=np.float64)

        def f(P):
            Q = P - c
            d2 = np.sqrt(Q[:, 0] ** 2 + Q[:, 1] ** 2) - r
            dz = np.abs(Q[:, 2]) - half
            return np.minimum(np.maximum(d2, dz), 0) + np.sqrt(np.maximum(d2, 0) ** 2 + np.maximum(dz, 0) ** 2) - round_

        return f

    case = disc((0, 0, zc), 0.0158, 0.0031, 0.0012)
    bezel_cut = disc((0, 0, zc + 0.0034), 0.0142, 0.0012, 0.0)
    case = subtract(0.0005, case, bezel_cut)
    lugs = symx(lambda P: np.minimum(box((0.0075, 0.0158, zc - 0.0006), (0.0018, 0.0042, 0.0016), R, 0.0007)(P),
                                     box((0.0075, -0.0158, zc - 0.0006), (0.0018, 0.0042, 0.0016), R, 0.0007)(P)))
    crown = capsule((0.0158, 0, zc), (0.0196, 0, zc), 0.0018)
    markers = []
    for i in range(12):
        t = i * math.pi / 6
        r0 = 0.0118
        c = np.array([math.sin(t) * r0, math.cos(t) * r0, zc + 0.0025])
        markers.append(box(c, (0.0006, 0.0013 if i % 3 else 0.0019, 0.00045), rot_z(-t), 0.0002))
    gold = union(0.0008, case, lugs, crown)
    gold = union(0.0, gold, *markers)
    dial = disc((0, 0, zc + 0.0019), 0.0141, 0.00045, 0.0)

    def hand(angle, length, width):
        c = np.array([math.sin(angle) * length * 0.5, math.cos(angle) * length * 0.5, zc + 0.0029])
        return box(c, (width, length * 0.5, 0.00028), rot_z(-angle), 0.0002)

    hands = union(0.0, hand(-0.9, 0.0085, 0.00075), hand(1.15, 0.0118, 0.0005), disc((0, 0, zc + 0.0029), 0.0011, 0.0004, 0.0))
    return [
        ("watch_case", gold, 0.00035, 2600, "gold"),
        ("watch_strap", strap, 0.0005, 1600, "watch_strap"),
        ("watch_dial", dial, 0.0004, 300, "watch_dial"),
        ("watch_hands", hands, 0.00022, 300, "watch_hands"),
    ], ((-0.034, -0.022, -0.026), (0.034, 0.022, 0.032))


def brooch_parts():
    petals = []
    for i in range(8):
        t = i * math.pi / 4
        c = (0.0083 * math.cos(t), 0.0083 * math.sin(t), 0.0019)
        petals.append(ellipsoid(c, (0.0048, 0.0029, 0.0021), rot_z(t)))
    base = lambda P: np.maximum(np.sqrt(P[:, 0] ** 2 + P[:, 1] ** 2) - 0.0118, np.abs(P[:, 2] - 0.0006) - 0.0007)
    gold = union(0.0012, base, *petals)
    gem = ellipsoid((0, 0, 0.0028), (0.0058, 0.0058, 0.0034))
    pearls = []
    for i in range(8):
        t = i * math.pi / 4 + math.pi / 8
        pearls.append(sphere((0.0134 * math.cos(t), 0.0134 * math.sin(t), 0.0018), 0.0022))
    return [
        ("brooch_gold", gold, 0.0003, 1800, "gold"),
        ("brooch_enamel", gem, 0.0003, 500, "enamel"),
        ("brooch_pearls", union(0.0, *pearls), 0.0003, 900, "pearl"),
    ], ((-0.018, -0.018, -0.002), (0.018, 0.018, 0.008))


MATERIALS = {
    "skin": ((0.86, 0.68, 0.58), 0.52, 0.0),
    "eye": ((1.0, 1.0, 1.0), 0.12, 0.0),
    "brow": ((0.2, 0.14, 0.09), 0.6, 0.0),
    "hair": ((0.2, 0.14, 0.09), 0.42, 0.0),
    "coat": ((0.27, 0.27, 0.29), 0.82, 0.0),
    "button": ((0.12, 0.09, 0.07), 0.35, 0.0),
    "shirt": ((0.93, 0.92, 0.88), 0.6, 0.0),
    "tie": ((1.0, 1.0, 1.0), 0.55, 0.0),
    "trousers": ((0.2, 0.2, 0.22), 0.8, 0.0),
    "stocking": ((0.78, 0.62, 0.52), 0.45, 0.0),
    "shoe": ((0.06, 0.05, 0.05), 0.28, 0.0),
    "scarf": ((0.5, 0.14, 0.14), 0.85, 0.0),
    "felt": ((0.24, 0.2, 0.17), 0.75, 0.0),
    "hatband": ((0.08, 0.07, 0.07), 0.5, 0.0),
    "karakul": ((0.2, 0.19, 0.19), 0.9, 0.0),
    "gold": ((0.85, 0.66, 0.32), 0.28, 1.0),
    "watch_strap": ((0.22, 0.13, 0.07), 0.55, 0.0),
    "watch_dial": ((0.94, 0.9, 0.8), 0.4, 0.0),
    "watch_hands": ((0.05, 0.05, 0.06), 0.3, 0.6),
    "enamel": ((0.62, 0.08, 0.1), 0.15, 0.0),
    "pearl": ((0.94, 0.92, 0.86), 0.25, 0.0),
}
VCOLOR_MATS = ("skin", "eye", "tie")


def compute_weights(V, parts, tau):
    n = len(V)
    D = []
    for p in parts:
        Q = V
        if p["sym"]:
            Q = V.copy()
            Q[:, 0] = np.abs(Q[:, 0])
        D.append(p["fn"](Q))
    D = np.stack(D, axis=1)
    Wp = np.exp(-(D - D.min(axis=1, keepdims=True)) / tau)
    Wp /= Wp.sum(axis=1, keepdims=True)
    side_l = V[:, 0] >= 0
    acc = {}
    for p, w in zip(parts, Wp.T):
        bones = p["bones"](V) if callable(p["bones"]) else p["bones"]
        for name, bw in bones.items():
            contrib = w * np.broadcast_to(np.asarray(bw, dtype=np.float64), (n,))
            if "{s}" in name:
                for sd, mask in (("L", side_l), ("R", ~side_l)):
                    key = name.format(s=sd)
                    acc.setdefault(key, np.zeros(n))
                    acc[key] += np.where(mask, contrib, 0.0)
            else:
                acc.setdefault(name, np.zeros(n))
                acc[name] += contrib
    names = list(acc)
    M = np.stack([acc[k] for k in names], axis=1)
    k = min(4, M.shape[1])
    idx = np.argsort(-M, axis=1)[:, :k]
    top = np.take_along_axis(M, idx, axis=1)
    top = np.where(top < 0.015, 0.0, top)
    top /= np.maximum(top.sum(axis=1, keepdims=True), 1e-9)
    return names, idx, top


def sockets_for(J, outfit):
    female = J["female"]
    o, s = head_xf(J)
    socks = {"socket_hair": (o.copy(), np.eye(3), s, "head"), "socket_eyes": (o.copy(), np.eye(3), s, "head")}
    W, a, n = J["W"], J["a"], J["n_in"]
    hs = J["hand_scale"]
    socks["socket_jewelry_1"] = (W - a * 0.012 * hs, frame_from(-n, a), hs, "forearm_L")
    if female:
        p, nn = raycast_z(outfit["_collar"], 0.086, 1.358)
    else:
        p, nn = raycast_z(outfit["_lapels"], 0.112, 1.36)
    socks["socket_jewelry_2"] = (p + nn * 0.0005, frame_from(nn, (0, 1, 0)), 1.0, "chest")
    socks["socket_scarf"] = (np.array([0.0, 1.37 if female else 1.43, 0.05 if female else 0.065]), np.eye(3), 1.0, "chest")
    m = np.array([-1.0, 1.0, 1.0])
    socks["socket_hand_R"] = ((W + a * 0.06 * hs + n * 0.022 * hs) * m, frame_from(-n * m, a * m), 1.0, "hand_R")
    return socks


def seat_world(J, hair, hat_id):
    o, s = head_xf(J)
    pos, R, sc = seat(J["female"], hair, hat_id)
    return o + pos * s, R, sc * s


# ==============================================================================================
# Assembly + export
# ==============================================================================================

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT_DIR = os.path.join(ROOT, "apps/ui/src/lib/characters3d/builders/opus-high/assets")


def make_materials(B):
    for name, (rgb, rough, metal) in MATERIALS.items():
        m = B.material(name, rgb, rough, metal)
        if name in VCOLOR_MATS:
            B.use_vertex_colors(m)


def make_armature(B, J):
    bpy = B.bpy
    data = bpy.data.armatures.new("Rig")
    arm = bpy.data.objects.new("Rig", data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    made = {}
    for name, h, t, parent in J["bones"]:
        eb = data.edit_bones.new(name)
        eb.head = t2b(h)
        eb.tail = t2b(t)
        if parent:
            eb.parent = made[parent]
        made[name] = eb
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def bind(B, obj, arm, parts, tau=0.012):
    V = B.verts_three(obj)
    names, idx, top = compute_weights(V, parts, tau)
    groups = {nm: obj.vertex_groups.new(name=nm) for nm in names}
    for vi in range(len(V)):
        for j in range(idx.shape[1]):
            w = top[vi, j]
            if w > 0:
                groups[names[idx[vi, j]]].add([vi], float(w), "REPLACE")
    obj.parent = arm
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


def build_spec(B, name, spec, arm, tau=0.012):
    sharp = spec.get("sharp", None if spec["mat"] in ("skin", "stocking", "brow") else 58)
    obj = sculpt(B, name, spec["fn"], spec["lo"], spec["hi"], spec["h"], B.mats[spec["mat"]], spec["target"], spec.get("symmetric", True),
                 sharp_deg=sharp)
    if "colors" in spec:
        B.set_colors(obj, spec["colors"](B.verts_three(obj)))
    if arm is not None:
        bind(B, obj, arm, spec["weights"], spec.get("tau", tau))
    return obj


def empty(B, name, pos_three, R_three, scale):
    from mathutils import Matrix

    bpy = B.bpy
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    Rb = M_T2B @ R_three @ M_T2B.T
    mw = np.eye(4)
    mw[:3, :3] = Rb * scale
    mw[:3, 3] = t2b(pos_three)
    e.matrix_world = Matrix(mw.tolist())
    return e


def hair_variants(J, hair_id):
    female = J["female"]
    fn, h, target = HAIRSTYLES[female][hair_id]
    base = fn()
    out = {hair_id: base}
    for hat_id in HATS:
        pos, R, sc = seat(female, hair_id, hat_id)
        hull = hat_in_head(hat_def(hat_id)["hull"], pos, R, sc)
        out[f"{hair_id}__{hat_id}"] = subtract(0.0015, base, offset(hull, 0.0018))
    return out, h, target


def check_hat_clearance(J):
    """Reports how far the scalp stays from each hat shell at its seat (negative = clipping)."""
    female = J["female"]
    V = skull_points(female)
    for hair in ("none", "hair-1", "hair-2"):
        for hat_id in HATS:
            pos, R, sc = seat(female, hair, hat_id)
            f = hat_in_head(hat_def(hat_id)["material_solid"], pos, R, sc)
            print(f"  clearance {'F' if female else 'M'} {hair:7s} {hat_id}: {f(V).min() * 1000:+.1f} mm")


def build_gender(female, preview_dir=None):
    bpy = __import__("bpy")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    B = Blend()
    make_materials(B)
    J = skeleton(female)
    tag = "female" if female else "male"
    print(f"[{tag}] sculpting")
    arm = make_armature(B, J)
    o, s = head_xf(J)
    H = head_parts_cache(female)
    head_w = [part(place_head(J, p["fn"]), p["bones"]) for p in H["weights"]]
    skinned = []
    skinned.append(build_spec(B, "body_head", dict(
        fn=place_head(J, H["head"]), lo=o + np.array([-0.1, -0.3, -0.13]) * s, hi=o + np.array([0.1, 0.14, 0.13]) * s,
        h=0.0016, mat="skin", target=16000, weights=head_w, colors=lambda P: head_colors(female, to_head(J, P))), arm, tau=0.01))
    eV, eF, eC = [], [], []
    for side in (1, -1):
        V, F, C = eye_mesh(female, side)
        base = sum(len(v) for v in eV)
        eV.append(o + V * s)
        eF += [tuple(i + base for i in f) for f in F]
        eC.append(C)
    eyes = B.mesh_object("body_eyes", np.concatenate(eV), eF, B.mats["eye"])
    B.set_colors(eyes, np.concatenate(eC))
    bind(B, eyes, arm, [part(lambda P: np.zeros(len(P)), {"head": 1.0})])
    skinned.append(eyes)
    skinned.append(build_spec(B, "body_brows", dict(
        fn=place_head(J, brows_shape(female)), lo=o + np.array([-0.07, 0.0, 0.04]) * s, hi=o + np.array([0.07, 0.045, 0.11]) * s,
        h=0.0008, mat="brow", target=900, weights=[part(lambda P: np.zeros(len(P)), {"head": 1.0})]), arm))
    hand_fn, hand_w = hand_parts(J)
    skinned.append(build_spec(B, "body_hands", dict(fn=hand_fn, lo=(-0.6, 0.7, -0.1), hi=(0.6, 1.05, 0.14), h=0.0014, mat="skin",
                                                   target=5000, weights=hand_w, colors=lambda P: np.ones((len(P), 3))), arm, tau=0.006))
    outfit = female_outfit(J) if female else male_outfit(J)
    for key, spec in outfit.items():
        if key.startswith("_"):
            continue
        skinned.append(build_spec(B, f"body_{key}", spec, arm))
    if female:
        base = union(0.02, outfit["_coat_base"], outfit["_collar"])
        scarf = scarf_female(J, base)
    else:
        scarf = scarf_male(J, outfit["_coat_base"], outfit["_shirt_front"])
    skinned.append(build_spec(B, "scarf", scarf, arm))

    rigid = []
    lo_h, hi_h = HAIR_BOUNDS[female]
    for hair_id in ("hair-1", "hair-2"):
        variants, h, target = hair_variants(J, hair_id)
        for vname, fn in variants.items():
            obj = sculpt(B, f"hair_{vname}", place_head(J, fn), o + np.array(lo_h) * s, o + np.array(hi_h) * s, h * s, B.mats["hair"], target,
                         symmetric=not female and hair_id == "hair-2")
            rigid.append(obj)
    check_hat_clearance(J)

    empties = []
    for hair in ("none", "hair-1", "hair-2"):
        for hat_id in HATS:
            p, R, sc = seat_world(J, hair, hat_id)
            empties.append(empty(B, f"seat_{hat_id}_{hair}", p, R, sc))
    for name, (p, R, sc, bone) in sockets_for(J, outfit).items():
        e = empty(B, name, p, R, sc)
        e["bone"] = bone
        empties.append(e)

    path = os.path.join(OUT_DIR, f"{tag}.glb")
    export(B, [arm] + skinned + rigid + empties, path)
    if preview_dir:
        preview_gender(B, J, female, preview_dir, rigid)
    return path


def export(B, objs, path):
    bpy = B.bpy
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_skins=True,
        export_animations=False,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
        export_apply=False,
        export_extras=True,
    )
    tris = 0
    for ob in objs:
        if ob.type == "MESH":
            ob.data.calc_loop_triangles()
            tris += len(ob.data.loop_triangles)
    print(f"  EXPORTED {os.path.relpath(path, ROOT)} ({os.path.getsize(path) // 1024} KB, {tris} tris in file)")


def build_wardrobe_objects(B):
    groups = {}
    for hat_id in HATS:
        d = hat_def(hat_id)
        root = empty(B, hat_id, np.zeros(3), np.eye(3), 1.0)
        kids = []
        for mat, fn, h, target in d["parts"]:
            ob = sculpt(B, f"{hat_id}_{mat}", fn, d["bounds"][0], d["bounds"][1], h, B.mats[mat], target, symmetric=not d.get("asym"),
                        sharp_deg=None if d.get("asym") else 55)
            ob.parent = root
            kids.append(ob)
        groups[hat_id] = (root, kids)
    for jid, maker in (("jewelry-1", watch_parts), ("jewelry-2", brooch_parts)):
        parts_, bounds = maker()
        root = empty(B, jid, np.zeros(3), np.eye(3), 1.0)
        kids = []
        for name, fn, h, target, mat in parts_:
            ob = sculpt(B, name, fn, bounds[0], bounds[1], h, B.mats[mat], target, symmetric=False, sharp_deg=50)
            ob.parent = root
            kids.append(ob)
        groups[jid] = (root, kids)
    return groups


def build_wardrobe():
    bpy = __import__("bpy")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    B = Blend()
    make_materials(B)
    print("[wardrobe] sculpting")
    groups = build_wardrobe_objects(B)
    objs = []
    for root, kids in groups.values():
        objs += [root] + kids
    path = os.path.join(OUT_DIR, "wardrobe.glb")
    export(B, objs, path)
    return path


def preview_gender(B, J, female, out_dir, rigid):
    from mathutils import Matrix

    bpy = B.bpy
    groups = build_wardrobe_objects(B)
    socks = sockets_for(J, female_outfit(J) if female else male_outfit(J))

    def place(group_id, p, R, sc):
        root = groups[group_id][0]
        Rb = M_T2B @ R @ M_T2B.T
        mw = np.eye(4)
        mw[:3, :3] = Rb * sc
        mw[:3, 3] = t2b(p)
        root.matrix_world = Matrix(mw.tolist())

    def show(group_id, on):
        for k in groups[group_id][1]:
            k.hide_render = not on

    p, R, sc, _ = socks["socket_jewelry_1"]
    place("jewelry-1", p, R, sc)
    p, R, sc, _ = socks["socket_jewelry_2"]
    place("jewelry-2", p, R, sc)
    cam = setup_studio(B)
    tag = "f" if female else "m"
    h = J["top"]
    looks = [("hat1", "hair-1", "hat-1"), ("hat2", "hair-2", "hat-2"), ("hair1", "hair-1", None), ("hair2", "hair-2", None)]
    for look, hair, hat in looks:
        for ob in rigid:
            want = f"hair_{hair}__{hat}" if hat else f"hair_{hair}"
            ob.hide_render = ob.name != want
        for hid in HATS:
            show(hid, hid == hat)
        if hat:
            place(hat, *seat_world(J, hair, hat))
        c = np.array([0, h * 0.53, 0])
        if look in ("hat1", "hat2"):
            for view, eye in (("front", (0.25, h * 0.6, 3.3)), ("back", (-0.6, h * 0.62, -3.2)), ("side", (3.3, h * 0.6, 0.4))):
                render_view(B, cam, eye, c, 55, f"{out_dir}/{tag}_{look}_{view}.png", (420, 760))
        hc = J["head_origin"] + np.array([0, 0.0, 0.0])
        render_view(B, cam, hc + np.array([0.35, 0.05, 0.75]), hc, 70, f"{out_dir}/{tag}_{look}_bust.png", (420, 420))


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    preview = None
    if "--preview" in argv:
        preview = argv[argv.index("--preview") + 1]
        os.makedirs(preview, exist_ok=True)
    targets = [a for a in argv if a in ("male", "female", "wardrobe")] or ["wardrobe", "male", "female"]
    for t in targets:
        if t == "wardrobe":
            build_wardrobe()
        else:
            build_gender(t == "female", preview)


if __name__ == "__main__":
    main()
