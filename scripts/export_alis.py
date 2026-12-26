"""Run: blender -b Model_bike3d/Ember-cyclist.blend -P scripts/export_alis.py
Generates:
- Model_bike3d/Alis-cyclist.blend
- public/models/alis-preview.png
- scripts/alis-preview-back.png
- public/models/alis-standing.glb
- public/models/alis-rider.glb
"""

import bpy as b
from mathutils import Vector
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from ember_hands import hand


def srgb_to_linear(hex_int):
    r = ((hex_int >> 16) & 0xFF) / 255.0
    g = ((hex_int >> 8) & 0xFF) / 255.0
    bl = (hex_int & 0xFF) / 255.0

    def c(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return (c(r), c(g), c(bl), 1.0)


def set_mat_color(mat, hex_int):
    col = srgb_to_linear(hex_int)
    mat.diffuse_color = col
    if mat.use_nodes and mat.node_tree:
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf:
            bsdf.inputs["Base Color"].default_value = col


def make_mat(name, hex_int, roughness=0.55):
    mat = b.data.materials.get(name)
    if not mat:
        mat = b.data.materials.new(name=name)
    mat.use_nodes = True
    set_mat_color(mat, hex_int)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def bind_to_bone(obj, bone_name, mat, rig):
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.parent = rig
    obj.vertex_groups.new(name=bone_name).add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    obj.modifiers.new("Rig", "ARMATURE").object = rig
    return obj


def add_nurbs_strand(name, points, bevel_depth, mat, rig, bone_name="Head", taper_end=0.16, flat_y=0.68):
    curve = b.data.curves.new(name=name, type="CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 16
    curve.bevel_depth = bevel_depth
    curve.bevel_resolution = 6
    curve.use_fill_caps = True

    sp = curve.splines.new("NURBS")
    sp.points.add(len(points) - 1)
    for i, (x, y, z) in enumerate(points):
        sp.points[i].co = (x, y, z, 1.0)
        t = i / max(1, len(points) - 1)
        sp.points[i].radius = (0.94 + 0.24 * math.sin(t * math.pi * 0.75)) * (1.0 - (1.0 - taper_end) * (t ** 1.5))
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(points))

    obj = b.data.objects.new(name, curve)
    b.context.scene.collection.objects.link(obj)
    b.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    b.context.view_layer.objects.active = obj
    b.ops.object.convert(target="MESH")
    obj = b.context.active_object
    if flat_y != 1.0:
        for v in obj.data.vertices:
            v.co.y = points[0][1] + (v.co.y - points[0][1]) * flat_y
    return bind_to_bone(obj, bone_name, mat, rig)


def build_tapered_limb(name, bone, profile, mat, rig, extend_start=0.02, extend_end=0.025, segs=28):
    head = bone.head_local
    tail = bone.tail_local
    axis = tail - head
    length = axis.length
    z_dir = axis.normalized()
    ref = Vector((1, 0, 0)) if abs(z_dir.x) < 0.9 else Vector((0, 1, 0))
    x_dir = ref.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    verts = []
    faces = []
    for idx, (t, r) in enumerate(profile):
        dist = -extend_start + t * (length + extend_start + extend_end)
        center = head + z_dir * dist
        for s in range(segs):
            ang = (s / segs) * math.tau
            p = center + (x_dir * math.cos(ang) + y_dir * math.sin(ang)) * r
            verts.append(p)
        if idx > 0:
            prev = (idx - 1) * segs
            curr = idx * segs
            for s in range(segs):
                sn = (s + 1) % segs
                faces.append((prev + s, prev + sn, curr + sn, curr + s))

    mesh = b.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = b.data.objects.new(name, mesh)
    b.context.scene.collection.objects.link(obj)
    return bind_to_bone(obj, bone.name, mat, rig)


def add_bow(name, loc, rot, scale, mat, rig, bone_name):
    # Central knot + 2 bow loops + 2 ribbon tails (merged into one mesh on bone_name)
    b.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.075 * scale, location=loc)
    knot = b.context.active_object
    knot.name = name
    bind_to_bone(knot, bone_name, mat, rig)
    for side in (-1, 1):
        b.ops.mesh.primitive_uv_sphere_add(
            segments=14, ring_count=10, radius=0.11 * scale,
            location=(loc[0] + side * 0.14 * scale, loc[1] - 0.02 * scale, loc[2] + 0.02 * scale)
        )
        loop = b.context.active_object
        loop.name = f"{name}_L{side}"
        loop.scale = (1.35, 0.45, 0.85)
        loop.rotation_euler = (rot[0], rot[1] + side * 0.28, rot[2])
        b.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bind_to_bone(loop, bone_name, mat, rig)

        b.ops.mesh.primitive_cube_add(
            size=1.0,
            location=(loc[0] + side * 0.08 * scale, loc[1] - 0.02 * scale, loc[2] - 0.16 * scale),
            rotation=(rot[0], rot[1] - side * 0.18, rot[2])
        )
        tail = b.context.active_object
        tail.name = f"{name}_T{side}"
        tail.scale = (0.075 * scale, 0.025 * scale, 0.24 * scale)
        b.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bind_to_bone(tail, bone_name, mat, rig)


def main():
    rig = b.data.objects["Ember"]

    # 1. Alis Sweet Caramel / Pastel Sky-Blue / Rose-Pink palette (DeepSeek V4 Pro)
    skin = b.data.materials["skin"]
    set_mat_color(skin, 0xF2C4A8)                       # Healthy warm rosy skin
    set_mat_color(b.data.materials["ear"], 0xE8A890)
    set_mat_color(b.data.materials["lip"], 0xE05A7A)

    hair_silver = make_mat("al_hair", 0xB0783C, roughness=0.38)     # Warm caramel brown hair
    hair_hi = make_mat("al_hair_hi", 0xD9A05B, roughness=0.32)      # Golden caramel highlight
    eye_arc_mat = make_mat("al_eye_arc", 0x3B251B, roughness=0.45)  # Warm dark brown smile eyes
    blush_mat = make_mat("al_blush", 0xF58FA8, roughness=0.85)
    dress_white = make_mat("al_dress", 0x8ED0EC, roughness=0.55)    # Pastel sky-blue sundress
    ruffle_white = make_mat("al_ruffle", 0xFFFFFF, roughness=0.58)  # Crisp white ruffles
    shorts_white = make_mat("al_shorts", 0xFFFFFF, roughness=0.62)  # White undershorts
    royal_blue = make_mat("al_pink_bow", 0xF25278, roughness=0.42)  # Vibrant rose-pink bows
    sock_white = make_mat("al_sock", 0xFFFFFF, roughness=0.60)
    sky_trim = make_mat("al_sky_trim", 0x5BB8D4, roughness=0.45)
    shoe_sky = make_mat("al_shoe_sky", 0x5BB8D4, roughness=0.42)
    sandal_sole = make_mat("al_sole", 0xFFFFFF, roughness=0.50)

    set_mat_color(b.data.materials["red"], 0xB0783C)
    set_mat_color(b.data.materials["ruby"], 0xD9A05B)
    set_mat_color(b.data.materials["dark"], 0x6E4726)   # Caramel-brown brows
    set_mat_color(b.data.materials["iris"], 0x2596E8)   # Bright sky-blue anime eyes
    set_mat_color(b.data.materials["aqua"], 0x67E8F9)   # Crisp cyan eye lower glow
    set_mat_color(b.data.materials["navy"], 0xFFFFFF)   # White lacy undershorts on Hips

    # 2. Remove Ember-specific clothing, sneakers, and spiky hair (KEEP sculpted open anime eyes!)
    remove_prefixes = (
        "Sculpted lock", "Swept hair", "Snap", "Bolt",
        "Denim", "Jacket", "Lapel", "Rib collar", "Topstitch", "Yoke seam", "Hem",
        "Rolled sleeve", "Sleeve", "Shoulder", "Tee", "Waistband",
        "Fold", "Calf", "Sock",
        "High top", "Lace", "Eyelet", "Padded rim", "Rubber sole", "Toe cap", "White welt",
    )
    for obj in list(rig.children):
        if obj.name.startswith(remove_prefixes):
            b.data.objects.remove(obj, do_unlink=True)

    # 3. Soften eyebrows & upper lashes around their own centroids (DeepSeek V4 Pro: soft warm brown #4A322A)
    lash_soft = make_mat("al_lash", 0x4A322A, roughness=0.52)
    for obj in rig.children:
        if obj.name.startswith("Brow"):
            verts = obj.data.vertices
            if len(verts):
                c = sum((v.co for v in verts), Vector((0, 0, 0))) / len(verts)
                for v in verts:
                    d = v.co - c
                    v.co = c + Vector((d.x * 0.80, d.y * 0.85, d.z * 0.58 + 0.03))
                obj.data.update()
        elif obj.name.startswith("Lashes"):
            verts = obj.data.vertices
            if len(verts):
                c = sum((v.co for v in verts), Vector((0, 0, 0))) / len(verts)
                for v in verts:
                    d = v.co - c
                    v.co = c + Vector((d.x * 0.74, d.y * 0.74, d.z * 0.48 - 0.01))
                obj.data.update()
            obj.data.materials.clear()
            obj.data.materials.append(lash_soft)
    for side in (-1, 1):
        b.ops.mesh.primitive_uv_sphere_add(
            segments=16, ring_count=10, radius=0.10,
            location=(side * 0.46, -0.70, 4.66)
        )
        blush = b.context.active_object
        blush.name = f"Al_Blush_{side}"
        blush.scale = (1.25, 0.22, 0.65)
        b.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bind_to_bone(blush, "Head", blush_mat, rig)

    # 4. Long Wavy Caramel NURBS Hair (lifted back so forehead, brows & big eyes are 100% clear!)
    b.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.77, location=(0.0, 0.22, 5.22))
    dome = b.context.active_object
    dome.name = "Al_HairDome"
    dome.scale = (1.03, 0.95, 0.98)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(dome, "Head", hair_silver, rig)

    # Light, cute side-parted bangs sitting neatly above brows (never covering eyes!)
    add_nurbs_strand("Al_Bang_L", [(-0.08, -0.40, 5.82), (-0.30, -0.74, 5.58), (-0.54, -0.76, 5.28)], 0.14, hair_silver, rig, flat_y=0.52)
    add_nurbs_strand("Al_Bang_C", [(0.08, -0.44, 5.84), (-0.04, -0.78, 5.60), (-0.18, -0.82, 5.34)], 0.12, hair_hi, rig, flat_y=0.50)
    add_nurbs_strand("Al_Bang_R", [(0.20, -0.40, 5.82), (0.40, -0.72, 5.56), (0.58, -0.74, 5.26)], 0.14, hair_silver, rig, flat_y=0.52)

    # Long wavy side locks framing cheeks & shoulders
    for side in (-1, 1):
        add_nurbs_strand(
            f"Al_WaveSide1_{side}",
            [
                (side * 0.64, -0.02, 5.42),
                (side * 0.82, -0.10, 4.92),
                (side * 0.72, -0.18, 4.42),
                (side * 0.84, -0.08, 3.88),
                (side * 0.76, 0.04, 3.32),
            ],
            0.18, hair_silver, rig, taper_end=0.14, flat_y=0.78
        )
        add_nurbs_strand(
            f"Al_WaveSide2_{side}",
            [
                (side * 0.56, -0.14, 5.20),
                (side * 0.68, -0.26, 4.68),
                (side * 0.58, -0.30, 4.18),
                (side * 0.64, -0.22, 3.72),
            ],
            0.12, hair_hi, rig, taper_end=0.12, flat_y=0.72
        )

    # Lush wavy back hair curtain (swept slightly back for clean cycling clearance)
    for bx, bmat in [(-0.46, hair_silver), (-0.18, hair_hi), (0.18, hair_silver), (0.46, hair_hi)]:
        add_nurbs_strand(
            f"Al_BackWave_{bx:.2f}",
            [
                (bx, 0.42, 5.40),
                (bx * 1.15, 0.62, 4.82),
                (bx * 1.05, 0.70, 4.24),
                (bx * 1.18, 0.66, 3.66),
                (bx * 1.08, 0.72, 3.12),
            ],
            0.22, bmat, rig, taper_end=0.16, flat_y=0.75
        )

    # 5. White Ruffled Strapless Babydoll Sundress (Bodice on Spine, Flared Skirt + Ruffle on Hips)
    # Upper bodice (Spine)
    b.ops.mesh.primitive_cone_add(vertices=28, radius1=0.52, radius2=0.40, depth=1.18, location=(0.0, 0.0, 3.36))
    bodice = b.context.active_object
    bodice.name = "Al_Bodice"
    bodice.scale = (1.06, 0.78, 1.0)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(bodice, "Spine", dress_white, rig)

    # Upper bust ruffle band (Spine)
    b.ops.mesh.primitive_torus_add(major_segments=28, minor_segments=12, major_radius=0.43, minor_radius=0.065, location=(0.0, 0.0, 3.78))
    top_ruf = b.context.active_object
    top_ruf.name = "Al_TopRuffle"
    top_ruf.scale = (1.05, 0.76, 0.9)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(top_ruf, "Spine", ruffle_white, rig)

    # Royal-blue chest ribbon bow (Spine)
    add_bow("Al_ChestBow", (0.0, -0.36, 3.78), (0.0, 0.0, 0.0), 1.05, royal_blue, rig, "Spine")

    # Flared babydoll skirt (Hips — raised slightly above mid-thigh for clean cycling clearance)
    b.ops.mesh.primitive_cone_add(vertices=32, radius1=0.72, radius2=0.50, depth=0.68, location=(0.0, 0.0, 2.52))
    skirt = b.context.active_object
    skirt.name = "Al_Skirt"
    skirt.scale = (1.06, 0.84, 1.0)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(skirt, "Hips", dress_white, rig)

    # Hem ruffle ring (Hips)
    b.ops.mesh.primitive_torus_add(major_segments=32, minor_segments=12, major_radius=0.72, minor_radius=0.072, location=(0.0, 0.0, 2.18))
    hem_ruf = b.context.active_object
    hem_ruf.name = "Al_HemRuffle"
    hem_ruf.scale = (1.06, 0.84, 0.85)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(hem_ruf, "Hips", ruffle_white, rig)

    # Small royal-blue side bows on skirt (Hips)
    for side in (-1, 1):
        add_bow(f"Al_SideBow_{side}", (side * 0.68, -0.10, 2.38), (0.0, 0.0, side * 0.4), 0.52, royal_blue, rig, "Hips")

    # 6. Healthy Fuller Arms & Legs (+22% DeepSeek V4 Pro) + White Socks with Sky Trim + Chunky Sky/White Shoes
    arm_profile = [(0.0, 0.178), (0.5, 0.158), (1.0, 0.142)]
    thigh_profile = [(0.0, 0.290), (0.25, 0.268), (0.50, 0.245), (0.75, 0.218), (1.0, 0.193)]
    shin_profile = [(0.0, 0.193), (0.25, 0.172), (0.50, 0.150), (0.75, 0.132), (1.0, 0.115)]

    for suffix in ("L", "R"):
        ab = rig.data.bones["Arm." + suffix]
        tb = rig.data.bones["Thigh." + suffix]
        sb = rig.data.bones["Shin." + suffix]
        fb = rig.data.bones["Foot." + suffix]

        # Fuller bare shoulder & upper arm
        b.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.184, location=ab.head_local)
        bind_to_bone(b.context.active_object, ab.name, skin, rig)
        build_tapered_limb("Al_Arm_" + suffix, ab, arm_profile, skin, rig, extend_start=0.02, extend_end=0.03)

        # Fuller healthy legs with continuous knee sphere (0.195)
        build_tapered_limb("Al_Thigh_" + suffix, tb, thigh_profile, skin, rig, extend_start=0.04, extend_end=0.025)
        build_tapered_limb("Al_Shin_" + suffix, sb, shin_profile, skin, rig, extend_start=0.025, extend_end=0.05)
        b.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.195, location=sb.head_local)
        bind_to_bone(b.context.active_object, sb.name, skin, rig)

        # White ankle sock + sky-blue top trim + chunky balanced sky-blue/white shoe
        fx, fy = fb.head_local.x, fb.head_local.y
        b.ops.mesh.primitive_cone_add(vertices=22, radius1=0.118, radius2=0.128, depth=0.48, location=(fx, fy, 0.39))
        sock = b.context.active_object
        sock.name = "Al_Sock_" + suffix
        bind_to_bone(sock, fb.name, sock_white, rig)

        b.ops.mesh.primitive_torus_add(major_segments=22, minor_segments=10, major_radius=0.130, minor_radius=0.028, location=(fx, fy, 0.61))
        trim = b.context.active_object
        trim.name = "Al_SockTrim_" + suffix
        bind_to_bone(trim, fb.name, sky_trim, rig)

        # Chunky sky-blue & white athletic Mary-Jane / sneaker
        b.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.22, location=(fx, fy - 0.19, 0.21))
        shoe = b.context.active_object
        shoe.name = "Al_Shoe_" + suffix
        shoe.scale = (0.98, 1.88, 0.78)
        b.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bind_to_bone(shoe, fb.name, shoe_sky, rig)

        # Thick white rubber sole
        b.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=0.23, location=(fx, fy - 0.19, 0.08))
        sole = b.context.active_object
        sole.name = "Al_Sole_" + suffix
        sole.scale = (1.02, 1.94, 0.36)
        b.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bind_to_bone(sole, fb.name, sandal_sole, rig)

        # Rose-pink shoe strap accent
        b.ops.mesh.primitive_torus_add(major_segments=20, minor_segments=10, major_radius=0.165, minor_radius=0.036, location=(fx, fy - 0.14, 0.30), rotation=(0.35, 0, 0))
        strap = b.context.active_object
        strap.name = "Al_ShoeStrap_" + suffix
        strap.scale = (1.05, 0.85, 0.75)
        b.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bind_to_bone(strap, fb.name, royal_blue, rig)

    b.context.view_layer.update()

    # 7. Save Alis .blend & render front + back previews
    b.ops.wm.save_as_mainfile(filepath=os.path.abspath("Model_bike3d/Alis-cyclist.blend"), copy=True)
    b.context.scene.render.filepath = os.path.abspath("public/models/alis-preview.png")
    b.ops.render.render(write_still=True)

    cam = b.context.scene.camera
    if cam:
        orig_loc = cam.location.copy()
        orig_rot = cam.rotation_euler.copy()
        cam.location = Vector((0.0, -orig_loc.y, orig_loc.z))
        cam.rotation_euler = (orig_rot.x, orig_rot.y, orig_rot.z + math.pi)
        b.context.scene.render.filepath = os.path.abspath("scripts/alis-preview-back.png")
        b.ops.render.render(write_still=True)
        cam.location = orig_loc
        cam.rotation_euler = orig_rot

    # 8. Export alis-standing.glb & alis-rider.glb using Ember's exact bone-space vertex-color pipeline
    b.ops.object.select_all(action="DESELECT")
    parts = []
    for bone in [*rig.data.bones, None]:
        name = bone.name.replace(".", "_") if bone else "Standing"
        verts = []
        faces = []
        colors = []
        if name.startswith("Hand"):
            points, faces = hand(1 if name.endswith("L") else -1, True)
            verts = [p * 0.268 for p in points]
            colors = [tuple(skin.diffuse_color)] * len(points)
        for obj in ([] if verts else rig.children):
            if bone and obj.vertex_groups.get(bone.name) is None:
                continue
            offset = len(verts)
            mat_col = tuple(obj.active_material.diffuse_color) if obj.active_material else (1.0, 1.0, 1.0, 1.0)
            for v in obj.data.vertices:
                p = obj.matrix_world @ v.co
                if not bone:
                    p *= 0.27
                elif name == "Head":
                    p = (p - Vector((0, 0, 4.37))) * 0.235
                elif name == "Spine":
                    p = (p - Vector((0, 0, 2.64))) * 0.335
                elif name == "Hips":
                    p = (p - Vector((0, 0, 2.57))) * 0.33
                elif name.startswith("Foot"):
                    p = (p - Vector((bone.head_local.x, bone.head_local.y - 0.17, 0))) * 0.19
                else:
                    axis = bone.tail_local - bone.head_local
                    p = axis.rotation_difference(Vector((0, 0, 1))) @ (p - bone.head_local)
                    p.x *= 0.268
                    p.y *= 0.268
                    p.z = p.z / axis.length - 0.5
                verts.append(p)
                colors.append(mat_col)
            faces.extend([tuple(offset + i for i in f.vertices) for f in obj.data.polygons])

        mesh = b.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        attr = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="POINT")
        for item, c in zip(attr.data, colors):
            item.color = c
        for poly in mesh.polygons:
            poly.use_smooth = True
        part = b.data.objects.new(name, mesh)
        b.context.scene.collection.objects.link(part)
        if name not in ("Spine", "Hips"):
            mod = part.modifiers.new("Web", "DECIMATE")
            mod.ratio = (
                0.75 if (name.startswith("Thigh") or name.startswith("Shin"))
                else 0.65 if name.startswith("Hand")
                else 0.55 if name == "Head"
                else 0.42 if not bone
                else 0.32
            )
        parts.append(part)

    standing = parts.pop()
    standing.select_set(True)
    b.ops.export_scene.gltf(
        filepath=os.path.abspath("public/models/alis-standing.glb"),
        use_selection=True,
        export_apply=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_animations=False,
    )
    standing.select_set(False)
    for part in parts:
        part.select_set(True)
    b.ops.export_scene.gltf(
        filepath=os.path.abspath("public/models/alis-rider.glb"),
        use_selection=True,
        export_apply=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_animations=False,
    )
    print("DONE: Exported alis-standing.glb, alis-rider.glb, and alis-preview.png")


if __name__ == "__main__":
    main()
