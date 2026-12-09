#!/usr/bin/env python3
"""
Parametric Blender 5.3 miniature & travel-vehicle sculptor for Pandemic Legacy: Season 0.
Builds all 7 optimized tabletop GLB assets (1,500–5,200 tris each) grounded on Z=0 (+X forward,
+Z up in Blender -> +Y up in glTF/Three.js), with clean `PrimaryBody` materials for per-seat
and per-affiliation tinting, and renders 4-angle EEVEE studio QA sheets.

Run via:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python scripts/build-3d-pieces.py
"""
import bpy
import bmesh
import math
import os
import subprocess
import sys
import tempfile
from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_DIR = os.path.join(ROOT, "apps/ui/src/lib/scene/models")
PREVIEW_DIR = os.path.join(tempfile.gettempdir(), "season0-3d-previews")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

_mats = {}
_meshes = []


def reset_scene():
    global _mats, _meshes
    _mats = {}
    _meshes = []
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(
    name,
    base=(0.6, 0.6, 0.6),
    roughness=0.45,
    metallic=0.0,
    emission_color=None,
    emission_strength=0.0,
    alpha=1.0,
):
    if name in _mats:
        return _mats[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (base[0], base[1], base[2], 1.0)
    bsdf.inputs["Roughness"].default_value = float(roughness)
    bsdf.inputs["Metallic"].default_value = float(metallic)
    if emission_color is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (
                emission_color[0],
                emission_color[1],
                emission_color[2],
                1.0,
            )
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = float(emission_strength)
    if alpha < 0.999 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = float(alpha)
    _mats[name] = mat
    return mat


def _finish_bmesh(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, split_angle=40.0):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth and len(mesh.polygons) > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth and split_angle is not None and split_angle < 179.0:
        mod = obj.modifiers.new(name="EdgeSplit", type="EDGE_SPLIT")
        mod.split_angle = math.radians(split_angle)
        mod.use_edge_angle = True
    bpy.context.scene.collection.objects.link(obj)
    _meshes.append(obj)
    return obj


def add_box(name, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.0, segs=2, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cube(
        bm,
        size=1.0,
        matrix=Matrix.Diagonal((float(size[0]), float(size[1]), float(size[2]), 1.0)),
    )
    if bevel > 0.0:
        max_b = min(size[0], size[1], size[2]) * 0.42
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(float(bevel), max_b),
            segments=int(segs),
            affect="EDGES",
            clamp_overlap=True,
        )
    return _finish_bmesh(name, bm, mat, loc, rot, smooth=smooth)


def add_cylinder(
    name,
    radius=0.2,
    depth=0.5,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    mat=None,
    segs=20,
    radius2=None,
    bevel=0.0,
    smooth=True,
    split_angle=42.0,
):
    bm = bmesh.new()
    r1 = float(radius)
    r2 = float(radius if radius2 is None else radius2)
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=int(segs),
        radius1=r1,
        radius2=r2,
        depth=float(depth),
    )
    if bevel > 0.0:
        cap_edges = [
            e
            for e in bm.edges
            if len(e.link_faces) == 2 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4
        ]
        if cap_edges:
            bmesh.ops.bevel(
                bm,
                geom=cap_edges,
                offset=min(float(bevel), depth * 0.35),
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
            )
    return _finish_bmesh(name, bm, mat, loc, rot, smooth=smooth, split_angle=split_angle)


def add_sphere(name, radius=0.25, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, u_segs=24, v_segs=16):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm,
        u_segments=int(u_segs),
        v_segments=int(v_segs),
        radius=float(radius),
        matrix=Matrix.Diagonal((float(scale[0]), float(scale[1]), float(scale[2]), 1.0)),
    )
    return _finish_bmesh(name, bm, mat, loc, rot, smooth=True, split_angle=180.0)


def add_torus(name, major_r=0.2, minor_r=0.05, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, major_segs=24, minor_segs=10):
    bm = bmesh.new()
    rings = []
    for i in range(int(major_segs)):
        a = 2.0 * math.pi * i / major_segs
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(int(minor_segs)):
            b = 2.0 * math.pi * j / minor_segs
            r = major_r + minor_r * math.cos(b)
            z = minor_r * math.sin(b)
            ring.append(bm.verts.new((r * ca, r * sa, z)))
        rings.append(ring)
    for i in range(len(rings)):
        r0 = rings[i]
        r1 = rings[(i + 1) % len(rings)]
        for j in range(len(r0)):
            jn = (j + 1) % len(r0)
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    return _finish_bmesh(name, bm, mat, loc, rot, smooth=True, split_angle=180.0)


def add_loft(name, rings, mat=None, cap_start=True, cap_end=True, smooth=True, split_angle=48.0):
    bm = bmesh.new()
    vrings = [[bm.verts.new((float(p[0]), float(p[1]), float(p[2]))) for p in ring] for ring in rings]
    n = len(vrings[0])
    for i in range(len(vrings) - 1):
        r0 = vrings[i]
        r1 = vrings[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            try:
                bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            except ValueError:
                pass
    if cap_start:
        try:
            bm.faces.new(list(reversed(vrings[0])))
        except ValueError:
            pass
    if cap_end:
        try:
            bm.faces.new(vrings[-1])
        except ValueError:
            pass
    return _finish_bmesh(name, bm, mat, smooth=smooth, split_angle=split_angle)


def add_tube(name, points, radii, mat=None, segs=12, cap_ends=True):
    pts = [Vector((float(p[0]), float(p[1]), float(p[2]))) for p in points]
    rs = [float(radii)] * len(pts) if isinstance(radii, (int, float)) else [float(r) for r in radii]
    rings = []
    up_ref = Vector((0.0, 0.0, 1.0))
    for i, p in enumerate(pts):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((1.0, 0.0, 0.0))
        ref = Vector((0.0, 1.0, 0.0)) if abs(t.dot(up_ref)) > 0.92 else up_ref
        u = t.cross(ref).normalized()
        v = t.cross(u).normalized()
        r = rs[i]
        ring = []
        for k in range(int(segs)):
            ang = 2.0 * math.pi * k / segs
            pt = p + (u * math.cos(ang) + v * math.sin(ang)) * r
            ring.append((pt.x, pt.y, pt.z))
        rings.append(ring)
    return add_loft(name, rings, mat=mat, cap_start=cap_ends, cap_end=cap_ends, smooth=True, split_angle=90.0)


def add_wheel(prefix, x, y, z, outer_r, width, mat_tire, mat_whitewall, mat_chrome):
    rot_y = (math.pi / 2, 0.0, 0.0)
    add_cylinder(f"{prefix}_Tire", radius=outer_r, depth=width, loc=(x, y, z), rot=rot_y, mat=mat_tire, segs=22, bevel=width * 0.22)
    side = 1.0 if y > 0 else -1.0
    add_cylinder(
        f"{prefix}_WW",
        radius=outer_r * 0.72,
        depth=0.012,
        loc=(x, y + side * (width * 0.48), z),
        rot=rot_y,
        mat=mat_whitewall,
        segs=20,
    )
    add_sphere(
        f"{prefix}_Hub",
        radius=outer_r * 0.44,
        scale=(1.0, 0.35, 1.0),
        loc=(x, y + side * (width * 0.50), z),
        mat=mat_chrome,
        u_segs=18,
        v_segs=10,
    )


# -----------------------------------------------------------------------------
# 1. 1962 SPY ROADSTER (DB4 / 190SL / Alfa Giulietta Spider)
# -----------------------------------------------------------------------------
def build_vehicle_car():
    body = make_material("PrimaryBody", base=(0.56, 0.16, 0.16), roughness=0.22, metallic=0.16)
    chrome = make_material("Chrome", base=(0.90, 0.90, 0.92), roughness=0.12, metallic=0.96)
    rubber = make_material("TireRubber", base=(0.06, 0.06, 0.07), roughness=0.88)
    whitewall = make_material("Whitewall", base=(0.92, 0.90, 0.84), roughness=0.62)
    leather = make_material("InteriorLeather", base=(0.14, 0.08, 0.05), roughness=0.60)
    glass = make_material("WindshieldGlass", base=(0.68, 0.84, 0.90), roughness=0.08, alpha=0.45)
    headlight = make_material("Headlight", base=(0.99, 0.95, 0.82), roughness=0.12, emission_color=(1.0, 0.94, 0.75), emission_strength=1.5)
    taillight = make_material("Taillight", base=(0.76, 0.05, 0.05), roughness=0.16, emission_color=(0.85, 0.07, 0.05), emission_strength=0.6)

    # Smooth sculpted lower monocoque body (11 X stations)
    def body_ring(x, hw, z_bot, z_belt, z_deck, crown=0.03):
        # 12-point cross-section around perimeter (clean tumblehome + rounded rocker panels)
        return [
            (x, -hw * 0.84, z_bot),
            (x, -hw * 0.98, z_bot + (z_belt - z_bot) * 0.35),
            (x, -hw * 1.00, z_belt),
            (x, -hw * 0.86, z_deck),
            (x, -hw * 0.38, z_deck + crown),
            (x,  hw * 0.38, z_deck + crown),
            (x,  hw * 0.86, z_deck),
            (x,  hw * 1.00, z_belt),
            (x,  hw * 0.98, z_bot + (z_belt - z_bot) * 0.35),
            (x,  hw * 0.84, z_bot),
        ]

    # Front nose + hood section (x = 0.24 .. 0.82)
    front_stations = [
        (0.24, 0.355, 0.11, 0.28, 0.34, 0.035),
        (0.42, 0.365, 0.11, 0.28, 0.34, 0.042),
        (0.60, 0.355, 0.115, 0.27, 0.325, 0.035),
        (0.73, 0.320, 0.125, 0.25, 0.295, 0.022),
        (0.81, 0.245, 0.140, 0.21, 0.245, 0.010),
    ]
    add_loft("HoodNose", [body_ring(*s) for s in front_stations], mat=body, split_angle=52.0)

    # Rear trunk & tapered tail section (x = -0.79 .. -0.26)
    rear_stations = [
        (-0.79, 0.265, 0.140, 0.23, 0.285, 0.014),
        (-0.70, 0.335, 0.120, 0.265, 0.330, 0.024),
        (-0.52, 0.365, 0.110, 0.285, 0.355, 0.030),
        (-0.26, 0.355, 0.110, 0.280, 0.345, 0.028),
    ]
    add_loft("RearDeck", [body_ring(*s) for s in rear_stations], mat=body, split_angle=52.0)

    # Open convertible cockpit sills & floor tub (x = -0.28 .. +0.26)
    add_box("FloorPan", size=(0.64, 0.62, 0.07), loc=(0.0, 0.0, 0.14), mat=leather, bevel=0.01)
    for side in (-1, 1):
        add_box(f"DoorSill_{side}", size=(0.56, 0.095, 0.22), loc=(-0.01, side * 0.305, 0.23), mat=body, bevel=0.028)
        # Sleek sculpted front & rear fender arches curving flush into rear tail
        add_loft(
            f"FrontFender_{side}",
            [
                [
                    (x, side * (0.28 + 0.095 * math.sin(a)), 0.255 + 0.125 * math.cos(a))
                    for a in [k * math.pi / 7 for k in range(-3, 5)]
                ]
                for x in (0.18, 0.38, 0.54, 0.72)
            ],
            mat=body,
            cap_start=True,
            cap_end=True,
            split_angle=60.0,
        )
        # Tapered DB4-style rear haunch crease blended smoothly into the rear deck
        add_loft(
            f"RearHaunch_{side}",
            [
                [
                    (x, side * (0.275 + 0.085 * math.sin(a)), 0.25 + (0.125 - 0.018 * (x + 0.26) * -1.0) * math.cos(a))
                    for a in [k * math.pi / 7 for k in range(-3, 5)]
                ]
                for x in (-0.75, -0.58, -0.40, -0.25)
            ],
            mat=body,
            cap_start=True,
            cap_end=True,
            split_angle=60.0,
        )
        # Chrome side spear trim strip
        add_tube(f"SideTrim_{side}", [(-0.68, side * 0.356, 0.262), (0.0, side * 0.358, 0.262), (0.68, side * 0.352, 0.258)], 0.010, mat=chrome, segs=8)

    # Hood intake scoop
    add_box("HoodScoop", size=(0.30, 0.15, 0.045), loc=(0.48, 0.0, 0.375), rot=(0, 0.10, 0), mat=body, bevel=0.015)

    # Interior cockpit: dashboard, sculpted backrest behind driver, steering column & wheel
    add_box("Dashboard", size=(0.14, 0.56, 0.11), loc=(0.21, 0.0, 0.295), mat=leather, bevel=0.022)
    add_box("SeatBack", size=(0.11, 0.52, 0.18), loc=(-0.22, 0.0, 0.255), rot=(0, -0.22, 0), mat=leather, bevel=0.03)
    add_cylinder("SteerCol", radius=0.014, depth=0.20, loc=(0.14, 0.11, 0.31), rot=(0, 1.15, 0), mat=chrome, segs=10)
    add_torus("SteerWheel", major_r=0.078, minor_r=0.012, loc=(0.06, 0.11, 0.345), rot=(0, 1.15, 0), mat=leather, major_segs=18, minor_segs=8)

    # Raked wraparound chrome windshield frame + curved glass pane
    ws_pts = [
        (0.14, -0.32, 0.335),
        (0.24, -0.29, 0.475),
        (0.28, -0.14, 0.495),
        (0.28,  0.14, 0.495),
        (0.24,  0.29, 0.475),
        (0.14,  0.32, 0.335),
    ]
    add_tube("WindshieldFrame", ws_pts, 0.014, mat=chrome, segs=10)
    ws_bot = [(0.14, -0.31, 0.335), (0.27, -0.26, 0.345), (0.31, 0.0, 0.352), (0.27, 0.26, 0.345), (0.14, 0.31, 0.335)]
    ws_top = [(0.23, -0.28, 0.470), (0.26, -0.22, 0.485), (0.28, 0.0, 0.492), (0.26, 0.22, 0.485), (0.23, 0.28, 0.470)]
    add_loft("WindshieldPane", [ws_bot, ws_top], mat=glass, cap_start=False, cap_end=False, split_angle=80.0)

    # Iconic wide low Aston DB4 chrome oval front grille with crisp horizontal bars
    add_box("GrilleRecess", size=(0.04, 0.34, 0.078), loc=(0.805, 0.0, 0.205), mat=leather, bevel=0.022)
    grille_oval = [
        (0.822, 0.175 * math.cos(a), 0.205 + 0.046 * math.sin(a))
        for a in [2.0 * math.pi * k / 24 for k in range(25)]
    ]
    add_tube("GrilleOval", grille_oval, 0.011, mat=chrome, segs=8, cap_ends=False)
    for gz in (0.184, 0.205, 0.226):
        add_box(f"GrilleSlat_{gz:.3f}", size=(0.016, 0.31, 0.008), loc=(0.824, 0.0, gz), mat=chrome)

    # Headlights & Taillights proud of fenders
    for side in (-1, 1):
        add_cylinder(f"HeadBezel_{side}", radius=0.064, depth=0.06, loc=(0.75, side * 0.265, 0.285), rot=(0, math.pi / 2, 0), mat=chrome, segs=18)
        add_sphere(f"HeadLens_{side}", radius=0.052, scale=(0.45, 1.0, 1.0), loc=(0.782, side * 0.265, 0.285), mat=headlight, u_segs=16, v_segs=10)
        add_cylinder(f"TailPod_{side}", radius=0.036, depth=0.05, loc=(-0.77, side * 0.29, 0.30), rot=(0, math.pi / 2, 0), mat=chrome, segs=14)
        add_sphere(f"TailLens_{side}", radius=0.028, scale=(0.55, 1.0, 1.0), loc=(-0.798, side * 0.29, 0.30), mat=taillight, u_segs=12, v_segs=8)
        # Twin chrome exhaust tailpipes
        add_cylinder(f"Exhaust_{side}", radius=0.017, depth=0.12, loc=(-0.79, side * 0.14, 0.115), rot=(0, math.pi / 2, 0), mat=chrome, segs=10)

    # Wraparound chrome bumpers + overriders
    add_tube("FrontBumper", [(0.74, -0.35, 0.155), (0.855, -0.26, 0.155), (0.875, 0.0, 0.155), (0.855, 0.26, 0.155), (0.74, 0.35, 0.155)], 0.022, mat=chrome, segs=10)
    add_tube("RearBumper", [(-0.72, -0.35, 0.165), (-0.83, -0.26, 0.165), (-0.85, 0.0, 0.165), (-0.83, 0.26, 0.165), (-0.72, 0.35, 0.165)], 0.022, mat=chrome, segs=10)
    for bx in (0.865, -0.84):
        for side in (-1, 1):
            add_box(f"Overrider_{bx:.1f}_{side}", size=(0.032, 0.028, 0.075), loc=(bx, side * 0.17, 0.175), mat=chrome, bevel=0.008)

    # 4 detailed wheels resting cleanly on Z = 0
    for wx in (0.49, -0.49):
        add_cylinder(f"Axle_{wx:.1f}", radius=0.022, depth=0.68, loc=(wx, 0.0, 0.15), rot=(math.pi / 2, 0, 0), mat=rubber, segs=10)
        for side in (-1, 1):
            add_wheel(f"W_{wx:.1f}_{side}", wx, side * 0.34, 0.15, 0.15, 0.095, rubber, whitewall, chrome)


# -----------------------------------------------------------------------------
# 2. 1962 COASTAL SPY MOTOR LAUNCH / HARBOR STEAMER FERRY
# -----------------------------------------------------------------------------
def build_vehicle_ferry():
    hull = make_material("PrimaryBody", base=(0.16, 0.34, 0.48), roughness=0.28, metallic=0.10)
    cream = make_material("CreamCabin", base=(0.93, 0.89, 0.80), roughness=0.38)
    wood = make_material("MahoganyDeck", base=(0.30, 0.13, 0.06), roughness=0.26)
    brass = make_material("Brass", base=(0.86, 0.68, 0.28), roughness=0.22, metallic=0.92)
    dark = make_material("DarkTrim", base=(0.08, 0.09, 0.11), roughness=0.62)
    glass = make_material("Glass", base=(0.56, 0.78, 0.84), roughness=0.08, alpha=0.48)

    # Flared 10-station V-hull sweeping smoothly to crisp raised bow (+X) and rounded stern (-X)
    def hull_ring(x, hw, z_keel, z_chine, z_gunwale, deck_crown=0.02):
        return [
            (x, 0.0, z_keel),
            (x, -hw * 0.72, z_chine),
            (x, -hw * 1.00, z_gunwale),
            (x, -hw * 0.90, z_gunwale + deck_crown * 0.6),
            (x, 0.0, z_gunwale + deck_crown),
            (x,  hw * 0.90, z_gunwale + deck_crown * 0.6),
            (x,  hw * 1.00, z_gunwale),
            (x,  hw * 0.72, z_chine),
        ]

    stations = [
        (-0.84, 0.23, 0.03, 0.09, 0.23, 0.015),
        (-0.70, 0.30, 0.01, 0.08, 0.24, 0.020),
        (-0.42, 0.34, 0.00, 0.08, 0.25, 0.022),
        (-0.08, 0.35, 0.00, 0.08, 0.26, 0.025),
        (0.26,  0.33, 0.00, 0.09, 0.28, 0.028),
        (0.54,  0.25, 0.02, 0.11, 0.31, 0.026),
        (0.74,  0.13, 0.05, 0.15, 0.34, 0.018),
        (0.88,  0.02, 0.12, 0.21, 0.37, 0.006),
    ]
    add_loft("HullShell", [hull_ring(*s) for s in stations], mat=hull, split_angle=50.0)

    # Varnished mahogany foredeck & aft deck filling cleanly out to the brass rub-rail
    add_loft(
        "MahoganyDeck",
        [
            [
                (x, -hw * 0.96, zg + 0.004),
                (x, 0.0, zg + dc + 0.018),
                (x,  hw * 0.96, zg + 0.004),
                (x,  hw * 0.96, zg - 0.012),
                (x, -hw * 0.96, zg - 0.012),
            ]
            for (x, hw, _, _, zg, dc) in stations
        ],
        mat=wood,
        split_angle=45.0,
    )

    # Sweeping brass rub-rail along both sides of hull
    for side in (-1, 1):
        rail = [(x, side * (hw + 0.008), zg) for (x, hw, _, _, zg, _) in stations]
        add_tube(f"BrassRubRail_{side}", rail, 0.014, mat=brass, segs=8)

    # Cream mid-century deckhouse cabin superstructure
    add_box("MainCabin", size=(0.78, 0.48, 0.19), loc=(-0.10, 0.0, 0.35), mat=cream, bevel=0.032)
    add_box("CabinRoofTrim", size=(0.82, 0.51, 0.032), loc=(-0.10, 0.0, 0.45), mat=wood, bevel=0.012)
    # Raked forward cabin windows (proud of cabin front)
    add_box("ForwardGlass", size=(0.04, 0.38, 0.09), loc=(0.285, 0.0, 0.365), rot=(0, -0.25, 0), mat=glass, bevel=0.008)
    # Brass-ringed side portholes proud of cabin walls
    for side in (-1, 1):
        for px in (-0.34, -0.14, 0.06):
            add_torus(f"PortholeRim_{side}_{px:.1f}", major_r=0.036, minor_r=0.009, loc=(px, side * 0.244, 0.36), rot=(math.pi / 2, 0, 0), mat=brass, major_segs=14, minor_segs=6)
            add_cylinder(f"PortholeGlass_{side}_{px:.1f}", radius=0.031, depth=0.01, loc=(px, side * 0.242, 0.36), rot=(math.pi / 2, 0, 0), mat=dark, segs=12)

    # Open upper flying bridge with slanted brass windscreen & ship's wheel (clear socket at X=+0.08, Z=0.45..0.68)
    add_tube("BridgeCoaming", [(-0.08, -0.21, 0.48), (0.24, -0.21, 0.48), (0.28, 0.0, 0.49), (0.24, 0.21, 0.48), (-0.08, 0.21, 0.48)], 0.016, mat=brass, segs=8)
    ws_b = [(0.16, -0.20, 0.47), (0.25, -0.16, 0.47), (0.27, 0.0, 0.48), (0.25, 0.16, 0.47), (0.16, 0.20, 0.47)]
    ws_t = [(0.12, -0.18, 0.58), (0.20, -0.14, 0.59), (0.22, 0.0, 0.60), (0.20, 0.14, 0.59), (0.12, 0.18, 0.58)]
    add_loft("BridgeWindscreen", [ws_b, ws_t], mat=glass, cap_start=False, cap_end=False)
    add_tube("BridgeWindFrame", [(0.16, -0.20, 0.47), (0.12, -0.18, 0.58), (0.22, 0.0, 0.60), (0.12, 0.18, 0.58), (0.16, 0.20, 0.47)], 0.011, mat=brass, segs=8)
    # Brass ship's helm wheel
    add_cylinder("HelmPost", radius=0.018, depth=0.11, loc=(0.17, 0.0, 0.50), mat=wood, segs=10)
    add_torus("HelmWheel", major_r=0.055, minor_r=0.010, loc=(0.14, 0.0, 0.545), rot=(0, 1.35, 0), mat=brass, major_segs=16, minor_segs=6)

    # Classic raked cream-and-black steamer funnel stack aft of flying bridge
    add_cylinder("FunnelBody", radius=0.085, radius2=0.072, depth=0.25, loc=(-0.29, 0.0, 0.56), rot=(0, -0.16, 0), mat=cream, segs=20)
    add_cylinder("FunnelBand", radius=0.082, radius2=0.078, depth=0.065, loc=(-0.30, 0.0, 0.61), rot=(0, -0.16, 0), mat=hull, segs=20)
    add_cylinder("FunnelCap", radius=0.076, radius2=0.072, depth=0.055, loc=(-0.31, 0.0, 0.675), rot=(0, -0.16, 0), mat=dark, segs=20)
    add_cylinder("WhistlePipe", radius=0.011, depth=0.19, loc=(-0.20, 0.0, 0.58), rot=(0, -0.16, 0), mat=brass, segs=8)

    # Bow cleat, deck mast flagstaff, stern bollards, life-ring
    add_cylinder("BowCleat", radius=0.016, depth=0.05, loc=(0.68, 0.0, 0.35), mat=brass, segs=8)
    add_cylinder("BowStaff", radius=0.008, depth=0.16, loc=(0.79, 0.0, 0.42), rot=(0, 0.22, 0), mat=brass, segs=8)
    for side in (-1, 1):
        add_cylinder(f"SternBollard_{side}", radius=0.018, depth=0.05, loc=(-0.72, side * 0.19, 0.27), mat=brass, segs=10)
    add_torus("LifeRing", major_r=0.058, minor_r=0.018, loc=(-0.50, 0.0, 0.37), rot=(0, math.pi / 2, 0), mat=cream, major_segs=16, minor_segs=8)


# -----------------------------------------------------------------------------
# 3. 1962 TWIN-PROP COVERT TRANSPORT AIRLINER (DC-3 / Electra / Dove)
# -----------------------------------------------------------------------------
def build_vehicle_plane():
    livery = make_material("PrimaryBody", base=(0.66, 0.16, 0.14), roughness=0.25, metallic=0.20)
    alum = make_material("Aluminum", base=(0.82, 0.85, 0.88), roughness=0.24, metallic=0.82)
    dark = make_material("DarkMetal", base=(0.13, 0.14, 0.16), roughness=0.38, metallic=0.65)
    interior = make_material("CockpitInterior", base=(0.10, 0.11, 0.12), roughness=0.78)
    glass = make_material("Glass", base=(0.56, 0.74, 0.82), roughness=0.08, alpha=0.45)

    # 13-station smooth lofted brushed-aluminum fuselage pointing along +X
    def fuse_ring(x, ry, rz, zc=0.32, segs=20):
        pts = []
        for k in range(segs):
            a = 2.0 * math.pi * k / segs
            pts.append((x, ry * math.cos(a), zc + rz * math.sin(a)))
        return pts

    f_stations = [
        (-0.84, 0.022, 0.030, 0.36),
        (-0.68, 0.055, 0.068, 0.35),
        (-0.46, 0.095, 0.105, 0.335),
        (-0.18, 0.130, 0.140, 0.325),
        (0.12,  0.140, 0.148, 0.325),
        (0.36,  0.135, 0.140, 0.320),
        (0.56,  0.115, 0.115, 0.305),
        (0.71,  0.082, 0.082, 0.295),
        (0.81,  0.042, 0.042, 0.290),
        (0.85,  0.012, 0.012, 0.290),
    ]
    add_loft("Fuselage", [fuse_ring(*s) for s in f_stations], mat=alum, split_angle=70.0)

    # Nose tip livery cap + bold cheatline livery stripes proud on both flanks
    add_sphere("NoseCap", radius=0.052, scale=(1.2, 0.88, 0.88), loc=(0.80, 0.0, 0.292), mat=livery, u_segs=16, v_segs=10)
    for side in (-1, 1):
        stripe = [(x, side * (ry + 0.006), zc) for (x, ry, _, zc) in f_stations[1:8]]
        add_tube(f"Cheatline_{side}", stripe, 0.014, mat=livery, segs=8)
        # Cabin passenger windows proud along fuselage
        for wx in (-0.34, -0.20, -0.06, 0.08):
            add_box(f"CabinWin_{side}_{wx:.2f}", size=(0.065, 0.018, 0.045), loc=(wx, side * 0.132, 0.345), mat=dark, bevel=0.008)

    # Recessed cockpit bezel & wraparound windshield framing (leaves X=0.34, Z=0.38..0.58 clear for live pilot face)
    add_box("CockpitCoaming", size=(0.24, 0.19, 0.065), loc=(0.35, 0.0, 0.425), mat=interior, bevel=0.018)
    add_tube("CockpitArch", [(0.26, -0.105, 0.44), (0.44, -0.095, 0.46), (0.50, 0.0, 0.465), (0.44, 0.095, 0.46), (0.26, 0.105, 0.44)], 0.012, mat=alum, segs=8)
    add_loft(
        "CockpitCanopy",
        [
            [(0.43, -0.095, 0.415), (0.51, -0.06, 0.405), (0.53, 0.0, 0.40), (0.51, 0.06, 0.405), (0.43, 0.095, 0.415)],
            [(0.38, -0.085, 0.468), (0.45, -0.055, 0.472), (0.47, 0.0, 0.475), (0.45, 0.055, 0.472), (0.38, 0.085, 0.468)],
        ],
        mat=glass,
        cap_start=False,
        cap_end=False,
    )

    # Airfoil-profile tapered low wings with subtle dihedral
    def airfoil_ring(y, x_le, chord, thick, z_mid):
        pts = [
            (x_le, y, z_mid),
            (x_le - chord * 0.18, y, z_mid + thick * 0.48),
            (x_le - chord * 0.45, y, z_mid + thick * 0.42),
            (x_le - chord * 0.78, y, z_mid + thick * 0.22),
            (x_le - chord, y, z_mid),
            (x_le - chord * 0.75, y, z_mid - thick * 0.18),
            (x_le - chord * 0.35, y, z_mid - thick * 0.30),
            (x_le - chord * 0.12, y, z_mid - thick * 0.22),
        ]
        return pts

    for side in (-1, 1):
        w_stations = [
            (side * 0.08, 0.26, 0.40, 0.070, 0.245),
            (side * 0.38, 0.24, 0.34, 0.056, 0.260),
            (side * 0.70, 0.18, 0.24, 0.040, 0.285),
            (side * 0.88, 0.13, 0.17, 0.026, 0.300),
        ]
        if side < 0:
            w_stations = list(reversed(w_stations))
        add_loft(f"Wing_{side}", [airfoil_ring(*s) for s in w_stations], mat=alum, split_angle=50.0)
        # Painted livery rounded wingtips
        add_sphere(f"Wingtip_{side}", radius=0.085, scale=(1.05, 0.58, 0.22), loc=(0.045, side * 0.905, 0.302), mat=livery, u_segs=14, v_segs=10)

        # Twin streamlined radial engine nacelles + cowlings + spinners + 3 pitched propeller blades
        ny = side * 0.36
        add_cylinder(f"Nacelle_{side}", radius=0.064, radius2=0.058, depth=0.32, loc=(0.20, ny, 0.255), rot=(0, math.pi / 2, 0), mat=alum, segs=18)
        add_cylinder(f"Cowl_{side}", radius=0.068, radius2=0.062, depth=0.075, loc=(0.36, ny, 0.255), rot=(0, math.pi / 2, 0), mat=dark, segs=18)
        add_cylinder(f"Spinner_{side}", radius=0.032, radius2=0.006, depth=0.075, loc=(0.43, ny, 0.255), rot=(0, math.pi / 2, 0), mat=livery, segs=14)
        for bi in range(3):
            ang = bi * (2.0 * math.pi / 3.0) + (0.4 if side > 0 else -0.4)
            by = ny + math.cos(ang) * 0.088
            bz = 0.255 + math.sin(ang) * 0.088
            add_box(f"Prop_{side}_{bi}", size=(0.012, 0.165, 0.028), loc=(0.41, by, bz), rot=(ang, 0.28, 0), mat=dark, bevel=0.004)

    # Swept dorsal vertical tailfin + horizontal tailplanes
    fin_stations = [
        [(-0.82, -0.022, 0.37), (-0.50, -0.022, 0.35), (-0.50, 0.022, 0.35), (-0.82, 0.022, 0.37)],
        [(-0.85, -0.016, 0.56), (-0.64, -0.016, 0.55), (-0.64, 0.016, 0.55), (-0.85, 0.016, 0.56)],
        [(-0.84, -0.010, 0.67), (-0.72, -0.010, 0.66), (-0.72, 0.010, 0.66), (-0.84, 0.010, 0.67)],
    ]
    add_loft("TailFin", fin_stations, mat=livery, split_angle=42.0)
    for side in (-1, 1):
        t_stations = [
            (side * 0.03, -0.62, 0.20, 0.028, 0.36),
            (side * 0.34, -0.69, 0.12, 0.018, 0.37),
        ]
        if side < 0:
            t_stations = list(reversed(t_stations))
        add_loft(f"Tailplane_{side}", [airfoil_ring(*s) for s in t_stations], mat=alum, split_angle=45.0)

    # Clean retractable-style landing struts & tires so plane sits solidly at Z=0 on display mats
    for side in (-1, 1):
        add_cylinder(f"MainStrut_{side}", radius=0.014, depth=0.17, loc=(0.16, side * 0.36, 0.14), mat=dark, segs=8)
        add_cylinder(f"MainWheel_{side}", radius=0.068, depth=0.044, loc=(0.16, side * 0.36, 0.068), rot=(math.pi / 2, 0, 0), mat=dark, segs=16, bevel=0.01)
    add_cylinder("TailStrut", radius=0.010, depth=0.14, loc=(-0.70, 0.0, 0.24), rot=(0, 0.3, 0), mat=dark, segs=8)
    add_cylinder("TailWheel", radius=0.036, depth=0.028, loc=(-0.72, 0.0, 0.16), rot=(math.pi / 2, 0, 0), mat=dark, segs=12)


# -----------------------------------------------------------------------------
# 4. 1962 SURVEILLANCE TEAM PANEL VAN (VW Type 2 / Ford Thames miniature)
# -----------------------------------------------------------------------------
def build_piece_van():
    body = make_material("PrimaryBody", base=(0.18, 0.38, 0.64), roughness=0.30, metallic=0.08)
    cream = make_material("RoofCream", base=(0.92, 0.88, 0.79), roughness=0.42)
    chrome = make_material("Chrome", base=(0.88, 0.88, 0.90), roughness=0.15, metallic=0.92)
    rubber = make_material("TireRubber", base=(0.06, 0.06, 0.07), roughness=0.88)
    glass = make_material("Glass", base=(0.14, 0.22, 0.30), roughness=0.10)
    light = make_material("Headlight", base=(0.98, 0.94, 0.80), roughness=0.14, emission_color=(1.0, 0.94, 0.76), emission_strength=1.1)

    # Lower painted cargo & cab hull (flat crisp cargo sides at Y=±0.29 for affiliation medallions)
    add_box("VanLower", size=(1.22, 0.58, 0.27), loc=(0.0, 0.0, 0.255), mat=body, bevel=0.036, segs=3)
    # Upper two-tone cream cabin & smooth rounded roof dome (zero stair-step lip)
    add_box("VanUpper", size=(1.19, 0.56, 0.255), loc=(-0.005, 0.0, 0.49), mat=cream, bevel=0.072, segs=4)

    # Split forward-control windshield & cab side windows (proud of upper cab)
    for side in (-1, 1):
        add_box(f"Windshield_{side}", size=(0.035, 0.21, 0.14), loc=(0.578, side * 0.125, 0.475), rot=(0, -0.10, 0), mat=glass, bevel=0.008)
        add_box(f"CabSideWin_{side}", size=(0.24, 0.025, 0.13), loc=(0.39, side * 0.275, 0.475), mat=glass, bevel=0.008)
        # Cargo recessed trim frame around the affiliation medallion space
        add_box(f"SideBelt_{side}", size=(1.16, 0.024, 0.028), loc=(0.0, side * 0.288, 0.38), mat=chrome, bevel=0.006)
        # Dual round chrome headlights proud on nose
        add_cylinder(f"HeadBezel_{side}", radius=0.056, depth=0.04, loc=(0.605, side * 0.185, 0.275), rot=(0, math.pi / 2, 0), mat=chrome, segs=16)
        add_sphere(f"HeadLens_{side}", radius=0.046, scale=(0.45, 1.0, 1.0), loc=(0.625, side * 0.185, 0.275), mat=light, u_segs=14, v_segs=8)
        # Rear taillights
        add_box(f"RearLight_{side}", size=(0.025, 0.048, 0.075), loc=(-0.608, side * 0.21, 0.275), mat=chrome, bevel=0.006)

    # Classic VW-style chrome nose emblem bar
    add_cylinder("NoseEmblem", radius=0.052, depth=0.024, loc=(0.612, 0.0, 0.32), rot=(0, math.pi / 2, 0), mat=chrome, segs=16)
    add_tube("FrontBumper", [(0.58, -0.30, 0.155), (0.645, -0.24, 0.155), (0.655, 0.0, 0.155), (0.645, 0.24, 0.155), (0.58, 0.30, 0.155)], 0.022, mat=chrome, segs=8)
    add_tube("RearBumper", [(-0.58, -0.30, 0.155), (-0.645, -0.24, 0.155), (-0.655, 0.0, 0.155), (-0.645, 0.24, 0.155), (-0.58, 0.30, 0.155)], 0.022, mat=chrome, segs=8)

    # Surveillance roof rack + covert DF loop aerial
    add_tube("RoofRack", [(-0.46, -0.21, 0.655), (0.28, -0.21, 0.655), (0.28, 0.21, 0.655), (-0.46, 0.21, 0.655), (-0.46, -0.21, 0.655)], 0.012, mat=chrome, segs=8)
    for rx in (-0.42, -0.10, 0.24):
        for side in (-1, 1):
            add_cylinder(f"RackPost_{rx:.1f}_{side}", radius=0.009, depth=0.05, loc=(rx, side * 0.21, 0.63), mat=chrome, segs=6)
    add_cylinder("AerialStem", radius=0.011, depth=0.07, loc=(-0.18, 0.0, 0.655), mat=chrome, segs=8)
    add_torus("DFLoop", major_r=0.075, minor_r=0.012, loc=(-0.18, 0.0, 0.755), rot=(0, math.pi / 2, 0), mat=chrome, major_segs=18, minor_segs=8)

    # 4 chunky tabletop wheels resting on Z=0
    for wx in (0.37, -0.36):
        for side in (-1, 1):
            add_wheel(f"VanW_{wx:.1f}_{side}", wx, side * 0.28, 0.13, 0.13, 0.088, rubber, cream, chrome)


# -----------------------------------------------------------------------------
# 5. 1962 NOIR ENEMY SPY AGENT FIGURINE (Trenchcoat + Upturned Collar + Fedora + Shades)
# -----------------------------------------------------------------------------
def build_piece_agent():
    coat = make_material("PrimaryBody", base=(0.09, 0.10, 0.12), roughness=0.48)
    band = make_material("HatBand", base=(0.72, 0.14, 0.14), roughness=0.38)
    shirt = make_material("ShirtCollar", base=(0.86, 0.82, 0.74), roughness=0.68)
    skin = make_material("SkinShadow", base=(0.72, 0.60, 0.48), roughness=0.58)
    shades = make_material("Shades", base=(0.015, 0.015, 0.02), roughness=0.06, metallic=0.25)
    brass = make_material("PlinthRim", base=(0.78, 0.62, 0.28), roughness=0.26, metallic=0.88)

    # Weighted circular tabletop plinth with aged-brass beveled rim
    add_cylinder("PlinthBase", radius=0.27, radius2=0.252, depth=0.068, loc=(0, 0, 0.034), mat=coat, segs=28, bevel=0.01)
    add_torus("PlinthBrass", major_r=0.262, minor_r=0.016, loc=(0, 0, 0.056), mat=brass, major_segs=28, minor_segs=8)

    # Sculpted flared double-breasted trench coat with wide shoulders & clear waist silhouette
    def coat_ring(z, rx, ry, x_off=0.0, segs=24):
        pts = []
        for k in range(segs):
            a = 2.0 * math.pi * k / segs
            ripple = 1.0 + 0.045 * math.cos(5 * a)
            pts.append((x_off + rx * ripple * math.cos(a), ry * ripple * math.sin(a), z))
        return pts

    c_stations = [
        (0.06, 0.205, 0.230, -0.01),
        (0.18, 0.180, 0.205, -0.005),
        (0.35, 0.146, 0.172, 0.0),
        (0.45, 0.130, 0.156, 0.005),  # sharply belted waist
        (0.59, 0.158, 0.228, 0.012),  # broad coat chest
        (0.71, 0.142, 0.262, 0.014),  # dramatic hunched shoulders
        (0.77, 0.092, 0.148, 0.016),  # collar base
    ]
    add_loft("TrenchCoat", [coat_ring(*s) for s in c_stations], mat=coat, split_angle=62.0)

    # Subtle side arms tucked into coat pockets so torso reads unmistakably human from top-down camera
    for side in (-1, 1):
        add_tube(
            f"Arm_{side}",
            [(0.01, side * 0.22, 0.69), (0.04, side * 0.235, 0.54), (0.10, side * 0.165, 0.41)],
            [0.062, 0.058, 0.048],
            mat=coat,
            segs=12,
        )
        # Wide peaked trenchcoat lapels framing contrasting cream shirt V-neck
        add_box(
            f"Lapel_{side}",
            size=(0.036, 0.088, 0.165),
            loc=(0.148, side * 0.072, 0.655),
            rot=(side * 0.18, 0.12, side * 0.26),
            mat=coat,
            bevel=0.008,
        )

    # Contrasting pale dress shirt V-neck & dark crimson espionage tie visible from overhead tabletop angle
    add_box("ShirtV", size=(0.045, 0.115, 0.135), loc=(0.128, 0.0, 0.675), rot=(0, 0.14, 0), mat=shirt, bevel=0.008)
    add_box("TieBlade", size=(0.025, 0.036, 0.125), loc=(0.152, 0.0, 0.655), rot=(0, 0.14, 0), mat=band, bevel=0.006)

    # Waist belt & brass buckle proud of coat waist
    add_torus("CoatBelt", major_r=0.162, minor_r=0.025, loc=(0.006, 0.0, 0.455), mat=coat, major_segs=24, minor_segs=8)
    add_box("BeltBuckle", size=(0.036, 0.078, 0.056), loc=(0.154, 0.0, 0.455), mat=brass, bevel=0.008)
    for bz in (0.535, 0.605):
        for side in (-1, 1):
            add_sphere(f"Btn_{bz:.2f}_{side}", radius=0.016, loc=(0.154, side * 0.062, bz), mat=brass, u_segs=10, v_segs=6)

    # High upturned noir trenchcoat collar wings framing jaw and cheeks
    collar_bot = [(0.015 + 0.105 * math.cos(a), 0.135 * math.sin(a), 0.735) for a in [math.pi * (0.24 + 1.52 * k / 14) for k in range(15)]]
    collar_top = [(0.005 + 0.148 * math.cos(a), 0.175 * math.sin(a), 0.875) for a in [math.pi * (0.24 + 1.52 * k / 14) for k in range(15)]]
    add_loft("UpturnedCollar", [collar_bot, collar_top], mat=coat, cap_start=False, cap_end=False, split_angle=45.0)

    # Sculpted head slightly tilted forward beneath wide snap-brim fedora
    add_sphere("Head", radius=0.102, scale=(1.06, 0.94, 1.12), loc=(0.036, 0.0, 0.858), mat=skin, u_segs=20, v_segs=14)

    # Bold glossy rectangular spy sunglasses protruding cleanly under the brim
    for side in (-1, 1):
        add_box(f"ShadeLens_{side}", size=(0.038, 0.066, 0.044), loc=(0.136, side * 0.048, 0.870), mat=shades, bevel=0.007)
    add_box("ShadeBridge", size=(0.028, 0.048, 0.016), loc=(0.138, 0.0, 0.878), mat=shades)

    # Dramatic wide snap-brim fedora with sculpted teardrop crown & vivid crimson ribbon
    hat_tilt = (0.04, 0.13, 0.0)
    add_cylinder("FedoraBrim", radius=0.258, radius2=0.252, depth=0.022, loc=(0.032, 0.0, 0.942), rot=hat_tilt, mat=coat, segs=28, bevel=0.009)
    crown_rings = [
        [(0.024 + 0.132 * math.cos(a), 0.122 * math.sin(a), 0.950) for a in [2.0 * math.pi * k / 24 for k in range(24)]],
        [(0.022 + 0.122 * math.cos(a), 0.112 * math.sin(a), 1.015) for a in [2.0 * math.pi * k / 24 for k in range(24)]],
        [(0.018 + 0.098 * math.cos(a), 0.086 * math.sin(a), 1.068) for a in [2.0 * math.pi * k / 24 for k in range(24)]],
        [(0.018 + 0.056 * math.cos(a), 0.048 * math.sin(a), 1.058) for a in [2.0 * math.pi * k / 24 for k in range(24)]],
    ]
    add_loft("FedoraCrown", crown_rings, mat=coat, split_angle=70.0)
    add_cylinder("FedoraBand", radius=0.138, radius2=0.134, depth=0.034, loc=(0.026, 0.0, 0.968), rot=hat_tilt, mat=band, segs=24)


# -----------------------------------------------------------------------------
# 6. 1962 MID-CENTURY MODERNIST SAFEHOUSE (Flat-roofed 2x3 window silhouette)
# -----------------------------------------------------------------------------
def build_piece_safehouse():
    wall = make_material("PrimaryBody", base=(0.86, 0.82, 0.74), roughness=0.66)
    slate = make_material("RoofSlate", base=(0.20, 0.24, 0.29), roughness=0.72)
    win = make_material("WindowInk", base=(0.06, 0.11, 0.19), roughness=0.14, emission_color=(0.86, 0.62, 0.24), emission_strength=0.12)
    door = make_material("DoorBrass", base=(0.24, 0.44, 0.64), roughness=0.35, metallic=0.42)

    W, D, H = 0.72, 0.58, 0.84
    # Stepped beveled limestone foundation plinth (Z = 0 .. 0.09)
    add_box("PlinthLow", size=(W + 0.12, D + 0.12, 0.045), loc=(0, 0, 0.0225), mat=slate, bevel=0.01)
    add_box("PlinthHigh", size=(W + 0.06, D + 0.06, 0.045), loc=(0, 0, 0.0675), mat=wall, bevel=0.008)

    # Clean rectangular modernist building mass (Z = 0.09 .. 0.93)
    z0 = 0.09
    add_box("MainFacade", size=(W, D, H), loc=(0, 0, z0 + H / 2), mat=wall, bevel=0.018)

    # Subtle architectural horizontal concrete stringcourses (exact flush perimeter)
    for sz in (z0 + 0.28, z0 + 0.56, z0 + H - 0.02):
        add_box(f"String_{sz:.2f}", size=(W + 0.036, D + 0.036, 0.026), loc=(0, 0, sz), mat=slate, bevel=0.006)

    # Flat parapet roof seated EXACTLY flush on top of MainFacade (Z = 0.93 .. 1.02) — ZERO floating bars!
    roof_z = z0 + H
    add_box("RoofDeck", size=(W - 0.02, D - 0.02, 0.022), loc=(0, 0, roof_z + 0.011), mat=slate)
    pt = 0.055  # parapet wall thickness
    ph = 0.085  # parapet wall height
    add_box("ParapetFront", size=(pt, D + 0.02, ph), loc=( W / 2 - pt / 2 + 0.005, 0, roof_z + ph / 2), mat=slate, bevel=0.008)
    add_box("ParapetBack",  size=(pt, D + 0.02, ph), loc=(-W / 2 + pt / 2 - 0.005, 0, roof_z + ph / 2), mat=slate, bevel=0.008)
    add_box("ParapetRight", size=(W + 0.02, pt, ph), loc=(0,  D / 2 - pt / 2 + 0.005, roof_z + ph / 2), mat=slate, bevel=0.008)
    add_box("ParapetLeft",  size=(W + 0.02, pt, ph), loc=(0, -D / 2 + pt / 2 - 0.005, roof_z + ph / 2), mat=slate, bevel=0.008)

    # Rooftop skylight hatch & subtle covert radio dipole mast
    add_box("Skylight", size=(0.18, 0.14, 0.055), loc=(-0.12, 0.09, roof_z + 0.045), mat=slate, bevel=0.01)
    add_box("SkylightGlass", size=(0.14, 0.10, 0.016), loc=(-0.12, 0.09, roof_z + 0.075), mat=win, bevel=0.004)
    add_cylinder("AerialMast", radius=0.010, depth=0.26, loc=(0.16, -0.14, roof_z + 0.14), mat=door, segs=8)
    add_cylinder("AerialDipole", radius=0.007, depth=0.22, loc=(0.16, -0.14, roof_z + 0.25), rot=(math.pi / 2, 0, 0), mat=door, segs=8)

    # 2x3 grid of crisp modernist windows PROUD of BOTH front (+X) and back (-X) facades
    for side in (-1, 1):
        wx = side * (W / 2 + 0.008)
        for row_i, wz in enumerate((z0 + 0.42, z0 + 0.68)):
            for col_i, wy in enumerate((-0.17, 0.0, 0.17)):
                add_box(f"WinFrame_{side}_{row_i}_{col_i}", size=(0.024, 0.125, 0.155), loc=(wx, wy, wz), mat=slate, bevel=0.005)
                add_box(f"WinGlass_{side}_{row_i}_{col_i}", size=(0.012, 0.098, 0.128), loc=(wx + side * 0.010, wy, wz), mat=win)
                # Horizontal mullion + sill
                add_box(f"WinSill_{side}_{row_i}_{col_i}", size=(0.040, 0.140, 0.020), loc=(wx + side * 0.008, wy, wz - 0.082), mat=slate, bevel=0.004)
        # Ground-floor flanking windows beside central doorway
        for col_i, wy in enumerate((-0.19, 0.19)):
            wz = z0 + 0.15
            add_box(f"GWinFrame_{side}_{col_i}", size=(0.024, 0.12, 0.13), loc=(wx, wy, wz), mat=slate, bevel=0.005)
            add_box(f"GWinGlass_{side}_{col_i}", size=(0.012, 0.094, 0.105), loc=(wx + side * 0.010, wy, wz), mat=win)

    # Side wall vertical stairwell windows (proud on ±Y)
    for side in (-1, 1):
        wy = side * (D / 2 + 0.008)
        for wz in (z0 + 0.24, z0 + 0.50, z0 + 0.72):
            add_box(f"SideWin_{side}_{wz:.2f}", size=(0.14, 0.022, 0.13), loc=(0.0, wy, wz), mat=slate, bevel=0.005)
            add_box(f"SideGlass_{side}_{wz:.2f}", size=(0.11, 0.012, 0.10), loc=(0.0, wy + side * 0.009, wz), mat=win)

    # Stepped modernist front entry stoop, doorway, and concrete canopy lintel (+X front)
    add_box("DoorFrame", size=(0.032, 0.165, 0.22), loc=(W / 2 + 0.010, 0, z0 + 0.11), mat=slate, bevel=0.006)
    add_box("DoorLeaf",  size=(0.022, 0.125, 0.195), loc=(W / 2 + 0.020, 0, z0 + 0.10), mat=door, bevel=0.004)
    add_box("DoorCanopy", size=(0.12, 0.22, 0.028), loc=(W / 2 + 0.055, 0, z0 + 0.235), mat=slate, bevel=0.006)
    add_box("EntryStep1", size=(0.12, 0.24, 0.042), loc=(W / 2 + 0.07, 0, 0.021), mat=slate, bevel=0.006)
    add_box("EntryStep2", size=(0.08, 0.20, 0.042), loc=(W / 2 + 0.05, 0, 0.062), mat=wall, bevel=0.006)


# -----------------------------------------------------------------------------
# 7. 1962 ORBITAL RECONNAISSANCE SATELLITE (Sputnik / Corona KH-4)
# -----------------------------------------------------------------------------
def build_piece_satellite():
    bus = make_material("PrimaryBody", base=(0.48, 0.62, 0.76), roughness=0.22, metallic=0.84)
    brass = make_material("Brass", base=(0.86, 0.68, 0.28), roughness=0.22, metallic=0.92)
    lens = make_material("Lens", base=(0.04, 0.09, 0.18), roughness=0.04, metallic=0.12)
    base_dark = make_material("BaseDark", base=(0.11, 0.13, 0.16), roughness=0.72)

    # Weighted matte-slate tabletop plinth + turned brass display stalk
    add_cylinder("SatPlinth", radius=0.24, radius2=0.21, depth=0.065, loc=(0, 0, 0.0325), mat=base_dark, segs=28, bevel=0.012)
    add_cylinder("SatCollar", radius=0.065, radius2=0.042, depth=0.055, loc=(0, 0, 0.085), mat=brass, segs=18)
    add_cylinder("SatStalk",  radius=0.016, radius2=0.012, depth=0.44, loc=(0, 0, 0.32), mat=brass, segs=12)

    # Silky smooth spherical Sputnik/Corona pressure hull pitched gently downward toward +X
    cz = 0.64
    add_sphere("SatHull", radius=0.215, loc=(0.04, 0.0, cz), mat=bus, u_segs=32, v_segs=20)
    # Riveted equatorial brass flange ring
    add_torus("EquatorialRing", major_r=0.218, minor_r=0.018, loc=(0.04, 0.0, cz), rot=(0, math.pi / 2 + 0.25, 0), mat=brass, major_segs=28, minor_segs=8)
    # Aft conical instrumentation section
    add_cylinder("AftCone", radius=0.145, radius2=0.072, depth=0.18, loc=(-0.15, 0.0, cz + 0.05), rot=(0, math.pi / 2 - 0.25, 0), mat=bus, segs=22, bevel=0.01)

    # Optical spy-camera telescope shroud & dark glass lens pointing forward-down (+X, -Z)
    add_cylinder("CameraBarrel", radius=0.082, radius2=0.096, depth=0.14, loc=(0.24, 0.0, cz - 0.06), rot=(0, math.pi / 2 + 0.32, 0), mat=brass, segs=22, bevel=0.008)
    add_sphere("CameraLens", radius=0.078, scale=(0.42, 1.0, 1.0), loc=(0.30, 0.0, cz - 0.08), rot=(0, 0.32, 0), mat=lens, u_segs=20, v_segs=12)

    # Dorsal parabolic telemetry dish + feed horn
    add_cylinder("DishPost", radius=0.014, depth=0.09, loc=(0.02, 0.0, cz + 0.24), mat=brass, segs=10)
    add_sphere("DishBowl", radius=0.115, scale=(0.35, 1.0, 1.0), loc=(0.05, 0.0, cz + 0.30), rot=(0, -0.35, 0), mat=bus, u_segs=20, v_segs=12)
    add_torus("DishRim", major_r=0.115, minor_r=0.010, loc=(0.06, 0.0, cz + 0.305), rot=(0, math.pi / 2 - 0.35, 0), mat=brass, major_segs=22, minor_segs=6)
    add_cylinder("DishFeed", radius=0.008, depth=0.09, loc=(0.10, 0.0, cz + 0.32), rot=(0, math.pi / 2 - 0.35, 0), mat=brass, segs=8)

    # 4 iconic Sputnik swept dipole whisker antennas angling gracefully backward
    for i, ang in enumerate((0.68, 2.46, 3.82, 5.60)):
        dy = math.cos(ang)
        dz = math.sin(ang)
        p0 = (-0.06, dy * 0.16, cz + 0.02 + dz * 0.16)
        p1 = (-0.34, dy * 0.34, cz + 0.10 + dz * 0.34)
        p2 = (-0.66, dy * 0.50, cz + 0.18 + dz * 0.50)
        add_tube(f"Antenna_{i}", [p0, p1, p2], [0.015, 0.010, 0.005], mat=brass, segs=8)
        add_sphere(f"AntennaTip_{i}", radius=0.012, loc=p2, mat=brass, u_segs=8, v_segs=6)


BUILDERS = {
    "vehicle-car": build_vehicle_car,
    "vehicle-ferry": build_vehicle_ferry,
    "vehicle-plane": build_vehicle_plane,
    "piece-van": build_piece_van,
    "piece-agent": build_piece_agent,
    "piece-safehouse": build_piece_safehouse,
    "piece-satellite": build_piece_satellite,
}


def export_and_preview(model_id):
    scene = bpy.context.scene
    deps = bpy.context.evaluated_depsgraph_get()
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    total_tris = 0
    mat_names = set()
    for obj in _meshes:
        eval_obj = obj.evaluated_get(deps)
        eval_mesh = eval_obj.to_mesh()
        eval_mesh.calc_loop_triangles()
        total_tris += len(eval_mesh.loop_triangles)
        for m in obj.data.materials:
            if m:
                mat_names.add(m.name)
        for v in eval_mesh.vertices:
            w = obj.matrix_world @ v.co
            min_v.x = min(min_v.x, w.x)
            min_v.y = min(min_v.y, w.y)
            min_v.z = min(min_v.z, w.z)
            max_v.x = max(max_v.x, w.x)
            max_v.y = max(max_v.y, w.y)
            max_v.z = max(max_v.z, w.z)
        eval_obj.to_mesh_clear()

    cx = 0.5 * (min_v.x + max_v.x)
    cy = 0.5 * (min_v.y + max_v.y)
    shift = Vector((-cx, -cy, -min_v.z))
    for obj in _meshes:
        obj.location += shift
    min_v += shift
    max_v += shift
    size = max_v - min_v
    center = 0.5 * (min_v + max_v)
    radius = max(0.35, 0.5 * size.length)

    # Merge sub-meshes by material so each GLB renders in 4–8 draw calls instead of 40–76.
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    by_mat = {}
    for obj in list(_meshes):
        mat = obj.data.materials[0] if len(obj.data.materials) > 0 else None
        mkey = mat.name if mat else "_Default"
        by_mat.setdefault(mkey, (mat, []))[1].append(obj)

    merged_objs = []
    for mkey, (mat, objs) in by_mat.items():
        bm = bmesh.new()
        for obj in objs:
            eval_obj = obj.evaluated_get(deps)
            eval_mesh = eval_obj.to_mesh()
            sub = bmesh.new()
            sub.from_mesh(eval_mesh)
            bmesh.ops.transform(sub, matrix=obj.matrix_world, verts=sub.verts)
            # Transfer vertices & faces into combined bmesh
            vmap = [bm.verts.new(v.co) for v in sub.verts]
            for f in sub.faces:
                try:
                    nf = bm.faces.new([vmap[v.index] for v in f.verts])
                    nf.smooth = f.smooth
                except ValueError:
                    pass
            sub.free()
            eval_obj.to_mesh_clear()
            bpy.data.objects.remove(obj, do_unlink=True)
        merged_mesh = bpy.data.meshes.new(f"{model_id}_{mkey}")
        bm.to_mesh(merged_mesh)
        bm.free()
        merged_mesh.update()
        merged_obj = bpy.data.objects.new(f"{model_id}_{mkey}", merged_mesh)
        if mat is not None:
            merged_obj.data.materials.append(mat)
        scene.collection.objects.link(merged_obj)
        merged_objs.append(merged_obj)
    _meshes[:] = merged_objs

    glb_path = os.path.join(OUT_DIR, f"{model_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    kb = os.path.getsize(glb_path) // 1024
    print(f"[{model_id}] EXPORTED {glb_path} ({kb} KB, {total_tris} tris, {len(merged_objs)} draw-groups, size=({size.x:.2f},{size.y:.2f},{size.z:.2f})) mats={sorted(mat_names)}")

    # Studio 4-view QA contact sheet
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.28, 0.24, 0.20, 1.0)
    bg.inputs["Strength"].default_value = 0.95
    scene.world = world

    floor_mat = make_material("_Floor", base=(0.24, 0.19, 0.14), roughness=0.78)
    add_cylinder("_FloorDisc", radius=radius * 2.5, depth=0.02, loc=(0, 0, -0.011), mat=floor_mat, segs=36)

    def add_light(name, energy, loc, rot, color=(1.0, 0.96, 0.90), lsize=2.0):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.size = lsize
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = rot
        scene.collection.objects.link(lo)

    add_light("Key", 145.0 * radius * radius, (radius * 2.4, -radius * 2.0, radius * 2.8), (math.radians(48), 0, math.radians(42)), (1.0, 0.93, 0.82), radius * 2.2)
    add_light("Fill", 62.0 * radius * radius, (-radius * 2.6, radius * 2.2, radius * 1.6), (math.radians(62), 0, math.radians(-135)), (0.76, 0.86, 1.0), radius * 2.8)
    add_light("Rim", 75.0 * radius * radius, (-radius * 2.2, -radius * 2.4, radius * 2.0), (math.radians(55), 0, math.radians(-45)), (1.0, 0.96, 0.90), radius * 1.6)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 52.0
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 420
    scene.render.resolution_y = 340
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.exposure = 0.25

    dist = radius * 3.1
    views = [
        ("front34", Vector((dist * 0.78, -dist * 0.68, dist * 0.46))),
        ("rear34", Vector((-dist * 0.78, dist * 0.68, dist * 0.44))),
        ("side", Vector((0.0, -dist * 1.02, dist * 0.22))),
        ("top", Vector((dist * 0.24, -dist * 0.20, dist * 1.12))),
    ]
    files = []
    for tag, offset in views:
        cam_obj.location = center + offset
        direction = (center - cam_obj.location).normalized()
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        out_png = os.path.join(PREVIEW_DIR, f"{model_id}-{tag}.png")
        scene.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
        files.append(out_png)

    sheet = os.path.join(PREVIEW_DIR, f"{model_id}-sheet.png")
    subprocess.run(
        ["magick", "montage", *files, "-tile", "2x2", "-geometry", "+4+4", "-background", "#241e18", sheet],
        check=False,
    )


def main():
    argv = sys.argv
    targets = argv[argv.index("--") + 1 :] if "--" in argv else list(BUILDERS.keys())
    for model_id in targets:
        if model_id not in BUILDERS:
            raise ValueError(f"Unknown model {model_id}")
        reset_scene()
        BUILDERS[model_id]()
        export_and_preview(model_id)


if __name__ == "__main__":
    main()
