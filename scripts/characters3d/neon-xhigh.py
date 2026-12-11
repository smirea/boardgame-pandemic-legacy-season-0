#!/usr/bin/env python3
"""
Parametric Blender 5.3.1 3D Character Builder & Rigging Pipeline (neon-xhigh)
for Pandemic Legacy: Season 0 (1962 Cold War Espionage).

Builds and exports 3 optimized GLB assets into:
  apps/ui/src/lib/characters3d/builders/neon-xhigh/assets/
    - operative-male.glb      (1.78m rigged male operative + 28 bones + 6 sockets + skinned scarf + 2 hairstyles + hatfit variants)
    - operative-female.glb    (1.68m rigged female operative + 28 bones + 6 sockets + skinned scarf + 2 hairstyles + hatfit variants)
    - wardrobe-shared.glb     (shared modular 1962 Fedora, Ushanka, Gold Lapel Pin & Chain, Gold Chronograph Watch, 3 Eyewear styles)

Run via:
  /opt/homebrew/bin/blender --background --python-exit-code 1 --python scripts/characters3d/neon-xhigh.py -- --preview
"""

import bpy
import bmesh
import math
import os
import subprocess
import sys
import tempfile
from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(
    ROOT, "apps/ui/src/lib/characters3d/builders/neon-xhigh/assets"
)
PREVIEW_DIR = os.path.join(tempfile.gettempdir(), "neon-xhigh-3d-qa")
os.makedirs(OUT_DIR, exist_ok=True)


# ---------------------------------------------------------------------------
# Math & Color Helpers
# ---------------------------------------------------------------------------

def clamp(v, lo, hi):
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(edge0, edge1, x):
    if abs(edge1 - edge0) < 1e-8:
        return 1.0 if x >= edge1 else 0.0
    t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def gauss(x, mu, sigma):
    d = (x - mu) / max(sigma, 1e-6)
    return math.exp(-0.5 * d * d)


def gauss2(x, y, mx, my, sx, sy):
    dx = (x - mx) / max(sx, 1e-6)
    dy = (y - my) / max(sy, 1e-6)
    return math.exp(-0.5 * (dx * dx + dy * dy))


def lerp(a, b, t):
    return a + (b - a) * t


def srgb_to_linear_channel(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def srgb(r, g, b):
    """Convert intuitive sRGB (0..1) swatch into Blender Linear RGB."""
    return (
        srgb_to_linear_channel(clamp(r, 0.0, 1.0)),
        srgb_to_linear_channel(clamp(g, 0.0, 1.0)),
        srgb_to_linear_channel(clamp(b, 0.0, 1.0)),
    )


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(
    name,
    base_srgb=(0.5, 0.5, 0.5),
    roughness=0.55,
    metallic=0.0,
    coat=0.0,
    alpha=1.0,
):
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    lin = srgb(*base_srgb)
    bsdf.inputs["Base Color"].default_value = (lin[0], lin[1], lin[2], 1.0)
    bsdf.inputs["Roughness"].default_value = float(roughness)
    bsdf.inputs["Metallic"].default_value = float(metallic)
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = float(coat)
    if alpha < 0.999 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = float(alpha)
    return mat


# ---------------------------------------------------------------------------
# BMesh Geometry Primitives & Lofting
# ---------------------------------------------------------------------------

def assign_box_uvs(bm, scale=2.4):
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def assign_cyl_uvs(bm, cx=0.0, cy=0.0, z0=0.0, z_scale=2.5, u_scale=1.0):
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            ang = math.atan2(co.x - cx, -(co.y - cy))
            u = (ang / (2.0 * math.pi) + 0.5) * u_scale
            v = (co.z - z0) * z_scale
            loop[uv_layer].uv = (u, v)


def create_mesh_object(name, bm, mat=None, smooth=True, uv_mode="box", uv_scale=2.4):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if not bm.loops.layers.uv:
        if uv_mode == "cyl":
            assign_cyl_uvs(bm, z_scale=uv_scale)
        else:
            assign_box_uvs(bm, scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth and len(mesh.polygons) > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    if mat is not None:
        obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_loft_bmesh(rings, cap_start=True, cap_end=True, closed_u=True, uv_u_scale=1.0, uv_v_scale=1.0):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    n_rings = len(rings)
    n_seg = len(rings[0])
    vrings = [[bm.verts.new((float(p[0]), float(p[1]), float(p[2]))) for p in ring] for ring in rings]

    seg_count = n_seg if closed_u else (n_seg - 1)
    for i in range(n_rings - 1):
        r0, r1 = vrings[i], vrings[i + 1]
        v0 = (i / max(1, n_rings - 1)) * uv_v_scale
        v1 = ((i + 1) / max(1, n_rings - 1)) * uv_v_scale
        for j in range(seg_count):
            jn = (j + 1) % n_seg
            u0 = (j / max(1, seg_count)) * uv_u_scale
            u1 = ((j + 1) / max(1, seg_count)) * uv_u_scale
            verts = (r0[j], r1[j], r1[jn], r0[jn])
            if len(set(verts)) < 4:
                continue
            try:
                f = bm.faces.new(verts)
                f.smooth = True
                for lp, uv in zip(f.loops, [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass

    if cap_start and closed_u:
        center = sum((v.co for v in vrings[0]), Vector((0, 0, 0))) / n_seg
        vc = bm.verts.new(center)
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                f = bm.faces.new((vc, vrings[0][jn], vrings[0][j]))
                f.smooth = True
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 0.0)
            except ValueError:
                pass

    if cap_end and closed_u:
        center = sum((v.co for v in vrings[-1]), Vector((0, 0, 0))) / n_seg
        vc = bm.verts.new(center)
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                f = bm.faces.new((vc, vrings[-1][j], vrings[-1][jn]))
                f.smooth = True
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, uv_v_scale)
            except ValueError:
                pass

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def make_tube_bmesh(points, radii, segs=14, cap_start=True, cap_end=True, flatten_y=1.0, uv_v_scale=1.0):
    pts = [Vector((float(p[0]), float(p[1]), float(p[2]))) for p in points]
    if isinstance(radii, (int, float)):
        rs = [(float(radii), float(radii) * flatten_y)] * len(pts)
    elif isinstance(radii, tuple) and len(radii) == 2 and isinstance(radii[0], (int, float)) and len(pts) != 2:
        rs = [(float(radii[0]), float(radii[1]))] * len(pts)
    else:
        rs = [
            (float(r[0]), float(r[1])) if isinstance(r, (tuple, list)) else (float(r), float(r) * flatten_y)
            for r in radii
        ]

    tangents = []
    for i in range(len(pts)):
        t = (pts[1] - pts[0]) if i == 0 else ((pts[-1] - pts[-2]) if i == len(pts) - 1 else (pts[i + 1] - pts[i - 1]))
        tangents.append(t.normalized() if t.length > 1e-7 else Vector((0.0, 0.0, 1.0)))

    up_ref = Vector((0.0, -1.0, 0.0)) if abs(tangents[0].dot(Vector((0.0, 0.0, 1.0)))) > 0.9 else Vector((0.0, 0.0, 1.0))
    u = tangents[0].cross(up_ref).normalized()
    v = tangents[0].cross(u).normalized()

    rings = []
    for i, p in enumerate(pts):
        if i > 0:
            rot_q = tangents[i - 1].rotation_difference(tangents[i])
            u = (rot_q @ u).normalized()
            v = tangents[i].cross(u).normalized()
        rx, ry = rs[i]
        ring = []
        for k in range(segs):
            a = 2.0 * math.pi * k / segs
            ring.append(p + u * (math.cos(a) * rx) + v * (math.sin(a) * ry))
        rings.append(ring)

    return make_loft_bmesh(rings, cap_start=cap_start, cap_end=cap_end, closed_u=True, uv_v_scale=uv_v_scale)


def make_ribbon_bmesh(spine_pts, widths, thicknesses, segs_w=6, curl_fn=None, normal_hint=(0.0, -1.0, 0.0)):
    pts = [Vector(p) for p in spine_pts]
    n = len(pts)
    tangents = []
    for i in range(n):
        t = (pts[1] - pts[0]) if i == 0 else ((pts[-1] - pts[-2]) if i == n - 1 else (pts[i + 1] - pts[i - 1]))
        tangents.append(t.normalized() if t.length > 1e-7 else Vector((0, 0, -1)))

    fwd_base = Vector(normal_hint).normalized()
    rings = []
    for i, p in enumerate(pts):
        frac = i / max(1, n - 1)
        t = tangents[i]
        fwd = fwd_base
        if abs(t.dot(fwd)) > 0.92:
            fwd = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.8 else Vector((1.0, 0.0, 0.0))
        side = t.cross(fwd).normalized()
        normal = side.cross(t).normalized()
        w = widths[i] if isinstance(widths, (list, tuple)) else widths
        th = thicknesses[i] if isinstance(thicknesses, (list, tuple)) else thicknesses
        m = segs_w * 2
        ring = []
        for k in range(m):
            a = 2.0 * math.pi * k / m
            sx = math.cos(a) * (w * 0.5)
            ny = math.sin(a) * (th * 0.5)
            arch = curl_fn(frac, math.cos(a)) if curl_fn else 0.0
            ring.append(p + side * sx + normal * (ny + arch))
        rings.append(ring)
    return make_loft_bmesh(rings, cap_start=True, cap_end=True, closed_u=True, uv_u_scale=1.0, uv_v_scale=2.0)


def merge_bmesh_into(target_bm, src_bm, mat_index=0, xform=None):
    if xform is not None:
        bmesh.ops.transform(src_bm, matrix=xform, verts=src_bm.verts)
    src_bm.verts.index_update()
    src_uv = src_bm.loops.layers.uv.active
    dst_uv = target_bm.loops.layers.uv.verify()
    vmap = [target_bm.verts.new(v.co) for v in src_bm.verts]
    for f in src_bm.faces:
        try:
            nf = target_bm.faces.new([vmap[v.index] for v in f.verts])
            nf.smooth = f.smooth
            nf.material_index = mat_index
            if src_uv is not None:
                for sl, dl in zip(f.loops, nf.loops):
                    dl[dst_uv].uv = sl[src_uv].uv
        except ValueError:
            pass


def create_box_bmesh(size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(
        bm,
        size=1.0,
        matrix=Matrix.Diagonal((float(size[0]), float(size[1]), float(size[2]), 1.0)),
    )
    if bevel > 0.0:
        max_b = min(size[0], size[1], size[2]) * 0.44
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(float(bevel), max_b),
            segments=int(segs),
            affect="EDGES",
            clamp_overlap=True,
        )
    m = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    assign_box_uvs(bm, scale=4.0)
    for f in bm.faces:
        f.smooth = True
    return bm


def create_sphere_bmesh(radius, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), u_segs=20, v_segs=14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm,
        u_segments=u_segs,
        v_segments=v_segs,
        radius=float(radius),
        matrix=Matrix.Diagonal((float(scale[0]), float(scale[1]), float(scale[2]), 1.0)),
    )
    m = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    assign_box_uvs(bm, scale=4.0)
    for f in bm.faces:
        f.smooth = True
    return bm


def create_cylinder_bmesh(r1, r2, depth, loc=(0, 0, 0), rot=(0, 0, 0), segs=20, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=int(segs),
        radius1=float(r1),
        radius2=float(r2),
        depth=float(depth),
    )
    if bevel > 0.0:
        cap_edges = [
            e for e in bm.edges
            if len(e.link_faces) == 2 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4
        ]
        if cap_edges:
            bmesh.ops.bevel(
                bm,
                geom=cap_edges,
                offset=min(float(bevel), depth * 0.38),
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
            )
    m = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    assign_box_uvs(bm, scale=4.0)
    for f in bm.faces:
        f.smooth = True
    return bm


def create_torus_bmesh(major_r, minor_r, loc=(0, 0, 0), rot=(0, 0, 0), major_segs=24, minor_segs=10, scale=(1, 1, 1)):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    vrings = []
    for i in range(major_segs):
        a = 2.0 * math.pi * i / major_segs
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(minor_segs):
            b = 2.0 * math.pi * j / minor_segs
            r = major_r + minor_r * math.cos(b)
            z = minor_r * math.sin(b)
            ring.append(bm.verts.new((r * ca * scale[0], r * sa * scale[1], z * scale[2])))
        vrings.append(ring)
    for i in range(major_segs):
        r0, r1 = vrings[i], vrings[(i + 1) % major_segs]
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (i / major_segs, j / minor_segs)
    m = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


# ---------------------------------------------------------------------------
# Rich 1962 Cold War Materials (calibrated sRGB -> linear!)
# ---------------------------------------------------------------------------

def get_character_materials(is_female):
    return {
        "Skin": make_material(
            "Skin",
            base_srgb=(0.86, 0.67, 0.56) if is_female else (0.82, 0.62, 0.50),
            roughness=0.52,
        ),
        "Lips": make_material(
            "Lips",
            base_srgb=(0.66, 0.22, 0.24) if is_female else (0.64, 0.41, 0.36),
            roughness=0.34 if is_female else 0.52,
            coat=0.18 if is_female else 0.0,
        ),
        "EyeWhite": make_material("EyeWhite", base_srgb=(0.94, 0.92, 0.89), roughness=0.14, coat=0.65),
        "EyeIris": make_material(
            "EyeIris",
            base_srgb=(0.24, 0.39, 0.48) if is_female else (0.28, 0.35, 0.28),
            roughness=0.10,
            coat=0.85,
        ),
        "EyePupil": make_material("EyePupil", base_srgb=(0.04, 0.04, 0.05), roughness=0.06, coat=0.95),
        "Eyelash": make_material("Eyelash", base_srgb=(0.08, 0.06, 0.06), roughness=0.60),
        "Hair": make_material(
            "Hair",
            base_srgb=(0.19, 0.11, 0.07) if is_female else (0.14, 0.10, 0.07),
            roughness=0.40,
        ),
        "CoatFabric": make_material(
            "CoatFabric",
            base_srgb=(0.16, 0.18, 0.22),
            roughness=0.80,
        ),
        "CoatTrim": make_material(
            "CoatTrim",
            base_srgb=(0.11, 0.13, 0.16),
            roughness=0.72,
        ),
        "ShirtFabric": make_material("ShirtFabric", base_srgb=(0.93, 0.90, 0.84), roughness=0.62),
        "TieSilk": make_material("TieSilk", base_srgb=(0.50, 0.10, 0.12), roughness=0.36),
        "TrousersFabric": make_material("TrousersFabric", base_srgb=(0.13, 0.14, 0.17), roughness=0.78),
        "Stockings": make_material("Stockings", base_srgb=(0.45, 0.36, 0.31), roughness=0.56),
        "Leather": make_material("Leather", base_srgb=(0.14, 0.09, 0.07), roughness=0.28, coat=0.35),
        "BeltLeather": make_material("BeltLeather", base_srgb=(0.18, 0.11, 0.08), roughness=0.40),
        "Brass": make_material("Brass", base_srgb=(0.88, 0.72, 0.34), roughness=0.20, metallic=0.92),
        "HornButton": make_material("HornButton", base_srgb=(0.20, 0.15, 0.11), roughness=0.34),
        "ScarfWool": make_material("ScarfWool", base_srgb=(0.54, 0.12, 0.14), roughness=0.88),
        "ScarfStripe": make_material("ScarfStripe", base_srgb=(0.84, 0.75, 0.56), roughness=0.88),
    }


def get_wardrobe_materials():
    return {
        "FedoraFelt": make_material("FedoraFelt", base_srgb=(0.20, 0.22, 0.25), roughness=0.86),
        "FedoraRibbon": make_material("FedoraRibbon", base_srgb=(0.56, 0.14, 0.16), roughness=0.38),
        "FedoraLining": make_material("FedoraLining", base_srgb=(0.09, 0.09, 0.11), roughness=0.90),
        "UshankaFur": make_material("UshankaFur", base_srgb=(0.22, 0.19, 0.17), roughness=0.92),
        "UshankaCloth": make_material("UshankaCloth", base_srgb=(0.25, 0.28, 0.23), roughness=0.84),
        "UshankaEnamel": make_material("UshankaEnamel", base_srgb=(0.74, 0.13, 0.13), roughness=0.20, coat=0.60),
        "Gold": make_material("Gold", base_srgb=(0.90, 0.73, 0.34), roughness=0.20, metallic=0.94),
        "EnamelCrimson": make_material("EnamelCrimson", base_srgb=(0.68, 0.13, 0.14), roughness=0.18, coat=0.65),
        "WatchDial": make_material("WatchDial", base_srgb=(0.95, 0.92, 0.84), roughness=0.20, coat=0.75),
        "WatchStrap": make_material("WatchStrap", base_srgb=(0.22, 0.13, 0.09), roughness=0.45),
        "FrameTortoise": make_material("FrameTortoise", base_srgb=(0.26, 0.14, 0.08), roughness=0.22, coat=0.45),
        "FrameBlack": make_material("FrameBlack", base_srgb=(0.08, 0.08, 0.10), roughness=0.16, coat=0.60),
        "FrameCatEye": make_material("FrameCatEye", base_srgb=(0.48, 0.11, 0.15), roughness=0.18, coat=0.60),
        "LensClear": make_material("LensClear", base_srgb=(0.86, 0.92, 0.96), roughness=0.05, coat=0.95, alpha=0.14),
        "LensDark": make_material("LensDark", base_srgb=(0.04, 0.05, 0.06), roughness=0.05, metallic=0.25, coat=1.0, alpha=1.0),
        "Silver": make_material("Silver", base_srgb=(0.88, 0.89, 0.92), roughness=0.18, metallic=0.92),
    }


# ---------------------------------------------------------------------------
# Refined Anatomical Proportions Spec
# ---------------------------------------------------------------------------

def get_body_spec(is_female):
    if not is_female:
        # 1.78m Male Field Operative (refined head-to-body ratio ~7.35 heads!)
        return {
            "is_female": False,
            "height": 1.780,
            "foot_x": 0.096,
            "ankle_z": 0.088,
            "knee_z": 0.498,
            "hip_x": 0.096,
            "hip_z": 0.925,
            "pelvis_z": 0.950,
            "waist_z": 1.072,
            "chest_z": 1.242,
            "clav_x": 0.055,
            "clav_z": 1.418,
            "sh_x": 0.194,
            "sh_y": 0.010,
            "sh_z": 1.428,
            "elbow_x": 0.304,
            "elbow_y": 0.022,
            "elbow_z": 1.148,
            "wrist_x": 0.372,
            "wrist_y": -0.004,
            "wrist_z": 0.896,
            "hand_tip_x": 0.398,
            "hand_tip_y": -0.016,
            "hand_tip_z": 0.740,
            "neck_base_z": 1.478,
            "head_pivot_z": 1.546,
            "chin_z": 1.540,
            "eye_z": 1.652,
            "crown_z": 1.780,
            "head_rx": 0.084,
            "head_ry": 0.103,
            "head_y_off": -0.008,
            "eye_x": 0.0345,
            "eye_y": -0.087,
            "coat_hem_z": 0.650,
            "coat_waist_rx": 0.158,
            "coat_waist_ry": 0.122,
            "coat_chest_rx": 0.208,
            "coat_chest_ry": 0.142,
            "coat_hem_rx": 0.210,
            "coat_hem_ry": 0.156,
            "sleeve_r_sh": 0.066,
            "sleeve_r_el": 0.054,
            "sleeve_r_wr": 0.043,
            "hand_scale": 1.0,
            "hat_z": 1.705,
            "hat_y": -0.005,
            "hat_scale": 1.07,
        }
    else:
        # 1.68m Female Field Operative (with 4cm kitten heels, graceful ~7.4 heads!)
        return {
            "is_female": True,
            "height": 1.680,
            "foot_x": 0.078,
            "ankle_z": 0.094,
            "knee_z": 0.474,
            "hip_x": 0.084,
            "hip_z": 0.880,
            "pelvis_z": 0.905,
            "waist_z": 1.032,
            "chest_z": 1.192,
            "clav_x": 0.044,
            "clav_z": 1.350,
            "sh_x": 0.156,
            "sh_y": 0.008,
            "sh_z": 1.356,
            "elbow_x": 0.254,
            "elbow_y": 0.018,
            "elbow_z": 1.102,
            "wrist_x": 0.314,
            "wrist_y": -0.004,
            "wrist_z": 0.870,
            "hand_tip_x": 0.336,
            "hand_tip_y": -0.014,
            "hand_tip_z": 0.728,
            "neck_base_z": 1.402,
            "head_pivot_z": 1.466,
            "chin_z": 1.456,
            "eye_z": 1.562,
            "crown_z": 1.680,
            "head_rx": 0.076,
            "head_ry": 0.094,
            "head_y_off": -0.006,
            "eye_x": 0.0315,
            "eye_y": -0.080,
            "coat_hem_z": 0.560,
            "coat_waist_rx": 0.125,
            "coat_waist_ry": 0.100,
            "coat_chest_rx": 0.170,
            "coat_chest_ry": 0.130,
            "coat_hem_rx": 0.238,
            "coat_hem_ry": 0.200,
            "sleeve_r_sh": 0.052,
            "sleeve_r_el": 0.042,
            "sleeve_r_wr": 0.034,
            "hand_scale": 0.86,
            "hat_z": 1.610,
            "hat_y": -0.004,
            "hat_scale": 0.97,
        }


# ---------------------------------------------------------------------------
# Analytical Skull Envelope (shared by Head AND all 4 Hairstyles -> ZERO bald patches!)
# ---------------------------------------------------------------------------

def eval_cranium_xy(spec, f, ang):
    """
    Returns `(px, py)` of the base cranial dome at normalized head height `f` in [0, 1]
    and signed angle `ang` in [-pi, pi] (0 = front -Y, +pi/2 = +X left, pi = back +Y).
    Both the head mesh AND every hairstyle query this exact function so hair ALWAYS hugs
    strictly outside the cranium with zero skull poke-through!
    """
    fem = spec["is_female"]
    rx0 = spec["head_rx"]
    ry0 = spec["head_ry"]
    yc = spec["head_y_off"]
    sa, ca = math.sin(ang), math.cos(ang)
    abs_a = abs(ang)

    if f >= 0.999:
        return (0.0, yc + 0.006)

    u_dome = math.sqrt(max(0.0005, 1.0 - max(0.0, (f - 0.50) / 0.50) ** 2))
    if f < 0.50:
        lt = clamp(f / 0.50, 0.0, 1.0)
        if fem:
            jaw_x = 0.28 + 0.72 * (lt ** 0.56)
            jaw_y = 0.34 + 0.66 * (lt ** 0.48)
        else:
            jaw_x = 0.38 + 0.62 * (lt ** 0.46)
            jaw_y = 0.38 + 0.62 * (lt ** 0.44)
        # Occiput smoothly cuts in toward rear neck below f = 0.36
        occ = smoothstep(0.04, 0.40, f)
        back_y = lerp(0.56, 1.0, occ)
        rx = rx0 * jaw_x
        ry = ry0 * (jaw_y if ca >= 0 else back_y)
    else:
        rx = rx0 * (0.99 + 0.035 * gauss(f, 0.68, 0.14)) * u_dome
        ry = ry0 * (1.00 + 0.035 * gauss(f, 0.64, 0.16)) * u_dome

    y_center = yc + 0.009 * smoothstep(0.32, 0.72, f) * (1.0 - smoothstep(0.86, 1.0, f))
    temple_flat = -0.0040 * gauss(abs_a, 1.08, 0.35) * smoothstep(0.42, 0.76, f) * (1.0 - smoothstep(0.84, 0.96, f))
    return (sa * (rx + temple_flat), y_center - ca * ry)


# ---------------------------------------------------------------------------
# 1. Sculpted Expressive 1962 Head, Face, 3D Lips, Eyes, Eyelids, Brows & Ears
# ---------------------------------------------------------------------------

def build_sculpted_head_and_neck(spec, mats):
    fem = spec["is_female"]
    eye_z = spec["eye_z"]
    chin_z = spec["chin_z"]
    crown_z = spec["crown_z"]
    neck_bot = spec["neck_base_z"] - 0.045
    rx0 = spec["head_rx"]
    ry0 = spec["head_ry"]
    yc = spec["head_y_off"]
    head_h = crown_z - chin_z

    # Vertical stations: smooth continuous neck -> submental curve -> chin -> face -> crown
    z_list = []
    # Smooth neck + under-chin transition (8 rings)
    neck_t_vals = [0.0, 0.22, 0.45, 0.66, 0.80, 0.90, 0.96, 0.995]
    for tn in neck_t_vals:
        z_list.append(lerp(neck_bot, chin_z - 0.002, tn))

    # Face + cranium rings (34 dense rings)
    face_fracs = [
        0.000, 0.022, 0.052, 0.090, 0.130, 0.168,
        0.205, 0.238, 0.268, 0.296, 0.326,
        0.360, 0.392, 0.422, 0.454, 0.486,
        0.518, 0.550, 0.584, 0.618, 0.652,
        0.688, 0.728, 0.772, 0.818, 0.862,
        0.902, 0.938, 0.968, 0.988, 1.000,
    ]
    for f in face_fracs:
        z_list.append(lerp(chin_z, crown_z, f))

    n_u = 60
    angles = [2.0 * math.pi * j / n_u for j in range(n_u)]

    eye_frac = (eye_z - chin_z) / head_h
    mouth_frac = 0.252
    nose_tip_frac = 0.408
    brow_frac = 0.625
    neck_r = 0.046 if fem else 0.056

    bm_head = bmesh.new()
    uv_layer = bm_head.loops.layers.uv.verify()
    vrings = []

    for z in z_list:
        ring = []
        f = (z - chin_z) / head_h

        for a in angles:
            ang = ((a + math.pi) % (2.0 * math.pi)) - math.pi
            abs_a = abs(ang)
            sa, ca = math.sin(ang), math.cos(ang)

            if f < 0.0:
                t_n = clamp((z - neck_bot) / max(1e-5, chin_z - neck_bot), 0.0, 1.0)
                base_flare = 1.0 + 0.16 * (1.0 - t_n) ** 2
                ny_off = yc + 0.022 - 0.010 * t_n
                nrx = neck_r * base_flare
                nry = neck_r * 1.04 * base_flare
                scm = 0.0020 * gauss(abs_a, 0.60, 0.26) * math.sin(t_n * math.pi)
                throat = (0.0028 if not fem else 0.0) * gauss(abs_a, 0.0, 0.22) * gauss(t_n, 0.56, 0.18)
                # Seamless continuous transition into jaw/chin at top of neck (clean sculpted submental shadow!)
                t_tap = 1.0 - 0.14 * smoothstep(0.30, 0.85, t_n)
                px_n = sa * (nrx * t_tap + scm)
                py_n = ny_off - ca * (nry * t_tap + throat)
                if t_n > 0.78:
                    sub_t = smoothstep(0.78, 1.0, t_n)
                    cx0, cy0 = eval_cranium_xy(spec, 0.005, ang)
                    blend_f = (sub_t ** 1.35) * (0.88 if ca > -0.15 else 0.42)
                    px_n = lerp(px_n, cx0, blend_f)
                    py_n = lerp(py_n, cy0, blend_f)
                ring.append(bm_head.verts.new((px_n, py_n, z)))
                continue

            if f >= 0.999:
                ring.append(bm_head.verts.new((0.0, yc + 0.006, crown_z)))
                continue

            # Start from exact analytical skull envelope
            bx, by = eval_cranium_xy(spec, f, ang)

            # Facial anatomical planes (cheekbones, jaw corner, chin, brow, orbits, nose, mouth barrel)
            cheek = (0.0062 if fem else 0.0052) * gauss2(abs_a, f, 0.60, 0.44, 0.25, 0.092)
            cheek_hollow = (-0.0036 if fem else -0.0028) * gauss2(abs_a, f, 0.70, 0.28, 0.24, 0.085)
            jaw_corner = (0.0055 if not fem else 0.0016) * gauss2(abs_a, f, 0.96, 0.21, 0.25, 0.085)

            front_mask = smoothstep(-0.10, 0.35, ca)
            chin_proj = (0.0072 if not fem else 0.0046) * gauss2(abs_a, f, 0.0, 0.075, 0.24, 0.052)
            mentolabial = -0.0048 * gauss2(abs_a, f, 0.0, 0.165, 0.22, 0.032)

            brow_amp = 0.0065 if not fem else 0.0036
            brow = brow_amp * gauss2(abs_a, f, 0.25, brow_frac, 0.28, 0.036)
            brow += (brow_amp * 0.60) * gauss2(abs_a, f, 0.0, brow_frac - 0.012, 0.15, 0.030)

            orbit = (-0.0128 if not fem else -0.0110) * gauss2(abs_a, f, 0.38, eye_frac + 0.008, 0.175, 0.068)

            # Crisp Sculpted Nose (high bridge, defined tip, clear underside & alae!)
            nose_w = 0.082 if fem else 0.098
            nose_proj = 0.0255 if fem else 0.0285
            if nose_tip_frac - 0.052 < f < brow_frac:
                if f >= nose_tip_frac:
                    nt = clamp((brow_frac - f) / max(1e-5, brow_frac - nose_tip_frac), 0.0, 1.0)
                    bridge_prof = nt ** 0.68
                else:
                    ut = clamp((f - (nose_tip_frac - 0.048)) / 0.048, 0.0, 1.0)
                    bridge_prof = smoothstep(0.0, 1.0, ut)
                w_scale = 0.72 + 0.32 * (1.0 - max(0.0, (f - nose_tip_frac) / 0.22))
                nose_ridge = nose_proj * bridge_prof * gauss(abs_a, 0.0, nose_w * w_scale)
                nose_tip = (0.0052 if fem else 0.0064) * gauss2(abs_a, f, 0.0, nose_tip_frac + 0.004, 0.095, 0.024)
                alae = (0.0076 if fem else 0.0094) * gauss2(abs_a, f, 0.155, nose_tip_frac - 0.006, 0.072, 0.024)
                nostril = -0.0038 * gauss2(abs_a, f, 0.105, nose_tip_frac - 0.028, 0.048, 0.012)
                nose = nose_ridge + nose_tip + alae + nostril
            else:
                nose = 0.0

            philtrum = -0.0022 * gauss2(abs_a, f, 0.0, 0.328, 0.055, 0.030)
            muzzle = 0.0052 * gauss2(abs_a, f, 0.0, mouth_frac, 0.32, 0.105)
            # Subtle mouth recess bed where the sculpted 3D lips sit seamlessly!
            mouth_bed = -0.0022 * gauss2(abs_a, f, 0.0, mouth_frac, 0.24, 0.022)

            px = bx + sa * (cheek + cheek_hollow + jaw_corner)
            py = by - ca * front_mask * (chin_proj + mentolabial + brow + orbit + nose + philtrum + muzzle + mouth_bed)
            ring.append(bm_head.verts.new((px, py, z)))

        vrings.append(ring)

    # Connect rings (ALL face mesh gets Skin slot 0 — NO pixelated lip quads!)
    for i in range(len(vrings) - 1):
        r0, r1 = vrings[i], vrings[i + 1]
        v0 = i / max(1, len(vrings) - 1)
        v1 = (i + 1) / max(1, len(vrings) - 1)
        for j in range(n_u):
            jn = (j + 1) % n_u
            if i == len(vrings) - 2:
                try:
                    f = bm_head.faces.new((r0[j], r1[0], r0[jn]))
                    f.smooth = True
                    f.material_index = 0
                except ValueError:
                    pass
                continue
            try:
                f = bm_head.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
                f.smooth = True
                f.material_index = 0
                u0, u1 = j / n_u, (j + 1) / n_u
                for lp, uv in zip(f.loops, [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass

    # Cap bottom of neck
    center_bot = sum((v.co for v in vrings[0]), Vector((0, 0, 0))) / n_u
    vc_bot = bm_head.verts.new(center_bot)
    for j in range(n_u):
        jn = (j + 1) % n_u
        try:
            f = bm_head.faces.new((vc_bot, vrings[0][jn], vrings[0][j]))
            f.smooth = True
            f.material_index = 0
        except ValueError:
            pass

    # --- Sculpted Smooth 3D Anatomical Lips (Material Slot 1: Lips) ---
    # Upper lip (with real Cupid's bow M-arch) + Fuller lower lip + crisp corner taper!
    mouth_z = chin_z + head_h * mouth_frac
    lip_hw = 0.0235 if fem else 0.0265
    # Measure face surface depth at mouth front accurately
    _, mouth_y_surf = eval_cranium_xy(spec, mouth_frac, 0.0)
    mouth_y_front = mouth_y_surf - 0.0040

    up_lip_pts, up_lip_rs = [], []
    lo_lip_pts, lo_lip_rs = [], []
    n_lp = 15
    for k in range(n_lp):
        s = lerp(-1.0, 1.0, k / (n_lp - 1))  # -1 right corner .. +1 left corner
        ab = abs(s)
        lx = s * lip_hw
        # Wrap gently back along curved mouth barrel
        ly = mouth_y_front + 0.0115 * (ab ** 2)
        # Subtle calm confident smile lift at corners
        corner_lift = 0.0020 * (ab ** 2.2)
        taper = math.sqrt(max(0.05, 1.0 - ab * ab))
        # Cupid's bow peak at s = +/- 0.28, slight dip at center s = 0
        cupid = 0.0020 * gauss(ab, 0.28, 0.22) - 0.0010 * gauss(ab, 0.0, 0.18)
        up_z = mouth_z + 0.0028 * taper + cupid + corner_lift
        lo_z = mouth_z - 0.0034 * taper + corner_lift * 0.75

        u_rx = (0.0048 if fem else 0.0040) * (0.28 + 0.72 * taper)
        u_ry = (0.0046 if fem else 0.0038) * (0.25 + 0.75 * taper)
        l_rx = (0.0056 if fem else 0.0045) * (0.25 + 0.75 * taper)
        l_ry = (0.0052 if fem else 0.0042) * (0.22 + 0.78 * taper)

        up_lip_pts.append((lx, ly - 0.0014 * taper, up_z))
        up_lip_rs.append((u_rx, u_ry))
        lo_lip_pts.append((lx, ly - 0.0012 * taper, lo_z))
        lo_lip_rs.append((l_rx, l_ry))

    bm_ulip = make_tube_bmesh(up_lip_pts, up_lip_rs, segs=12)
    bm_llip = make_tube_bmesh(lo_lip_pts, lo_lip_rs, segs=12)
    merge_bmesh_into(bm_head, bm_ulip, mat_index=1)
    merge_bmesh_into(bm_head, bm_llip, mat_index=1)
    bm_ulip.free()
    bm_llip.free()

    # --- Sculpted Crescent Ears tucked naturally closer to skull ---
    ear_z_mid = eye_z - 0.016
    ear_h = 0.052 if not fem else 0.045
    ear_x = rx0 * 0.94
    ear_y = yc + 0.015
    for side in (-1.0, 1.0):
        # Outer C-shaped helix tube + smooth inner shell
        helix_pts = []
        helix_rs = []
        for k in range(11):
            t = k / 10.0  # 0 = lower earlobe -> 0.5 = back helix -> 1 = top root
            ang_e = lerp(-math.pi * 0.58, math.pi * 0.62, t)
            ez = ear_z_mid + math.sin(ang_e) * (ear_h * 0.50)
            ey = ear_y + 0.008 + math.cos(ang_e) * 0.017
            ex = side * (ear_x + (0.010 if not fem else 0.0085) * (0.4 + 0.6 * math.sin(t * math.pi)))
            helix_pts.append((ex, ey, ez))
            helix_rs.append(0.0052 if t < 0.25 else 0.0042)
        bm_hx = make_tube_bmesh(helix_pts, helix_rs, segs=8)
        bm_eb = create_sphere_bmesh(
            0.016, scale=(0.42, 0.85, 1.38),
            loc=(side * (ear_x + 0.003), ear_y + 0.006, ear_z_mid),
            rot=(0.0, 0.0, side * -0.25),
            u_segs=12, v_segs=10,
        )
        merge_bmesh_into(bm_head, bm_hx, mat_index=0)
        merge_bmesh_into(bm_head, bm_eb, mat_index=0)
        bm_hx.free()
        bm_eb.free()

    # --- Sculpted Deep-Set Eyes (EyeWhite=2, EyeIris=3, EyePupil=4, Eyelash=5) + Brows (Hair=6) ---
    eye_r = 0.0124 if fem else 0.0122
    eye_x_pos = spec["eye_x"]
    eye_y_pos = spec["eye_y"]
    eye_z_pos = eye_z + 0.001

    for side in (-1.0, 1.0):
        ex = side * eye_x_pos
        # Eyeball sclera
        bm_ball = create_sphere_bmesh(
            eye_r, scale=(1.0, 0.88, 1.0), loc=(ex, eye_y_pos + 0.003, eye_z_pos), u_segs=18, v_segs=12
        )
        merge_bmesh_into(bm_head, bm_ball, mat_index=2)
        bm_ball.free()

        # Iris curved disc (UV-mapped [0..1] for radial iris texture)
        iris_r = eye_r * (0.56 if fem else 0.52)
        iris_rings = []
        for frac in (0.04, 0.42, 0.76, 1.0):
            r_cur = iris_r * frac
            y_cur = eye_y_pos + 0.003 - math.sqrt(max(0.0, (eye_r * 0.90) ** 2 - r_cur ** 2)) - 0.0006
            iris_rings.append([
                (ex + math.cos(2.0 * math.pi * k / 18.0) * r_cur, y_cur, eye_z_pos + math.sin(2.0 * math.pi * k / 18.0) * r_cur)
                for k in range(18)
            ])
        bm_iris = make_loft_bmesh(iris_rings, cap_start=True, cap_end=False)
        uv_i = bm_iris.loops.layers.uv.verify()
        for f in bm_iris.faces:
            for lp in f.loops:
                lp[uv_i].uv = ((lp.vert.co.x - ex) / (iris_r * 2.0) + 0.5, (lp.vert.co.z - eye_z_pos) / (iris_r * 2.0) + 0.5)
        merge_bmesh_into(bm_head, bm_iris, mat_index=3)
        bm_iris.free()

        # Crisp dark 3D pupil disc centered on iris (ensures soulful eyes in BOTH Blender and Three.js!)
        pup_r = iris_r * 0.44
        bm_pup = create_sphere_bmesh(
            pup_r, scale=(1.0, 0.35, 1.0),
            loc=(ex, eye_y_pos + 0.003 - eye_r * 0.90 - 0.0009, eye_z_pos),
            u_segs=14, v_segs=8,
        )
        merge_bmesh_into(bm_head, bm_pup, mat_index=4)
        bm_pup.free()

        # Relaxed, confident 1962 eyelids (upper lid rests cleanly across top ~18% of iris!)
        lid_w = eye_r * 1.24
        up_pts, lo_pts, lash_pts = [], [], []
        for k in range(11):
            t = k / 10.0  # 0 = inner canthus, 1 = outer corner
            lx = ex + side * lerp(-lid_w * 0.90, lid_w * 1.02, t)
            arch = math.sin(t * math.pi)
            # Calm, poised aperture (not wide-eyed startled!)
            up_z = eye_z_pos + eye_r * (0.04 + (0.48 if fem else 0.40) * arch) + (0.0014 if fem else 0.0) * t
            lo_z = eye_z_pos - eye_r * (0.12 + (0.36 if fem else 0.33) * arch)
            dx_rel = (lx - ex) / (eye_r * 1.25)
            curve_y = eye_y_pos - eye_r * 0.86 + 0.0056 * (dx_rel * dx_rel)
            up_pts.append((lx, curve_y + 0.0008, up_z + 0.0024))
            lo_pts.append((lx, curve_y + 0.0014, lo_z - 0.0015))
            wing_x = lx + (side * 0.0024 if (fem and k == 10) else 0.0)
            wing_z = up_z + (0.0016 if (fem and k == 10) else 0.0)
            lash_pts.append((wing_x, curve_y - 0.0006, wing_z + 0.0002))

        bm_ulid = make_tube_bmesh(up_pts, [0.0020, 0.0032, 0.0040, 0.0044, 0.0045, 0.0045, 0.0043, 0.0040, 0.0034, 0.0028, 0.0018], segs=8)
        bm_llid = make_tube_bmesh(lo_pts, [0.0016, 0.0024, 0.0028, 0.0030, 0.0030, 0.0030, 0.0028, 0.0026, 0.0022, 0.0018, 0.0014], segs=8)
        lr = 0.0017 if fem else 0.0012
        bm_lash = make_tube_bmesh(lash_pts, [lr * 0.5, lr * 0.8, lr * 1.0, lr * 1.15, lr * 1.2, lr * 1.2, lr * 1.15, lr * 1.1, lr * 1.05, lr * 1.0, lr * (0.9 if fem else 0.5)], segs=7)

        merge_bmesh_into(bm_head, bm_ulid, mat_index=0)
        merge_bmesh_into(bm_head, bm_llid, mat_index=0)
        merge_bmesh_into(bm_head, bm_lash, mat_index=5)
        bm_ulid.free()
        bm_llid.free()
        bm_lash.free()

        # Sculpted Expressive 1962 Eyebrows (slot 6: Hair)
        brow_pts, brow_rs = [], []
        for k in range(9):
            t = k / 8.0
            bx = side * lerp(0.012 if fem else 0.011, 0.054 if fem else 0.058, t)
            if fem:
                bz = eye_z_pos + 0.0165 + 0.0064 * math.sin((t ** 0.78) * math.pi * 0.90) - 0.0018 * t
                br = (0.0024 * (1.0 - 0.58 * t) + 0.0007, 0.0015)
            else:
                bz = eye_z_pos + 0.0145 + 0.0028 * math.sin(t * math.pi * 0.82) + 0.0008 * t
                br = (0.0038 * (1.0 - 0.36 * t) + 0.0011, 0.0022)
            by = yc - ry0 * (0.96 - 0.25 * (t ** 1.65)) - (0.0046 if not fem else 0.0030)
            brow_pts.append((bx, by, bz))
            brow_rs.append(br)
        bm_br = make_tube_bmesh(brow_pts, brow_rs, segs=8)
        merge_bmesh_into(bm_head, bm_br, mat_index=6)
        bm_br.free()

    bmesh.ops.recalc_face_normals(bm_head, faces=list(bm_head.faces))
    head_mesh = bpy.data.meshes.new("HeadMesh")
    bm_head.to_mesh(head_mesh)
    bm_head.free()
    head_mesh.polygons.foreach_set("use_smooth", [True] * len(head_mesh.polygons))
    head_mesh.update()

    head_obj = bpy.data.objects.new("HeadAndFace", head_mesh)
    for m_key in ("Skin", "Lips", "EyeWhite", "EyeIris", "EyePupil", "Eyelash", "Hair"):
        head_obj.data.materials.append(mats[m_key])
    bpy.context.scene.collection.objects.link(head_obj)
    return head_obj


# ---------------------------------------------------------------------------
# 2. Tailored 1962 Coat, Seamless Shoulders, Lapels, Shirt, Tie & Belt
# ---------------------------------------------------------------------------

def build_tailored_torso_and_coat(spec, mats):
    fem = spec["is_female"]
    bm = bmesh.new()
    # Slots: 0: CoatFabric, 1: CoatTrim, 2: ShirtFabric, 3: TieSilk,
    #        4: BeltLeather, 5: Brass, 6: HornButton, 7: TrousersFabric

    hem_z = spec["coat_hem_z"]
    waist_z = spec["waist_z"]
    chest_z = spec["chest_z"]
    sh_z = spec["sh_z"]
    neck_z = spec["neck_base_z"]

    if not fem:
        stations = [
            (hem_z,             0.210, 0.152, 0.156, 0.008, 0.0060),
            (hem_z + 0.08,      0.200, 0.145, 0.149, 0.007, 0.0050),
            (hem_z + 0.17,      0.190, 0.139, 0.142, 0.006, 0.0036),
            (spec["pelvis_z"],  0.180, 0.134, 0.136, 0.005, 0.0022),
            (waist_z - 0.04,    0.164, 0.125, 0.126, 0.004, 0.0010),
            (waist_z,           0.156, 0.121, 0.120, 0.004, 0.0004),
            (waist_z + 0.055,   0.168, 0.130, 0.126, 0.004, 0.0004),
            (chest_z - 0.04,    0.194, 0.142, 0.134, 0.005, 0.0004),
            (chest_z + 0.04,    0.212, 0.144, 0.136, 0.006, 0.0003),
            (sh_z - 0.045,      0.224, 0.132, 0.128, 0.008, 0.0002),
            (sh_z + 0.008,      0.216, 0.110, 0.112, 0.009, 0.0000),  # broad smooth tailored shoulder ridge!
            (sh_z + 0.036,      0.162, 0.092, 0.094, 0.010, 0.0000),
            (neck_z - 0.004,    0.098, 0.078, 0.078, 0.011, 0.0000),
            (neck_z + 0.016,    0.072, 0.068, 0.068, 0.011, 0.0000),
        ]
    else:
        stations = [
            (hem_z,             0.242, 0.200, 0.205, 0.008, 0.0105),
            (hem_z + 0.09,      0.220, 0.182, 0.186, 0.008, 0.0085),
            (hem_z + 0.19,      0.195, 0.160, 0.164, 0.007, 0.0060),
            (spec["pelvis_z"],  0.172, 0.142, 0.148, 0.007, 0.0032),
            (waist_z - 0.045,   0.138, 0.112, 0.116, 0.006, 0.0010),
            (waist_z,           0.124, 0.100, 0.102, 0.005, 0.0004),
            (waist_z + 0.055,   0.142, 0.114, 0.108, 0.005, 0.0004),
            (chest_z - 0.015,   0.162, 0.134, 0.114, 0.004, 0.0003),
            (chest_z + 0.045,   0.170, 0.130, 0.116, 0.005, 0.0003),
            (sh_z - 0.040,      0.178, 0.110, 0.110, 0.007, 0.0002),
            (sh_z + 0.006,      0.170, 0.092, 0.094, 0.008, 0.0000),
            (sh_z + 0.032,      0.128, 0.078, 0.080, 0.009, 0.0000),
            (neck_z - 0.004,    0.084, 0.066, 0.068, 0.010, 0.0000),
            (neck_z + 0.014,    0.060, 0.056, 0.056, 0.010, 0.0000),
        ]

    n_seg = 42
    coat_rings = []
    for (z, rx, ry_f, ry_b, y_off, pleat) in stations:
        ring = []
        for k in range(n_seg):
            a = 2.0 * math.pi * k / n_seg
            sa, ca = math.sin(a), math.cos(a)
            ang = ((a + math.pi) % (2.0 * math.pi)) - math.pi
            abs_a = abs(ang)

            ry = ry_f if ca >= 0.0 else ry_b
            bust = 0.0
            if fem and abs(z - (chest_z + 0.005)) < 0.095 and ca > 0.2:
                bust = 0.021 * gauss(z, chest_z + 0.005, 0.044) * gauss(abs_a, 0.36, 0.24)
            super_sq = 1.0 + 0.042 * (math.sin(2.0 * a) ** 2) * smoothstep(waist_z, chest_z, z)
            drape = pleat * (math.cos(6.0 * a) + 0.42 * math.cos(10.0 * a))
            placket = 0.0040 * smoothstep(-0.08, 0.04, ang) * gauss(ang, 0.04, 0.14) if (ca > 0.7 and z < chest_z + 0.07) else 0.0
            v_recess = 0.0
            if ca > 0.45 and z > chest_z + 0.03:
                vt = smoothstep(chest_z + 0.03, neck_z, z)
                v_recess = -0.014 * vt * gauss(abs_a, 0.0, 0.11 + 0.32 * vt)

            px = sa * (rx * super_sq + drape)
            py = y_off - ca * (ry * super_sq + drape + bust + placket + v_recess)
            ring.append((px, py, z))
        coat_rings.append(ring)

    bm_coat = make_loft_bmesh(coat_rings, cap_start=True, cap_end=True, uv_u_scale=2.0, uv_v_scale=2.5)
    merge_bmesh_into(bm, bm_coat, mat_index=0)
    bm_coat.free()

    # Female dark wool pencil skirt hem peeking below A-line coat
    if fem:
        sk_rings = [
            [(math.sin(2.0 * math.pi * k / 28) * srx, 0.007 - math.cos(2.0 * math.pi * k / 28) * sry, sz) for k in range(28)]
            for (sz, srx, sry) in ((hem_z - 0.042, 0.152, 0.125), (hem_z + 0.01, 0.158, 0.130), (hem_z + 0.08, 0.162, 0.134))
        ]
        bm_sk = make_loft_bmesh(sk_rings, cap_start=True, cap_end=True)
        merge_bmesh_into(bm, bm_sk, mat_index=7)
        bm_sk.free()

    # Tailored turned coat collar hugging neck back & sides cleanly
    collar_pts = []
    for k in range(23):
        a = lerp(0.46, 2.0 * math.pi - 0.46, k / 22.0)
        r_cx = 0.068 if fem else 0.080
        r_cy = 0.064 if fem else 0.076
        collar_pts.append((math.sin(a) * r_cx, 0.012 - math.cos(a) * r_cy, neck_z + 0.016))
    bm_col = make_tube_bmesh(collar_pts, (0.019 if not fem else 0.016, 0.012), segs=10)
    merge_bmesh_into(bm, bm_col, mat_index=0)
    bm_col.free()

    # Sleek Sculpted Peaked / Notched Coat Lapels sitting flush on chest
    for side in (-1.0, 1.0):
        if not fem:
            lap_pts = [
                (side * 0.032, -0.144, chest_z + 0.015),
                (side * 0.066, -0.149, chest_z + 0.075),
                (side * 0.084, -0.138, chest_z + 0.140),
                (side * 0.068, -0.106, neck_z - 0.012),
                (side * 0.052, -0.068, neck_z + 0.014),
            ]
            lap_w = [0.034, 0.060, 0.072, 0.050, 0.032]
            lap_th = [0.008, 0.011, 0.011, 0.010, 0.009]
        else:
            lap_pts = [
                (side * 0.024, -0.138, chest_z + 0.002),
                (side * 0.054, -0.143, chest_z + 0.060),
                (side * 0.070, -0.128, chest_z + 0.120),
                (side * 0.056, -0.096, neck_z - 0.010),
                (side * 0.044, -0.062, neck_z + 0.010),
            ]
            lap_w = [0.030, 0.054, 0.064, 0.046, 0.030]
            lap_th = [0.007, 0.010, 0.010, 0.009, 0.008]
        bm_lap = make_ribbon_bmesh(lap_pts, lap_w, lap_th, segs_w=5)
        merge_bmesh_into(bm, bm_lap, mat_index=0)
        bm_lap.free()

        # Subtle tailored shoulder epaulets (male)
        if not fem:
            ep_pts = [
                (side * 0.092, 0.005, neck_z - 0.014),
                (side * 0.144, 0.007, sh_z + 0.036),
                (side * 0.190, 0.009, sh_z + 0.024),
            ]
            bm_ep = make_ribbon_bmesh(ep_pts, [0.028, 0.033, 0.035], [0.006, 0.007, 0.007], segs_w=4, normal_hint=(0.0, 0.0, 1.0))
            merge_bmesh_into(bm, bm_ep, mat_index=0)
            bm_ep.free()
            bm_eb = create_sphere_bmesh(0.0065, scale=(1, 1, 0.50), loc=(side * 0.100, 0.004, neck_z - 0.010), u_segs=10, v_segs=6)
            merge_bmesh_into(bm, bm_eb, mat_index=6)
            bm_eb.free()

        # Slanted welt hip pocket flaps
        pz = spec["pelvis_z"] - 0.025
        px_p = side * (0.112 if not fem else 0.104)
        py_p = -(0.124 if not fem else 0.128)
        bm_pk = create_box_bmesh(
            (0.086 if not fem else 0.074, 0.015, 0.024),
            loc=(px_p, py_p, pz),
            rot=(0.08, side * -0.18, side * 0.36),
            bevel=0.005,
        )
        merge_bmesh_into(bm, bm_pk, mat_index=1)
        bm_pk.free()

    # Crisp Dress Shirt / Silk Blouse V-neck tucked cleanly INSIDE coat opening
    shirt_y = -(0.120 if not fem else 0.114)
    shirt_pts = [
        (0.0, shirt_y - 0.006, chest_z + 0.032),
        (0.0, shirt_y + 0.010, chest_z + 0.115),
        (0.0, -0.066 if not fem else -0.056, neck_z + 0.006),
    ]
    bm_shirt = make_ribbon_bmesh(
        shirt_pts,
        [0.052, 0.084, 0.088] if not fem else [0.044, 0.072, 0.074],
        [0.012, 0.014, 0.014],
        segs_w=5,
    )
    merge_bmesh_into(bm, bm_shirt, mat_index=2)
    bm_shirt.free()

    for side in (-1.0, 1.0):
        bm_cw = create_box_bmesh(
            (0.034, 0.014, 0.036),
            loc=(side * (0.025 if not fem else 0.021), -(0.066 if not fem else 0.056), neck_z + 0.018),
            rot=(0.18, side * 0.14, side * 0.42),
            bevel=0.004,
        )
        merge_bmesh_into(bm, bm_cw, mat_index=2)
        bm_cw.free()

    # Male 1962 crimson silk necktie tucked cleanly above coat button line (ZERO lower poke-through!)
    if not fem:
        bm_knot = create_sphere_bmesh(0.015, scale=(0.95, 0.68, 1.15), loc=(0.0, -0.076, neck_z + 0.005), u_segs=12, v_segs=8)
        merge_bmesh_into(bm, bm_knot, mat_index=3)
        bm_knot.free()
        tie_pts = [
            (0.0, -0.079, neck_z - 0.004),
            (0.0, -0.106, chest_z + 0.125),
            (0.0, -0.130, chest_z + 0.058),
            (0.0, -0.132, chest_z + 0.028),
        ]
        bm_tie = make_ribbon_bmesh(tie_pts, [0.019, 0.026, 0.030, 0.024], [0.007, 0.008, 0.007, 0.006], segs_w=4)
        merge_bmesh_into(bm, bm_tie, mat_index=3)
        bm_tie.free()

    # Waist belt + brushed brass buckle
    belt_rx = spec["coat_waist_rx"] + 0.006
    belt_ry = spec["coat_waist_ry"] + 0.006
    belt_h = 0.042 if not fem else 0.036
    belt_rings = []
    for dz in (-belt_h * 0.5, 0.0, belt_h * 0.5):
        out = 0.0035 if dz == 0.0 else 0.0
        belt_rings.append([
            (math.sin(2.0 * math.pi * k / 36) * (belt_rx + out), 0.004 - math.cos(2.0 * math.pi * k / 36) * (belt_ry + out), waist_z + dz)
            for k in range(36)
        ])
    bm_belt = make_loft_bmesh(belt_rings, cap_start=False, cap_end=False)
    merge_bmesh_into(bm, bm_belt, mat_index=4)
    bm_belt.free()

    buck_y = 0.004 - belt_ry - 0.006
    bm_buck = create_box_bmesh((0.060 if not fem else 0.050, 0.013, belt_h + 0.011), loc=(0.0, buck_y, waist_z), bevel=0.004)
    bm_buck_in = create_box_bmesh((0.040 if not fem else 0.032, 0.015, belt_h - 0.006), loc=(0.0, buck_y + 0.001, waist_z), bevel=0.002)
    bm_prong = create_cylinder_bmesh(0.0028, 0.0028, belt_h + 0.004, loc=(0.004, buck_y - 0.0055, waist_z), segs=8)
    merge_bmesh_into(bm, bm_buck, mat_index=5)
    merge_bmesh_into(bm, bm_buck_in, mat_index=4)
    merge_bmesh_into(bm, bm_prong, mat_index=5)
    bm_buck.free()
    bm_buck_in.free()
    bm_prong.free()

    # Double-breasted horn buttons
    btn_rows = (waist_z + 0.082, waist_z + 0.160, waist_z - 0.075) if not fem else (waist_z + 0.072, waist_z + 0.140, waist_z - 0.068)
    for bz in btn_rows:
        if bz > waist_z:
            t_b = clamp((bz - waist_z) / (chest_z - waist_z), 0.0, 1.0)
            by = 0.004 - lerp(spec["coat_waist_ry"], spec["coat_chest_ry"], t_b) - (0.008 if fem else 0.005)
        else:
            by = 0.005 - lerp(spec["coat_waist_ry"], spec["coat_hem_ry"], 0.25) - 0.002
        for side in (-1.0, 1.0):
            bx = side * (0.050 if not fem else 0.040)
            bm_btn = create_cylinder_bmesh(
                0.010 if not fem else 0.009,
                0.010 if not fem else 0.009,
                0.006,
                loc=(bx, by, bz),
                rot=(math.pi * 0.5, 0.0, side * -0.18),
                segs=14,
                bevel=0.002,
            )
            merge_bmesh_into(bm, bm_btn, mat_index=6)
            bm_btn.free()

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new("TorsoCoatMesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()

    obj = bpy.data.objects.new("TorsoAndCoat", mesh)
    for m_key in ("CoatFabric", "CoatTrim", "ShirtFabric", "TieSilk", "BeltLeather", "Brass", "HornButton", "TrousersFabric"):
        obj.data.materials.append(mats[m_key])
    bpy.context.scene.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 3. Seamless Tailored Sleeves, Rounded Shoulder Cap & Articulated Hands
# ---------------------------------------------------------------------------

def build_arm_and_hand(spec, mats, side):
    fem = spec["is_female"]
    tag = "L" if side > 0 else "R"
    bm = bmesh.new()
    # Slots: 0: CoatFabric, 1: CoatTrim, 2: ShirtFabric, 3: Skin, 4: HornButton

    p_sh = Vector((side * spec["sh_x"], spec["sh_y"], spec["sh_z"]))
    p_el = Vector((side * spec["elbow_x"], spec["elbow_y"], spec["elbow_z"]))
    p_wr = Vector((side * spec["wrist_x"], spec["wrist_y"], spec["wrist_z"]))
    p_tip = Vector((side * spec["hand_tip_x"], spec["hand_tip_y"], spec["hand_tip_z"]))

    f_dir = (p_wr - p_el).normalized()
    h_dir = (p_tip - p_wr).normalized()

    cuff_back = 0.036 if (side > 0) else 0.018
    if fem:
        cuff_back = 0.044 if (side > 0) else 0.032
    p_cuff_end = p_wr - f_dir * cuff_back

    # Seamless tailored deltoid shoulder transition tucked cleanly under the Savile Row coat shoulder slope!
    r_sh = spec["sleeve_r_sh"]
    r_el = spec["sleeve_r_el"]
    r_wr = spec["sleeve_r_wr"]

    bm_deltoid = create_sphere_bmesh(
        r_sh * 0.96,
        scale=(0.86, 0.96, 0.88),
        loc=(p_sh.x - side * 0.020, p_sh.y, p_sh.z - 0.020),
        u_segs=18,
        v_segs=12,
    )
    merge_bmesh_into(bm, bm_deltoid, mat_index=0)
    bm_deltoid.free()

    # Smooth sleeve starting deep inside shoulder socket and tapering smoothly down to cuff
    p_sh_deep = p_sh + Vector((-side * 0.072, 0.0, -0.016))
    p_sh_mid = p_sh + Vector((-side * 0.024, 0.0, -0.016))
    sleeve_pts = [
        p_sh_deep,
        p_sh_mid,
        p_sh + Vector((side * 0.004, 0.0, -0.022)),
        p_sh.lerp(p_el, 0.34),
        p_sh.lerp(p_el, 0.70),
        p_el,
        p_el.lerp(p_cuff_end, 0.42),
        p_el.lerp(p_cuff_end, 0.80),
        p_cuff_end,
    ]
    sleeve_rs = [
        (r_sh * 0.84, r_sh * 0.84),
        (r_sh * 0.94, r_sh * 0.92),
        (r_sh * 0.96, r_sh * 0.93),
        (r_sh * 0.90, r_sh * 0.88),
        (r_el * 1.02, r_el * 0.98),
        (r_el * 0.98, r_el * 0.94),
        (lerp(r_el, r_wr, 0.45), lerp(r_el, r_wr, 0.45) * 0.96),
        (r_wr * 1.03, r_wr * 0.97),
        (r_wr * (1.09 if fem else 1.02), r_wr * (1.05 if fem else 0.98)),
    ]
    bm_slv = make_tube_bmesh(sleeve_pts, sleeve_rs, segs=18, cap_start=True, cap_end=True, uv_v_scale=2.2)
    merge_bmesh_into(bm, bm_slv, mat_index=0)
    bm_slv.free()

    # Turned coat sleeve cuff
    cuff_pts = [p_cuff_end - f_dir * 0.032, p_cuff_end - f_dir * 0.016, p_cuff_end + f_dir * 0.002]
    cuff_r = r_wr * (1.15 if fem else 1.08)
    bm_cuff = make_tube_bmesh(cuff_pts, [(cuff_r, cuff_r * 0.96)] * 3, segs=18)
    merge_bmesh_into(bm, bm_cuff, mat_index=1)
    bm_cuff.free()

    if not fem:
        sh_end = p_cuff_end + f_dir * (0.011 if side > 0 else 0.017)
        bm_shc = make_tube_bmesh([p_cuff_end - f_dir * 0.010, sh_end], [(r_wr * 0.86, r_wr * 0.80)] * 2, segs=16)
        merge_bmesh_into(bm, bm_shc, mat_index=2)
        bm_shc.free()

    wr_r = 0.025 if fem else 0.031
    bm_wr = make_tube_bmesh(
        [p_cuff_end - f_dir * 0.015, p_wr - f_dir * 0.006, p_wr + h_dir * 0.018],
        [(wr_r * 1.05, wr_r * 0.88), (wr_r, wr_r * 0.80), (wr_r * 1.06, wr_r * 0.72)],
        segs=16,
    )
    merge_bmesh_into(bm, bm_wr, mat_index=3)
    bm_wr.free()

    # Sculpted Hand (palm + thumb + 4 graduated curled fingers)
    hs = spec["hand_scale"]
    z_h = h_dir.normalized()
    y_h = Vector((side, 0.0, 0.0))
    x_h = y_h.cross(z_h).normalized()
    if x_h.y > 0:
        x_h = -x_h
    y_h = z_h.cross(x_h).normalized()
    if y_h.x * side < 0:
        y_h = -y_h

    def hand_pt(u_fwd, v_out, w_len):
        return p_wr + x_h * (u_fwd * hs) + y_h * (v_out * hs) + z_h * (w_len * hs)

    palm_rings = []
    for (wl, rw, rt) in ((0.008, 0.029, 0.015), (0.032, 0.036, 0.016), (0.058, 0.039, 0.015), (0.082, 0.038, 0.013)):
        palm_rings.append([
            hand_pt(math.cos(2.0 * math.pi * k / 14) * rw, math.sin(2.0 * math.pi * k / 14) * rt + 0.002 * (math.cos(2.0 * math.pi * k / 14) ** 2), wl)
            for k in range(14)
        ])
    bm_palm = make_loft_bmesh(palm_rings, cap_start=True, cap_end=True)
    merge_bmesh_into(bm, bm_palm, mat_index=3)
    bm_palm.free()

    thumb_pts = [
        hand_pt(0.026, -0.002, 0.028),
        hand_pt(0.044, -0.010, 0.058),
        hand_pt(0.048, -0.020, 0.086),
        hand_pt(0.042, -0.028, 0.108),
    ]
    bm_th = make_tube_bmesh(thumb_pts, [0.0112 * hs, 0.0098 * hs, 0.0084 * hs, 0.0066 * hs], segs=10)
    merge_bmesh_into(bm, bm_th, mat_index=3)
    bm_th.free()

    for (u_f, f_len, r0, r1) in (
        ( 0.027, 0.072, 0.0080, 0.0055),
        ( 0.009, 0.080, 0.0082, 0.0057),
        (-0.009, 0.074, 0.0076, 0.0053),
        (-0.026, 0.058, 0.0066, 0.0045),
    ):
        f_pts = [
            hand_pt(u_f,  0.000, 0.078),
            hand_pt(u_f, -0.004, 0.078 + f_len * 0.36),
            hand_pt(u_f, -0.015, 0.078 + f_len * 0.72),
            hand_pt(u_f, -0.029, 0.078 + f_len * 1.00),
        ]
        bm_f = make_tube_bmesh(f_pts, [r0 * hs, r0 * 0.90 * hs, r0 * 0.78 * hs, r1 * hs], segs=8)
        merge_bmesh_into(bm, bm_f, mat_index=3)
        bm_f.free()

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(f"ArmHandMesh_{tag}")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()

    obj = bpy.data.objects.new(f"ArmAndHand_{tag}", mesh)
    for m_key in ("CoatFabric", "CoatTrim", "ShirtFabric", "Skin", "HornButton"):
        obj.data.materials.append(mats[m_key])
    bpy.context.scene.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 4. Sculpted Legs & Shoes Grounded Cleanly at Z = 0.000
# ---------------------------------------------------------------------------

def build_leg_and_shoe(spec, mats, side):
    fem = spec["is_female"]
    tag = "L" if side > 0 else "R"
    bm = bmesh.new()

    hx = side * spec["hip_x"]
    fx = side * spec["foot_x"]
    hz = spec["hip_z"]
    kz = spec["knee_z"]
    az = spec["ankle_z"]

    if not fem:
        # Upper thigh rings hidden inside coat taper cleanly inward so trousers never clip through coat skirt on any pose!
        leg_stations = [
            (hz + 0.05,  hx * 0.82,  0.004, 0.068, 0.072),
            (hz - 0.04,  hx * 0.94,  0.002, 0.072, 0.076),
            (lerp(hz, kz, 0.45), lerp(hx, fx, 0.45), -0.002, 0.074, 0.078),
            (kz,         lerp(hx, fx, 0.85), -0.006, 0.070, 0.074),
            (lerp(kz, az, 0.48), fx,         0.002, 0.066, 0.070),
            (az + 0.035, fx,        -0.002, 0.058, 0.062),
            (az - 0.006, fx,        -0.004, 0.056, 0.060),
        ]
        rings = []
        for (z, cx, cy, rx, ry) in leg_stations:
            rings.append([
                (cx + math.sin(2.0 * math.pi * k / 22) * rx, cy - math.cos(2.0 * math.pi * k / 22) * (ry + 0.005 * (abs(math.cos(2.0 * math.pi * k / 22)) ** 6)), z)
                for k in range(22)
            ])
        bm_leg = make_loft_bmesh(rings, cap_start=True, cap_end=True, uv_u_scale=1.2, uv_v_scale=2.5)
        merge_bmesh_into(bm, bm_leg, mat_index=0)
        bm_leg.free()

        shoe_stations = [
            ( 0.070, 0.034, 0.000, 0.068),
            ( 0.042, 0.038, 0.000, 0.078),
            ( 0.005, 0.039, 0.008, 0.082),
            (-0.042, 0.042, 0.004, 0.072),
            (-0.095, 0.044, 0.000, 0.048),
            (-0.142, 0.036, 0.000, 0.035),
            (-0.174, 0.016, 0.004, 0.022),
        ]
        s_rings = []
        for (sy, hw, zb, zt) in shoe_stations:
            mid_z, hz_s = 0.5 * (zb + zt), 0.5 * (zt - zb)
            splay = side * 0.006 * max(0.0, -sy / 0.17)
            s_rings.append([
                (fx + math.cos(2.0 * math.pi * k / 18) * hw + splay, sy, zb if math.sin(2.0 * math.pi * k / 18) < -0.32 else (mid_z + math.sin(2.0 * math.pi * k / 18) * hz_s))
                for k in range(18)
            ])
        bm_shoe = make_loft_bmesh(s_rings, cap_start=True, cap_end=True)
        merge_bmesh_into(bm, bm_shoe, mat_index=1)
        bm_shoe.free()

        bm_heel = create_box_bmesh((0.068, 0.064, 0.018), loc=(fx, 0.038, 0.009), bevel=0.005)
        bm_sole = create_box_bmesh((0.082, 0.142, 0.011), loc=(fx + side * 0.004, -0.092, 0.0055), bevel=0.004)
        merge_bmesh_into(bm, bm_heel, mat_index=2)
        merge_bmesh_into(bm, bm_sole, mat_index=2)
        bm_heel.free()
        bm_sole.free()
    else:
        leg_stations = [
            (hz + 0.04,  hx * 0.82,  0.004, 0.062, 0.066),
            (hz - 0.06,  hx * 0.94,  0.002, 0.064, 0.068),
            (lerp(hz, kz, 0.50), lerp(hx, fx, 0.50), -0.002, 0.058, 0.062),
            (kz + 0.03,  lerp(hx, fx, 0.88), -0.006, 0.050, 0.053),
            (kz - 0.03,  fx,         0.000, 0.046, 0.049),
            (lerp(kz, az, 0.34), fx + side * 0.003, 0.010, 0.053, 0.059),
            (lerp(kz, az, 0.65), fx,         0.006, 0.040, 0.044),
            (az + 0.030, fx,         0.002, 0.030, 0.034),
            (az - 0.018, fx,        -0.006, 0.030, 0.036),
            (0.034,      fx,        -0.044, 0.031, 0.041),
        ]
        rings = [
            [(cx + math.sin(2.0 * math.pi * k / 22) * rx, cy - math.cos(2.0 * math.pi * k / 22) * ry, z) for k in range(22)]
            for (z, cx, cy, rx, ry) in leg_stations
        ]
        bm_leg = make_loft_bmesh(rings, cap_start=True, cap_end=True, uv_u_scale=1.2, uv_v_scale=2.2)
        merge_bmesh_into(bm, bm_leg, mat_index=0)
        bm_leg.free()

        pump_stations = [
            ( 0.048, 0.025, 0.042, 0.088),
            ( 0.020, 0.030, 0.040, 0.068),
            (-0.024, 0.033, 0.024, 0.048),
            (-0.072, 0.036, 0.000, 0.039),
            (-0.118, 0.030, 0.000, 0.031),
            (-0.156, 0.011, 0.003, 0.018),
        ]
        p_rings = []
        for (sy, hw, zb, zt) in pump_stations:
            mid_z, hz_p = 0.5 * (zb + zt), 0.5 * (zt - zb)
            p_rings.append([
                (fx + math.cos(2.0 * math.pi * k / 18) * hw, sy, zb if math.sin(2.0 * math.pi * k / 18) < -0.35 else (mid_z + math.sin(2.0 * math.pi * k / 18) * hz_p))
                for k in range(18)
            ])
        bm_pump = make_loft_bmesh(p_rings, cap_start=True, cap_end=True)
        merge_bmesh_into(bm, bm_pump, mat_index=1)
        bm_pump.free()

        bm_kheel = create_cylinder_bmesh(0.0085, 0.015, 0.044, loc=(fx, 0.034, 0.022), rot=(0.06, 0.0, 0.0), segs=12, bevel=0.0015)
        merge_bmesh_into(bm, bm_kheel, mat_index=2)
        bm_kheel.free()

    # Guarantee exact grounding min_z = 0.0000
    min_z = min(v.co.z for v in bm.verts)
    if min_z < 0.0:
        for v in bm.verts:
            if v.co.z < 0.0:
                v.co.z = 0.0

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(f"LegShoeMesh_{tag}")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()

    obj = bpy.data.objects.new(f"LegAndShoe_{tag}", mesh)
    obj.data.materials.append(mats["Stockings" if fem else "TrousersFabric"])
    obj.data.materials.append(mats["Leather"])
    obj.data.materials.append(mats["CoatTrim"])
    bpy.context.scene.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 5. Sculpted 1962 Cashmere Trench Scarf (Refined Flat Folded Drape + Fringe)
# ---------------------------------------------------------------------------

def build_scarf(spec, mats):
    fem = spec["is_female"]
    neck_z = spec["neck_base_z"]
    chest_z = spec["chest_z"]
    bm = bmesh.new()

    wrap_rx = 0.082 if fem else 0.094
    wrap_ry = 0.078 if fem else 0.090
    for dz, r_mul, ph in ((0.028, 0.98, 0.0), (0.004, 1.05, 0.45)):
        pts, rs = [], []
        for k in range(33):
            a = 2.0 * math.pi * k / 32.0
            dip = -0.015 * max(0.0, math.cos(a))
            wave = 0.0025 * math.sin(4.0 * a + ph)
            pts.append((math.sin(a) * wrap_rx * r_mul, 0.008 - math.cos(a) * wrap_ry * r_mul, neck_z + dz + dip + wave))
            th = (0.014 if fem else 0.017) * (1.0 + 0.14 * math.cos(a))
            rs.append((th * 0.78, th * 1.12))
        bm_w = make_tube_bmesh(pts, rs, segs=12, cap_start=False, cap_end=False)
        merge_bmesh_into(bm, bm_w, mat_index=0)
        bm_w.free()

    # Sculpted flattened Parisian cloth fold crossing over throat (NOT a round ball!)
    knot_y = -(0.096 if fem else 0.110)
    fold_pts = [
        (-0.048 if not fem else -0.042, knot_y + 0.018, neck_z + 0.004),
        (-0.018, knot_y - 0.004, neck_z - 0.014),
        ( 0.022, knot_y - 0.002, neck_z - 0.016),
        ( 0.046 if not fem else 0.040, knot_y + 0.016, neck_z + 0.002),
    ]
    bm_fold = make_ribbon_bmesh(
        fold_pts,
        [0.034, 0.044, 0.042, 0.032] if not fem else [0.028, 0.038, 0.036, 0.028],
        [0.016, 0.020, 0.018, 0.015],
        segs_w=5,
        normal_hint=(0.0, -1.0, 0.2),
    )
    merge_bmesh_into(bm, bm_fold, mat_index=0)
    bm_fold.free()

    # Right draped scarf tail (-X side, longer)
    y_chest = -(spec["coat_chest_ry"] + (0.014 if fem else 0.009))
    r_tail_pts = [
        (-0.010, knot_y - 0.008, neck_z - 0.020),
        (-0.024, y_chest - 0.014, chest_z + 0.105),
        (-0.034, y_chest - 0.020, chest_z + 0.025),
        (-0.040, y_chest - 0.014, chest_z - 0.058),
        (-0.044, y_chest - 0.002, chest_z - 0.132),
    ]
    r_w = [0.056, 0.068, 0.074, 0.072, 0.068] if not fem else [0.048, 0.058, 0.064, 0.062, 0.058]
    bm_rtail = make_ribbon_bmesh(r_tail_pts, r_w, [0.014, 0.013, 0.012, 0.011, 0.009], segs_w=6, curl_fn=lambda f, c: 0.004 * math.sin(c * math.pi) * f)
    merge_bmesh_into(bm, bm_rtail, mat_index=0)
    bm_rtail.free()

    p_end_r = Vector(r_tail_pts[-1])
    bm_rs = create_box_bmesh((r_w[-1] * 0.96, 0.012, 0.014), loc=(p_end_r.x, p_end_r.y - 0.001, p_end_r.z + 0.024), bevel=0.003)
    merge_bmesh_into(bm, bm_rs, mat_index=1)
    bm_rs.free()
    for fi in range(6):
        fx_off = lerp(-r_w[-1] * 0.40, r_w[-1] * 0.40, fi / 5.0)
        bm_fr = create_cylinder_bmesh(0.0020, 0.0026, 0.030, loc=(p_end_r.x + fx_off, p_end_r.y + 0.001, p_end_r.z - 0.015), rot=(0.05, (fi - 2.5) * 0.04, 0.0), segs=6)
        merge_bmesh_into(bm, bm_fr, mat_index=1)
        bm_fr.free()

    # Left draped scarf tail (+X side, shorter & medial of lapel pin)
    l_tail_pts = [
        (0.008, knot_y - 0.002, neck_z - 0.018),
        (0.020, y_chest - 0.006, chest_z + 0.095),
        (0.028, y_chest - 0.010, chest_z + 0.025),
        (0.032, y_chest - 0.004, chest_z - 0.040),
    ]
    l_w = [0.048, 0.058, 0.062, 0.058] if not fem else [0.042, 0.050, 0.054, 0.050]
    bm_ltail = make_ribbon_bmesh(l_tail_pts, l_w, [0.013, 0.012, 0.011, 0.009], segs_w=6)
    merge_bmesh_into(bm, bm_ltail, mat_index=0)
    bm_ltail.free()

    p_end_l = Vector(l_tail_pts[-1])
    bm_ls = create_box_bmesh((l_w[-1] * 0.96, 0.011, 0.013), loc=(p_end_l.x, p_end_l.y - 0.001, p_end_l.z + 0.020), bevel=0.003)
    merge_bmesh_into(bm, bm_ls, mat_index=1)
    bm_ls.free()
    for fi in range(5):
        fx_off = lerp(-l_w[-1] * 0.38, l_w[-1] * 0.38, fi / 4.0)
        bm_fr = create_cylinder_bmesh(0.0018, 0.0024, 0.026, loc=(p_end_l.x + fx_off, p_end_l.y + 0.001, p_end_l.z - 0.013), rot=(0.04, (fi - 2.0) * 0.04, 0.0), segs=6)
        merge_bmesh_into(bm, bm_fr, mat_index=1)
        bm_fr.free()

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new("ScarfMesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()

    obj = bpy.data.objects.new("Scarf", mesh)
    obj.data.materials.append(mats["ScarfWool"])
    obj.data.materials.append(mats["ScarfStripe"])
    bpy.context.scene.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 6. Four Cohesive Sculpted 1962 Hairstyles (ZERO bald spots, ZERO sausages!)
# ---------------------------------------------------------------------------

def build_cohesive_hair_shell(spec, thickness_fn, hairline_f_fn, hatfit=False, n_u=48, n_v=18):
    """
    Builds a single cohesive sculpted hair volume strictly OUTSIDE `eval_cranium_xy(spec, f, ang)`!
    Coordinates are returned in HEAD-PIVOT local space (`z - head_pivot_z`).
    Because every vertex starts from the exact skull surface + positive radial thickness,
    skull poke-through / bald spots are mathematically impossible!
    """
    hp_z = spec["head_pivot_z"]
    chin_z = spec["chin_z"]
    crown_z = spec["crown_z"]
    head_h = crown_z - chin_z
    hat_z_rel = spec["hat_z"] - hp_z
    hat_y_rel = spec["hat_y"]
    hat_s = spec["hat_scale"]
    # Exact inner radius of Fedora/Ushanka crown at hatband plane
    inner_hat_rx = 0.084 * hat_s
    inner_hat_ry = 0.102 * hat_s

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    vrings = []

    for vi in range(n_v):
        tv = vi / (n_v - 1)  # 0 = lower hairline/nape perimeter, 1 = crown apex
        ring = []
        for ui in range(n_u):
            a = 2.0 * math.pi * ui / n_u
            ang = ((a + math.pi) % (2.0 * math.pi)) - math.pi

            f_edge = hairline_f_fn(ang)
            # Smoothly progress from perimeter hairline up to crown apex f=1.0
            f = lerp(f_edge, 1.0, tv ** 0.90)
            z_skull = chin_z + head_h * f
            sx, sy = eval_cranium_xy(spec, min(0.998, f), ang)

            # Outward unit normal in XY + Z from skull center
            yc = spec["head_y_off"] + 0.005
            v_out = Vector((sx, sy - yc, (z_skull - (chin_z + head_h * 0.56)) * 0.85))
            if v_out.length < 1e-5:
                v_out = Vector((0.0, 0.0, 1.0))
            else:
                v_out.normalize()

            # Query style-specific sculptural offset (radial_thick, dz_lift, dy_shift)
            rad_th, dz_lift, dy_shift = thickness_fn(ang, f, tv)

            # Edge taper right at hairline (vi == 0 tucks neatly flush to scalp with soft 2mm edge!)
            edge_t = smoothstep(0.0, 0.14, tv)
            eff_th = lerp(0.0035, rad_th, edge_t)

            px = sx + v_out.x * eff_th
            py = sy + v_out.y * eff_th + dy_shift * edge_t
            pz = (z_skull - hp_z) + v_out.z * eff_th + dz_lift * edge_t

            # Hat-fitted smooth compression strictly inside hat interior ABOVE hatband plane!
            if hatfit and pz > hat_z_rel - 0.008:
                ht = smoothstep(hat_z_rel - 0.008, hat_z_rel + 0.032, pz)
                dx_h = px
                dy_h = py - hat_y_rel
                dz_h = max(0.0, pz - hat_z_rel)
                max_rx = inner_hat_rx * lerp(0.98, 0.80, clamp(dz_h / 0.085, 0.0, 1.0))
                max_ry = inner_hat_ry * lerp(0.98, 0.80, clamp(dz_h / 0.085, 0.0, 1.0))
                ell = math.sqrt((dx_h / max_rx) ** 2 + (dy_h / max_ry) ** 2)
                if ell > 0.95:
                    sh = lerp(1.0, 0.93 / ell, ht)
                    px = dx_h * sh
                    py = hat_y_rel + dy_h * sh
                max_z = hat_z_rel + 0.062
                if pz > max_z:
                    pz = lerp(pz, max_z, 0.88)

            ring.append(bm.verts.new((px, py, pz)))
        vrings.append(ring)

    for vi in range(n_v - 1):
        r0, r1 = vrings[vi], vrings[vi + 1]
        for ui in range(n_u):
            un = (ui + 1) % n_u
            try:
                f_bm = bm.faces.new((r0[ui], r1[ui], r1[un], r0[un]))
                f_bm.smooth = True
                for lp, uv in zip(f_bm.loops, [
                    (ui / n_u * 2.5, vi / n_v * 2.2),
                    (ui / n_u * 2.5, (vi + 1) / n_v * 2.2),
                    ((ui + 1) / n_u * 2.5, (vi + 1) / n_v * 2.2),
                    ((ui + 1) / n_u * 2.5, vi / n_v * 2.2),
                ]):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass

    # Cap crown apex cleanly
    apex_c = sum((v.co for v in vrings[-1]), Vector((0, 0, 0))) / n_u
    vc_top = bm.verts.new(apex_c)
    for ui in range(n_u):
        un = (ui + 1) % n_u
        try:
            f_bm = bm.faces.new((vc_top, vrings[-1][ui], vrings[-1][un]))
            f_bm.smooth = True
        except ValueError:
            pass

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def build_hairstyles_for_character(spec, mats):
    """
    4 distinct, sleek, cohesive 1962 sculpted hairstyles + hatfit variants!
    """
    fem = spec["is_female"]
    hp_z = spec["head_pivot_z"]
    rx = spec["head_rx"]
    ry = spec["head_ry"]
    yc = spec["head_y_off"]
    eye_rel = spec["eye_z"] - hp_z
    chin_rel = spec["chin_z"] - hp_z
    hat_z_rel = spec["hat_z"] - hp_z
    hat_y_rel = spec["hat_y"]
    results = {}

    if not fem:
        # ---------------------------------------------------------------
        # MALE HAIR 1: 1962 Side-Part Pompadour (Don Draper / Connery)
        # Cohesive swept sculpted volume, crisp left side-part, tapered nape & sideburns
        # ---------------------------------------------------------------
        def male_h1_hairline(ang):
            abs_a = abs(ang)
            # Clean mature forehead line (~0.70), gentle temple recession, crisp sideburn, low tapered nape
            front = lerp(0.68, 0.72, smoothstep(0.0, 0.65, abs_a))
            # Part notch slightly higher on left (+ang ~ 0.55)
            part_notch = 0.03 * gauss(ang, 0.55, 0.18)
            ear_arch = 0.14 * gauss(abs_a, 1.48, 0.22)
            sideburn = -0.22 * gauss(abs_a, 1.06, 0.12)
            nape = -0.44 * smoothstep(1.55, 2.30, abs_a)
            return clamp(front + part_notch + ear_arch + sideburn + nape, 0.24, 0.80)

        def male_h1_thick(ang, f, tv):
            abs_a = abs(ang)
            # Tapered close sides & nape (7-10mm), full sculpted swept wave on crown & front-right!
            base_th = lerp(0.008, 0.015, smoothstep(0.45, 0.88, f))
            # Crisp side-part valley along ang = +0.52 (character's left)
            part_groove = -0.0065 * gauss(ang, 0.52, 0.13) * smoothstep(0.68, 0.80, f) * (1.0 - smoothstep(0.92, 1.0, f))
            # Classic 1962 swept-back front pompadour wave (strongest right-of-part ang in [-0.75..+0.35], front f in [0.70..0.94])
            pomp_mask = gauss(ang, -0.18, 0.62) * gauss(f, 0.84, 0.11)
            # Fine combed directional wave ridges
            comb = 0.0018 * math.sin(16.0 * ang + 4.0 * tv) * smoothstep(0.65, 0.90, f)
            rad = max(0.005, base_th + part_groove + 0.020 * pomp_mask + comb)
            dz = 0.016 * pomp_mask
            dy = -0.012 * pomp_mask  # gentle forward wave overhang above forehead
            return (rad, dz, dy)

        for hatfit in (False, True):
            bm = build_cohesive_hair_shell(spec, male_h1_thick, male_h1_hairline, hatfit=hatfit)
            key = "hair_1_hatfit" if hatfit else "hair_1"
            results[key] = create_mesh_object(key, bm, mats["Hair"], uv_mode="cyl", uv_scale=4.0)

        # ---------------------------------------------------------------
        # MALE HAIR 2: 1962 Executive Crew Cut (Langley / Coop short cropped cut)
        # Sleek tight faded sides + crisp close-cropped brushed flat-top deck!
        # ---------------------------------------------------------------
        def male_h2_hairline(ang):
            abs_a = abs(ang)
            front = lerp(0.66, 0.70, smoothstep(0.0, 0.80, abs_a))
            ear_arch = 0.08 * gauss(abs_a, 1.52, 0.28)
            sideburn = -0.12 * gauss(abs_a, 1.08, 0.24)
            nape = -0.38 * smoothstep(1.62, 2.35, abs_a)
            return clamp(front + ear_arch + sideburn + nape, 0.28, 0.76)

        def male_h2_thick(ang, f, tv):
            top_mask = smoothstep(0.68, 0.88, f)
            sq_corner = 0.0040 * gauss(abs(ang), 0.75, 0.35) * gauss(f, 0.86, 0.06)
            front_brush = 0.0050 * gauss(ang, 0.0, 0.54) * gauss(f, 0.78, 0.08)
            brush_tex = 0.0010 * math.sin(22.0 * ang + 3.0 * tv) * top_mask
            rad = lerp(0.0055, 0.0125, top_mask) + sq_corner + front_brush + brush_tex
            flat_dz = -0.0040 * smoothstep(0.92, 1.0, f) + 0.0035 * front_brush
            return (rad, flat_dz, -0.0035 * front_brush)

        for hatfit in (False, True):
            bm = build_cohesive_hair_shell(spec, male_h2_thick, male_h2_hairline, hatfit=hatfit)
            key = "hair_2_hatfit" if hatfit else "hair_2"
            results[key] = create_mesh_object(key, bm, mats["Hair"], uv_mode="cyl", uv_scale=5.0)

    else:
        # ---------------------------------------------------------------
        # FEMALE HAIR 1: 1962 Sculpted Hitchcock Chignon (Grace Kelly / Dr. Helen Morris)
        # Sleek parted swept waves hugging temples cleanly back into a lush twisted low bun + brass hairpin!
        # ---------------------------------------------------------------
        def fem_h1_hairline(ang):
            abs_a = abs(ang)
            front = 0.63 + 0.028 * math.cos(ang * 2.0) - 0.038 * gauss(ang, 0.34, 0.22)
            temple = -0.11 * gauss(abs_a, 1.05, 0.25)
            ear_tuck = 0.08 * gauss(abs_a, 1.50, 0.22)
            nape = -0.44 * smoothstep(1.55, 2.25, abs_a)
            return clamp(front + temple + ear_tuck + nape, 0.22, 0.76)

        def fem_h1_thick(ang, f, tv):
            abs_a = abs(ang)
            # Smooth voluminous 1962 bouffant crown sweep + soft temple wave (NO sticking-out wings!)
            crown_lift = 0.014 * smoothstep(0.65, 0.94, f)
            side_wave = 0.0075 * gauss(abs_a, 0.95, 0.42) * gauss(f, 0.68, 0.14)
            part_dip = -0.0045 * gauss(ang, 0.34, 0.12) * smoothstep(0.66, 0.80, f) * (1.0 - smoothstep(0.92, 1.0, f))
            comb = 0.0014 * math.sin(14.0 * ang - 5.0 * tv) * smoothstep(0.50, 0.92, f)
            rad = max(0.007, 0.011 + crown_lift + side_wave + part_dip + comb)
            return (rad, 0.008 * smoothstep(0.75, 0.98, f), 0.006 * smoothstep(0.70, 0.95, f))

        for hatfit in (False, True):
            bm = build_cohesive_hair_shell(spec, fem_h1_thick, fem_h1_hairline, hatfit=hatfit)

            # Lush sculpted low twisted chignon bun at the back (nestled BELOW rear hat brim!)
            bun_z = eye_rel - 0.014
            bun_y = yc + ry + 0.034
            bm_bun = create_sphere_bmesh(0.044, scale=(1.15, 0.82, 0.92), loc=(0.0, bun_y, bun_z), u_segs=24, v_segs=16)
            bm_coil = create_torus_bmesh(0.035, 0.014, loc=(0.0, bun_y - 0.005, bun_z), rot=(math.pi * 0.5, 0.16, 0.0), major_segs=22, minor_segs=9)
            merge_bmesh_into(bm, bm_bun, mat_index=0)
            merge_bmesh_into(bm, bm_coil, mat_index=0)
            bm_bun.free()
            bm_coil.free()

            # Diagonal brushed-brass 1962 chignon hairpin with pearl-gold finial (slot 1)
            bm_pin = create_cylinder_bmesh(0.0020, 0.0013, 0.112, loc=(0.006, bun_y + 0.008, bun_z + 0.004), rot=(0.10, 1.06, 0.08), segs=8)
            bm_head = create_sphere_bmesh(0.0072, loc=(0.054, bun_y + 0.014, bun_z + 0.031), u_segs=10, v_segs=8)
            merge_bmesh_into(bm, bm_pin, mat_index=1)
            merge_bmesh_into(bm, bm_head, mat_index=1)
            bm_pin.free()
            bm_head.free()

            key = "hair_1_hatfit" if hatfit else "hair_1"
            obj = create_mesh_object(key, bm, mats["Hair"], uv_mode="cyl", uv_scale=4.0)
            obj.data.materials.append(mats["Brass"])
            results[key] = obj

        # ---------------------------------------------------------------
        # FEMALE HAIR 2: 1962 Flipped Bouffant Bob (Jackie Kennedy / Audrey)
        # ONE continuous, lush, sculpted bell-curve bob with sweeping side bangs & crisp upturned chin-level flip!
        # ---------------------------------------------------------------
        def build_female_bob(hatfit=False):
            # 1. Upper bouffant crown + sweeping side-parted forehead bangs shell
            def bob_hairline(ang):
                abs_a = abs(ang)
                # Sweeping asymmetric 1962 side bangs across forehead (dips lower on character's left +ang!)
                bang_drop = -0.10 * smoothstep(-0.65, 0.45, ang) * gauss(ang, 0.10, 0.65)
                front = 0.64 + bang_drop
                nape = -0.36 * smoothstep(1.25, 2.0, abs_a)
                return clamp(front + nape, 0.25, 0.72)

            def bob_thick(ang, f, tv):
                vol = 0.015 if not hatfit else 0.008
                bouff = vol * smoothstep(0.55, 0.90, f)
                wave = 0.0018 * math.sin(14.0 * ang + 2.0 * tv) * smoothstep(0.50, 0.90, f)
                return (0.011 + bouff + wave, (0.008 if not hatfit else 0.002) * smoothstep(0.70, 0.98, f), 0.0)

            bm = build_cohesive_hair_shell(spec, bob_thick, bob_hairline, hatfit=hatfit)

            # 2. Continuous Sculpted Thick Chin-Length Flipped Bob Skirt (wraps cheeks & nape seamlessly!)
            n_arc = 34
            arc_angles = [lerp(0.84, 2.0 * math.pi - 0.84, k / (n_arc - 1)) for k in range(n_arc)]

            top_z = eye_rel + (0.058 if not hatfit else 0.034)
            bot_z = chin_rel - 0.020
            bob_prof = [
                (0.00, 0.011 if not hatfit else 0.007,  0.000, 0.011),
                (0.28, 0.018 if not hatfit else 0.013,  0.000, 0.014),
                (0.58, 0.015 if not hatfit else 0.012,  0.000, 0.015),
                (0.80, 0.021,                          -0.002, 0.014),
                (0.94, 0.037,                           0.003, 0.012),
                (1.00, 0.044,                           0.011, 0.008),
            ]

            # Build closed-perimeter rings (outer face -> rounded front cheek edge -> inner face -> back cheek edge)
            skirt_rings = []
            for (tz, r_ext, z_lift, thick) in bob_prof:
                ring = []
                # Outer wall along arc
                for k, a in enumerate(arc_angles):
                    sa, ca = math.sin(a), math.cos(a)
                    ang_s = ((a + math.pi) % (2.0 * math.pi)) - math.pi
                    front_t = smoothstep(1.55, 0.84, abs(ang_s))
                    z_cur = lerp(top_z, bot_z + 0.012 * front_t, tz) + z_lift
                    # Soft longitudinal sculpted hair waves
                    flute = 0.0028 * math.sin(10.0 * a) * smoothstep(0.15, 0.85, tz)
                    # Taper flip subtly at very front cheek edge
                    edge_fade = math.sin(clamp(k / (n_arc - 1), 0.0, 1.0) * math.pi) ** 0.35
                    rx_c = rx + r_ext * (0.72 + 0.28 * edge_fade) + flute
                    ry_c = ry + r_ext * (0.78 + 0.22 * edge_fade) + flute
                    ring.append((sa * rx_c, yc + 0.006 - ca * ry_c, z_cur))
                # Inner return wall to give real solid hair volume (no thin paper edges!)
                for k in range(n_arc - 1, -1, -1):
                    a = arc_angles[k]
                    sa, ca = math.sin(a), math.cos(a)
                    ang_s = ((a + math.pi) % (2.0 * math.pi)) - math.pi
                    front_t = smoothstep(1.55, 0.84, abs(ang_s))
                    z_cur = lerp(top_z, bot_z + 0.012 * front_t, tz) + z_lift
                    edge_fade = math.sin(clamp(k / (n_arc - 1), 0.0, 1.0) * math.pi) ** 0.35
                    rx_in = max(rx * 0.82, rx + r_ext * (0.72 + 0.28 * edge_fade) - thick)
                    ry_in = max(ry * 0.82, ry + r_ext * (0.78 + 0.22 * edge_fade) - thick)
                    ring.append((sa * rx_in, yc + 0.006 - ca * ry_in, z_cur))
                skirt_rings.append(ring)

            bm_sk = make_loft_bmesh(skirt_rings, cap_start=True, cap_end=True, closed_u=True, uv_u_scale=3.0, uv_v_scale=2.0)
            merge_bmesh_into(bm, bm_sk, mat_index=0)
            bm_sk.free()

            # 3. Sleek Feathered Sweeping 1962 Forehead Fringe / Bangs Curtain
            bang_rings = []
            for bi, (tz, out_y, z_b) in enumerate((
                (0.0, 0.005, eye_rel + 0.056),
                (0.5, 0.007, eye_rel + 0.038),
                (1.0, 0.006, eye_rel + 0.025),
            )):
                ring = []
                b_angs = [lerp(-0.74, 0.90, k / 15.0) for k in range(16)]
                for k, a in enumerate(b_angs):
                    sa, ca = math.sin(a), math.cos(a)
                    t_a = k / 15.0
                    diag_z = -0.012 * (t_a ** 1.2) * tz + 0.0015 * math.sin(9.0 * a) * tz
                    r_bx = rx + out_y
                    r_by = ry + out_y
                    ring.append((sa * r_bx, yc - ca * r_by, z_b + diag_z))
                for k in range(15, -1, -1):
                    a = b_angs[k]
                    sa, ca = math.sin(a), math.cos(a)
                    t_a = k / 15.0
                    diag_z = -0.012 * (t_a ** 1.2) * tz
                    ring.append((sa * (rx + 0.0005), yc - ca * (ry + 0.0005), z_b + diag_z))
                bang_rings.append(ring)
            bm_bg = make_loft_bmesh(bang_rings, cap_start=True, cap_end=True, closed_u=True)
            merge_bmesh_into(bm, bm_bg, mat_index=0)
            bm_bg.free()

            key = "hair_2_hatfit" if hatfit else "hair_2"
            return create_mesh_object(key, bm, mats["Hair"], uv_mode="cyl", uv_scale=4.0)

        results["hair_2"] = build_female_bob(False)
        results["hair_2_hatfit"] = build_female_bob(True)

    return results


# ---------------------------------------------------------------------------
# 7. Shared Modular 1962 Wardrobe Accessories (wardrobe-shared.glb)
# ---------------------------------------------------------------------------

def build_fedora_hat(mats):
    bm = bmesh.new()
    n_u = 42
    crown_rings = []
    crown_levels = [
        (-0.006, 0.088, 0.106, 0.000, 0.000),
        ( 0.012, 0.089, 0.107, 0.002, 0.000),
        ( 0.044, 0.087, 0.104, 0.009, 0.000),
        ( 0.076, 0.082, 0.097, 0.016, 0.000),
        ( 0.102, 0.072, 0.086, 0.017, 0.006),
        ( 0.114, 0.054, 0.068, 0.008, 0.014),
        ( 0.105, 0.026, 0.044, 0.000, 0.022),
        ( 0.098, 0.004, 0.012, 0.000, 0.024),
    ]
    for (z, rx, ry, pinch, dent) in crown_levels:
        ring = []
        for k in range(n_u):
            a = 2.0 * math.pi * k / n_u
            ang = ((a + math.pi) % (2.0 * math.pi)) - math.pi
            abs_a = abs(ang)
            sa, ca = math.sin(ang), math.cos(ang)
            p_in = pinch * gauss(abs_a, 0.72, 0.34)
            z_dent = -dent * gauss(abs(sa), 0.0, 0.42)
            slope = 0.006 * ca * clamp(z / 0.11, 0.0, 1.0)
            ring.append((sa * (rx - p_in), -ca * (ry - p_in * 0.35), z + z_dent + slope))
        crown_rings.append(ring)
    bm_cr = make_loft_bmesh(crown_rings, cap_start=False, cap_end=True, uv_u_scale=2.0, uv_v_scale=1.5)
    merge_bmesh_into(bm, bm_cr, mat_index=0)
    bm_cr.free()

    brim_profile = [
        (0.96, 0.96, -0.004, 0.000),
        (1.36, 1.38, -0.005, 0.011),
        (1.66, 1.66, -0.002, 0.022),
        (1.68, 1.68,  0.004, 0.022),
        (1.64, 1.64,  0.007, 0.020),
        (1.34, 1.36,  0.004, 0.010),
        (0.99, 0.99,  0.004, 0.000),
    ]
    brim_rings = []
    for (mx, my, zb, snap) in brim_profile:
        brim_rings.append([
            (math.sin(2.0 * math.pi * k / n_u) * 0.090 * mx, -math.cos(2.0 * math.pi * k / n_u) * 0.108 * my, zb - snap * math.cos(2.0 * math.pi * k / n_u) * (1.06 if math.cos(2.0 * math.pi * k / n_u) > 0 else 0.94))
            for k in range(n_u)
        ])
    bm_brim = make_loft_bmesh(brim_rings, cap_start=False, cap_end=False, uv_u_scale=2.0, uv_v_scale=1.0)
    merge_bmesh_into(bm, bm_brim, mat_index=0)
    bm_brim.free()

    rib_rings = [
        [(math.sin(2.0 * math.pi * k / n_u) * (0.0895 + dr), -math.cos(2.0 * math.pi * k / n_u) * (0.1075 + dr), rz) for k in range(n_u)]
        for (rz, dr) in ((0.003, 0.0022), (0.018, 0.0028), (0.033, 0.0022))
    ]
    bm_rib = make_loft_bmesh(rib_rings, cap_start=False, cap_end=False)
    merge_bmesh_into(bm, bm_rib, mat_index=1)
    bm_rib.free()

    bm_bow = create_box_bmesh((0.010, 0.036, 0.028), loc=(0.092, 0.005, 0.018), rot=(0.0, 0.0, 0.08), bevel=0.004)
    bm_knot = create_box_bmesh((0.013, 0.010, 0.030), loc=(0.093, 0.005, 0.018), rot=(0.0, 0.0, 0.08), bevel=0.003)
    merge_bmesh_into(bm, bm_bow, mat_index=1)
    merge_bmesh_into(bm, bm_knot, mat_index=1)
    bm_bow.free()
    bm_knot.free()

    lin_rings = [
        [(math.sin(2.0 * math.pi * k / 24) * 0.084, -math.cos(2.0 * math.pi * k / 24) * 0.102, -0.004) for k in range(24)],
        [(math.sin(2.0 * math.pi * k / 24) * 0.072, -math.cos(2.0 * math.pi * k / 24) * 0.088, 0.048) for k in range(24)],
        [(math.sin(2.0 * math.pi * k / 24) * 0.018, -math.cos(2.0 * math.pi * k / 24) * 0.022, 0.078) for k in range(24)],
    ]
    bm_lin = make_loft_bmesh(lin_rings, cap_start=False, cap_end=True)
    for f in bm_lin.faces:
        f.normal_flip()
    merge_bmesh_into(bm, bm_lin, mat_index=2)
    bm_lin.free()

    obj = create_mesh_object("hat_1", bm, mats["FedoraFelt"], uv_mode="cyl")
    obj.data.materials.append(mats["FedoraRibbon"])
    obj.data.materials.append(mats["FedoraLining"])
    return obj


def build_ushanka_hat(mats):
    bm = bmesh.new()
    n_u = 36
    crown_rings = [
        [(math.sin(2.0 * math.pi * k / n_u) * rx, -math.cos(2.0 * math.pi * k / n_u) * ry, z) for k in range(n_u)]
        for (z, rx, ry) in (
            (-0.006, 0.090, 0.108),
            ( 0.032, 0.094, 0.112),
            ( 0.072, 0.090, 0.106),
            ( 0.104, 0.072, 0.086),
            ( 0.122, 0.040, 0.048),
            ( 0.128, 0.008, 0.010),
        )
    ]
    bm_cr = make_loft_bmesh(crown_rings, cap_start=True, cap_end=True)
    merge_bmesh_into(bm, bm_cr, mat_index=1)
    bm_cr.free()

    def make_fur_band(a_start, a_end, z_lo, z_hi, r_x, r_y, thick, segs=24):
        rings = []
        for vi, (zf, bulge) in enumerate((
            (z_lo, 0.65),
            (lerp(z_lo, z_hi, 0.28), 1.00),
            (lerp(z_lo, z_hi, 0.68), 1.04),
            (z_hi, 0.72),
        )):
            ring = []
            for k in range(segs):
                t = k / (segs - 1)
                a = lerp(a_start, a_end, t)
                tuft = 0.0032 * math.sin(18.0 * a + vi * 1.4) + 0.0018 * math.cos(11.0 * a)
                taper = math.sin(t * math.pi) ** 0.35
                ro = thick * bulge * (0.65 + 0.35 * taper) + tuft
                ring.append((math.sin(a) * (r_x + ro), -math.cos(a) * (r_y + ro), zf))
            for k in range(segs - 1, -1, -1):
                t = k / (segs - 1)
                a = lerp(a_start, a_end, t)
                ring.append((math.sin(a) * (r_x - 0.004), -math.cos(a) * (r_y - 0.004), zf))
            rings.append(ring)
        return make_loft_bmesh(rings, cap_start=True, cap_end=True)

    bm_front = make_fur_band(-1.18, 1.18, -0.008, 0.098, 0.093, 0.111, 0.024, segs=24)
    bm_back = make_fur_band(1.95, 2.0 * math.pi - 1.95, -0.018, 0.088, 0.092, 0.110, 0.022, segs=20)
    merge_bmesh_into(bm, bm_front, mat_index=0)
    merge_bmesh_into(bm, bm_back, mat_index=0)
    bm_front.free()
    bm_back.free()

    for side in (-1.0, 1.0):
        flap_rings = []
        for (fz, fx_c, ry_f, rx_f) in (
            ( 0.094, 0.098, 0.026, 0.016),
            ( 0.055, 0.108, 0.042, 0.020),
            ( 0.008, 0.109, 0.044, 0.021),
            (-0.038, 0.104, 0.038, 0.018),
            (-0.068, 0.096, 0.022, 0.012),
        ):
            flap_rings.append([
                (side * (fx_c + math.cos(2.0 * math.pi * k / 14) * rx_f + 0.0022 * math.sin(7.0 * 2.0 * math.pi * k / 14 + fz * 40.0)), 0.002 + math.sin(2.0 * math.pi * k / 14) * ry_f, fz)
                for k in range(14)
            ])
        bm_f2 = make_loft_bmesh(flap_rings, cap_start=True, cap_end=True)
        merge_bmesh_into(bm, bm_f2, mat_index=0)
        bm_f2.free()

        bm_cord = make_tube_bmesh(
            [(side * 0.095, 0.002, -0.068), (side * 0.092, -0.004, -0.094), (side * 0.088, -0.008, -0.108)],
            [0.0032, 0.0026, 0.0020],
            segs=6,
        )
        merge_bmesh_into(bm, bm_cord, mat_index=4)
        bm_cord.free()

    # Proud brushed-gold wreath & bold 5-pointed crimson enamel star cleanly clear of front fur!
    by = -0.143
    bz = 0.048
    bm_backplate = create_cylinder_bmesh(0.018, 0.017, 0.005, loc=(0.0, by + 0.003, bz), rot=(math.pi * 0.5, 0.0, 0.0), segs=20)
    bm_wreath = create_torus_bmesh(0.019, 0.0036, loc=(0.0, by, bz), rot=(math.pi * 0.5, 0.0, 0.0), major_segs=20, minor_segs=8)
    merge_bmesh_into(bm, bm_backplate, mat_index=2)
    merge_bmesh_into(bm, bm_wreath, mat_index=2)
    bm_backplate.free()
    bm_wreath.free()

    star_bm = bmesh.new()
    vc_f = star_bm.verts.new((0.0, by - 0.0075, bz))
    vc_b = star_bm.verts.new((0.0, by + 0.001, bz))
    s_verts = []
    for k in range(10):
        ang = math.pi * 0.5 + k * math.pi / 5.0
        r = 0.0175 if (k % 2 == 0) else 0.0076
        s_verts.append(star_bm.verts.new((math.cos(ang) * r, by - 0.002, bz + math.sin(ang) * r)))
    for k in range(10):
        kn = (k + 1) % 10
        star_bm.faces.new((vc_f, s_verts[k], s_verts[kn]))
        star_bm.faces.new((vc_b, s_verts[kn], s_verts[k]))
    assign_box_uvs(star_bm, scale=12.0)
    merge_bmesh_into(bm, star_bm, mat_index=3)
    star_bm.free()

    bm_dot = create_sphere_bmesh(0.0045, scale=(1, 0.55, 1), loc=(0.0, by - 0.007, bz), u_segs=10, v_segs=8)
    merge_bmesh_into(bm, bm_dot, mat_index=2)
    bm_dot.free()

    obj = create_mesh_object("hat_2", bm, mats["UshankaFur"], uv_mode="cyl")
    for mk in ("UshankaCloth", "Gold", "UshankaEnamel", "WatchStrap"):
        obj.data.materials.append(mats[mk])
    return obj


def build_jewelry_lapel_pin(mats):
    bm = bmesh.new()
    bm_bez = create_cylinder_bmesh(0.0145, 0.0135, 0.005, loc=(0.0, -0.0025, 0.0), rot=(math.pi * 0.5, 0.0, 0.0), segs=24, bevel=0.0015)
    bm_en = create_cylinder_bmesh(0.0110, 0.0110, 0.002, loc=(0.0, -0.0052, 0.0), rot=(math.pi * 0.5, 0.0, 0.0), segs=20)
    merge_bmesh_into(bm, bm_bez, mat_index=0)
    merge_bmesh_into(bm, bm_en, mat_index=1)
    bm_bez.free()
    bm_en.free()

    rose_bm = bmesh.new()
    vc = rose_bm.verts.new((0.0, -0.0092, 0.0))
    pts_r = [
        rose_bm.verts.new((math.cos(k * math.pi / 4.0) * (0.0108 if k % 2 == 0 else 0.0038), -0.0058, math.sin(k * math.pi / 4.0) * (0.0108 if k % 2 == 0 else 0.0038)))
        for k in range(8)
    ]
    for k in range(8):
        rose_bm.faces.new((vc, pts_r[k], pts_r[(k + 1) % 8]))
    assign_box_uvs(rose_bm, scale=20.0)
    merge_bmesh_into(bm, rose_bm, mat_index=0)
    rose_bm.free()

    p_stud = Vector((0.052, 0.005, -0.030))
    bm_st = create_sphere_bmesh(0.0062, scale=(1.0, 0.55, 1.0), loc=p_stud, u_segs=12, v_segs=8)
    merge_bmesh_into(bm, bm_st, mat_index=0)
    bm_st.free()

    for (sag_z, out_y, rad) in ((0.028, -0.006, 0.0018), (0.044, -0.008, 0.0014)):
        c_pts = [
            (lerp(0.008, p_stud.x, k / 12.0), lerp(-0.003, p_stud.y - 0.002, k / 12.0) + out_y * math.sin((k / 12.0) * math.pi), lerp(-0.006, p_stud.z, k / 12.0) - sag_z * math.sin((k / 12.0) * math.pi))
            for k in range(13)
        ]
        bm_ch = make_tube_bmesh(c_pts, rad, segs=7)
        merge_bmesh_into(bm, bm_ch, mat_index=0)
        bm_ch.free()

    obj = create_mesh_object("jewelry_1", bm, mats["Gold"], uv_mode="box")
    obj.data.materials.append(mats["EnamelCrimson"])
    return obj


def build_jewelry_wristwatch(mats):
    bm = bmesh.new()
    wr_rx, wr_ry = 0.0325, 0.0265
    strap_rings = [
        [(math.cos(2.0 * math.pi * k / 28) * (wr_rx + 0.0038), math.sin(2.0 * math.pi * k / 28) * (wr_ry + 0.0038), dz) for k in range(28)]
        for dz in (-0.011, 0.0, 0.011)
    ]
    bm_str = make_loft_bmesh(strap_rings, cap_start=False, cap_end=False)
    merge_bmesh_into(bm, bm_str, mat_index=2)
    bm_str.free()

    bm_clasp = create_box_bmesh((0.006, 0.018, 0.024), loc=(-(wr_rx + 0.004), 0.0, 0.0), bevel=0.002)
    merge_bmesh_into(bm, bm_clasp, mat_index=0)
    bm_clasp.free()

    cx = wr_rx + 0.0045
    bm_case = create_cylinder_bmesh(0.0185, 0.0175, 0.009, loc=(cx, 0.0, 0.0), rot=(0.0, math.pi * 0.5, 0.0), segs=26, bevel=0.002)
    bm_bez = create_torus_bmesh(0.0165, 0.0024, loc=(cx + 0.0042, 0.0, 0.0), rot=(0.0, math.pi * 0.5, 0.0), major_segs=26, minor_segs=8)
    merge_bmesh_into(bm, bm_case, mat_index=0)
    merge_bmesh_into(bm, bm_bez, mat_index=0)
    bm_case.free()
    bm_bez.free()

    for sy in (-0.011, 0.011):
        for sz in (-0.016, 0.016):
            bm_lug = create_box_bmesh((0.009, 0.005, 0.010), loc=(cx - 0.002, sy, sz), rot=(0.0, 0.18 if sz > 0 else -0.18, 0.0), bevel=0.0015)
            merge_bmesh_into(bm, bm_lug, mat_index=0)
            bm_lug.free()

    bm_crn = create_cylinder_bmesh(0.0032, 0.0032, 0.005, loc=(cx, 0.0, 0.020), segs=10, bevel=0.001)
    merge_bmesh_into(bm, bm_crn, mat_index=0)
    bm_crn.free()
    for py in (-0.009, 0.009):
        bm_push = create_cylinder_bmesh(0.0020, 0.0020, 0.004, loc=(cx, py, 0.018), rot=(0.4 if py > 0 else -0.4, 0.0, 0.0), segs=8)
        merge_bmesh_into(bm, bm_push, mat_index=0)
        bm_push.free()

    dial_r = 0.0155
    bm_dial = bmesh.new()
    uv_d = bm_dial.loops.layers.uv.verify()
    vc = bm_dial.verts.new((cx + 0.0048, 0.0, 0.0))
    d_ring = [bm_dial.verts.new((cx + 0.0045, math.cos(2.0 * math.pi * k / 24) * dial_r, math.sin(2.0 * math.pi * k / 24) * dial_r)) for k in range(24)]
    for k in range(24):
        f = bm_dial.faces.new((vc, d_ring[k], d_ring[(k + 1) % 24]))
        f.smooth = True
        for lp in f.loops:
            lp[uv_d].uv = (lp.vert.co.y / (dial_r * 2.0) + 0.5, lp.vert.co.z / (dial_r * 2.0) + 0.5)
    merge_bmesh_into(bm, bm_dial, mat_index=1)
    bm_dial.free()

    obj = create_mesh_object("jewelry_2", bm, mats["Gold"], uv_mode="box")
    obj.data.materials.append(mats["WatchDial"])
    obj.data.materials.append(mats["WatchStrap"])
    return obj


def build_eyewear_style(name, style, mats):
    bm = bmesh.new()
    if style == "horn-rim":
        frame_mat, lens_mat, metal_mat = mats["FrameTortoise"], mats["LensClear"], mats["Gold"]
        lens_rx, lens_rz, sep_x, thickness = 0.0225, 0.0165, 0.0355, 0.0026
    elif style == "shades":
        frame_mat, lens_mat, metal_mat = mats["FrameBlack"], mats["LensDark"], mats["Silver"]
        lens_rx, lens_rz, sep_x, thickness = 0.0250, 0.0175, 0.0365, 0.0032
    else:
        frame_mat, lens_mat, metal_mat = mats["FrameCatEye"], mats["LensClear"], mats["Gold"]
        lens_rx, lens_rz, sep_x, thickness = 0.0235, 0.0155, 0.0355, 0.0026

    def rim_point(side, a):
        ca, sa = math.cos(a), math.sin(a)
        if style == "cat-eye":
            wing = 0.0075 * max(0.0, ca) * max(0.0, sa + 0.25)
            lx = side * (sep_x + ca * lens_rx + wing * 0.85)
            lz = sa * lens_rz * (0.95 if sa < 0 else 1.05) + wing
        elif style == "shades":
            top_w = 1.08 if sa > 0 else 0.90
            lx = side * (sep_x + ca * lens_rx * top_w)
            lz = sa * lens_rz * (0.95 if sa > 0 else 1.04)
        else:
            sq = 1.0 + 0.06 * (math.sin(2.0 * a) ** 2)
            lx = side * (sep_x + ca * lens_rx * sq)
            lz = sa * lens_rz * sq
        ly = -0.006 + 0.0065 * ((abs(lx) / 0.064) ** 2)
        return (lx, ly, lz)

    for side in (-1.0, 1.0):
        pts = [rim_point(side, 2.0 * math.pi * k / 24.0) for k in range(25)]
        rs = [
            (thickness * (1.42 if math.sin(2.0 * math.pi * k / 24.0) > 0.15 else 0.85), thickness * 0.88)
            for k in range(25)
        ]
        bm_rim = make_tube_bmesh(pts, rs, segs=8, cap_start=False, cap_end=False)
        merge_bmesh_into(bm, bm_rim, mat_index=0)
        bm_rim.free()

        # Double-sided thin lens pane so dark sunglasses read solid from every angle!
        bm_lens = bmesh.new()
        vc_f = bm_lens.verts.new((side * sep_x, -0.0065, 0.0))
        vc_b = bm_lens.verts.new((side * sep_x, -0.0045, 0.0))
        l_ring = [bm_lens.verts.new(rim_point(side, 2.0 * math.pi * k / 20.0)) for k in range(20)]
        for k in range(20):
            kn = (k + 1) % 20
            f1 = bm_lens.faces.new((vc_f, l_ring[k], l_ring[kn]))
            f2 = bm_lens.faces.new((vc_b, l_ring[kn], l_ring[k]))
            f1.smooth = True
            f2.smooth = True
        assign_box_uvs(bm_lens, scale=10.0)
        merge_bmesh_into(bm, bm_lens, mat_index=1)
        bm_lens.free()

        hinge = rim_point(side, 0.25 if style == "cat-eye" else 0.18)
        t_pts = [
            hinge,
            (side * 0.074, 0.030, hinge[2] - 0.002),
            (side * 0.082, 0.080, hinge[2] - 0.004),
            (side * 0.080, 0.108, hinge[2] - 0.012),
            (side * 0.075, 0.118, hinge[2] - 0.030),
        ]
        bm_tmp = make_tube_bmesh(t_pts, [0.0026, 0.0024, 0.0022, 0.0020, 0.0017], segs=6)
        merge_bmesh_into(bm, bm_tmp, mat_index=0)
        bm_tmp.free()

        bm_riv = create_sphere_bmesh(0.0020, loc=(hinge[0] - side * 0.002, hinge[1] - 0.0028, hinge[2]), u_segs=8, v_segs=6)
        merge_bmesh_into(bm, bm_riv, mat_index=2)
        bm_riv.free()

    br_pts = [(-sep_x + lens_rx * 0.90, -0.006, 0.003), (0.0, -0.012, 0.0065), (sep_x - lens_rx * 0.90, -0.006, 0.003)]
    bm_br = make_tube_bmesh(br_pts, 0.0024, segs=7)
    merge_bmesh_into(bm, bm_br, mat_index=2 if style == "horn-rim" else 0)
    bm_br.free()

    obj = create_mesh_object(name, bm, frame_mat, uv_mode="box")
    obj.data.materials.append(lens_mat)
    obj.data.materials.append(metal_mat)
    return obj


# ---------------------------------------------------------------------------
# 8. Real Humanoid Armature (28 Bones) + Named Sockets + Analytical Skinning
# ---------------------------------------------------------------------------

def build_armature_and_sockets(spec):
    fem = spec["is_female"]
    arm_data = bpy.data.armatures.new("OperativeRig")
    arm_obj = bpy.data.objects.new("OperativeArmature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.roll = 0.0
        if parent is not None:
            b.parent = parent
            b.use_connect = connect
        return b

    b_hips = add_bone("bone_hips", (0.0, 0.005, spec["pelvis_z"]), (0.0, 0.005, spec["waist_z"]))
    b_spine = add_bone("bone_spine", (0.0, 0.005, spec["waist_z"]), (0.0, 0.005, spec["chest_z"]), b_hips, True)
    b_chest = add_bone("bone_chest", (0.0, 0.005, spec["chest_z"]), (0.0, 0.006, spec["neck_base_z"]), b_spine, True)
    b_neck = add_bone("bone_neck", (0.0, 0.006, spec["neck_base_z"]), (0.0, 0.002, spec["head_pivot_z"]), b_chest, True)
    b_head = add_bone("bone_head", (0.0, 0.002, spec["head_pivot_z"]), (0.0, 0.002, spec["crown_z"] - 0.03), b_neck, True)
    add_bone("bone_head_top", (0.0, 0.002, spec["crown_z"] - 0.03), (0.0, 0.002, spec["crown_z"]), b_head, True)

    for side, tag in ((1.0, "L"), (-1.0, "R")):
        p_cl = (side * spec["clav_x"], 0.006, spec["clav_z"])
        p_sh = (side * spec["sh_x"], spec["sh_y"], spec["sh_z"])
        p_el = (side * spec["elbow_x"], spec["elbow_y"], spec["elbow_z"])
        p_wr = (side * spec["wrist_x"], spec["wrist_y"], spec["wrist_z"])
        p_tip = (side * spec["hand_tip_x"], spec["hand_tip_y"], spec["hand_tip_z"])
        p_end = (side * (spec["hand_tip_x"] + 0.008), spec["hand_tip_y"] - 0.006, spec["hand_tip_z"] - 0.032)

        b_cl = add_bone(f"bone_clavicle_{tag}", p_cl, p_sh, b_chest, False)
        b_ua = add_bone(f"bone_upperarm_{tag}", p_sh, p_el, b_cl, True)
        b_fa = add_bone(f"bone_forearm_{tag}", p_el, p_wr, b_ua, True)
        b_hd = add_bone(f"bone_hand_{tag}", p_wr, p_tip, b_fa, True)
        add_bone(f"bone_hand_tip_{tag}", p_tip, p_end, b_hd, True)

    for side, tag in ((1.0, "L"), (-1.0, "R")):
        hx = side * spec["hip_x"]
        fx = side * spec["foot_x"]
        p_hip = (hx, 0.002, spec["hip_z"])
        p_kn = (lerp(hx, fx, 0.85), -0.006, spec["knee_z"])
        p_an = (fx, 0.000, spec["ankle_z"])
        p_ball = (fx, -0.095, 0.022)
        p_toe = (fx, -0.160, 0.018)

        b_th = add_bone(f"bone_thigh_{tag}", p_hip, p_kn, b_hips, False)
        b_sh = add_bone(f"bone_shin_{tag}", p_kn, p_an, b_th, True)
        b_ft = add_bone(f"bone_foot_{tag}", p_an, p_ball, b_sh, True)
        add_bone(f"bone_toe_{tag}", p_ball, p_toe, b_ft, True)

    for side, tag in ((1.0, "L"), (-1.0, "R")):
        add_bone(
            f"bone_coat_tail_{tag}",
            (side * 0.115, 0.006, spec["pelvis_z"] - 0.04),
            (side * 0.155, 0.006, spec["coat_hem_z"] + 0.02),
            b_hips,
            False,
        )

    y_ch = -(spec["coat_chest_ry"] + 0.014)
    add_bone("bone_scarf_tail_L", (0.024, y_ch, spec["chest_z"] + 0.09), (0.032, y_ch - 0.004, spec["chest_z"] - 0.04), b_chest, False)
    add_bone("bone_scarf_tail_R", (-0.026, y_ch - 0.010, spec["chest_z"] + 0.10), (-0.044, y_ch - 0.002, spec["chest_z"] - 0.13), b_chest, False)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    def add_socket(name, bone_name, world_loc, world_rot=(0.0, 0.0, 0.0), world_scale=(1.0, 1.0, 1.0)):
        emp = bpy.data.objects.new(name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.03
        emp["socket"] = True
        bpy.context.scene.collection.objects.link(emp)

        bone = arm_obj.data.bones[bone_name]
        bone_rot_mat = bone.matrix_local.to_3x3().to_4x4()
        bone_tail_mat = Matrix.Translation(bone.tail_local) @ bone_rot_mat
        parent_world = arm_obj.matrix_world @ bone_tail_mat
        target_world = (
            Matrix.Translation(Vector(world_loc))
            @ Euler(world_rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((world_scale[0], world_scale[1], world_scale[2], 1.0))
        )
        emp.parent = arm_obj
        emp.parent_type = "BONE"
        emp.parent_bone = bone_name
        emp.matrix_parent_inverse = parent_world.inverted()
        emp.matrix_basis = target_world
        return emp

    sock_hair = add_socket("socket_hair", "bone_head", (0.0, 0.0, spec["head_pivot_z"]))
    hs = spec["hat_scale"]
    sock_hat = add_socket("socket_hat", "bone_head", (0.0, spec["hat_y"], spec["hat_z"]), world_rot=(0.025, 0.0, 0.0), world_scale=(hs, hs, hs))
    sock_scarf = add_socket("socket_scarf", "bone_chest", (0.0, -(0.096 if fem else 0.110), spec["neck_base_z"] - 0.016))

    if not fem:
        pin_loc, pin_rot, pin_scale = (0.092, -0.146, spec["chest_z"] + 0.102), (-0.10, -0.06, 0.34), (1.0, 1.0, 1.0)
    else:
        pin_loc, pin_rot, pin_scale = (0.076, -0.135, spec["chest_z"] + 0.088), (-0.14, -0.05, 0.36), (0.92, 0.92, 0.92)
    sock_j1 = add_socket("socket_jewelry_1", "bone_chest", pin_loc, pin_rot, pin_scale)

    p_el_l = Vector((spec["elbow_x"], spec["elbow_y"], spec["elbow_z"]))
    p_wr_l = Vector((spec["wrist_x"], spec["wrist_y"], spec["wrist_z"]))
    f_dir_l = (p_wr_l - p_el_l).normalized()
    w_loc = p_wr_l - f_dir_l * (0.022 if not fem else 0.020)
    z_ax = f_dir_l
    x_hint = Vector((0.88, -0.47, 0.0)).normalized()
    y_ax = z_ax.cross(x_hint).normalized()
    x_ax = y_ax.cross(z_ax).normalized()
    w_rot = Matrix((x_ax, y_ax, z_ax)).transposed().to_euler("XYZ")
    ws = 1.0 if not fem else 0.84
    sock_j2 = add_socket("socket_jewelry_2", "bone_forearm_L", w_loc, w_rot, (ws, ws, ws))

    es = 1.02 if not fem else 0.93
    sock_eye = add_socket("socket_eyewear", "bone_head", (0.0, spec["eye_y"] - 0.008, spec["eye_z"] + 0.002), world_scale=(es, es, es))

    return arm_obj, {
        "socket_hair": sock_hair,
        "socket_hat": sock_hat,
        "socket_scarf": sock_scarf,
        "socket_jewelry_1": sock_j1,
        "socket_jewelry_2": sock_j2,
        "socket_eyewear": sock_eye,
    }


def set_vertex_weights(obj, arm_obj, weight_fn):
    vgroups = {b.name: obj.vertex_groups.new(name=b.name) for b in arm_obj.data.bones}
    for v in obj.data.vertices:
        raw = weight_fn(v.co)
        filtered = sorted([(k, float(w)) for k, w in raw.items() if w > 1e-4], key=lambda kv: -kv[1])[:4]
        total = sum(w for _, w in filtered)
        if total < 1e-6:
            filtered, total = [("bone_hips", 1.0)], 1.0
        for bname, w in filtered:
            vgroups[bname].add([v.index], w / total, "REPLACE")
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj


def project_t(p, a, b):
    ab = b - a
    l2 = ab.length_squared
    return 0.0 if l2 < 1e-8 else clamp((p - a).dot(ab) / l2, 0.0, 1.0)


def skin_character_meshes(spec, arm_obj, head_obj, torso_obj, arm_l, arm_r, leg_l, leg_r, scarf_obj):
    z_pel, z_wai, z_chs = spec["pelvis_z"], spec["waist_z"], spec["chest_z"]
    z_nck, z_hp = spec["neck_base_z"], spec["head_pivot_z"]
    z_hip, z_kn, z_an = spec["hip_z"], spec["knee_z"], spec["ankle_z"]

    def w_head(p):
        t_cn = smoothstep(z_nck - 0.045, z_nck + 0.025, p.z)
        t_nh = smoothstep(z_hp - 0.040, z_hp + 0.020, p.z)
        return {"bone_chest": 1.0 - t_cn, "bone_neck": t_cn * (1.0 - t_nh), "bone_head": t_cn * t_nh}
    set_vertex_weights(head_obj, arm_obj, w_head)

    def w_torso(p):
        if p.z >= z_pel:
            t_hs = smoothstep(z_pel, z_wai + 0.04, p.z)
            t_sc = smoothstep(z_wai + 0.02, z_chs + 0.05, p.z)
            t_cn = smoothstep(z_nck - 0.02, z_nck + 0.045, p.z)
            return {
                "bone_hips": 1.0 - t_hs,
                "bone_spine": t_hs * (1.0 - t_sc),
                "bone_chest": t_hs * t_sc * (1.0 - t_cn),
                "bone_neck": t_hs * t_sc * t_cn,
            }
        t_hem = smoothstep(z_pel, spec["coat_hem_z"] + 0.03, p.z)
        side_l = smoothstep(-0.045, 0.045, p.x)
        side_r = 1.0 - side_l
        return {
            "bone_hips": 1.0 - t_hem * 0.86,
            "bone_thigh_L": t_hem * 0.44 * side_l,
            "bone_thigh_R": t_hem * 0.44 * side_r,
            "bone_coat_tail_L": t_hem * 0.42 * side_l,
            "bone_coat_tail_R": t_hem * 0.42 * side_r,
        }
    set_vertex_weights(torso_obj, arm_obj, w_torso)

    for obj, side, tag in ((arm_l, 1.0, "L"), (arm_r, -1.0, "R")):
        p_sh = Vector((side * spec["sh_x"], spec["sh_y"], spec["sh_z"]))
        p_el = Vector((side * spec["elbow_x"], spec["elbow_y"], spec["elbow_z"]))
        p_wr = Vector((side * spec["wrist_x"], spec["wrist_y"], spec["wrist_z"]))

        def make_arm_w(p_sh=p_sh, p_el=p_el, p_wr=p_wr, tag=tag, side=side):
            def w_arm(p):
                x_abs = p.x * side
                sh_abs = p_sh.x * side
                if x_abs < sh_abs - 0.012:
                    t_c = smoothstep(sh_abs - 0.068, sh_abs + 0.012, x_abs)
                    return {
                        "bone_chest": (1.0 - t_c) * 0.72,
                        f"bone_clavicle_{tag}": (1.0 - t_c) * 0.28 + t_c * 0.48,
                        f"bone_upperarm_{tag}": t_c * 0.52,
                    }
                t_u = project_t(p, p_sh, p_el)
                t_f = project_t(p, p_el, p_wr)
                d_u = (p - p_sh.lerp(p_el, t_u)).length
                d_f = (p - p_el.lerp(p_wr, t_f)).length
                w_cl = 0.28 * (1.0 - smoothstep(0.0, 0.24, t_u)) if d_u <= d_f + 0.015 else 0.0
                f_axis = (p_wr - p_el).normalized()
                t_elb = smoothstep(-0.042, 0.042, (p - p_el).dot(f_axis))
                t_wrs = smoothstep(-0.025, 0.022, (p - p_wr).dot(f_axis))
                return {
                    f"bone_clavicle_{tag}": w_cl,
                    f"bone_upperarm_{tag}": (1.0 - w_cl) * (1.0 - t_elb),
                    f"bone_forearm_{tag}": (1.0 - w_cl) * t_elb * (1.0 - t_wrs),
                    f"bone_hand_{tag}": (1.0 - w_cl) * t_elb * t_wrs,
                }
            return w_arm
        set_vertex_weights(obj, arm_obj, make_arm_w())

    for obj, side, tag in ((leg_l, 1.0, "L"), (leg_r, -1.0, "R")):
        def make_leg_w(tag=tag):
            def w_leg(p):
                t_ht = smoothstep(z_hip + 0.045, z_hip - 0.045, p.z)
                t_tk = smoothstep(z_kn + 0.055, z_kn - 0.055, p.z)
                t_ka = smoothstep(z_an + 0.042, z_an - 0.028, p.z)
                t_ft = smoothstep(-0.080, -0.118, p.y) if p.z < z_an + 0.01 else 0.0
                return {
                    "bone_hips": 1.0 - t_ht,
                    f"bone_thigh_{tag}": t_ht * (1.0 - t_tk),
                    f"bone_shin_{tag}": t_ht * t_tk * (1.0 - t_ka),
                    f"bone_foot_{tag}": t_ht * t_tk * t_ka * (1.0 - t_ft),
                    f"bone_toe_{tag}": t_ht * t_tk * t_ka * t_ft,
                }
            return w_leg
        set_vertex_weights(obj, arm_obj, make_leg_w())

    def w_scarf(p):
        if p.z > z_nck - 0.015:
            t_cn = smoothstep(z_nck - 0.015, z_nck + 0.032, p.z)
            return {"bone_chest": 1.0 - t_cn * 0.55, "bone_neck": t_cn * 0.55}
        t_tail = smoothstep(z_nck - 0.025, z_chs - 0.06, p.z)
        if p.x >= 0.0:
            return {"bone_chest": 1.0 - t_tail * 0.90, "bone_scarf_tail_L": t_tail * 0.90}
        return {"bone_chest": 1.0 - t_tail * 0.92, "bone_scarf_tail_R": t_tail * 0.92}
    set_vertex_weights(scarf_obj, arm_obj, w_scarf)


# ---------------------------------------------------------------------------
# 9. Export & EEVEE QA Studio Preview Renderer
# ---------------------------------------------------------------------------

def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_def_bones=False,
        export_extras=True,
        export_materials="EXPORT",
        export_animations=False,
    )
    kb = os.path.getsize(filepath) / 1024.0
    print(f"  EXPORTED {os.path.basename(filepath)} ({kb:.1f} KB)")


def build_operative_glb(is_female):
    reset_scene()
    spec = get_body_spec(is_female)
    mats = get_character_materials(is_female)
    gender = "female" if is_female else "male"
    print(f"\n[Building {gender} operative (target height {spec['height']:.2f}m)]")

    arm_obj, sockets = build_armature_and_sockets(spec)
    head_obj = build_sculpted_head_and_neck(spec, mats)
    torso_obj = build_tailored_torso_and_coat(spec, mats)
    arm_l = build_arm_and_hand(spec, mats, 1.0)
    arm_r = build_arm_and_hand(spec, mats, -1.0)
    leg_l = build_leg_and_shoe(spec, mats, 1.0)
    leg_r = build_leg_and_shoe(spec, mats, -1.0)
    scarf_obj = build_scarf(spec, mats)

    skin_character_meshes(spec, arm_obj, head_obj, torso_obj, arm_l, arm_r, leg_l, leg_r, scarf_obj)

    hair_objs = build_hairstyles_for_character(spec, mats)
    sock_hair = sockets["socket_hair"]
    for h_obj in hair_objs.values():
        h_obj.parent = sock_hair
        h_obj.matrix_parent_inverse = Matrix.Identity(4)
        h_obj.location = Vector((0.0, 0.0, 0.0))

    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    min_z, max_z = 1e9, -1e9
    body_tris, total_tris = 0, 0
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        ev = obj.evaluated_get(deps)
        em = ev.to_mesh()
        em.calc_loop_triangles()
        t = len(em.loop_triangles)
        total_tris += t
        if not obj.name.startswith("hair_"):
            body_tris += t
            for v in em.vertices:
                wz = (obj.matrix_world @ v.co).z
                min_z = min(min_z, wz)
                max_z = max(max_z, wz)
        ev.to_mesh_clear()

    print(
        f"  [{gender}] bones={len(arm_obj.data.bones)} sockets={len(sockets)} "
        f"body_tris={body_tris} total_tris={total_tris} z_range=[{min_z:.4f}, {max_z:.4f}]"
    )
    export_glb(os.path.join(OUT_DIR, f"operative-{gender}.glb"))


def build_shared_wardrobe_glb():
    reset_scene()
    mats = get_wardrobe_materials()
    print("\n[Building shared 1962 wardrobe accessories]")
    items = [
        build_fedora_hat(mats),
        build_ushanka_hat(mats),
        build_jewelry_lapel_pin(mats),
        build_jewelry_wristwatch(mats),
        build_eyewear_style("eyewear_hornrim", "horn-rim", mats),
        build_eyewear_style("eyewear_shades", "shades", mats),
        build_eyewear_style("eyewear_cateye", "cat-eye", mats),
    ]
    total_tris = 0
    for obj in items:
        obj.data.calc_loop_triangles()
        t = len(obj.data.loop_triangles)
        total_tris += t
        print(f"  [{obj.name}] tris={t}")
    print(f"  [shared wardrobe] total_tris={total_tris}")
    export_glb(os.path.join(OUT_DIR, "wardrobe-shared.glb"))


def render_qa_previews():
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    print(f"\n[Rendering EEVEE QA Sheets -> {PREVIEW_DIR}]")

    for is_female in (False, True):
        gender = "female" if is_female else "male"
        reset_scene()
        bpy.ops.import_scene.gltf(filepath=os.path.join(OUT_DIR, f"operative-{gender}.glb"))
        bpy.ops.import_scene.gltf(filepath=os.path.join(OUT_DIR, "wardrobe-shared.glb"))

        def find_obj(prefix):
            for o in bpy.data.objects:
                if o.name == prefix or o.name.startswith(prefix + "."):
                    return o
            return None

        sock_hat = find_obj("socket_hat")
        sock_j1 = find_obj("socket_jewelry_1")
        sock_j2 = find_obj("socket_jewelry_2")
        sock_eye = find_obj("socket_eyewear")
        hat1, hat2 = find_obj("hat_1"), find_obj("hat_2")
        j1, j2 = find_obj("jewelry_1"), find_obj("jewelry_2")
        eye_hr, eye_sh, eye_ce = find_obj("eyewear_hornrim"), find_obj("eyewear_shades"), find_obj("eyewear_cateye")
        h1, h1f = find_obj("hair_1"), find_obj("hair_1_hatfit")
        h2, h2f = find_obj("hair_2"), find_obj("hair_2_hatfit")
        scarf = find_obj("Scarf")

        for it, sk in ((hat1, sock_hat), (hat2, sock_hat), (j1, sock_j1), (j2, sock_j2), (eye_hr, sock_eye), (eye_sh, sock_eye), (eye_ce, sock_eye)):
            if it and sk:
                it.parent = sk
                it.matrix_parent_inverse = Matrix.Identity(4)
                it.location = Vector((0, 0, 0))
                it.rotation_euler = Euler((0, 0, 0), "XYZ")
                it.scale = Vector((1, 1, 1))

        scene = bpy.context.scene
        world = bpy.data.worlds.new("QAWorld")
        bg = world.node_tree.nodes.get("Background")
        bg.inputs["Color"].default_value = (*srgb(0.18, 0.16, 0.15), 1.0)
        bg.inputs["Strength"].default_value = 0.85
        scene.world = world

        floor_mat = make_material("_QAFloor", base_srgb=(0.20, 0.18, 0.16), roughness=0.72)
        create_mesh_object("_QAPlinth", create_cylinder_bmesh(0.75, 0.80, 0.06, loc=(0, 0, -0.03), segs=40), floor_mat)

        def add_light(name, energy, loc, target, color=(1.0, 0.95, 0.88), size=1.8):
            ld = bpy.data.lights.new(name=name, type="AREA")
            ld.energy = energy
            ld.color = color
            ld.size = size
            lo = bpy.data.objects.new(name, ld)
            lo.location = Vector(loc)
            lo.rotation_euler = (Vector(target) - lo.location).normalized().to_track_quat("-Z", "Y").to_euler()
            scene.collection.objects.link(lo)

        add_light("Key", 240.0, (2.0, -2.5, 2.8), (0, 0, 1.0), (1.0, 0.94, 0.85), 1.8)
        add_light("Fill", 110.0, (-2.2, -1.8, 1.9), (0, 0, 1.0), (0.78, 0.86, 1.0), 2.4)
        add_light("Rim", 170.0, (-1.2, 2.6, 2.3), (0, 0, 1.1), (1.0, 0.93, 0.80), 1.5)

        cam_d = bpy.data.cameras.new("QACam")
        cam_d.lens = 55.0
        cam_o = bpy.data.objects.new("QACam", cam_d)
        scene.collection.objects.link(cam_o)
        scene.camera = cam_o

        scene.render.engine = "BLENDER_EEVEE"
        scene.render.resolution_x = 460
        scene.render.resolution_y = 580
        scene.render.image_settings.file_format = "PNG"
        scene.view_settings.exposure = 0.20

        def set_vis(obj, vis):
            if obj:
                obj.hide_render = not vis
                obj.hide_viewport = not vis

        def configure(hair="hair_1", hat="none", scarf_on=True, j1_on=True, j2_on=True, eye="none"):
            has_hat = hat != "none"
            set_vis(h1, hair == "hair_1" and not has_hat)
            set_vis(h1f, hair == "hair_1" and has_hat)
            set_vis(h2, hair == "hair_2" and not has_hat)
            set_vis(h2f, hair == "hair_2" and has_hat)
            set_vis(hat1, hat == "hat_1")
            set_vis(hat2, hat == "hat_2")
            set_vis(scarf, scarf_on)
            set_vis(j1, j1_on)
            set_vis(j2, j2_on)
            set_vis(eye_hr, eye == "hornrim")
            set_vis(eye_sh, eye == "shades")
            set_vis(eye_ce, eye == "cateye")

        h_mid = 0.86 if is_female else 0.91
        h_bust = 1.46 if is_female else 1.55

        shots = [
            ("full_default", (0.28, -3.15, 1.05), (0.0, 0.0, h_mid), dict(hair="hair_1", hat="hat_1", scarf_on=True, j1_on=True, j2_on=True, eye="none")),
            ("bust_hair1",   (0.22, -1.04, h_bust + 0.04), (0.0, 0.0, h_bust), dict(hair="hair_1", hat="none", scarf_on=False, j1_on=True, j2_on=True, eye="none")),
            ("bust_hair2",   (-0.24, -1.04, h_bust + 0.04), (0.0, 0.0, h_bust), dict(hair="hair_2", hat="none", scarf_on=True, j1_on=True, j2_on=True, eye="cateye" if is_female else "hornrim")),
            ("bust_fedora",  (0.28, -1.10, h_bust + 0.06), (0.0, 0.0, h_bust), dict(hair="hair_2", hat="hat_1", scarf_on=True, j1_on=True, j2_on=True, eye="shades")),
            ("bust_ushanka", (-0.28, -1.10, h_bust + 0.06), (0.0, 0.0, h_bust), dict(hair="hair_1", hat="hat_2", scarf_on=True, j1_on=True, j2_on=True, eye="none")),
            ("rear34",       (-1.55, 2.55, 1.12), (0.0, 0.0, h_mid + 0.04), dict(hair="hair_1", hat="none", scarf_on=True, j1_on=True, j2_on=True, eye="none")),
        ]
        files = []
        for tag, cpos, tgt, cfg in shots:
            configure(**cfg)
            cam_o.location = Vector(cpos)
            cam_o.rotation_euler = (Vector(tgt) - cam_o.location).normalized().to_track_quat("-Z", "Y").to_euler()
            out_png = os.path.join(PREVIEW_DIR, f"{gender}-{tag}.png")
            scene.render.filepath = out_png
            bpy.ops.render.render(write_still=True)
            files.append(out_png)

        sheet = os.path.join(PREVIEW_DIR, f"{gender}-sheet.png")
        subprocess.run(
            ["magick", "montage", *files, "-tile", "3x2", "-geometry", "+6+6", "-background", "#1a1715", sheet],
            check=False,
        )
        print(f"  Sheet saved: {sheet}")


def main():
    argv = sys.argv
    extra = argv[argv.index("--") + 1 :] if "--" in argv else []
    do_preview = "--preview" in extra

    build_operative_glb(is_female=False)
    build_operative_glb(is_female=True)
    build_shared_wardrobe_glb()

    if do_preview:
        render_qa_previews()


if __name__ == "__main__":
    main()
