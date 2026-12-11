#!/usr/bin/env python3
"""
Sculpts 6 modular 1962 Cold War espionage 3D wardrobe accessories in Blender 5.3.1
for the open-source 3D character builders (MakeHuman/MPFB2 & Quaternius):
  - Hat_Fedora       (classic pinched-crown trilby fedora with crimson ribbon)
  - Hat_Ushanka      (quilted Soviet winter fur ushanka with brass badge)
  - Jewelry_Pearls   (graduated 28-pearl collarbone necklace with gold clasp)
  - Jewelry_Watch    (1962 brushed-gold espionage chronograph wristwatch)
  - Scarf_Cashmere   (draped burgundy wool-cashmere neck scarf with front tails)
  - Glasses_HornRim  (1962 tortoiseshell browline spectacles with tinted lenses)

Run via:
  blender --background --python-exit-code 1 --python scripts/characters3d/oss-accessories.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT_PATH = os.path.join(
    ROOT,
    "apps/ui/src/lib/characters3d/builders/oss-shared/spy-accessories.glb",
)
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
_mats = {}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def make_mat(name, base, roughness=0.5, metallic=0.0, alpha=1.0, coat=0.0):
    if name in _mats:
        return _mats[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    lin = tuple(srgb_to_linear(ch) for ch in base)
    bsdf.inputs["Base Color"].default_value = (lin[0], lin[1], lin[2], 1.0)
    bsdf.inputs["Roughness"].default_value = float(roughness)
    bsdf.inputs["Metallic"].default_value = float(metallic)
    if alpha < 0.999 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = float(alpha)
        mat.blend_method = "BLEND"
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = float(coat)
    _mats[name] = mat
    return mat


def make_group(name):
    empty = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(empty)
    return empty


def finish_mesh(name, bm, mat, parent, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, split_deg=42.0):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth and len(me.polygons) > 0:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    obj = bpy.data.objects.new(name, me)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.parent = parent
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth and split_deg is not None and split_deg < 179.0:
        mod = obj.modifiers.new("EdgeSplit", "EDGE_SPLIT")
        mod.split_angle = math.radians(split_deg)
        mod.use_edge_angle = True
    bpy.context.scene.collection.objects.link(obj)
    return obj


def loft_rings(rings, closed_u=True, cap_start=False, cap_end=False):
    bm = bmesh.new()
    vrings = []
    for ring in rings:
        vrings.append([bm.verts.new(Vector(p)) for p in ring])
    n_u = len(vrings[0])
    for r in range(len(vrings) - 1):
        a = vrings[r]
        b = vrings[r + 1]
        count = n_u if closed_u else n_u - 1
        for i in range(count):
            j = (i + 1) % n_u
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap_start:
        bm.faces.new(list(reversed(vrings[0])))
    if cap_end:
        bm.faces.new(vrings[-1])
    return bm


def make_tube(points, radii, segs=14, cap_ends=True):
    """Sweep a circular/elliptical tube along a 3D curve (`points`, `radii` tuple or float)."""
    rings = []
    up_ref = Vector((0, 0, 1))
    n_pts = len(points)
    for i, pt in enumerate(points):
        p = Vector(pt)
        if i == 0:
            tangent = (Vector(points[1]) - p).normalized()
        elif i == n_pts - 1:
            tangent = (p - Vector(points[i - 1])).normalized()
        else:
            tangent = (Vector(points[i + 1]) - Vector(points[i - 1])).normalized()
        if abs(tangent.dot(up_ref)) > 0.96:
            side = tangent.cross(Vector((1, 0, 0))).normalized()
        else:
            side = tangent.cross(up_ref).normalized()
        normal = side.cross(tangent).normalized()
        rad = radii[i]
        rx, ry = (rad, rad) if isinstance(rad, (int, float)) else rad
        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            offset = side * (math.cos(ang) * rx) + normal * (math.sin(ang) * ry)
            ring.append(p + offset)
        rings.append(ring)
    return loft_rings(rings, closed_u=True, cap_start=cap_ends, cap_end=cap_ends)


# ---------------------------------------------------------------------------
# 1. Hat_Fedora  (Blender: -Y forward -> glTF +Z forward, +Z up -> glTF +Y up)
# ---------------------------------------------------------------------------
def build_fedora():
    grp = make_group("Hat_Fedora")
    felt = make_mat("FedoraFelt", (0.14, 0.15, 0.18), roughness=0.86)
    band_mat = make_mat("FedoraBand", (0.48, 0.09, 0.12), roughness=0.52)

    segs = 40
    # Crown loft from inner hatband (z=-0.015) up to creased top (z=+0.112)
    crown_levels = [
        (-0.016, 0.094, 0.114),
        (0.005, 0.095, 0.115),
        (0.036, 0.092, 0.112),
        (0.072, 0.085, 0.104),
        (0.098, 0.073, 0.090),
        (0.112, 0.056, 0.074),
        (0.116, 0.025, 0.044),
        (0.106, 0.001, 0.001),
    ]
    rings = []
    for z, rx, ry in crown_levels:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            ca = math.cos(a)
            sa = math.sin(a)
            # In Blender, -Y is front (sa < 0)
            front_factor = max(0.0, -sa)
            # Side pinch on front-left & front-right of upper crown
            pinch = 0.0
            if 0.055 < z < 0.114:
                side_mask = math.exp(-((abs(ca) - 0.78) ** 2) / 0.06) * math.exp(-((sa + 0.52) ** 2) / 0.14)
                pinch = 0.015 * side_mask * ((z - 0.055) / 0.059)
            x = ca * (rx - pinch)
            y = sa * ry
            # Classic center-ridge dent running front-to-back along top
            z_mod = z
            if z > 0.10:
                center_groove = math.exp(-(ca * ca) / 0.14)
                z_mod -= 0.016 * center_groove * (1.0 - 0.3 * abs(sa))
            # Slight downward slope toward front brow
            z_mod -= 0.006 * front_factor
            ring.append((x, y, z_mod))
        rings.append(ring)
    bm_crown = loft_rings(rings, closed_u=True, cap_start=True, cap_end=True)
    finish_mesh("Fedora_Crown", bm_crown, felt, grp, split_deg=55.0)

    # Swept trilby brim (snapped down in front -Y, curled up in rear +Y)
    brim_profiles = [
        (0.092, 0.112, -0.002, 0.006),
        (0.115, 0.138, -0.005, 0.006),
        (0.136, 0.162, -0.008, 0.005),
        (0.145, 0.172, -0.006, 0.004),
    ]
    top_rings = []
    bot_rings = []
    for rx, ry, base_z, thick in brim_profiles:
        r_top = []
        r_bot = []
        edge_t = (rx - 0.092) / (0.145 - 0.092)
        for i in range(segs):
            a = (i / segs) * math.tau
            ca = math.cos(a)
            sa = math.sin(a)
            # Front (-Y) snaps downward, rear (+Y) curls gracefully up
            curl = (0.024 * max(0.0, sa) ** 1.3 - 0.020 * max(0.0, -sa) ** 1.2) * (edge_t ** 1.35)
            z_c = base_z + curl
            r_top.append((ca * rx, sa * ry, z_c + thick * 0.5))
            r_bot.append((ca * rx, sa * ry, z_c - thick * 0.5))
        top_rings.append(r_top)
        bot_rings.append(r_bot)
    brim_rings = top_rings + list(reversed(bot_rings))
    brim_rings.append(top_rings[0])
    bm_brim = loft_rings(brim_rings, closed_u=True, cap_start=False, cap_end=False)
    finish_mesh("Fedora_Brim", bm_brim, felt, grp, split_deg=48.0)

    # Satin ribbon hatband + side bow knot on left side (+X)
    band_rings = []
    for z, rx, ry in [(0.001, 0.0975, 0.1175), (0.027, 0.0955, 0.1155), (0.027, 0.091, 0.111), (0.001, 0.092, 0.112)]:
        band_rings.append([(math.cos(i / segs * math.tau) * rx, math.sin(i / segs * math.tau) * ry, z) for i in range(segs)])
    band_rings.append(band_rings[0])
    finish_mesh("Fedora_Band", loft_rings(band_rings, closed_u=True), band_mat, grp, split_deg=40.0)

    bm_bow = bmesh.new()
    bmesh.ops.create_cube(bm_bow, size=1.0, matrix=Matrix.Diagonal((0.012, 0.036, 0.022, 1.0)))
    bmesh.ops.bevel(bm_bow, geom=list(bm_bow.edges), offset=0.004, segments=2, affect="EDGES", clamp_overlap=True)
    finish_mesh("Fedora_Bow", bm_bow, band_mat, grp, loc=(0.097, -0.016, 0.014), rot=(0, 0, 0.18))


# ---------------------------------------------------------------------------
# 2. Hat_Ushanka  (Cold War fur ushanka)
# ---------------------------------------------------------------------------
def build_ushanka():
    grp = make_group("Hat_Ushanka")
    wool = make_mat("UshankaWool", (0.17, 0.19, 0.23), roughness=0.9)
    fur = make_mat("UshankaFur", (0.24, 0.19, 0.16), roughness=0.94)
    brass = make_mat("UshankaBadge", (0.82, 0.65, 0.24), roughness=0.26, metallic=0.85)

    segs = 36
    # Quilted crown dome
    dome_levels = [
        (-0.014, 0.096, 0.114),
        (0.020, 0.100, 0.118),
        (0.064, 0.096, 0.113),
        (0.102, 0.082, 0.096),
        (0.124, 0.056, 0.068),
        (0.132, 0.024, 0.030),
        (0.134, 0.001, 0.001),
    ]
    rings = []
    for z, rx, ry in dome_levels:
        rings.append([(math.cos(i / segs * math.tau) * rx, math.sin(i / segs * math.tau) * ry, z) for i in range(segs)])
    finish_mesh("Ushanka_Crown", loft_rings(rings, closed_u=True, cap_start=True, cap_end=True), wool, grp, split_deg=55.0)

    # Thick plush fur front visor flap (-Y)
    bm_front = bmesh.new()
    bmesh.ops.create_uvsphere(bm_front, u_segments=28, v_segments=14, radius=1.0)
    for v in bm_front.verts:
        # Reshape sphere into curved thick fur front visor hugging the forehead
        x = v.co.x * 0.094
        z = v.co.z * 0.054 + 0.044
        y_base = -0.116 - 0.020 * (1.0 - min(1.0, (x / 0.098) ** 2))
        y = y_base + v.co.y * 0.022 + 0.032 * (x / 0.094) ** 2
        # Subtle organic fur tuft ripples
        ripple = 0.0028 * math.sin(x * 160.0 + z * 95.0) * math.cos(z * 140.0)
        v.co = Vector((x, y + ripple, z))
    finish_mesh("Ushanka_FrontFlap", bm_front, fur, grp, split_deg=60.0)

    # Rear fur neck warmer (+Y)
    bm_rear = bmesh.new()
    bmesh.ops.create_uvsphere(bm_rear, u_segments=24, v_segments=12, radius=1.0)
    for v in bm_rear.verts:
        x = v.co.x * 0.092
        z = v.co.z * 0.048 + 0.006
        y = 0.108 + v.co.y * 0.020 - 0.028 * (x / 0.092) ** 2
        v.co = Vector((x, y, z))
    finish_mesh("Ushanka_RearFlap", bm_rear, fur, grp, split_deg=60.0)

    # Left & right thick fur ear flaps angled slightly downward along cheeks
    for side_sign, tag in [(-1.0, "R"), (1.0, "L")]:
        bm_ear = bmesh.new()
        bmesh.ops.create_uvsphere(bm_ear, u_segments=20, v_segments=12, radius=1.0)
        for v in bm_ear.verts:
            lx = v.co.x * 0.024
            ly = v.co.y * 0.056
            lz = v.co.z * 0.088
            # Taper slightly at bottom
            taper = 1.0 - 0.25 * max(0.0, -v.co.z)
            lx *= taper
            ly *= taper
            # Slight outward flare near bottom
            out_flare = 0.012 * max(0.0, -v.co.z)
            px = side_sign * (0.104 + out_flare) + lx
            py = 0.008 + ly
            pz = -0.010 + lz
            v.co = Vector((px, py, pz))
        finish_mesh(f"Ushanka_EarFlap_{tag}", bm_ear, fur, grp, split_deg=60.0)

    # Brass compass-star emblem centered on front fur visor
    bm_star = bmesh.new()
    bmesh.ops.create_cone(
        bm_star,
        cap_ends=True,
        cap_tris=False,
        segments=10,
        radius1=0.018,
        radius2=0.012,
        depth=0.007,
    )
    # Alternate outer/inner vertices to make a 5-point star medallion
    for v in bm_star.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.004:
            ang = math.atan2(v.co.y, v.co.x)
            idx = round((ang / math.tau) * 10)
            if idx % 2 != 0:
                v.co.x *= 0.48
                v.co.y *= 0.48
    finish_mesh(
        "Ushanka_Badge",
        bm_star,
        brass,
        grp,
        loc=(0.0, -0.139, 0.050),
        rot=(math.radians(82), 0, 0),
        smooth=False,
    )


# ---------------------------------------------------------------------------
# 3. Jewelry_Pearls  (28-pearl collarbone strand + brushed gold rear clasp)
# ---------------------------------------------------------------------------
def build_pearls():
    grp = make_group("Jewelry_Pearls")
    pearl_mat = make_mat("PearlNacre", (0.93, 0.90, 0.84), roughness=0.14, metallic=0.08, coat=0.8)
    gold_mat = make_mat("JewelryGold", (0.85, 0.67, 0.26), roughness=0.22, metallic=0.88)

    bm = bmesh.new()
    count = 28
    for i in range(count):
        # Angle 0 = front (-Y), pi = back (+Y)
        t = (i / count) * math.tau
        # Elliptical collarbone contour dipping gracefully down in front (-Y)
        front_amt = 0.5 * (1.0 + math.cos(t))
        rx = 0.082
        ry = 0.094
        x = math.sin(t) * rx
        y = -math.cos(t) * ry - 0.008 * front_amt
        z = -0.056 * (front_amt ** 1.35) + 0.014 * (1.0 - front_amt)
        # Graduated pearls: larger in front, daintier toward clasp
        rad = 0.0055 + 0.0030 * front_amt
        m = Matrix.Translation((x, y, z))
        bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=rad, matrix=m)
    finish_mesh("Pearls_Strand", bm, pearl_mat, grp, split_deg=70.0)

    # Small gold pendant drop at center front
    bm_drop = bmesh.new()
    bmesh.ops.create_uvsphere(bm_drop, u_segments=12, v_segments=10, radius=0.0085)
    for v in bm_drop.verts:
        v.co.z *= 1.35
        v.co.y *= 0.68
    finish_mesh("Pearls_Pendant", bm_drop, gold_mat, grp, loc=(0.0, -0.104, -0.070))

    # Rear gold clasp
    bm_clasp = bmesh.new()
    bmesh.ops.create_uvsphere(bm_clasp, u_segments=10, v_segments=8, radius=0.0065)
    for v in bm_clasp.verts:
        v.co.x *= 1.5
    finish_mesh("Pearls_Clasp", bm_clasp, gold_mat, grp, loc=(0.0, 0.094, 0.014))


# ---------------------------------------------------------------------------
# 4. Jewelry_Watch  (1962 gold spy chronograph wristwatch around wrist axis +X)
# ---------------------------------------------------------------------------
def build_watch():
    grp = make_group("Jewelry_Watch")
    leather = make_mat("WatchLeather", (0.16, 0.085, 0.045), roughness=0.62)
    gold = make_mat("WatchGold", (0.84, 0.66, 0.25), roughness=0.20, metallic=0.90)
    dial = make_mat("WatchDial", (0.91, 0.87, 0.78), roughness=0.35)
    steel = make_mat("WatchHands", (0.09, 0.11, 0.14), roughness=0.25, metallic=0.7)

    # Contoured oval strap encircling the wrist along local X axis (normal around Y/Z)
    segs = 28
    strap_pts = []
    strap_rads = []
    for i in range(segs + 1):
        a = (i / segs) * math.tau
        strap_pts.append((0.0, math.cos(a) * 0.036, math.sin(a) * 0.029))
        strap_rads.append((0.011, 0.0038))
    bm_strap = make_tube(strap_pts, strap_rads, segs=10, cap_ends=False)
    finish_mesh("Watch_Strap", bm_strap, leather, grp, split_deg=45.0)

    # Gold case sitting on top (+Z) of wrist
    bm_case = bmesh.new()
    bmesh.ops.create_cone(bm_case, cap_ends=True, segments=24, radius1=0.020, radius2=0.019, depth=0.0085)
    finish_mesh("Watch_Case", bm_case, gold, grp, loc=(0.0, 0.0, 0.031))

    # Cream dial inset
    bm_dial = bmesh.new()
    bmesh.ops.create_cone(bm_dial, cap_ends=True, segments=24, radius1=0.016, radius2=0.016, depth=0.002)
    finish_mesh("Watch_Dial", bm_dial, dial, grp, loc=(0.0, 0.0, 0.0352))

    # Hour & minute hands
    for name, length, ang in [("Watch_HandH", 0.009, 0.65), ("Watch_HandM", 0.013, -0.85)]:
        bm_h = bmesh.new()
        bmesh.ops.create_cube(bm_h, size=1.0, matrix=Matrix.Diagonal((length, 0.0016, 0.0008, 1.0)))
        finish_mesh(
            name,
            bm_h,
            steel,
            grp,
            loc=(math.cos(ang) * length * 0.4, math.sin(ang) * length * 0.4, 0.0366),
            rot=(0, 0, ang),
            smooth=False,
        )

    # Side winding crown
    bm_cr = bmesh.new()
    bmesh.ops.create_cone(bm_cr, cap_ends=True, segments=12, radius1=0.0032, radius2=0.0032, depth=0.005)
    finish_mesh("Watch_Crown", bm_cr, gold, grp, loc=(0.021, 0.0, 0.031), rot=(0, math.pi / 2, 0))


# ---------------------------------------------------------------------------
# 5. Scarf_Cashmere  (Draped burgundy wool-cashmere spy scarf)
# ---------------------------------------------------------------------------
def build_scarf():
    grp = make_group("Scarf_Cashmere")
    wool_main = make_mat("ScarfBurgundy", (0.44, 0.08, 0.11), roughness=0.88)
    wool_stripe = make_mat("ScarfAccent", (0.78, 0.69, 0.48), roughness=0.86)

    # Thick wrapped neck loop (slightly oval, tilted down at front -Y)
    loop_pts = []
    loop_rads = []
    steps = 36
    for i in range(steps + 1):
        t = (i / steps) * math.tau
        front = 0.5 * (1.0 + math.cos(t))
        rx = 0.086 + 0.004 * math.sin(t * 2.0)
        ry = 0.095
        x = math.sin(t) * rx
        y = -math.cos(t) * ry - 0.010 * front
        z = -0.022 * front + 0.016 * (1.0 - front) + 0.006 * math.sin(t * 3.0)
        loop_pts.append((x, y, z))
        loop_rads.append((0.024 + 0.004 * front, 0.032 + 0.005 * front))
    finish_mesh("Scarf_Wrap", make_tube(loop_pts, loop_rads, segs=14, cap_ends=False), wool_main, grp, split_deg=65.0)

    # Secondary upper collar fold
    fold_pts = []
    fold_rads = []
    for i in range(steps + 1):
        t = (i / steps) * math.tau
        front = 0.5 * (1.0 + math.cos(t))
        x = math.sin(t) * 0.081
        y = -math.cos(t) * 0.090 - 0.014 * front
        z = 0.016 - 0.016 * front + 0.004 * math.cos(t * 2.0)
        fold_pts.append((x, y, z))
        fold_rads.append((0.018, 0.022))
    finish_mesh("Scarf_UpperFold", make_tube(fold_pts, fold_rads, segs=12, cap_ends=False), wool_main, grp, split_deg=65.0)

    # Long front draped tail hugging chest naturally
    tail1_pts = [
        (0.016, -0.112, -0.018),
        (0.032, -0.125, -0.072),
        (0.042, -0.130, -0.145),
        (0.046, -0.126, -0.220),
        (0.048, -0.118, -0.285),
    ]
    tail1_rads = [(0.028, 0.009), (0.033, 0.008), (0.036, 0.007), (0.038, 0.006), (0.039, 0.0055)]
    finish_mesh("Scarf_TailLong", make_tube(tail1_pts, tail1_rads, segs=12, cap_ends=True), wool_main, grp, split_deg=60.0)

    # Shorter overlapping front tail
    tail2_pts = [
        (-0.018, -0.110, -0.020),
        (-0.030, -0.120, -0.072),
        (-0.036, -0.124, -0.135),
        (-0.038, -0.120, -0.198),
    ]
    tail2_rads = [(0.025, 0.0085), (0.030, 0.0075), (0.032, 0.0065), (0.033, 0.0055)]
    finish_mesh("Scarf_TailShort", make_tube(tail2_pts, tail2_rads, segs=12, cap_ends=True), wool_main, grp, split_deg=60.0)

    # Cream/gold woven end-band & delicate tassels
    for tag, cx, cy, cz, width in [("Long", 0.048, -0.118, -0.275, 0.072), ("Short", -0.038, -0.120, -0.190, 0.062)]:
        bm_band = bmesh.new()
        bmesh.ops.create_cube(bm_band, size=1.0, matrix=Matrix.Diagonal((width, 0.013, 0.012, 1.0)))
        finish_mesh(f"Scarf_Stripe_{tag}", bm_band, wool_stripe, grp, loc=(cx, cy, cz))

        bm_fr = bmesh.new()
        for k in range(9):
            fx = cx + ((k / 8.0) - 0.5) * (width * 0.86)
            m = Matrix.Translation((fx, cy, cz - 0.018))
            bmesh.ops.create_cone(bm_fr, cap_ends=True, segments=6, radius1=0.0018, radius2=0.0011, depth=0.022, matrix=m)
        finish_mesh(f"Scarf_Fringe_{tag}", bm_fr, wool_stripe, grp)


# ---------------------------------------------------------------------------
# 6. Glasses_HornRim  (1962 tortoiseshell browline spectacles)
# ---------------------------------------------------------------------------
def build_glasses():
    grp = make_group("Glasses_HornRim")
    tortoise = make_mat("GlassesTortoise", (0.12, 0.06, 0.03), roughness=0.22, coat=0.7)
    gold = make_mat("GlassesHingeGold", (0.82, 0.66, 0.28), roughness=0.22, metallic=0.88)
    lens = make_mat("GlassesLens", (0.14, 0.22, 0.26), roughness=0.06, metallic=0.1, alpha=0.42, coat=1.0)

    eye_x = 0.036
    # Left & right sculpted browline frames + tinted lenses
    for sign, tag in [(-1.0, "R"), (1.0, "L")]:
        cx = sign * eye_x
        pts = []
        rads = []
        steps = 24
        for i in range(steps + 1):
            a = (i / steps) * math.tau
            # Classic 1962 trapezoidal wayfarer/browline rim contour
            rx = 0.0255
            rz = 0.0195
            lx = math.cos(a) * rx
            lz = math.sin(a) * rz
            if lz > 0:
                lx *= 1.06
                lz *= 0.92
            else:
                lx *= 0.92
            pts.append((cx + lx, 0.0, lz))
            # Thicker dark horn-rim along upper brow, sleeker lower rim
            thick = 0.0038 if lz > 0.002 else 0.0024
            rads.append((thick, 0.0032))
        finish_mesh(f"Glasses_Rim_{tag}", make_tube(pts, rads, segs=8, cap_ends=False), tortoise, grp)

        # Curved optical lens disc
        bm_l = bmesh.new()
        bmesh.ops.create_cone(bm_l, cap_ends=True, segments=20, radius1=0.0225, radius2=0.0225, depth=0.0018)
        for v in bm_l.verts:
            v.co.y *= 0.78
        finish_mesh(f"Glasses_Lens_{tag}", bm_l, lens, grp, loc=(cx, 0.0, 0.0), rot=(math.pi / 2, 0, 0))

        # Temple arm extending back (+Y in Blender -> -Z in Three.js) and curving down behind ear
        temple_pts = [
            (sign * 0.062, 0.002, 0.007),
            (sign * 0.068, 0.038, 0.008),
            (sign * 0.072, 0.088, 0.005),
            (sign * 0.071, 0.114, -0.006),
            (sign * 0.068, 0.124, -0.028),
        ]
        temple_rads = [(0.0024, 0.0036), (0.0022, 0.0034), (0.0020, 0.0030), (0.0019, 0.0026), (0.0018, 0.0022)]
        finish_mesh(f"Glasses_Temple_{tag}", make_tube(temple_pts, temple_rads, segs=8, cap_ends=True), tortoise, grp)

        # Tiny gold hinge rivet on outer brow corner
        bm_riv = bmesh.new()
        bmesh.ops.create_cube(bm_riv, size=1.0, matrix=Matrix.Diagonal((0.006, 0.002, 0.0024, 1.0)))
        finish_mesh(f"Glasses_Hinge_{tag}", bm_riv, gold, grp, loc=(sign * 0.059, -0.003, 0.009), smooth=False)

    # Keyhole nose bridge
    bridge_pts = [
        (-0.012, -0.001, 0.006),
        (-0.005, -0.003, 0.009),
        (0.0, -0.0035, 0.0095),
        (0.005, -0.003, 0.009),
        (0.012, -0.001, 0.006),
    ]
    bridge_rads = [(0.0026, 0.0026)] * len(bridge_pts)
    finish_mesh("Glasses_Bridge", make_tube(bridge_pts, bridge_rads, segs=8, cap_ends=True), tortoise, grp)


build_fedora()
build_ushanka()
build_pearls()
build_watch()
build_scarf()
build_glasses()

bpy.ops.export_scene.gltf(
    filepath=OUT_PATH,
    export_format="GLB",
    export_apply=True,
    export_materials="EXPORT",
)
print(f"Exported {OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes)")
