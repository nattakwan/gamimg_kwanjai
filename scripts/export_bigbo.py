"""Run: blender -b Model_bike3d/Ember-cyclist.blend -P scripts/export_bigbo.py
Generates:
- Model_bike3d/Bigbo-cyclist.blend
- public/models/bigbo-preview.png
- scripts/bigbo-preview-back.png
- public/models/bigbo-standing.glb
- public/models/bigbo-rider.glb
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


def main():
    rig = b.data.objects["Ember"]

    # 1. Bigbo Palette (DeepSeek V4 Pro)
    skin = b.data.materials["skin"]
    set_mat_color(skin, 0xE8A35A)                       # Warm tan/golden-orange skin
    set_mat_color(b.data.materials["ear"], 0xD48840)
    set_mat_color(b.data.materials["red"], 0x1A1A1A)    # Short spiky black hair
    set_mat_color(b.data.materials["ruby"], 0x26262E)
    set_mat_color(b.data.materials["dark"], 0x1A1A1A)   # Black eyebrows
    set_mat_color(b.data.materials["iris"], 0x5A7E3E)   # Friendly green-hazel eyes
    set_mat_color(b.data.materials["aqua"], 0x8CB369)
    set_mat_color(b.data.materials["blue"], 0x1B2A4A)   # Navy upper varsity vest
    set_mat_color(b.data.materials["cuff"], 0xF2F2F2)   # White hoodie cuffs/trim
    set_mat_color(b.data.materials["mint"], 0xF2F2F2)
    set_mat_color(b.data.materials["navy"], 0x3A5F8A)   # Slim fitted blue jeans
    set_mat_color(b.data.materials["sole"], 0x1E1E1E)

    cowl_white = make_mat("bb_cowl", 0xF2F2F2, roughness=0.58)
    shirt_white = make_mat("bb_shirt", 0xFAFAFA, roughness=0.55)
    vest_red = make_mat("bb_vest_red", 0xC0392B, roughness=0.52)
    jeans_blue = make_mat("bb_jeans", 0x3A5F8A, roughness=0.68)
    sneaker_black = make_mat("bb_shoe_blk", 0x1E1E1E, roughness=0.45)
    lace_red = make_mat("bb_lace_red", 0xD32F2F, roughness=0.50)

    # 2. Remove Ember-only long spikes, snaps, bolt, and wide shorts/calves/socks
    remove_exact = {"Hem", "Hem.001"}
    for obj in list(rig.children):
        if (
            obj.name in remove_exact
            or obj.name.startswith("Snap")
            or obj.name.startswith("Bolt")
            or obj.name.startswith("Denim shorts")
            or obj.name.startswith("Fold")
            or obj.name.startswith("Calf")
            or obj.name.startswith("Sock")
        ):
            b.data.objects.remove(obj, do_unlink=True)

    # Trim Ember's tall hair spikes down into short spiky Bigbo hair
    for obj in rig.children:
        if obj.name.startswith("Sculpted lock"):
            verts = obj.data.vertices
            if len(verts):
                c = sum((v.co for v in verts), Vector((0, 0, 0))) / len(verts)
                for v in verts:
                    d = v.co - c
                    v.co = c + Vector((d.x * 0.72, d.y * 0.72, d.z * 0.58 - 0.14))
                obj.data.update()

    # 3. Broaden upper chest/shoulders ~1.20x on Spine (preserving waist & pelvis for cycling rig!)
    for obj in rig.children:
        if obj.vertex_groups.get("Spine") and obj.name in ("Denim back", "Jacket panel", "Jacket panel.001", "Lapel", "Lapel.001", "Tee"):
            for v in obj.data.vertices:
                # Taper broadening from waist (Z=2.64 -> 1.0x) to shoulders (Z=4.1 -> 1.22x)
                t = max(0.0, min(1.0, (v.co.z - 2.64) / 1.46))
                v.co.x *= (1.0 + 0.22 * t)
                v.co.y *= (1.0 + 0.10 * t)
            obj.data.update()

    # Recolor sleeves to crisp white long sleeves, sneakers to black with red laces
    for obj in rig.children:
        if obj.name.startswith(("Sleeve", "Shoulder", "Rolled sleeve", "Forearm", "Elbow")):
            obj.data.materials.clear()
            obj.data.materials.append(shirt_white)
        elif obj.name.startswith("High top"):
            obj.data.materials.clear()
            obj.data.materials.append(sneaker_black)
        elif obj.name.startswith("Lace"):
            obj.data.materials.clear()
            obj.data.materials.append(lace_red)
        elif obj.name.startswith("Padded rim"):
            obj.data.materials.clear()
            obj.data.materials.append(cowl_white)

    # 4. Add Chunky White Hoodie Cowl Collar around neck & Red Lower Varsity Vest band (Spine)
    b.ops.mesh.primitive_torus_add(
        major_segments=32, minor_segments=14, major_radius=0.56, minor_radius=0.16,
        location=(0.0, 0.04, 4.18), rotation=(0.18, 0.0, 0.0)
    )
    cowl = b.context.active_object
    cowl.name = "Bb_HoodieCowl"
    cowl.scale = (1.18, 1.02, 0.88)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(cowl, "Spine", cowl_white, rig)

    # Smooth contoured red lower varsity vest band hugging torso (replaces boxy cubes!)
    b.ops.mesh.primitive_cone_add(vertices=32, radius1=0.55, radius2=0.61, depth=0.62, location=(0.0, 0.04, 3.04))
    red_band = b.context.active_object
    red_band.name = "Bb_RedVestBand"
    red_band.scale = (1.08, 0.72, 1.0)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(red_band, "Spine", vest_red, rig)

    # Crisp dark-navy varsity waist rib hem
    b.ops.mesh.primitive_torus_add(
        major_segments=32, minor_segments=12, major_radius=0.54, minor_radius=0.055,
        location=(0.0, 0.04, 2.74)
    )
    waist_rib = b.context.active_object
    waist_rib.name = "Bb_WaistRib"
    waist_rib.scale = (1.08, 0.72, 0.90)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind_to_bone(waist_rib, "Spine", b.data.materials["blue"], rig)

    # 5. Slim Fitted Blue Jeans (continuous knee taper matching Kwanjai!)
    thigh_profile = [(0.0, 0.244), (0.15, 0.234), (0.35, 0.216), (0.60, 0.194), (0.85, 0.170), (1.0, 0.158)]
    shin_profile = [(0.0, 0.158), (0.15, 0.152), (0.35, 0.142), (0.60, 0.126), (0.85, 0.108), (1.0, 0.098)]

    for suffix in ("L", "R"):
        tb = rig.data.bones["Thigh." + suffix]
        sb = rig.data.bones["Shin." + suffix]
        build_tapered_limb("Bb_Thigh_" + suffix, tb, thigh_profile, jeans_blue, rig, extend_start=0.04, extend_end=0.025)
        build_tapered_limb("Bb_Shin_" + suffix, sb, shin_profile, jeans_blue, rig, extend_start=0.025, extend_end=0.04)
        b.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.160, location=sb.head_local)
        bind_to_bone(b.context.active_object, sb.name, jeans_blue, rig)

    b.context.view_layer.update()

    # 6. Save Bigbo .blend & render front + back previews
    b.ops.wm.save_as_mainfile(filepath=os.path.abspath("Model_bike3d/Bigbo-cyclist.blend"), copy=True)
    b.context.scene.render.filepath = os.path.abspath("public/models/bigbo-preview.png")
    b.ops.render.render(write_still=True)

    cam = b.context.scene.camera
    if cam:
        orig_loc = cam.location.copy()
        orig_rot = cam.rotation_euler.copy()
        cam.location = Vector((0.0, -orig_loc.y, orig_loc.z))
        cam.rotation_euler = (orig_rot.x, orig_rot.y, orig_rot.z + math.pi)
        b.context.scene.render.filepath = os.path.abspath("scripts/bigbo-preview-back.png")
        b.ops.render.render(write_still=True)
        cam.location = orig_loc
        cam.rotation_euler = orig_rot

    # 7. Export bigbo-standing.glb & bigbo-rider.glb
    b.ops.object.select_all(action="DESELECT")
    parts = []
    for bone in [*rig.data.bones, None]:
        name = bone.name.replace(".", "_") if bone else "Standing"
        verts = []
        faces = []
        colors = []
        if name.startswith("Hand"):
            points, faces = hand(1 if name.endswith("L") else -1, True)
            verts = [p * 0.285 for p in points]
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
            mod.ratio = 0.65 if name.startswith("Hand") else 0.52 if name == "Head" else 0.32
        parts.append(part)

    standing = parts.pop()
    standing.select_set(True)
    b.ops.export_scene.gltf(
        filepath=os.path.abspath("public/models/bigbo-standing.glb"),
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
        filepath=os.path.abspath("public/models/bigbo-rider.glb"),
        use_selection=True,
        export_apply=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_animations=False,
    )
    print("DONE: Exported bigbo-standing.glb, bigbo-rider.glb, and bigbo-preview.png")


if __name__ == "__main__":
    main()
