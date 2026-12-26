"""
Blender 5.3 headless generator for TalesRunner-inspired (~5.5-head slender) characters:
1. Male: white beanie, dark-blue swept Bezier hair, white shirt with dark yoke,
   black overall straps with silver buckles, ripped dark jeans (cuffed), grey sneakers.
2. Female: wavy brown Bezier hair with black bow, big blue almond anime eyes,
   golden-yellow top with dark sleeve stripes, black button-up pinafore skirt,
   choker with triangle pendant, pink socks & chunky Mary Jane shoes.

Exports:
- public/models/talesrunner_male.glb
- public/models/talesrunner_female.glb
- scripts/preview_male.png
- scripts/preview_female.png
"""

import math
import os
import bpy
from mathutils import Vector

OUT_MODELS = os.path.abspath("public/models")
OUT_PREVIEWS = os.path.abspath("scripts")
os.makedirs(OUT_MODELS, exist_ok=True)
os.makedirs(OUT_PREVIEWS, exist_ok=True)


def srgb_to_linear(hex_int):
    r = ((hex_int >> 16) & 0xFF) / 255.0
    g = ((hex_int >> 8) & 0xFF) / 255.0
    b = (hex_int & 0xFF) / 255.0
    def conv(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(r), conv(g), conv(b), 1.0)


def make_mat(name, hex_int, roughness=0.72, metallic=0.0):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_int)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(obj, subsurf_level=0):
    if obj.type != "MESH":
        return
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.update()
    if subsurf_level > 0:
        mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        mod.levels = subsurf_level
        mod.render_levels = subsurf_level + 1


def add_sphere(name, loc, scale, mat, seg=24, ring=18):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_cyl(name, loc, r_top, r_bot, depth, mat, rot=(0, 0, 0), seg=20):
    bpy.ops.mesh.primitive_cone_add(
        vertices=seg, radius1=r_bot, radius2=r_top, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_box(name, loc, scale, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    return obj


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28, minor_segments=12, major_radius=major_r, minor_radius=minor_r,
        location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_curve_strand(name, points, bevel_depth, mat, convert_to_mesh=True):
    curve_data = bpy.data.curves.new(name=name, type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.resolution_u = 10
    curve_data.bevel_depth = bevel_depth
    curve_data.bevel_resolution = 4
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for i, (x, y, z) in enumerate(points):
        spline.points[i].co = (x, y, z, 1.0)
        # Taper tip smoothly
        t = i / max(1, len(points) - 1)
        spline.points[i].radius = 1.15 - 0.65 * t

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    if convert_to_mesh:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.convert(target="MESH")
        obj = bpy.context.active_object
        set_smooth(obj)
    return obj


def add_anime_eyes_and_face(is_female, skin_mat, objs):
    iris_hex = 0x00A8E8 if is_female else 0x1D4ED8
    iris_mat = make_mat(f"iris_{is_female}", iris_hex, roughness=0.25)
    white_mat = make_mat("eye_white", 0xFFFFFF, roughness=0.35)
    dark_mat = make_mat("eye_dark", 0x111111, roughness=0.45)
    blush_mat = make_mat("blush", 0xF8A5B8, roughness=0.9)
    mouth_mat = make_mat("mouth", 0xB91C1C, roughness=0.7)

    for side in (-1, 1):
        # Almond sclera (facing -Y)
        objs.append(add_sphere(f"eye_w_{side}", (side * 0.048, -0.106, 1.545), (0.025, 0.012, 0.030), white_mat))
        # Iris
        objs.append(add_sphere(f"eye_i_{side}", (side * 0.048, -0.114, 1.544), (0.017, 0.008, 0.023), iris_mat))
        # Pupil
        objs.append(add_sphere(f"eye_p_{side}", (side * 0.048, -0.118, 1.544), (0.009, 0.006, 0.013), dark_mat))
        # Catchlight
        objs.append(add_sphere(f"eye_hi_{side}", (side * 0.042 + 0.005, -0.122, 1.555), (0.005, 0.003, 0.006), white_mat))
        # Upper lash
        objs.append(add_curve_strand(
            f"lash_{side}",
            [(side * 0.022, -0.115, 1.564), (side * 0.048, -0.118, 1.576), (side * 0.075, -0.112, 1.562)],
            0.0045, dark_mat
        ))
        # Soft blush
        objs.append(add_sphere(f"blush_{side}", (side * 0.068, -0.095, 1.505), (0.022, 0.006, 0.011), blush_mat))

    # Small cute nose
    objs.append(add_sphere("nose", (0.0, -0.116, 1.516), (0.009, 0.010, 0.008), skin_mat))
    # Subtle smiling mouth
    objs.append(add_curve_strand(
        "smile",
        [(-0.020, -0.106, 1.482), (0.0, -0.112, 1.474), (0.020, -0.106, 1.482)],
        0.0035, mouth_mat
    ))


def build_male():
    clear_scene()
    objs = []
    skin = make_mat("m_skin", 0xF5D7C4)
    beanie = make_mat("m_beanie", 0xF8FAFC)
    hair = make_mat("m_hair", 0x1E293B)
    hair_hi = make_mat("m_hair_hi", 0x334155)
    shirt = make_mat("m_shirt", 0xF8FAFC)
    yoke = make_mat("m_yoke", 0x1E1E24)
    jeans = make_mat("m_jeans", 0x1F2937)
    silver = make_mat("silver", 0xCBD5E1, roughness=0.25, metallic=0.85)
    sneaker = make_mat("m_sneaker", 0x94A3B8)
    sole = make_mat("m_sole", 0xF1F5F9)

    # Head & neck
    objs.append(add_sphere("m_head", (0, 0, 1.56), (0.112, 0.118, 0.128), skin))
    objs.append(add_cyl("m_neck", (0, 0, 1.41), 0.036, 0.042, 0.10, skin))
    add_anime_eyes_and_face(False, skin, objs)

    # White beanie (dome + ribbed cuff)
    objs.append(add_sphere("m_beanie_dome", (0, 0.015, 1.635), (0.122, 0.128, 0.102), beanie))
    objs.append(add_torus("m_beanie_cuff", (0, 0.012, 1.60), 0.115, 0.022, beanie, rot=(0.22, 0, 0)))

    # Dark-blue swept hair bangs (tucked cleanly under the white beanie cuff)
    objs.append(add_sphere("m_hair_back", (0, 0.022, 1.582), (0.114, 0.112, 0.098), hair))
    for i, x0 in enumerate((-0.072, -0.036, 0.0, 0.036, 0.072)):
        mat_h = hair_hi if i in (1, 3) else hair
        objs.append(add_curve_strand(
            f"m_bang_{i}",
            [(x0, -0.078, 1.602), (x0 - 0.018, -0.106, 1.578), (x0 - 0.032, -0.112, 1.552)],
            0.017, mat_h
        ))
    # Side locks near ears
    for side in (-1, 1):
        objs.append(add_curve_strand(
            f"m_sidelock_{side}",
            [(side * 0.102, -0.015, 1.595), (side * 0.112, -0.032, 1.54), (side * 0.098, -0.042, 1.495)],
            0.018, hair
        ))

    # Shirt torso + smooth rounded shoulder yoke
    objs.append(add_cyl("m_torso", (0, 0, 1.17), 0.128, 0.108, 0.42, shirt))
    objs.append(add_cyl("m_yoke", (0, 0, 1.32), 0.134, 0.128, 0.12, yoke))
    objs.append(add_sphere("m_chest_cap", (0, 0, 1.37), (0.138, 0.108, 0.045), yoke))

    # Overalls bib, hips & straps + buckles
    objs.append(add_box("m_bib", (0, -0.088, 1.07), (0.165, 0.048, 0.19), jeans))
    objs.append(add_cyl("m_hips", (0, 0, 0.89), 0.115, 0.122, 0.18, jeans))
    for side in (-1, 1):
        objs.append(add_curve_strand(
            f"m_strap_{side}",
            [(side * 0.070, -0.102, 1.12), (side * 0.074, -0.114, 1.24), (side * 0.078, 0.0, 1.382), (side * 0.074, 0.108, 1.18)],
            0.016, jeans
        ))
        objs.append(add_box(f"m_buckle_{side}", (side * 0.072, -0.118, 1.155), (0.034, 0.016, 0.026), silver))

    # Seamless arms with shoulder, elbow & wrist joint spheres
    for side in (-1, 1):
        sh_x = side * 0.145
        el_x = side * 0.178
        wr_x = side * 0.194
        objs.append(add_sphere(f"m_shoulder_{side}", (sh_x, 0, 1.335), (0.046, 0.046, 0.046), yoke))
        objs.append(add_cyl(f"m_uarm_{side}", ((sh_x + el_x) * 0.5, 0, 1.205), 0.039, 0.032, 0.27, shirt, rot=(0, side * 0.12, 0)))
        objs.append(add_sphere(f"m_elbow_{side}", (el_x, 0, 1.075), (0.032, 0.032, 0.032), shirt))
        objs.append(add_cyl(f"m_farm_{side}", ((el_x + wr_x) * 0.5, 0, 0.955), 0.029, 0.023, 0.25, skin, rot=(0, side * 0.06, 0)))
        objs.append(add_sphere(f"m_hand_{side}", (wr_x, 0, 0.82), (0.024, 0.022, 0.036), skin))

    # Legs (seamless knee spheres + cuffed dark jeans + knee rip detail) & rounded grey sneakers
    rip_mat = make_mat("m_rip", 0xCBD5E1, roughness=0.85)
    for side in (-1, 1):
        objs.append(add_cyl(f"m_thigh_{side}", (side * 0.068, 0, 0.64), 0.058, 0.046, 0.36, jeans))
        objs.append(add_sphere(f"m_knee_{side}", (side * 0.068, 0, 0.465), (0.047, 0.047, 0.047), jeans))
        objs.append(add_box(f"m_rip_{side}", (side * 0.068, -0.046, 0.465), (0.052, 0.012, 0.022), rip_mat))
        objs.append(add_cyl(f"m_calf_{side}", (side * 0.068, 0, 0.305), 0.045, 0.035, 0.33, jeans))
        objs.append(add_torus(f"m_cuff_{side}", (side * 0.068, 0, 0.145), 0.038, 0.011, sole))
        objs.append(add_sphere(f"m_shoe_{side}", (side * 0.068, -0.036, 0.058), (0.048, 0.098, 0.042), sneaker))
        objs.append(add_box(f"m_sole_{side}", (side * 0.068, -0.035, 0.015), (0.092, 0.192, 0.030), sole))

    return objs


def build_female():
    clear_scene()
    objs = []
    skin = make_mat("f_skin", 0xFDEBD0)
    hair = make_mat("f_hair", 0x5D4037)
    hair_hi = make_mat("f_hair_hi", 0x8D6E63)
    bow = make_mat("f_bow", 0x111111)
    top_y = make_mat("f_top", 0xEAB308)
    stripe = make_mat("f_stripe", 0x1F2937)
    pinafore = make_mat("f_pinafore", 0x18181B)
    silver = make_mat("silver", 0xCBD5E1, roughness=0.25, metallic=0.85)
    gold = make_mat("gold", 0xD4AF37, roughness=0.3, metallic=0.8)
    sock = make_mat("f_sock", 0xE8B4C8)
    shoe = make_mat("f_shoe", 0x3E2723)

    # Head & neck
    objs.append(add_sphere("f_head", (0, 0, 1.56), (0.112, 0.116, 0.125), skin))
    objs.append(add_cyl("f_neck", (0, 0, 1.41), 0.032, 0.038, 0.10, skin))
    add_anime_eyes_and_face(True, skin, objs)

    # Choker + silver triangle pendant
    objs.append(add_torus("f_choker", (0, 0, 1.405), 0.044, 0.007, bow))
    objs.append(add_cyl("f_pendant", (0, -0.052, 1.385), 0.002, 0.016, 0.024, silver, rot=(0.2, 0, 0), seg=3))

    # Wavy shoulder-length brown hair + black bow
    objs.append(add_sphere("f_hair_cap", (0, 0.02, 1.60), (0.124, 0.126, 0.118), hair))
    for side in (-1, 1):
        for s in range(3):
            mat_h = hair_hi if s == 1 else hair
            objs.append(add_curve_strand(
                f"f_wave_{side}_{s}",
                [
                    (side * (0.095 + s * 0.015), 0.01 + s * 0.03, 1.62),
                    (side * (0.125 + s * 0.01), -0.01 + s * 0.03, 1.50),
                    (side * (0.11 + s * 0.015), 0.02 + s * 0.03, 1.39),
                ],
                0.024, mat_h
            ))
    for i, x0 in enumerate((-0.06, -0.02, 0.02, 0.06)):
        objs.append(add_curve_strand(
            f"f_bang_{i}",
            [(x0, -0.05, 1.66), (x0 * 0.85, -0.112, 1.595), (x0 * 1.15, -0.116, 1.56)],
            0.018, hair_hi if i in (1, 2) else hair
        ))
    # Black ribbon bow on crown
    objs.append(add_sphere("f_bow_knot", (0, -0.01, 1.72), (0.016, 0.016, 0.016), bow))
    for side in (-1, 1):
        objs.append(add_box(f"f_bow_l_{side}", (side * 0.042, -0.01, 1.74), (0.062, 0.022, 0.032), bow, rot=(0, side * -0.45, 0)))

    # Golden-yellow top with smooth shoulder cap
    objs.append(add_cyl("f_torso", (0, 0, 1.20), 0.112, 0.092, 0.36, top_y))
    objs.append(add_sphere("f_chest_cap", (0, 0, 1.365), (0.122, 0.096, 0.042), top_y))

    # Black button-up pinafore skirt + straps + silver buckles + gold buttons
    objs.append(add_cyl("f_bodice", (0, -0.015, 1.08), 0.104, 0.096, 0.16, pinafore))
    objs.append(add_cyl("f_skirt", (0, 0, 0.84), 0.102, 0.168, 0.34, pinafore))
    for side in (-1, 1):
        objs.append(add_curve_strand(
            f"f_strap_{side}",
            [(side * 0.064, -0.092, 1.12), (side * 0.070, -0.102, 1.26), (side * 0.072, 0.0, 1.378), (side * 0.070, 0.095, 1.15)],
            0.014, pinafore
        ))
        objs.append(add_box(f"f_buckle_{side}", (side * 0.066, -0.108, 1.18), (0.028, 0.012, 0.022), silver))
    for b in range(5):
        objs.append(add_sphere(f"f_btn_{b}", (0, -0.118 - b * 0.008, 1.04 - b * 0.072), (0.009, 0.006, 0.009), gold))

    # Seamless arms with shoulder/elbow spheres & dark sleeve stripes
    for side in (-1, 1):
        sh_x = side * 0.130
        el_x = side * 0.162
        wr_x = side * 0.180
        objs.append(add_sphere(f"f_shoulder_{side}", (sh_x, 0, 1.335), (0.040, 0.040, 0.040), top_y))
        objs.append(add_cyl(f"f_uarm_{side}", ((sh_x + el_x) * 0.5, 0, 1.215), 0.033, 0.027, 0.25, top_y, rot=(0, side * 0.13, 0)))
        objs.append(add_torus(f"f_stripe_{side}", ((sh_x + el_x) * 0.5, 0, 1.22), 0.031, 0.008, stripe, rot=(0, side * 0.13, 0)))
        objs.append(add_sphere(f"f_elbow_{side}", (el_x, 0, 1.095), (0.027, 0.027, 0.027), top_y))
        objs.append(add_cyl(f"f_farm_{side}", ((el_x + wr_x) * 0.5, 0, 0.98), 0.025, 0.020, 0.23, top_y, rot=(0, side * 0.08, 0)))
        objs.append(add_sphere(f"f_hand_{side}", (wr_x, 0, 0.855), (0.022, 0.020, 0.034), skin))

    # Slim legs with knee spheres, pink socks & rounded Mary Jane shoes
    for side in (-1, 1):
        objs.append(add_cyl(f"f_thigh_{side}", (side * 0.062, 0, 0.62), 0.052, 0.042, 0.36, skin))
        objs.append(add_sphere(f"f_knee_{side}", (side * 0.062, 0, 0.445), (0.042, 0.042, 0.042), skin))
        objs.append(add_cyl(f"f_calf_{side}", (side * 0.062, 0, 0.345), 0.040, 0.031, 0.21, skin))
        objs.append(add_cyl(f"f_sock_{side}", (side * 0.062, 0, 0.175), 0.035, 0.031, 0.16, sock))
        objs.append(add_sphere(f"f_shoe_{side}", (side * 0.062, -0.032, 0.055), (0.044, 0.088, 0.042), shoe))
        objs.append(add_torus(f"f_shoe_strap_{side}", (side * 0.062, -0.025, 0.085), 0.036, 0.008, bow))

    return objs


def setup_studio_and_render(preview_path):
    scene = bpy.context.scene
    scene.render.resolution_x = 640
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = preview_path

    # Clean light background
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
    if bg:
        bg.inputs["Color"].default_value = (0.90, 0.93, 0.96, 1.0)
        bg.inputs["Strength"].default_value = 0.8

    # Key & Fill lights
    bpy.ops.object.light_add(type="AREA", location=(1.8, -2.5, 2.6))
    key = bpy.context.active_object
    key.data.energy = 160
    key.rotation_euler = (math.radians(52), 0, math.radians(35))

    bpy.ops.object.light_add(type="AREA", location=(-1.8, -2.0, 1.8))
    fill = bpy.context.active_object
    fill.data.energy = 110
    fill.rotation_euler = (math.radians(72), 0, math.radians(-40))

    # Subtle rim light from behind to pop hair & shoulder silhouette
    bpy.ops.object.light_add(type="AREA", location=(0.0, 2.2, 2.3))
    rim = bpy.context.active_object
    rim.data.energy = 120
    rim.rotation_euler = (math.radians(-55), 0, 0)

    # Front-facing camera
    bpy.ops.object.camera_add(location=(0.0, -3.15, 0.92), rotation=(math.radians(88), 0, 0))
    cam = bpy.context.active_object
    cam.data.lens = 50
    scene.camera = cam

    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except (TypeError, ValueError):
            continue
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = 16

    bpy.ops.render.render(write_still=True)


def export_glb(objs, out_path):
    # Keep crisp connected silhouettes (Catmull-Clark shrinks uncapped cylinders into sausages)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )


def main():
    m_objs = build_male()
    export_glb(m_objs, os.path.join(OUT_MODELS, "talesrunner_male.glb"))
    setup_studio_and_render(os.path.join(OUT_PREVIEWS, "preview_male.png"))

    f_objs = build_female()
    export_glb(f_objs, os.path.join(OUT_MODELS, "talesrunner_female.glb"))
    setup_studio_and_render(os.path.join(OUT_PREVIEWS, "preview_female.png"))
    print("DONE: Exported GLBs and rendered preview PNGs.")


if __name__ == "__main__":
    main()
