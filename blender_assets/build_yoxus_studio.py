"""
Automated Blender 4.x Studio Pipeline for "Yoxus: Qafqaz Rallisi" (Klassik 07).
Builds all 6 modular collections procedurally, saves blender_assets/yoxus_studio.blend,
renders transparent RGBA PNGs at unified 200 px/m orthographic side-profile scale,
and writes exact sub-pixel anchor metadata to godot_yoxus/assets/car_07/car_07_rig.json.

Run headless:
  blender --background --python blender_assets/build_yoxus_studio.py
"""

import json
import math
import os
import bpy
import bmesh
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BLEND_OUT = os.path.join(REPO_ROOT, "blender_assets", "yoxus_studio.blend")
ASSETS_OUT = os.path.join(REPO_ROOT, "godot_yoxus", "assets", "car_07")

os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
os.makedirs(ASSETS_OUT, exist_ok=True)

PPM = 200.0  # Unified 200 pixels per meter across ALL exported sprites

# Vehicle structural constants (meters, +X forward, +Z up)
REAR_WHEEL_CENTER = Vector((-1.23, 0.0, 0.34))
FRONT_WHEEL_CENTER = Vector((1.23, 0.0, 0.34))
WHEEL_RADIUS = 0.34
WHEEL_ARCH_RADIUS = 0.42

RACK_CENTER = Vector((-0.24, 0.0, 1.56))
RACK_ANCHOR_WORLD = Vector((-0.24, 0.0, 1.46))  # Roof contact line

DRIVER_TORSO_ANCHOR = Vector((-0.20, 0.0, 1.02))
DRIVER_HEAD_PIVOT = Vector((-0.20, 0.0, 1.24))

CHASSIS_CAM_CENTER = Vector((0.0, -10.0, 0.88))
CHASSIS_RES_X = 1024
CHASSIS_RES_Y = 512
CHASSIS_ORTHO_SCALE = CHASSIS_RES_X / PPM  # 5.12m


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.15


def make_collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def make_material(name, base_color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_watermelon_material():
    mat = bpy.data.materials.new(name="Mat_Watermelon")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.32
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 6.5
    wave.inputs["Distortion"].default_value = 3.2
    wave.inputs["Detail"].default_value = 2.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.04, 0.24, 0.06, 1.0)
    ramp.color_ramp.elements[1].position = 0.62
    ramp.color_ramp.elements[1].color = (0.28, 0.68, 0.18, 1.0)
    nt.links.new(tex_coord.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def add_box(col, name, center, size, mat, bevel=0.025, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def add_cylinder(col, name, center, radius, depth, mat, vertices=32, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices, radius=radius, depth=depth, location=center, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def add_uv_sphere(col, name, center, scale, mat, segments=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, radius=1.0, location=center
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def setup_lighting_and_camera():
    light_col = make_collection("00_StudioLighting")

    # Warm Baku daylight world fill (subtle ambient so shadows stay stylized & readable)
    world = bpy.data.worlds.new("YoxusWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.88, 0.92, 0.98, 1.0)
    bg.inputs["Strength"].default_value = 0.55

    # Key Sun Light (warm daylight from upper-front-side)
    key_data = bpy.data.lights.new("KeySun", type="SUN")
    key_data.energy = 2.0
    key_data.color = (1.0, 0.96, 0.88)
    key_data.angle = math.radians(4.0)
    key_obj = bpy.data.objects.new("KeySun", key_data)
    key_obj.rotation_euler = Euler((math.radians(52), math.radians(-12), math.radians(-32)), "XYZ")
    light_col.objects.link(key_obj)

    # Cool Sky Fill Area Light (front-side soft fill)
    fill_data = bpy.data.lights.new("FillArea", type="AREA")
    fill_data.energy = 75.0
    fill_data.color = (0.82, 0.91, 1.0)
    fill_data.size = 6.0
    fill_obj = bpy.data.objects.new("FillArea", fill_data)
    fill_obj.location = (-2.0, -7.5, 2.6)
    fill_obj.rotation_euler = Euler((math.radians(74), 0.0, math.radians(-15)), "XYZ")
    light_col.objects.link(fill_obj)

    # Warm Rim Backlight (crisp silhouette separation)
    rim_data = bpy.data.lights.new("RimArea", type="AREA")
    rim_data.energy = 180.0
    rim_data.color = (1.0, 0.90, 0.72)
    rim_data.size = 5.0
    rim_obj = bpy.data.objects.new("RimArea", rim_data)
    rim_obj.location = (0.5, 4.5, 3.8)
    rim_obj.rotation_euler = Euler((math.radians(-128), 0.0, 0.0), "XYZ")
    light_col.objects.link(rim_obj)

    # Orthographic Side-Profile Camera (positioned at -Y looking along +Y so +X faces RIGHT, +Z UP)
    cam_data = bpy.data.cameras.new("OrthoSideCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = CHASSIS_ORTHO_SCALE
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("OrthoSideCam", cam_data)
    cam_obj.location = CHASSIS_CAM_CENTER.copy()
    cam_obj.rotation_euler = Euler((math.radians(90.0), 0.0, 0.0), "XYZ")
    light_col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    return cam_obj


def build_chassis(col, mats):
    # Main lower body hull (classic boxy 1980s sedan silhouette)
    body = add_box(col, "BodyLower", (0.0, 0.0, 0.62), (4.06, 1.54, 0.58), mats["white"], bevel=0.04)

    # Carve clean circular wheel arches with Boolean DIFFERENCE so tires tuck cleanly
    for idx, wc in enumerate([REAR_WHEEL_CENTER, FRONT_WHEEL_CENTER]):
        cutter = add_cylinder(
            col,
            f"ArchCutter_{idx}",
            (wc.x, 0.0, wc.z + 0.02),
            WHEEL_ARCH_RADIUS,
            2.4,
            mats["dark_metal"],
            vertices=36,
            rot=(math.radians(90.0), 0.0, 0.0),
        )
        mod = body.modifiers.new(name=f"ArchBool_{idx}", type="BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.object = cutter
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter, do_unlink=True)

        # Dark recessed wheel-well backing clipped strictly above the rocker panel (z >= 0.34)
        well = add_cylinder(
            col,
            f"WheelWell_{idx}",
            (wc.x, 0.18, wc.z + 0.02),
            WHEEL_ARCH_RADIUS - 0.01,
            1.18,
            mats["wheel_well"],
            vertices=32,
            rot=(math.radians(90.0), 0.0, 0.0),
        )
        well_clip = add_box(col, f"WellClip_{idx}", (wc.x, 0.18, 0.64), (1.2, 1.4, 0.60), mats["wheel_well"])
        wmod = well.modifiers.new(name=f"WellClipBool_{idx}", type="BOOLEAN")
        wmod.operation = "INTERSECT"
        wmod.object = well_clip
        bpy.context.view_layer.objects.active = well
        bpy.ops.object.modifier_apply(modifier=wmod.name)
        bpy.data.objects.remove(well_clip, do_unlink=True)

    # Slight hood & trunk deck creases
    add_box(col, "HoodCap", (1.34, 0.0, 0.91), (1.30, 1.48, 0.06), mats["white"], bevel=0.02)
    add_box(col, "TrunkCap", (-1.52, 0.0, 0.91), (0.96, 1.48, 0.06), mats["white"], bevel=0.02)

    # Cabin roof & pillars (hollowed side window opening so driver is visible!)
    add_box(col, "CabinRoof", (-0.22, 0.0, 1.43), (1.58, 1.38, 0.08), mats["white"], bevel=0.028)
    add_box(col, "CabinBackInner", (-0.22, 0.45, 1.15), (1.52, 0.42, 0.48), mats["cabin_dark"], bevel=0.01)

    # A-pillar (front windshield), B-pillar (center), C-pillar (rear)
    add_box(col, "Pillar_A", (0.64, -0.66, 1.16), (0.10, 0.10, 0.58), mats["white"], bevel=0.015, rot=(0.0, math.radians(-24.0), 0.0))
    add_box(col, "Pillar_B", (-0.16, -0.66, 1.16), (0.09, 0.09, 0.54), mats["white"], bevel=0.012)
    add_box(col, "Pillar_C", (-1.04, -0.66, 1.16), (0.20, 0.10, 0.58), mats["white"], bevel=0.015, rot=(0.0, math.radians(22.0), 0.0))

    # Tinted rear window glass (front driver window left open for clear driver visibility!)
    add_box(col, "RearSideGlass", (-0.60, -0.64, 1.16), (0.76, 0.04, 0.44), mats["glass"], bevel=0.005)
    # Subtle window frame trim
    add_box(col, "WindowSillTrim", (-0.20, -0.77, 0.91), (1.76, 0.04, 0.03), mats["chrome"], bevel=0.006)

    # Iconic chrome side body molding strip
    add_box(col, "SideTrim", (0.0, -0.775, 0.67), (3.88, 0.035, 0.042), mats["chrome"], bevel=0.008)
    # Door handles (2 chrome pulls)
    add_box(col, "DoorHandleFront", (0.04, -0.785, 0.78), (0.16, 0.04, 0.035), mats["chrome"], bevel=0.006)
    add_box(col, "DoorHandleRear", (-0.72, -0.785, 0.78), (0.16, 0.04, 0.035), mats["chrome"], bevel=0.006)
    # Classic rectangular side mirror
    add_box(col, "SideMirror", (0.50, -0.84, 0.98), (0.12, 0.12, 0.08), mats["dark_metal"], bevel=0.015)

    # Front & Rear Chrome Bumpers with black rubber end-caps
    add_box(col, "BumperFront", (2.10, 0.0, 0.44), (0.18, 1.60, 0.12), mats["chrome"], bevel=0.02)
    add_box(col, "BumperFrontCap", (2.06, -0.78, 0.44), (0.20, 0.08, 0.13), mats["rubber"], bevel=0.015)
    add_box(col, "BumperRear", (-2.10, 0.0, 0.44), (0.18, 1.60, 0.12), mats["chrome"], bevel=0.02)
    add_box(col, "BumperRearCap", (-2.06, -0.78, 0.44), (0.20, 0.08, 0.13), mats["rubber"], bevel=0.015)

    # Classic rectangular headlight + amber corner blinker (+X front)
    add_box(col, "Headlight", (2.04, -0.56, 0.72), (0.08, 0.34, 0.16), mats["headlight"], bevel=0.012)
    add_box(col, "FrontBlinker", (1.98, -0.76, 0.72), (0.12, 0.05, 0.12), mats["amber"], bevel=0.01)

    # Classic rear taillight cluster (-X rear)
    add_box(col, "TaillightRed", (-2.04, -0.56, 0.72), (0.08, 0.34, 0.15), mats["taillight"], bevel=0.012)
    add_box(col, "TaillightAmber", (-2.00, -0.76, 0.78), (0.10, 0.05, 0.07), mats["amber"], bevel=0.008)

    # Subtle rear exhaust tailpipe
    add_cylinder(
        col,
        "ExhaustPipe",
        (-2.12, -0.42, 0.30),
        0.04,
        0.24,
        mats["dark_metal"],
        vertices=16,
        rot=(0.0, math.radians(90.0), 0.0),
    )


def build_wheel(col, mats):
    # Centered strictly at world origin (0, 0, 0)
    # Tire body
    add_cylinder(
        col,
        "TireMain",
        (0.0, 0.0, 0.0),
        WHEEL_RADIUS,
        0.24,
        mats["rubber"],
        vertices=36,
        rot=(math.radians(90.0), 0.0, 0.0),
    )
    # Sidewall bevel ring
    add_cylinder(
        col,
        "TireSidewall",
        (0.0, -0.02, 0.0),
        WHEEL_RADIUS * 0.86,
        0.255,
        mats["rubber_side"],
        vertices=36,
        rot=(math.radians(90.0), 0.0, 0.0),
    )
    # 12 subtle tread lugs around perimeter so spin is clearly readable
    for i in range(12):
        ang = (2.0 * math.pi * i) / 12.0
        lx = math.cos(ang) * (WHEEL_RADIUS - 0.01)
        lz = math.sin(ang) * (WHEEL_RADIUS - 0.01)
        add_box(
            col,
            f"TreadLug_{i}",
            (lx, 0.0, lz),
            (0.04, 0.25, 0.055),
            mats["rubber"],
            bevel=0.006,
            rot=(0.0, -ang, 0.0),
        )
    # Painted silver steel rim
    add_cylinder(
        col,
        "SteelRim",
        (0.0, -0.05, 0.0),
        WHEEL_RADIUS * 0.62,
        0.22,
        mats["silver_rim"],
        vertices=32,
        rot=(math.radians(90.0), 0.0, 0.0),
    )
    # Dark vent slots around steel rim (6 holes)
    for i in range(6):
        ang = (2.0 * math.pi * i) / 6.0
        vx = math.cos(ang) * (WHEEL_RADIUS * 0.45)
        vz = math.sin(ang) * (WHEEL_RADIUS * 0.45)
        add_cylinder(
            col,
            f"RimVent_{i}",
            (vx, -0.155, vz),
            0.028,
            0.025,
            mats["dark_metal"],
            vertices=14,
            rot=(math.radians(90.0), 0.0, 0.0),
        )
    # Classic chrome center hubcap dome
    add_cylinder(
        col,
        "ChromeHubcap",
        (0.0, -0.145, 0.0),
        WHEEL_RADIUS * 0.32,
        0.055,
        mats["chrome"],
        vertices=28,
        rot=(math.radians(90.0), 0.0, 0.0),
    )
    # 5 chrome lug nuts
    for i in range(5):
        ang = (2.0 * math.pi * i) / 5.0
        nx = math.cos(ang) * 0.065
        nz = math.sin(ang) * 0.065
        add_cylinder(
            col,
            f"LugNut_{i}",
            (nx, -0.175, nz),
            0.013,
            0.02,
            mats["dark_metal"],
            vertices=8,
            rot=(math.radians(90.0), 0.0, 0.0),
        )


def build_roof_rack(col, mats):
    cx = RACK_CENTER.x
    base_z = RACK_ANCHOR_WORLD.z  # 1.46m (flush on roof)

    # 4 rubber mounting feet sitting flush on roof
    for fx in [-0.56, 0.56]:
        for fy in [-0.54, 0.54]:
            add_box(col, f"RackFoot_{fx}_{fy}", (cx + fx, fy, base_z + 0.045), (0.08, 0.08, 0.09), mats["rubber"], bevel=0.01)

    # Brushed steel lower perimeter rail + upper cargo guard rail
    add_box(col, "RackLowerBar", (cx, -0.56, base_z + 0.10), (1.42, 0.05, 0.045), mats["dark_metal"], bevel=0.008)
    add_box(col, "RackUpperBar", (cx, -0.56, base_z + 0.22), (1.40, 0.045, 0.04), mats["chrome"], bevel=0.008)

    # Vertical rail stanchions
    for sx in [-0.66, -0.22, 0.22, 0.66]:
        add_box(col, f"RackPost_{sx}", (cx + sx, -0.56, base_z + 0.16), (0.04, 0.045, 0.13), mats["dark_metal"], bevel=0.006)

    # Warm varnished wooden side & floor slats
    add_box(col, "WoodSlatLower", (cx, -0.53, base_z + 0.13), (1.34, 0.04, 0.055), mats["wood"], bevel=0.008)
    add_box(col, "WoodSlatUpper", (cx, -0.53, base_z + 0.195), (1.34, 0.04, 0.045), mats["wood_light"], bevel=0.008)


def build_driver_torso(col, mats):
    tx, ty, tz = DRIVER_TORSO_ANCHOR.x, -0.15, DRIVER_TORSO_ANCHOR.z
    # Jacket torso
    add_box(col, "DriverJacket", (tx, ty, tz), (0.30, 0.34, 0.34), mats["jacket"], bevel=0.055)
    # Crisp white shirt collar
    add_box(col, "DriverCollar", (tx + 0.04, ty - 0.04, tz + 0.15), (0.14, 0.18, 0.08), mats["white"], bevel=0.015)
    # Driving arm reaching forward (+X) toward steering wheel
    add_box(
        col,
        "DriverArm",
        (tx + 0.20, ty - 0.12, tz + 0.02),
        (0.32, 0.11, 0.11),
        mats["jacket"],
        bevel=0.03,
        rot=(0.0, math.radians(-14.0), 0.0),
    )
    # Hand gripping steering wheel
    add_uv_sphere(col, "DriverHand", (tx + 0.36, ty - 0.12, tz + 0.06), (0.06, 0.055, 0.055), mats["skin"])


def build_driver_head(col, mats):
    hx, hy, hz = DRIVER_HEAD_PIVOT.x, -0.15, DRIVER_HEAD_PIVOT.z
    # Neck cylinder anchored at pivot (hx, hy, hz)
    add_cylinder(col, "DriverNeck", (hx, hy, hz + 0.02), 0.055, 0.08, mats["skin"], vertices=16)
    # Head sphere sitting cleanly above neck pivot
    head_z = hz + 0.14
    add_uv_sphere(col, "DriverHeadMain", (hx + 0.01, hy, head_z), (0.135, 0.125, 0.14), mats["skin"])
    # Nose facing +X
    add_uv_sphere(col, "DriverNose", (hx + 0.145, hy - 0.01, head_z - 0.01), (0.035, 0.026, 0.028), mats["skin"])
    # Expressive classic Azerbaijani dark mustache
    add_box(
        col,
        "DriverMustache",
        (hx + 0.125, hy - 0.02, head_z - 0.055),
        (0.065, 0.11, 0.032),
        mats["hair"],
        bevel=0.01,
    )
    # Friendly eye facing side/forward
    add_uv_sphere(col, "DriverEye", (hx + 0.095, hy - 0.095, head_z + 0.025), (0.022, 0.016, 0.024), mats["hair"])
    # Iconic classic flat cap (kepka)
    add_uv_sphere(col, "KepkaCrown", (hx - 0.01, hy, head_z + 0.115), (0.165, 0.145, 0.068), mats["kepka"])
    add_box(
        col,
        "KepkaBrim",
        (hx + 0.135, hy, head_z + 0.085),
        (0.14, 0.18, 0.024),
        mats["kepka_dark"],
        bevel=0.008,
        rot=(0.0, math.radians(10.0), 0.0),
    )


def build_watermelon(col, mats):
    # Centered strictly at world origin (0, 0, 0)
    add_uv_sphere(col, "SabirabadWatermelon", (0.0, 0.0, 0.0), (0.18, 0.155, 0.155), mats["watermelon"], segments=28, rings=18)
    # Tiny green curly stem on top
    add_cylinder(col, "MelonStem", (0.0, 0.0, 0.165), 0.014, 0.045, mats["wood"], vertices=10, rot=(0.0, math.radians(18.0), 0.0))


def set_only_collection_visible(collections_map, target_name):
    for name, col in collections_map.items():
        if name == "00_StudioLighting":
            col.hide_render = False
            col.hide_viewport = False
        else:
            hide = name != target_name
            col.hide_render = hide
            col.hide_viewport = hide


def render_collection(cam_obj, collections_map, col_name, out_filename, cam_center, res_x, res_y):
    scene = bpy.context.scene
    set_only_collection_visible(collections_map, col_name)
    cam_obj.location = cam_center
    cam_obj.data.ortho_scale = res_x / PPM
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    out_path = os.path.join(ASSETS_OUT, out_filename)
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return out_path


def project_to_chassis_rig(scene, cam_obj, world_pt):
    """Project a 3D world point onto the chassis render's normalized & pixel coords (Godot +Y down)."""
    co_ndc = world_to_camera_view(scene, cam_obj, world_pt)
    u = float(co_ndc.x)
    v_godot = float(1.0 - co_ndc.y)  # Flip Y for Godot 2D (+Y down)
    px_x = round(u * CHASSIS_RES_X, 2)
    px_y = round(v_godot * CHASSIS_RES_Y, 2)
    # Offset in pixels relative to chassis sprite center (Godot Sprite2D centered=true)
    local_x = round(px_x - CHASSIS_RES_X * 0.5, 2)
    local_y = round(px_y - CHASSIS_RES_Y * 0.5, 2)
    return {
        "normalized": [round(u, 5), round(v_godot, 5)],
        "pixel": [px_x, px_y],
        "local_offset_px": [local_x, local_y],
        "world_m": [round(world_pt.x, 4), round(world_pt.y, 4), round(world_pt.z, 4)],
    }


def main():
    clear_scene()
    cam_obj = setup_lighting_and_camera()

    mats = {
        "white": make_material("Mat_ClassicWhite", (0.85, 0.84, 0.80), roughness=0.32, metallic=0.05),
        "chrome": make_material("Mat_Chrome", (0.86, 0.89, 0.92), roughness=0.14, metallic=0.92),
        "silver_rim": make_material("Mat_SilverRim", (0.72, 0.75, 0.78), roughness=0.26, metallic=0.72),
        "dark_metal": make_material("Mat_DarkMetal", (0.14, 0.16, 0.19), roughness=0.42, metallic=0.65),
        "wheel_well": make_material("Mat_WheelWell", (0.04, 0.045, 0.055), roughness=0.90, metallic=0.0),
        "cabin_dark": make_material("Mat_CabinDark", (0.07, 0.09, 0.12), roughness=0.85, metallic=0.0),
        "glass": make_material("Mat_Glass", (0.20, 0.34, 0.46), roughness=0.12, metallic=0.15),
        "rubber": make_material("Mat_Rubber", (0.07, 0.075, 0.08), roughness=0.82, metallic=0.0),
        "rubber_side": make_material("Mat_RubberSide", (0.11, 0.115, 0.125), roughness=0.72, metallic=0.0),
        "headlight": make_material("Mat_Headlight", (1.0, 0.97, 0.84), roughness=0.12, emission=(1.0, 0.95, 0.75), emission_strength=1.4),
        "taillight": make_material("Mat_Taillight", (0.86, 0.08, 0.08), roughness=0.18, emission=(0.95, 0.1, 0.08), emission_strength=0.9),
        "amber": make_material("Mat_Amber", (0.95, 0.52, 0.04), roughness=0.22, emission=(1.0, 0.55, 0.05), emission_strength=0.5),
        "wood": make_material("Mat_Wood", (0.46, 0.24, 0.09), roughness=0.58, metallic=0.0),
        "wood_light": make_material("Mat_WoodLight", (0.62, 0.36, 0.14), roughness=0.52, metallic=0.0),
        "jacket": make_material("Mat_Jacket", (0.13, 0.22, 0.38), roughness=0.68, metallic=0.0),
        "skin": make_material("Mat_Skin", (0.87, 0.66, 0.51), roughness=0.52, metallic=0.0),
        "hair": make_material("Mat_Hair", (0.07, 0.06, 0.06), roughness=0.75, metallic=0.0),
        "kepka": make_material("Mat_Kepka", (0.18, 0.20, 0.24), roughness=0.72, metallic=0.0),
        "kepka_dark": make_material("Mat_KepkaDark", (0.09, 0.10, 0.12), roughness=0.75, metallic=0.0),
        "watermelon": make_watermelon_material(),
    }

    col_chassis = make_collection("01_Chassis")
    col_wheel = make_collection("02_Wheel")
    col_rack = make_collection("03_RoofRack")
    col_torso = make_collection("04_DriverTorso")
    col_head = make_collection("05_DriverHead")
    col_melon = make_collection("06_Watermelon")

    build_chassis(col_chassis, mats)
    build_wheel(col_wheel, mats)
    build_roof_rack(col_rack, mats)
    build_driver_torso(col_torso, mats)
    build_driver_head(col_head, mats)
    build_watermelon(col_melon, mats)

    collections_map = {c.name: c for c in bpy.data.collections}

    # Save complete studio .blend file with all collections visible
    for c in bpy.data.collections:
        c.hide_render = False
        c.hide_viewport = False
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"[YOXUS] Saved studio blend: {BLEND_OUT}")

    # Render each modular collection separately at unified 200 px/m scale
    render_collection(cam_obj, collections_map, "01_Chassis", "chassis.png", CHASSIS_CAM_CENTER, CHASSIS_RES_X, CHASSIS_RES_Y)
    render_collection(cam_obj, collections_map, "02_Wheel", "wheel.png", Vector((0.0, -10.0, 0.0)), 256, 256)
    render_collection(cam_obj, collections_map, "03_RoofRack", "roof_rack.png", Vector((RACK_CENTER.x, -10.0, RACK_CENTER.z)), 512, 256)
    render_collection(cam_obj, collections_map, "04_DriverTorso", "driver_torso.png", Vector((DRIVER_TORSO_ANCHOR.x, -10.0, DRIVER_TORSO_ANCHOR.z)), 256, 256)
    render_collection(cam_obj, collections_map, "05_DriverHead", "driver_head.png", Vector((DRIVER_HEAD_PIVOT.x, -10.0, DRIVER_HEAD_PIVOT.z)), 256, 256)
    render_collection(cam_obj, collections_map, "06_Watermelon", "watermelon.png", Vector((0.0, -10.0, 0.0)), 128, 128)

    # Restore chassis camera settings to compute exact sub-pixel rig metadata
    scene = bpy.context.scene
    cam_obj.location = CHASSIS_CAM_CENTER.copy()
    cam_obj.data.ortho_scale = CHASSIS_ORTHO_SCALE
    scene.render.resolution_x = CHASSIS_RES_X
    scene.render.resolution_y = CHASSIS_RES_Y
    bpy.context.view_layer.update()

    rig = {
        "vehicle_id": "car_07",
        "name": "Klassik 07",
        "pixels_per_meter": PPM,
        "chassis_image": {
            "path": "res://assets/car_07/chassis.png",
            "width_px": CHASSIS_RES_X,
            "height_px": CHASSIS_RES_Y,
            "ortho_scale_m": CHASSIS_ORTHO_SCALE,
        },
        "sprites": {
            "chassis": "res://assets/car_07/chassis.png",
            "wheel": "res://assets/car_07/wheel.png",
            "roof_rack": "res://assets/car_07/roof_rack.png",
            "driver_torso": "res://assets/car_07/driver_torso.png",
            "driver_head": "res://assets/car_07/driver_head.png",
            "watermelon": "res://assets/car_07/watermelon.png",
        },
        "wheel_radius_m": WHEEL_RADIUS,
        "wheel_radius_px": round(WHEEL_RADIUS * PPM, 2),
        "anchors": {
            "rear_wheel_center": project_to_chassis_rig(scene, cam_obj, REAR_WHEEL_CENTER),
            "front_wheel_center": project_to_chassis_rig(scene, cam_obj, FRONT_WHEEL_CENTER),
            "rack_anchor": project_to_chassis_rig(scene, cam_obj, RACK_ANCHOR_WORLD),
            "rack_center": project_to_chassis_rig(scene, cam_obj, RACK_CENTER),
            "driver_torso_anchor": project_to_chassis_rig(scene, cam_obj, DRIVER_TORSO_ANCHOR),
            "driver_head_pivot": project_to_chassis_rig(scene, cam_obj, DRIVER_HEAD_PIVOT),
        },
    }

    rig_path = os.path.join(ASSETS_OUT, "car_07_rig.json")
    with open(rig_path, "w", encoding="utf-8") as f:
        json.dump(rig, f, indent=2)
    print(f"[YOXUS] Wrote sub-pixel rig metadata: {rig_path}")


if __name__ == "__main__":
    main()
