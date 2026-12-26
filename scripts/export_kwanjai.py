"""Run: blender -b Model_bike3d/Ember-cyclist.blend -P scripts/export_kwanjai.py
Generates:
- Model_bike3d/Kwanjai-cyclist.blend
- public/models/kwanjai-preview.png
- public/models/kwanjai-standing.glb
- public/models/kwanjai-rider.glb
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


def add_head_curve(name, points, bevel_depth, mat, rig, taper_end=0.16, flat_y=0.65):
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
        # Smooth organic anime hair strand profile: fuller mid-body, silky fine tip
        sp.points[i].radius = (0.92 + 0.28 * math.sin(t * math.pi * 0.75)) * (1.0 - (1.0 - taper_end) * (t ** 1.6))
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(points))

    obj = b.data.objects.new(name, curve)
    b.context.scene.collection.objects.link(obj)
    b.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    b.context.view_layer.objects.active = obj
    b.ops.object.convert(target="MESH")
    obj = b.context.active_object
    # Slightly flatten depth for sleek anime ribbon strands
    if flat_y != 1.0:
        for v in obj.data.vertices:
            v.co.y = points[0][1] + (v.co.y - points[0][1]) * flat_y
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    obj.parent = rig
    obj.vertex_groups.new(name="Head").add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    obj.modifiers.new("Rig", "ARMATURE").object = rig
    return obj


def build_tapered_legging(name, bone, profile, mat, rig, extend_start=0.02, extend_end=0.025, segs=28):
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
    rings = len(profile)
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
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = b.data.objects.new(name, mesh)
    b.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.parent = rig
    obj.vertex_groups.new(name=bone.name).add(list(range(len(verts))), 1.0, "REPLACE")
    obj.modifiers.new("Rig", "ARMATURE").object = rig
    return obj


def build_side_stripe(name, bone, profile, side_sign, mat, rig, width=0.048, proud=0.008):
    head = bone.head_local
    tail = bone.tail_local
    axis = tail - head
    length = axis.length
    z_dir = axis.normalized()
    # Project world outward X (+1 for .L, -1 for .R) onto plane perpendicular to bone
    out_raw = Vector((side_sign, 0.0, 0.0))
    out_dir = (out_raw - z_dir * out_raw.dot(z_dir)).normalized()
    tan_dir = z_dir.cross(out_dir).normalized()

    verts = []
    faces = []
    half_w = width * 0.5
    for idx, (t, r) in enumerate(profile):
        center = head + z_dir * (t * length)
        r_out = r + proud
        p_a = center + out_dir * r_out - tan_dir * half_w
        p_b = center + out_dir * r_out + tan_dir * half_w
        p_c = center + out_dir * (r - 0.006) + tan_dir * half_w
        p_d = center + out_dir * (r - 0.006) - tan_dir * half_w
        verts.extend([p_a, p_b, p_c, p_d])
        if idx > 0:
            p0 = (idx - 1) * 4
            c0 = idx * 4
            for k in range(4):
                kn = (k + 1) % 4
                faces.append((p0 + k, p0 + kn, c0 + kn, c0 + k))

    mesh = b.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = b.data.objects.new(name, mesh)
    b.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.parent = rig
    obj.vertex_groups.new(name=bone.name).add(list(range(len(verts))), 1.0, "REPLACE")
    obj.modifiers.new("Rig", "ARMATURE").object = rig
    return obj


def main():
    rig = b.data.objects["Ember"]
    skin = b.data.materials["skin"]

    # 1. Recolor existing Ember materials to Kwanjai's sporty white/sky-blue/navy/jet-black palette
    hair_black = make_mat("kw_hair", 0x181920, roughness=0.32)
    hair_hi = make_mat("kw_hair_hi", 0x262834, roughness=0.28)
    white_pure = make_mat("kw_white", 0xF4F6FA, roughness=0.58)
    sky_blue = make_mat("kw_sky", 0x38BDF8, roughness=0.52)
    sky_sneaker = make_mat("kw_sneaker", 0x2EB5F0, roughness=0.45)
    navy_leg = make_mat("kw_navy", 0x1A2340, roughness=0.65)

    set_mat_color(b.data.materials["red"], 0x181920)
    set_mat_color(b.data.materials["ruby"], 0x262834)
    set_mat_color(b.data.materials["dark"], 0x181920)      # Jet-black eyebrows
    set_mat_color(b.data.materials["iris"], 0x262830)
    set_mat_color(b.data.materials["aqua"], 0x5C6470)
    set_mat_color(b.data.materials["blue"], 0xF2F5FA)      # White zip-up hoodie
    set_mat_color(b.data.materials["cuff"], 0x4FC3F7)      # Sky-blue cuffs / trim
    set_mat_color(b.data.materials["mint"], 0x4FC3F7)      # Sky-blue collar / sock trim
    set_mat_color(b.data.materials["navy"], 0x1A2340)      # Navy athletic leggings

    # 2. Remove Ember's spiky locks, jacket snaps, back bolt, and wide cuffed shorts/calves/socks
    # (Preserves 'Hem stitching' on Spine and 'Shorts' pelvis transition on Hips!)
    remove_exact = {"Hem", "Hem.001"}
    for obj in list(rig.children):
        if (
            obj.name in remove_exact
            or obj.name.startswith("Sculpted lock")
            or obj.name.startswith("Snap")
            or obj.name.startswith("Bolt")
            or obj.name.startswith("Denim shorts")
            or obj.name.startswith("Fold")
            or obj.name.startswith("Calf")
            or obj.name.startswith("Sock")
        ):
            b.data.objects.remove(obj, do_unlink=True)

    # 2.5 Build sleek, continuously tapered full-length navy athletic leggings + white outer side stripes
    thigh_profile = [(0.0, 0.244), (0.15, 0.235), (0.35, 0.218), (0.60, 0.195), (0.85, 0.170), (1.0, 0.158)]
    shin_profile = [(0.0, 0.158), (0.15, 0.153), (0.35, 0.143), (0.60, 0.126), (0.85, 0.107), (1.0, 0.095)]

    for suffix, side_sign in [("L", 1.0), ("R", -1.0)]:
        tb = rig.data.bones["Thigh." + suffix]
        sb = rig.data.bones["Shin." + suffix]
        build_tapered_legging("Kw_Thigh_" + suffix, tb, thigh_profile, navy_leg, rig, extend_start=0.04, extend_end=0.025)
        build_tapered_legging("Kw_Shin_" + suffix, sb, shin_profile, navy_leg, rig, extend_start=0.025, extend_end=0.04)
        build_side_stripe("Kw_Stripe_Thigh_" + suffix, tb, thigh_profile, side_sign, white_pure, rig)
        build_side_stripe("Kw_Stripe_Shin_" + suffix, sb, shin_profile, side_sign, white_pure, rig)

        # Smooth navy knee overlap sphere (radius 0.160) on Shin bone
        b.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.160, location=sb.head_local)
        knee = b.context.active_object
        knee.name = "Kw_Knee_" + suffix
        for p in knee.data.polygons:
            p.use_smooth = True
        knee.data.materials.append(navy_leg)
        knee.parent = rig
        knee.vertex_groups.new(name=sb.name).add(list(range(len(knee.data.vertices))), 1.0, "REPLACE")
        knee.modifiers.new("Rig", "ARMATURE").object = rig

    # 3. Re-assign materials on Tee (sky-blue crop top), Calves (navy leggings), High tops (sky-blue sneakers)
    for obj in rig.children:
        if obj.name == "Tee":
            obj.data.materials.clear()
            obj.data.materials.append(sky_blue)
        elif obj.name.startswith("Calf") or obj.name.startswith("Fold"):
            obj.data.materials.clear()
            obj.data.materials.append(navy_leg)
        elif obj.name.startswith("High top"):
            obj.data.materials.clear()
            obj.data.materials.append(sky_sneaker)
        elif obj.name.startswith("Denim collar"):
            obj.data.materials.clear()
            obj.data.materials.append(sky_blue)
        elif obj.name.startswith("Waistband"):
            obj.data.materials.clear()
            obj.data.materials.append(sky_blue)

    # 4. Add Kwanjai's silky NURBS hair: lush back dome, high side ponytail (+X), white hairband, smooth parted bangs, white clip
    # Smooth full back hair volume (clean rounded silhouette from behind in Scene 13!)
    b.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.80, location=(0.0, 0.12, 5.14))
    back_dome = b.context.active_object
    back_dome.name = "Kw_BackHair_Dome"
    back_dome.scale = (1.02, 0.96, 0.98)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for p in back_dome.data.polygons:
        p.use_smooth = True
    back_dome.data.materials.append(hair_black)
    back_dome.parent = rig
    back_dome.vertex_groups.new(name="Head").add(list(range(len(back_dome.data.vertices))), 1.0, "REPLACE")
    back_dome.modifiers.new("Rig", "ARMATURE").object = rig

    # Sleek tapered nape hair strands at the back of the neck
    for nx, ny, nz in [(-0.26, 0.56, 4.72), (0.0, 0.62, 4.68), (0.26, 0.56, 4.72)]:
        add_head_curve(
            f"Kw_Nape_{nx:.2f}",
            [(nx, ny, nz + 0.16), (nx * 0.85, ny + 0.04, nz - 0.16), (nx * 0.6, ny - 0.02, nz - 0.44)],
            0.13, hair_black, rig, taper_end=0.18, flat_y=0.75
        )

    # High side ponytail (+X, right side in front view) — lush, unified flowing NURBS volume
    add_head_curve(
        "Kw_Ponytail_Core",
        [(0.48, 0.24, 5.56), (0.78, 0.34, 5.74), (1.04, 0.46, 5.42), (1.10, 0.52, 4.82), (0.98, 0.50, 4.22)],
        0.22, hair_black, rig, taper_end=0.12, flat_y=0.88
    )
    add_head_curve(
        "Kw_Ponytail_Upper",
        [(0.50, 0.16, 5.58), (0.82, 0.24, 5.66), (1.00, 0.34, 5.22), (0.96, 0.38, 4.52)],
        0.15, hair_hi, rig, taper_end=0.12, flat_y=0.85
    )
    add_head_curve(
        "Kw_Ponytail_Back",
        [(0.46, 0.32, 5.54), (0.78, 0.48, 5.62), (1.04, 0.62, 5.10), (1.06, 0.62, 4.38)],
        0.16, hair_black, rig, taper_end=0.12, flat_y=0.85
    )

    # White hairband around ponytail root (clearly visible in front & back views)
    b.ops.mesh.primitive_torus_add(
        major_segments=28, minor_segments=14, major_radius=0.22, minor_radius=0.058,
        location=(0.56, 0.18, 5.58), rotation=(0.25, 0.92, 0.28)
    )
    band = b.context.active_object
    band.name = "Kw_Hairband"
    for p in band.data.polygons:
        p.use_smooth = True
    band.data.materials.append(white_pure)
    band.parent = rig
    band.vertex_groups.new(name="Head").add(list(range(len(band.data.vertices))), 1.0, "REPLACE")
    band.modifiers.new("Rig", "ARMATURE").object = rig

    # Silky, fuller overlapping swept anime bangs across forehead (no spiky gaps!)
    add_head_curve(
        "Kw_Bang_MainL",
        [(0.02, -0.44, 5.74), (-0.12, -0.76, 5.48), (-0.30, -0.82, 5.14)],
        0.18, hair_black, rig, taper_end=0.16, flat_y=0.58
    )
    add_head_curve(
        "Kw_Bang_SweepL",
        [(-0.22, -0.40, 5.68), (-0.38, -0.70, 5.38), (-0.54, -0.74, 5.00)],
        0.18, hair_black, rig, taper_end=0.16, flat_y=0.58
    )
    add_head_curve(
        "Kw_Bang_Center",
        [(0.16, -0.46, 5.74), (0.10, -0.78, 5.46), (-0.02, -0.84, 5.12)],
        0.16, hair_hi, rig, taper_end=0.14, flat_y=0.55
    )
    add_head_curve(
        "Kw_Bang_Right",
        [(0.28, -0.42, 5.68), (0.44, -0.68, 5.36), (0.58, -0.70, 4.98)],
        0.18, hair_black, rig, taper_end=0.16, flat_y=0.58
    )

    # Framing jet-black side locks curving softly around cheeks
    add_head_curve(
        "Kw_SideLock_L",
        [(-0.62, -0.05, 5.20), (-0.72, -0.22, 4.78), (-0.64, -0.34, 4.34), (-0.48, -0.36, 4.02)],
        0.13, hair_black, rig, taper_end=0.12, flat_y=0.72
    )
    add_head_curve(
        "Kw_SideLock_R",
        [(0.62, -0.05, 5.20), (0.72, -0.22, 4.78), (0.64, -0.34, 4.34), (0.48, -0.36, 4.02)],
        0.13, hair_black, rig, taper_end=0.12, flat_y=0.72
    )

    # White hair clip resting cleanly on left swept bangs (-X side)
    b.ops.mesh.primitive_cube_add(size=1.0, location=(-0.34, -0.84, 5.34), rotation=(0.24, -0.42, 0.30))
    clip = b.context.active_object
    clip.name = "Kw_HairClip"
    clip.scale = (0.09, 0.045, 0.24)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    clip.data.materials.append(white_pure)
    clip.parent = rig
    clip.vertex_groups.new(name="Head").add(list(range(len(clip.data.vertices))), 1.0, "REPLACE")
    clip.modifiers.new("Rig", "ARMATURE").object = rig

    # Sporty folded hood on upper back of white hoodie (polishes rear silhouette in Scene 13!)
    b.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.46, location=(0.0, 0.34, 3.88))
    hood = b.context.active_object
    hood.name = "Kw_HoodFold"
    hood.scale = (1.18, 0.52, 0.56)
    hood.rotation_euler = (0.32, 0.0, 0.0)
    b.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for p in hood.data.polygons:
        p.use_smooth = True
    hood.data.materials.append(white_pure)
    hood.parent = rig
    hood.vertex_groups.new(name="Spine").add(list(range(len(hood.data.vertices))), 1.0, "REPLACE")
    hood.modifiers.new("Rig", "ARMATURE").object = rig

    # Sky-blue hood rim accent on back
    b.ops.mesh.primitive_torus_add(
        major_segments=24, minor_segments=12, major_radius=0.38, minor_radius=0.048,
        location=(0.0, 0.30, 3.96), rotation=(0.45, 0.0, 0.0)
    )
    hood_trim = b.context.active_object
    hood_trim.name = "Kw_HoodTrim"
    hood_trim.scale = (1.12, 0.62, 0.72)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for p in hood_trim.data.polygons:
        p.use_smooth = True
    hood_trim.data.materials.append(sky_blue)
    hood_trim.parent = rig
    hood_trim.vertex_groups.new(name="Spine").add(list(range(len(hood_trim.data.vertices))), 1.0, "REPLACE")
    hood_trim.modifiers.new("Rig", "ARMATURE").object = rig

    # White triangle emblem on sky-blue crop top chest
    b.ops.mesh.primitive_cone_add(vertices=3, radius1=0.14, radius2=0.0, depth=0.04, location=(0.0, -0.45, 3.55), rotation=(math.pi / 2, math.pi, 0))
    tri = b.context.active_object
    tri.name = "Kw_ChestTri"
    tri.data.materials.append(white_pure)
    tri.parent = rig
    tri.vertex_groups.new(name="Spine").add(list(range(len(tri.data.vertices))), 1.0, "REPLACE")
    tri.modifiers.new("Rig", "ARMATURE").object = rig

    b.context.view_layer.update()

    # 5. Save Kwanjai .blend & render front + back preview PNGs
    b.ops.wm.save_as_mainfile(filepath=os.path.abspath("Model_bike3d/Kwanjai-cyclist.blend"), copy=True)
    b.context.scene.render.filepath = os.path.abspath("public/models/kwanjai-preview.png")
    b.ops.render.render(write_still=True)

    # Quick back-view render for visual inspection
    cam = b.context.scene.camera
    if cam:
        orig_loc = cam.location.copy()
        orig_rot = cam.rotation_euler.copy()
        cam.location = Vector((0.0, -orig_loc.y, orig_loc.z))
        cam.rotation_euler = (orig_rot.x, orig_rot.y, orig_rot.z + math.pi)
        b.context.scene.render.filepath = os.path.abspath("scripts/kwanjai-preview-back.png")
        b.ops.render.render(write_still=True)
        cam.location = orig_loc
        cam.rotation_euler = orig_rot

    # 6. Export kwanjai-standing.glb & kwanjai-rider.glb using Ember's exact bone-space vertex-color pipeline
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
        if name != "Spine":
            mod = part.modifiers.new("Web", "DECIMATE")
            mod.ratio = (
                0.75 if (name.startswith("Thigh") or name.startswith("Shin"))
                else 0.65 if name.startswith("Hand")
                else 0.52 if name == "Head"
                else 0.36 if not bone
                else 0.28
            )
        parts.append(part)

    standing = parts.pop()
    standing.select_set(True)
    b.ops.export_scene.gltf(
        filepath=os.path.abspath("public/models/kwanjai-standing.glb"),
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
        filepath=os.path.abspath("public/models/kwanjai-rider.glb"),
        use_selection=True,
        export_apply=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_animations=False,
    )
    print("DONE: Exported kwanjai-standing.glb, kwanjai-rider.glb, and kwanjai-preview.png")


if __name__ == "__main__":
    main()
